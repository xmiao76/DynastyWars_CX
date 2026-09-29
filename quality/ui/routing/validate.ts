import { readFileSync } from 'node:fs'
import { assessCalibration, expandCatalog, stateErrors } from '../contracts'
import type { Calibration, CalibrationContext, Catalog, Findings, Review, ReviewContext, State } from '../types'
import { validateCapture } from '../capture/manifest'
import { safePath, sha256 } from '../capture/files'
import type { QueueTask } from './queue'
import { staticErrors } from './consistency'
import { actionableFindings, auditDue } from './routing'

export type LoopPhase = 'review' | 'consumer' | 'producer-audit' | 'producer'
export type LoopResult = 'COMPLETED' | 'IN_PROGRESS' | 'IDLE' | 'BLOCKED' | 'REGRESSION'

export interface ValidateInputs {
  root: string
  queue: QueueTask[]
  progressMd: string
  state: State | null
  findings: Findings | null
  catalog: Catalog
  reviews: { fileId: string; report: Review }[]
  sourceSha256: string | null
  catalogSha256: string
  phase: LoopPhase
  result: LoopResult
  calibrations?: Calibration[]
  calibrationContexts?: ReadonlyMap<string, CalibrationContext>
}

interface RunManifest {
  source: { sha256: string }
  catalogSha256: string
  config: { caseIds: string[] }
  results: { caseId: string; status: string }[]
}

export interface SubmitArgs {
  root: string
  state: State
  queue: QueueTask[]
  catalog: Catalog
  taskId: string
  run: string
  cases: string[]
}

/** A submission is accepted only for an active task with a complete fresh run covering every case. */
export function submitErrors(args: SubmitArgs): string[] {
  const { root, state, queue, catalog, taskId, run, cases } = args
  const errors: string[] = []
  const task = queue.find(t => t.id === taskId)
  if (!task) errors.push('Unknown task: ' + taskId)
  else if (task.status !== 'IN_PROGRESS') errors.push('Only IN_PROGRESS tasks can be submitted for review: ' + taskId + ' is ' + task.status)
  if (state.pendingReview.some(p => p.taskId === taskId)) errors.push('Task already awaits review: ' + taskId)
  if (!cases.length) errors.push('Submission needs at least one case')
  if (cases.length > 10) errors.push('Review slices hold at most ten cases; split the submission')
  if (new Set(cases).size !== cases.length) errors.push('Duplicate submission cases')
  const known = new Set(expandCatalog(catalog).map(c => c.id))
  for (const id of cases) if (!known.has(id)) errors.push('Case outside catalog: ' + id)
  try {
    const manifest: unknown = JSON.parse(readFileSync(safePath(root, 'artifacts/ui-review/' + run + '/manifest.json'), 'utf8'))
    const validation = validateCapture(root, manifest, catalog)
    if (!validation.complete) errors.push('Capture run incomplete: ' + validation.errors.join('; '))
    else {
      const captured = new Set((manifest as RunManifest).results.filter(r => r.status === 'captured').map(r => r.caseId))
      for (const id of cases) if (!captured.has(id)) errors.push('Case not captured in run: ' + id)
    }
  } catch (error) {
    errors.push('Cannot read capture run ' + run + ': ' + (error instanceof Error ? error.message : String(error)))
  }
  return errors
}

/**
 * Post-iteration gate. Static consistency first; then evidence bytes and run
 * provenance for live claims (pending submissions, DONE linkage, audit reports);
 * then outcome rules for IDLE. Findings-free output means the claim stands.
 */
export function validateIteration(inputs: ValidateInputs): string[] {
  const { root, queue, progressMd, state, findings, catalog, reviews, sourceSha256, catalogSha256, result, calibrations = [], calibrationContexts = new Map() } = inputs
  const errors = staticErrors({ queue, progressMd, state, findings, catalog, reviews, calibrations, calibrationContexts })
  if (!state || !findings) return errors
  if (errors.length) return errors
  for (const pending of state.pendingReview) {
    try {
      const manifest = JSON.parse(readFileSync(safePath(root, 'artifacts/ui-review/' + pending.captureRun + '/manifest.json'), 'utf8')) as RunManifest
      const validation = validateCapture(root, manifest, catalog)
      if (!validation.complete) errors.push('Pending capture run incomplete: ' + pending.captureRun + ': ' + validation.errors.join('; '))
      const captured = new Set(manifest.results.filter(r => r.status === 'captured').map(r => r.caseId))
      for (const id of pending.caseIds) {
        if (!captured.has(id)) errors.push('Pending case not captured in run ' + pending.captureRun + ': ' + id)
      }
    } catch (error) {
      errors.push('Cannot validate pending capture run ' + pending.captureRun + ': ' + (error instanceof Error ? error.message : String(error)))
    }
  }
  const byId = new Map(reviews.map(r => [r.report.id, r.report]))
  const liveIds = new Set<string>()
  for (const task of queue.filter(t => t.status === 'DONE')) {
    const latest = reviews.map(r => r.report).filter(r => r.taskId === task.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).at(-1)
    if (latest) liveIds.add(latest.id)
  }
  for (const id of state.audit.reportIds) liveIds.add(id)
  for (const id of liveIds) {
    const report = byId.get(id)
    if (!report) { errors.push('Missing live review record: ' + id); continue }
    for (const item of report.evidence) {
      try {
        const bytes = readFileSync(safePath(root, item.path))
        if (sha256(bytes) !== item.sha256) errors.push('Review evidence bytes changed: ' + item.id)
      } catch {
        errors.push('Review evidence missing: ' + item.id)
      }
    }
    const runIds = new Set(report.evidence.map(e => e.path.split('/')[2]).filter((id): id is string => !!id))
    for (const runId of runIds) {
      try {
        const manifest = JSON.parse(readFileSync(safePath(root, 'artifacts/ui-review/' + runId + '/manifest.json'), 'utf8')) as RunManifest
        if (manifest.source.sha256 !== report.sourceSha256 || manifest.catalogSha256 !== report.catalogSha256) {
          errors.push('Review provenance mismatch: ' + report.id + ' does not describe run ' + runId)
        }
      } catch {
        errors.push('Review run manifest missing: ' + report.id + ' run ' + runId)
      }
    }
  }
  for (const id of state.audit.reportIds) {
    if (!byId.has(id)) errors.push('Missing audit report: ' + id)
  }
  const verified = new Map<string, string>()
  for (const { report } of reviews) {
    for (const item of report.evidence) {
      try {
        const bytes = readFileSync(safePath(root, item.path))
        if (sha256(bytes) === item.sha256) verified.set(item.id, item.sha256)
      } catch { /* absent: the assessment fails the claim closed */ }
    }
  }
  const reviewContext: ReviewContext = { catalogSha256, sourceSha256: sourceSha256 ?? state.audit.sourceSha256 ?? '', verifiedEvidence: verified }
  const auditReports = state.audit.reportIds.map(id => byId.get(id)).filter((r): r is Review => !!r)
  errors.push(...stateErrors(state, catalog, findings, auditReports, reviewContext, calibrations, calibrationContexts))
  if (state.audit.status === 'complete' && sourceSha256 === null) {
    errors.push('Cannot verify a completed audit without a current source fingerprint')
  }
  const calibrationById = new Map(calibrations.map(c => [c.id, c]))
  const calibrationComplete = state.calibrationIds.some(id => {
    const calibration = calibrationById.get(id)
    const context = calibrationContexts.get(id)
    return !!calibration && !!context && assessCalibration(calibration, catalog, context).complete
  })
  if (result === 'IDLE') {
    if (state.pendingReview.length > 0) {
      errors.push('IDLE with tasks awaiting review: ' + state.pendingReview.map(p => p.taskId).join(', '))
    }
    const unfinished = queue.filter(t => t.status === 'TODO' || t.status === 'IN_PROGRESS')
    if (unfinished.length > 0) errors.push('IDLE with unfinished tasks: ' + unfinished.map(t => t.id).join(', '))
    if (state.audit.status === 'in-progress') errors.push('IDLE with audit slices pending')
    const due = auditDue({ state, queue, sourceSha256, catalogSha256, calibrationComplete })
    if (due.due) errors.push('IDLE while an audit is due: ' + due.reasons.join('; '))
    const open = actionableFindings(findings)
    if (open.length > 0) errors.push('IDLE with actionable findings: ' + open.join(', '))
  }
  return [...new Set(errors)]
}
