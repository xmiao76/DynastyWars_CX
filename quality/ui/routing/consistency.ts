import { assessCalibration, assessReview, catalogErrors, findingErrors, pendingReviewErrors, schemaErrors } from '../contracts'
import type { Calibration, CalibrationContext, Catalog, Findings, Review, ReviewContext, State } from '../types'
import type { QueueTask } from './queue'
import { repairAttempts } from './queue'

/**
 * Context from the record's own fingerprints: checks verdict logic (capability,
 * joints, crops, timestamps, findings) without claiming fresh or verified bytes.
 * Byte verification and provenance against live capture runs happen in validate.ts.
 */
export function recordedContext(report: Review): ReviewContext {
  return {
    catalogSha256: report.catalogSha256,
    sourceSha256: report.sourceSha256,
    verifiedEvidence: new Map(report.evidence.map(e => [e.id, e.sha256])),
  }
}

export interface StaticInputs {
  queue: QueueTask[]
  progressMd: string
  state: State | null
  findings: Findings | null
  catalog: Catalog
  reviews: { fileId: string; report: Review }[]
  calibrations?: Calibration[]
  calibrationContexts?: ReadonlyMap<string, CalibrationContext>
}

/**
 * All routing checks that need no disk reads beyond the supplied documents.
 * Shared by the router (fail closed before selecting a phase) and the validator.
 */
export function staticErrors(inputs: StaticInputs): string[] {
  const { queue, progressMd, state, findings, catalog, reviews, calibrations = [], calibrationContexts = new Map() } = inputs
  const errors = catalogErrors(catalog)
  if (errors.length) return errors
  const usableFindings: Findings = findings ?? { schemaVersion: 1, findings: [] }
  const findingIssues = findings ? findingErrors(findings, catalog) : []
  errors.push(...findingIssues)
  if (state) {
    errors.push(...schemaErrors('state', state), ...pendingReviewErrors(state, catalog))
    const calibrationById = new Map(calibrations.map(c => [c.id, c]))
    const completeCalibrations = new Set<string>()
    for (const id of state.calibrationIds) {
      const calibration = calibrationById.get(id)
      const context = calibrationContexts.get(id)
      if (!calibration) {
        errors.push(`Missing calibration record: ${id}`)
        continue
      }
      if (!context) {
        errors.push(`Missing independent calibration verification: ${id}`)
        continue
      }
      const assessment = assessCalibration(calibration, catalog, context)
      errors.push(...assessment.errors.map(error => `${id}: ${error}`))
      if (assessment.complete) completeCalibrations.add(id)
    }
    if (state.rollout.calibration === 'complete' && completeCalibrations.size === 0) {
      errors.push('Calibration rollout cannot be complete without an accepted real calibration record')
    }
    if (state.audit.status === 'not-started' && (state.audit.catalogSha256 !== null || state.audit.sourceSha256 !== null
      || state.audit.reportIds.length > 0 || state.audit.cursor !== null || state.audit.lastFullAudit !== null)) {
      errors.push('Unstarted audit cannot claim reports')
    }
    for (const pending of state.pendingReview) {
      const task = queue.find(t => t.id === pending.taskId)
      if (!task) errors.push('Pending review for unknown task: ' + pending.taskId)
      else if (task.status !== 'IN_PROGRESS') errors.push('Pending review for non-active task ' + pending.taskId + ' (' + task.status + ')')
    }
  }
  const ids = reviews.map(r => r.report.id)
  if (new Set(ids).size !== ids.length) errors.push('Duplicate review IDs')
  const verdicts = findingIssues.length === 0
  const byTask = new Map<string, Review[]>()
  for (const { fileId, report } of reviews) {
    if (fileId !== report.id) errors.push('Review filename does not match report ID: ' + fileId)
    errors.push(...schemaErrors('review', report))
    if (verdicts) {
      const assessment = assessReview(report, catalog, usableFindings, recordedContext(report))
      errors.push(...assessment.errors.map(error => report.id + ': ' + error))
    }
    if (report.caseIds.length > 10) errors.push('Review slice exceeds ten cases: ' + report.id)
    if (report.taskId !== null && !queue.some(t => t.id === report.taskId)) errors.push('Review for unknown task: ' + report.id)
    if (report.taskId !== null) byTask.set(report.taskId, [...(byTask.get(report.taskId) ?? []), report])
  }
  const pendingTasks = new Set((state?.pendingReview ?? []).map(p => p.taskId))
  for (const task of queue.filter(t => t.status === 'DONE')) {
    if (pendingTasks.has(task.id)) errors.push('Completed task still awaits review: ' + task.id)
    if (!verdicts) continue
    const latest = (byTask.get(task.id) ?? []).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).at(-1)
    if (latest && !assessReview(latest, catalog, usableFindings, recordedContext(latest)).accepted) {
      errors.push('Latest review does not accept completed task: ' + task.id)
    }
  }
  for (const task of queue.filter(t => t.status === 'IN_PROGRESS')) {
    if (repairAttempts(progressMd, task.id) >= 4) errors.push('Task ' + task.id + ' was attempted a fourth time; mark it BLOCKED')
  }
  return errors
}
