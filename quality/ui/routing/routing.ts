import { assessCalibration, expandCatalog } from '../contracts'
import type { Calibration, CalibrationContext, Catalog, Findings, Review, State } from '../types'
import type { QueueTask } from './queue'
import { repairAttempts } from './queue'
import { staticErrors } from './consistency'

export type Phase = 'review' | 'consumer' | 'producer-audit' | 'producer'
export const MAX_SLICE = 10

export interface RouteDecision {
  phase: Phase
  taskId: string | null
  slice: string[]
  captureRun: string | null
  mustBlock: boolean
  attempt: number | null
  reasons: string[]
}

export interface RouteInputs {
  queue: QueueTask[]
  progressMd: string
  state: State | null
  findings: Findings | null
  catalog: Catalog
  reviews: { fileId: string; report: Review }[]
  sourceSha256: string | null
  catalogSha256: string
  signalsConfigured: boolean
  calibrations?: Calibration[]
  calibrationContexts?: ReadonlyMap<string, CalibrationContext>
}

/** Model-resolved findings with a pending owner verdict are owner action, not loop action. */
export function actionableFindings(findings: Findings | null): string[] {
  if (!findings) return []
  const severityRank = { blocking: 0, major: 1, minor: 2 } as const
  return findings.findings
    .filter(f => f.status === 'open' || f.status === 'needs-review' || f.resolution.owner === 'rejected')
    .sort((a, b) => (a.priorityRank ?? Number.MAX_SAFE_INTEGER) - (b.priorityRank ?? Number.MAX_SAFE_INTEGER)
      || severityRank[a.severity] - severityRank[b.severity] || a.id.localeCompare(b.id))
    .map(f => f.id)
}

/**
 * Cases covered by fresh accepted slices. Only accepted slice reports belong in
 * reportIds; a stale slice (recorded fingerprints no longer current) drops out
 * and gets re-sliced, so mid-audit tree changes cannot silently certify old pixels.
 */
export function auditCoverage(state: State, reviews: Review[], current: { sourceSha256: string | null; catalogSha256: string }): Set<string> {
  const byId = new Map(reviews.map(r => [r.id, r]))
  const covered = new Set<string>()
  for (const id of state.audit.reportIds) {
    const report = byId.get(id)
    if (!report) continue
    if (report.catalogSha256 !== current.catalogSha256) continue
    if (current.sourceSha256 !== null && report.sourceSha256 !== current.sourceSha256) continue
    for (const caseId of report.caseIds) covered.add(caseId)
  }
  return covered
}

/** Next bounded slice in catalog order, resuming after the persisted cursor when it is still valid. */
export function nextAuditSlice(catalog: Catalog, covered: Set<string>, cursor: string | null): string[] {
  const order = expandCatalog(catalog).map(c => c.id)
  const uncovered = order.filter(id => !covered.has(id))
  if (uncovered.length === 0) return []
  if (cursor !== null) {
    const at = order.indexOf(cursor)
    if (at >= 0 && order.slice(0, at + 1).every(id => covered.has(id))) {
      const after = uncovered.filter(id => order.indexOf(id) > at)
      if (after.length > 0) return after.slice(0, MAX_SLICE)
    }
  }
  return uncovered.slice(0, MAX_SLICE)
}

export function auditDue(args: { state: State | null; queue: QueueTask[]; sourceSha256: string | null; catalogSha256: string; calibrationComplete?: boolean }): { due: boolean; reasons: string[] } {
  const { state, queue, sourceSha256, catalogSha256 } = args
  if (!state) return { due: false, reasons: ['No routing state: legacy queue without audits'] }
  if (state.audit.status === 'in-progress') return { due: true, reasons: ['Audit in progress: finish pending slices before new TODO work'] }
  if (state.audit.status === 'not-started') {
    const ready = state.rollout.contracts === 'complete' && state.rollout.capture === 'complete'
      && state.rollout.routing === 'complete' && state.rollout.calibration === 'complete'
      && args.calibrationComplete === true
    return ready
      ? { due: true, reasons: ['Initial audit due: framework setup and calibration complete'] }
      : { due: false, reasons: ['Initial audit waits for framework setup and calibration'] }
  }
  const unfinished = queue.some(t => t.status === 'TODO' || t.status === 'IN_PROGRESS') || state.pendingReview.length > 0
  const drift = (sourceSha256 !== null && state.audit.sourceSha256 !== sourceSha256)
    || state.audit.catalogSha256 !== catalogSha256
  if (state.audit.completedVisualTasks >= 3) {
    return { due: true, reasons: ['Cadence: ' + state.audit.completedVisualTasks + ' visual tasks since the last full audit'] }
  }
  if (drift && !unfinished) return { due: true, reasons: ['Tree changed since the last full audit and the queue is clear'] }
  if (!unfinished && state.audit.completedVisualTasks > 0) {
    return { due: true, reasons: ['Queue clear with newly completed visual work to audit'] }
  }
  if (unfinished) {
    const reasons = ['Audit not due: work queued and cadence below three visual tasks']
    if (drift) reasons.push('Tree drift noted; a re-audit waits for a queue gap while per-task gates cover the interim')
    return { due: false, reasons }
  }
  return { due: false, reasons: ['Audit not due: last full audit still current'] }
}

/**
 * One bounded phase per iteration: pending review first, then an unfinished
 * task, then audit slices, then new TODO work, then the producer signals.
 * Throws on inconsistent routing state so the runner stops with a diagnostic.
 */
export function decideRoute(inputs: RouteInputs): RouteDecision {
  const { queue, progressMd, state, findings, catalog, reviews, sourceSha256, catalogSha256, signalsConfigured, calibrations = [], calibrationContexts = new Map() } = inputs
  const problems = staticErrors({ queue, progressMd, state, findings, catalog, reviews, calibrations, calibrationContexts })
  if (problems.length) throw new Error('Routing state inconsistent:\n' + problems.join('\n'))
  const plainReviews = reviews.map(r => r.report)
  const calibrationById = new Map(calibrations.map(c => [c.id, c]))
  const calibrationComplete = state ? state.calibrationIds.some(id => {
    const calibration = calibrationById.get(id)
    const context = calibrationContexts.get(id)
    return !!calibration && !!context && assessCalibration(calibration, catalog, context).complete
  }) : false
  const pending = state?.pendingReview ?? []
  if (pending.length > 0) {
    const first = pending[0]!
    return { phase: 'review', taskId: first.taskId, slice: [...first.caseIds], captureRun: first.captureRun,
      mustBlock: false, attempt: null,
      reasons: ['Task ' + first.taskId + ' awaits visual acceptance (' + pending.length + ' pending)'] }
  }
  const inProgress = queue.find(t => t.status === 'IN_PROGRESS')
  if (inProgress) {
    const attempts = repairAttempts(progressMd, inProgress.id)
    if (attempts >= 3) {
      return { phase: 'consumer', taskId: inProgress.id, slice: [], captureRun: null, mustBlock: true, attempt: attempts + 1,
        reasons: [inProgress.id + ' already has ' + attempts + ' consecutive repair attempts: mark BLOCKED, do not implement'] }
    }
    return { phase: 'consumer', taskId: inProgress.id, slice: [], captureRun: null, mustBlock: false, attempt: attempts + 1,
      reasons: ['Resuming ' + inProgress.id + ' (attempt ' + (attempts + 1) + ')'] }
  }
  if (state && state.audit.status === 'in-progress') {
    const slice = nextAuditSlice(catalog, auditCoverage(state, plainReviews, { sourceSha256, catalogSha256 }), state.audit.cursor)
    return { phase: 'producer-audit', taskId: null, slice, captureRun: null, mustBlock: false, attempt: null,
      reasons: slice.length ? ['Audit slice: ' + slice.length + ' cases'] : ['Audit coverage complete: finalize the audit'] }
  }
  const due = auditDue({ state, queue, sourceSha256, catalogSha256, calibrationComplete })
  if (due.due && state) {
    const slice = nextAuditSlice(catalog, auditCoverage(state, plainReviews, { sourceSha256, catalogSha256 }), state.audit.cursor)
    return { phase: 'producer-audit', taskId: null, slice, captureRun: null, mustBlock: false, attempt: null, reasons: due.reasons }
  }
  const todo = queue.find(t => t.status === 'TODO')
  if (todo) {
    const attempts = repairAttempts(progressMd, todo.id)
    const rearmed = attempts >= 3 ? ' (re-queued after an exhausted budget; the re-queue re-arms supervised attempts)' : ''
    return { phase: 'consumer', taskId: todo.id, slice: [], captureRun: null, mustBlock: false, attempt: attempts + 1,
      reasons: ['Next TODO ' + todo.id + ' (attempt ' + (attempts + 1) + ')' + rearmed, ...due.reasons] }
  }
  const actionables = actionableFindings(findings)
  return { phase: 'producer', taskId: null, slice: [], captureRun: null, mustBlock: false, attempt: null,
    reasons: signalsConfigured
      ? ['Queue clear; producer signals still run' + (actionables.length ? ' (' + actionables.length + ' actionable findings)' : ''), ...due.reasons]
      : ['Queue clear and no producer signals configured; report IDLE', ...due.reasons] }
}
