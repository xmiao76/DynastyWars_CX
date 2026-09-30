import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { expandCatalog } from '../../quality/ui/contracts'
import type { Calibration, CalibrationContext, Catalog, Finding, Findings, Review, State } from '../../quality/ui/types'
import { EvidenceWriter } from '../../quality/ui/capture/evidence'
import { fingerprint, jsonHash, safePath, sha256 } from '../../quality/ui/capture/files'
import type { CaptureManifest, FrameState } from '../../quality/ui/capture/types'
import { parseQueue, repairAttempts } from '../../quality/ui/routing/queue'
import { staticErrors } from '../../quality/ui/routing/consistency'
import { actionableFindings, auditCoverage, decideRoute, nextAuditSlice, type RouteInputs } from '../../quality/ui/routing/routing'
import { submitErrors, validateIteration } from '../../quality/ui/routing/validate'

const repository = resolve(import.meta.dirname, '../..')
const catalogText = readFileSync(resolve(repository, 'quality/ui/catalog.json'), 'utf8')
const catalog: Catalog = JSON.parse(catalogText)
const catalogHash = sha256(catalogText)
const sourceHash = 'a'.repeat(64)
const calibrationEvidenceHash = 'c'.repeat(64)
const sceneCase = expandCatalog(catalog).find(c => c.group === 'scenes' && c.subject === 'title' && c.mode === 'screen' && c.deviceId === 'desktop')!
const heroCase = expandCatalog(catalog).find(c => c.subject === 'guanyu' && c.state === 'attack' && c.mode === 'gameplay-frame' && c.deviceId === 'desktop')!
const calibrationFixture: Calibration = {
  schemaVersion: 1, id: 'CAL-TEST', createdAt: '2026-09-28T00:00:00.000Z',
  catalogSha256: catalogHash, sourceSha256: sourceHash,
  reviewer: { provider: 'codex', model: 'mimo-v2.6-pro', canInspectImages: true, sessionId: 'test-session', startedAt: '2026-09-28T00:00:00.000Z', completedAt: '2026-09-28T00:01:00.000Z' },
  declarations: { realModelJudgment: true, imageCapable: true, fixtureFree: true, noModelSubstitution: true, evidenceIndependentlyVerified: true, syntheticEvidenceUsed: false },
  evidence: [{ id: 'CAL-EVIDENCE', path: 'artifacts/test-only/calibration.png', sha256: calibrationEvidenceHash, kind: 'image', region: 'full', inspected: true, subjectVisible: true, width: 100, height: 100, timestampsMs: [0] }],
  cases: [
    { id: 'CAL-FACE-FAIL', domain: 'face', role: 'known-failure', criterionId: 'face-human', side: 'whole', expectedVerdict: 'FAIL', observedVerdict: 'FAIL', score: 2, evidenceIds: ['CAL-EVIDENCE'], observations: [{ region: 'face', confidence: 'high' as const, text: 'Synthetic known failure used only to exercise calibration contract semantics.' }, { region: 'face', confidence: 'high' as const, text: 'The observation is intentionally detailed enough for schema validation.' }], unresolvedObservations: [], findingIds: ['OWNER-20260928-FACES'] },
    { id: 'CAL-FACE-PASS', domain: 'face', role: 'positive-control', criterionId: 'face-human', side: 'whole', expectedVerdict: 'PASS', observedVerdict: 'PASS', score: 5, evidenceIds: ['CAL-EVIDENCE'], observations: [{ region: 'face', confidence: 'high' as const, text: 'Synthetic positive control used only to exercise calibration contract semantics.' }, { region: 'face', confidence: 'high' as const, text: 'The observation is intentionally detailed enough for schema validation.' }], unresolvedObservations: [], findingIds: [] },
    { id: 'CAL-JOINT-FAIL', domain: 'joint', role: 'known-failure', criterionId: 'forearm-hand', side: 'near', expectedVerdict: 'FAIL', observedVerdict: 'FAIL', score: 2, evidenceIds: ['CAL-EVIDENCE'], observations: [{ region: 'body', confidence: 'high' as const, text: 'Synthetic known failure used only to exercise calibration contract semantics.' }, { region: 'detail', confidence: 'high' as const, text: 'The observation is intentionally detailed enough for schema validation.' }], unresolvedObservations: [], findingIds: ['OWNER-20260928-JOINTS'] },
    { id: 'CAL-JOINT-PASS', domain: 'joint', role: 'positive-control', criterionId: 'hand-weapon', side: 'near', expectedVerdict: 'PASS', observedVerdict: 'PASS', score: 5, evidenceIds: ['CAL-EVIDENCE'], observations: [{ region: 'body', confidence: 'high' as const, text: 'Synthetic positive control used only to exercise calibration contract semantics.' }, { region: 'detail', confidence: 'high' as const, text: 'The observation is intentionally detailed enough for schema validation.' }], unresolvedObservations: [], findingIds: [] },
    { id: 'CAL-MOTION-FAIL', domain: 'motion', role: 'known-failure', criterionId: 'motion', side: 'whole', expectedVerdict: 'FAIL', observedVerdict: 'FAIL', score: 2, evidenceIds: ['CAL-EVIDENCE'], observations: [{ region: 'motion', confidence: 'high' as const, text: 'Synthetic known failure used only to exercise calibration contract semantics.' }, { region: 'motion', confidence: 'high' as const, text: 'The observation is intentionally detailed enough for schema validation.' }], unresolvedObservations: [], findingIds: ['OWNER-20260928-JOINTS'] },
    { id: 'CAL-MOTION-PASS', domain: 'motion', role: 'positive-control', criterionId: 'interaction', side: 'whole', expectedVerdict: 'PASS', observedVerdict: 'PASS', score: 5, evidenceIds: ['CAL-EVIDENCE'], observations: [{ region: 'motion', confidence: 'high' as const, text: 'Synthetic positive control used only to exercise calibration contract semantics.' }, { region: 'motion', confidence: 'high' as const, text: 'The observation is intentionally detailed enough for schema validation.' }], unresolvedObservations: [], findingIds: [] },
  ],
  limitations: ['Synthetic contract fixture; never a real visual approval or model calibration result.'],
}
const calibrationContext: CalibrationContext = { catalogSha256: catalogHash, sourceSha256: sourceHash, verifiedEvidence: new Map([['CAL-EVIDENCE', calibrationEvidenceHash]]) }

function queueMd(tasks: [string, string][]): string {
  return '# Queue\n\n' + tasks.map(pair => '### ' + pair[0] + ' - Test task\n\n- Status: ' + pair[1] + '\n').join('\n')
}
function progressMd(headers: string[]): string {
  return '# Progress\n\n## Entries\n\n' + headers.map(h => '### 2026-09-28 12:00 - ' + h + '\n').join('\n')
}
function stateFixture(over: Partial<State> = {}): State {
  return { schemaVersion: 1,
    rollout: { contracts: 'complete', capture: 'complete', routing: 'complete', calibration: 'pending' },
    pendingReview: [],
    audit: { status: 'not-started', catalogSha256: null, sourceSha256: null, reportIds: [], cursor: null, completedVisualTasks: 0, lastFullAudit: null },
    ownerFeedbackIds: [], calibrationIds: [], ...over }
}
const emptyFindings: Findings = { schemaVersion: 1, findings: [] }
function pendingFindingFixture(id = 'OWNER-1', priorityRank = 1, severity: Finding['severity'] = 'major'): Finding {
  return { id, source: 'owner', status: 'needs-review',
    summary: 'Owner complaint under test.', severity, scope: { groups: ['heroes'], criteria: ['face-human'], caseIds: [] },
    evidenceIds: [], relatedTaskIds: [], priorityRank,
    reproduction: { deviceIds: ['desktop'], renderers: ['webgl'], seed: 42, subject: 'guanyu', state: 'idle', facing: 'right', mode: 'gameplay-frame',
      steps: ['Open the current gameplay frame and inspect the face at display size.'] },
    appearance: { observed: 'Synthetic visible defect for routing tests.', expected: 'Synthetic expected appearance for routing tests.' },
    impact: 'Synthetic impact used only by the routing contract test.',
    rootCause: { status: 'hypothesis', confidence: 'low', description: 'Test cause.', codeLocations: [] },
    proposal: { summary: 'Synthetic bounded investigation proposal.', acceptanceCriteria: ['Synthetic acceptance criterion for the test.'],
      regressionNeighborhood: ['Synthetic regression neighborhood for the test.'], tests: ['Synthetic test command for the fixture.'] },
    disposition: { status: 'needs-investigation', rationale: 'Synthetic disposition for routing tests.', duplicateOf: null },
    resolution: { model: null, owner: 'pending', ownerEvidence: null }, previousMiss: null, nextAction: 'Inspect.' }
}
function routeInputs(over: Partial<RouteInputs> = {}): RouteInputs {
  return { queue: parseQueue(queueMd([['ART-99', 'IN_PROGRESS']])), progressMd: progressMd([]),
    state: stateFixture(), findings: emptyFindings, catalog, reviews: [],
    sourceSha256: sourceHash, catalogSha256: catalogHash, signalsConfigured: true,
    calibrations: [calibrationFixture], calibrationContexts: new Map([[calibrationFixture.id, calibrationContext]]), ...over }
}
function passObservations(caseIds: string[], evidenceIds: string[]): Review['observations'] {
  const cases = expandCatalog(catalog).filter(c => caseIds.includes(c.id))
  return cases.flatMap(c => c.criteria.map(check => ({ caseId: c.id, criterionId: check.id, side: check.side,
    verdict: 'PASS' as const, score: 4, observation: 'Synthetic passing observation for a routing test, not a visual judgment.',
    confidence: 'high' as const, evidenceIds, findingIds: [] as string[] })))
}
function sceneReview(over: Partial<Review> = {}): Review {
  const frameId = 'route-frame'
  const evidence: Review['evidence'] = [{ id: frameId, caseId: sceneCase.id, path: 'artifacts/test-only/frame.png', sha256: 'b'.repeat(64),
    kind: 'full-frame', region: 'full', parentId: null, inspected: true, subjectVisible: true, width: 1280, height: 720, timestampsMs: [100] }]
  const base: Review = { schemaVersion: 1, id: 'route-review', taskId: null, createdAt: '2026-09-28T12:00:00.000Z',
    catalogSha256: catalogHash, sourceSha256: sourceHash,
    reviewer: { provider: 'fixture', model: 'no-model-was-invoked', canInspectImages: true },
    caseIds: [sceneCase.id], evidence, observations: [] }
  base.observations = passObservations(base.caseIds, [frameId])
  return { ...base, ...over }
}
function heroReview(over: Partial<Review> = {}): Review {
  const frame = { id: 'route-frame', caseId: heroCase.id, path: 'artifacts/test-only/frame.png', sha256: 'b'.repeat(64),
    kind: 'full-frame' as const, region: 'full' as const, parentId: null, inspected: true, subjectVisible: true,
    width: 1280, height: 720, timestampsMs: [100] }
  const evidence: Review['evidence'] = [frame,
    { ...frame, id: 'route-face', path: 'artifacts/test-only/face.png', kind: 'crop', region: 'face', parentId: frame.id },
    { ...frame, id: 'route-body', path: 'artifacts/test-only/body.png', kind: 'crop', region: 'body', parentId: frame.id }]
  const base: Review = { schemaVersion: 1, id: 'route-hero-review', taskId: null, createdAt: '2026-09-28T12:00:00.000Z',
    catalogSha256: catalogHash, sourceSha256: sourceHash,
    reviewer: { provider: 'fixture', model: 'no-model-was-invoked', canInspectImages: true },
    caseIds: [heroCase.id], evidence, observations: [] }
  base.observations = passObservations(base.caseIds, evidence.map(e => e.id))
  return { ...base, ...over }
}

describe('queue and attempt parsing', () => {
  it('parses task IDs and statuses in order', () => {
    expect(parseQueue(queueMd([['ART-1', 'DONE'], ['LOOP-UI-3', 'IN_PROGRESS'], ['DIFF-1', 'BLOCKED'], ['ART-99', 'TODO']]))).toEqual([
      { id: 'ART-1', status: 'DONE' }, { id: 'LOOP-UI-3', status: 'IN_PROGRESS' }, { id: 'DIFF-1', status: 'BLOCKED' }, { id: 'ART-99', status: 'TODO' },
    ])
  })
  it('fails closed on a missing status or duplicate IDs', () => {
    expect(() => parseQueue('### ART-1 - No status\n')).toThrow('has no "- Status: ..." line')
    expect(() => parseQueue(queueMd([['ART-1', 'DONE'], ['ART-1', 'TODO']]))).toThrow('Duplicate task IDs')
  })
  it('counts consecutive newest-first repair attempts', () => {
    const md = progressMd(['LOOP-UI-3 (attempt 3)', 'LOOP-UI-3 (attempt 2)', 'LOOP-UI-3 (attempt 1)'])
    expect(repairAttempts(md, 'LOOP-UI-3')).toBe(3)
    expect(repairAttempts(md, 'ART-99')).toBe(0)
  })
  it('skips producer, planning and review entries but stops at another task', () => {
    const md = progressMd(['PRODUCER PASS (quiet hour)', 'LOOP-UI-3 (attempt 2)', 'REVIEW LOOP-UI-3',
      'LOOP-VISUAL-PLAN (planning attempt 1)', 'LOOP-UI-3 (attempt 1)', 'ART-20 (attempt 1)', 'LOOP-UI-3 (attempt 0)'])
    expect(repairAttempts(md, 'LOOP-UI-3')).toBe(2)
  })
  it('does not count attempts from before an owner re-queue', () => {
    const md = progressMd(['LOOP-UI-4 (attempt 4)', 'OWNER REQUEUE', 'LOOP-UI-4 (attempt 3)', 'LOOP-UI-4 (attempt 2)', 'LOOP-UI-4 (attempt 1)'])
      .replace('### 2026-09-28 12:00 - OWNER REQUEUE\n', '### 2026-09-28 12:00 - OWNER REQUEUE\n\n- Status before: LOOP-UI-4 BLOCKED.\n- Work completed: owner reset LOOP-UI-4 to TODO and re-armed attempts.\n')
    expect(repairAttempts(md, 'LOOP-UI-4')).toBe(1)
  })
})

describe('routing priority', () => {
  it('routes pending review first with its slice and run', () => {
    const state = stateFixture({ pendingReview: [
      { taskId: 'ART-1', captureRun: 'run-a', caseIds: [sceneCase.id], submittedAt: '2026-09-28T11:00:00.000Z', note: '' },
      { taskId: 'ART-2', captureRun: 'run-b', caseIds: [sceneCase.id], submittedAt: '2026-09-28T11:05:00.000Z', note: '' },
    ] })
    const queue = parseQueue(queueMd([['ART-1', 'IN_PROGRESS'], ['ART-2', 'IN_PROGRESS'], ['ART-3', 'TODO']]))
    const decision = decideRoute(routeInputs({ queue, state }))
    expect(decision).toMatchObject({ phase: 'review', taskId: 'ART-1', slice: [sceneCase.id], captureRun: 'run-a', mustBlock: false })
  })
  it('resumes IN_PROGRESS work with the next attempt number', () => {
    const decision = decideRoute(routeInputs({ progressMd: progressMd(['ART-99 (attempt 1)']) }))
    expect(decision).toMatchObject({ phase: 'consumer', taskId: 'ART-99', attempt: 2, mustBlock: false })
  })
  it('blocks instead of starting a fourth consecutive repair', () => {
    const md = progressMd(['ART-99 (attempt 3)', 'ART-99 (attempt 2)', 'ART-99 (attempt 1)'])
    const decision = decideRoute(routeInputs({ progressMd: md }))
    expect(decision).toMatchObject({ phase: 'consumer', taskId: 'ART-99', mustBlock: true, attempt: 4 })
  })
  it('lets an owner re-queue re-arm supervised attempts', () => {
    const md = progressMd(['ART-99 (attempt 3)', 'ART-99 (attempt 2)', 'ART-99 (attempt 1)'])
    const decision = decideRoute(routeInputs({ queue: parseQueue(queueMd([['ART-99', 'TODO']])), progressMd: md }))
    expect(decision).toMatchObject({ phase: 'consumer', taskId: 'ART-99', mustBlock: false, attempt: 4 })
    expect(decision.reasons.join(' ')).toContain('re-arms')
  })
  it('holds the initial audit until calibration completes', () => {
    const queue = parseQueue(queueMd([['ART-99', 'TODO']]))
    expect(decideRoute(routeInputs({ queue })).phase).toBe('consumer')
    const calibrated = stateFixture({ rollout: { contracts: 'complete', capture: 'complete', routing: 'complete', calibration: 'complete' }, calibrationIds: [calibrationFixture.id] })
    const decision = decideRoute(routeInputs({ queue, state: calibrated }))
    expect(decision.phase).toBe('producer-audit')
    expect(decision.slice.length).toBeLessThanOrEqual(10)
  })
  it('finishes in-progress audit slices before new TODO work', () => {
    const state = stateFixture({ audit: { status: 'in-progress', catalogSha256: catalogHash, sourceSha256: sourceHash,
      reportIds: [], cursor: null, completedVisualTasks: 0, lastFullAudit: null } })
    const decision = decideRoute(routeInputs({ queue: parseQueue(queueMd([['ART-99', 'TODO']])), state }))
    expect(decision.phase).toBe('producer-audit')
    expect(decision.slice.length).toBe(10)
  })
  it('degrades to the legacy queue without routing state', () => {
    expect(decideRoute(routeInputs({ state: null, findings: null }))).toMatchObject({ phase: 'consumer', taskId: 'ART-99' })
    const clear = routeInputs({ state: null, findings: null, queue: parseQueue(queueMd([['ART-1', 'DONE']])) })
    expect(decideRoute(clear).phase).toBe('producer')
  })
  it('runs producer signals on a clear queue and reports IDLE only without signals', () => {
    const queue = parseQueue(queueMd([['ART-1', 'DONE']]))
    expect(decideRoute(routeInputs({ queue })).phase).toBe('producer')
    const silent = decideRoute(routeInputs({ queue, signalsConfigured: false }))
    expect(silent.phase).toBe('producer')
    expect(silent.reasons.join(' ')).toContain('report IDLE')
  })
  it('throws instead of routing inconsistent state', () => {
    const state = stateFixture({ pendingReview: [
      { taskId: 'ART-1', captureRun: 'run-a', caseIds: [sceneCase.id], submittedAt: '2026-09-28T11:00:00.000Z', note: '' },
    ] })
    const queue = parseQueue(queueMd([['ART-1', 'DONE']]))
    expect(() => decideRoute(routeInputs({ queue, state }))).toThrow('non-active task ART-1')
  })
})

describe('audit cadence and slices', () => {
  function completeAudit(over: Partial<State['audit']> = {}): State {
    return stateFixture({ rollout: { contracts: 'complete', capture: 'complete', routing: 'complete', calibration: 'complete' }, calibrationIds: [calibrationFixture.id],
      audit: { status: 'complete', catalogSha256: catalogHash, sourceSha256: sourceHash, reportIds: [],
        cursor: null, completedVisualTasks: 0, lastFullAudit: '2026-09-28T10:00:00.000Z', ...over } })
  }
  it('starts a new cycle after three visual tasks even mid-queue', () => {
    const state = completeAudit({ completedVisualTasks: 3 })
    const decision = decideRoute(routeInputs({ queue: parseQueue(queueMd([['ART-99', 'TODO']])), state }))
    expect(decision.phase).toBe('producer-audit')
  })
  it('defers drift re-audits to a queue gap while per-task gates cover the interim', () => {
    const state = completeAudit()
    const queued = parseQueue(queueMd([['ART-99', 'TODO']]))
    const midQueue = decideRoute(routeInputs({ queue: queued, state, sourceSha256: 'c'.repeat(64) }))
    expect(midQueue.phase).toBe('consumer')
    expect(midQueue.reasons.join(' ')).toContain('queue gap')
    const clear = parseQueue(queueMd([['ART-1', 'DONE']]))
    const gap = decideRoute(routeInputs({ queue: clear, state, sourceSha256: 'c'.repeat(64) }))
    expect(gap.phase).toBe('producer-audit')
  })
  it('caps slices at ten cases and skips covered ones', () => {
    const order = expandCatalog(catalog).map(c => c.id)
    expect(nextAuditSlice(catalog, new Set(), null)).toEqual(order.slice(0, 10))
    expect(nextAuditSlice(catalog, new Set(order.slice(0, 10)), null)).toEqual(order.slice(10, 20))
    expect(nextAuditSlice(catalog, new Set(order), null)).toEqual([])
  })
  it('resumes after the cursor and heals gaps instead of skipping them', () => {
    const order = expandCatalog(catalog).map(c => c.id)
    const covered = new Set(order.slice(0, 10))
    expect(nextAuditSlice(catalog, covered, order[9]!)).toEqual(order.slice(10, 20))
    covered.delete(order[3]!)
    expect(nextAuditSlice(catalog, covered, order[9]!)).toEqual([order[3], ...order.slice(10, 19)])
  })
  it('re-slices stale reports instead of trusting old pixels', () => {
    const fresh = sceneReview({ id: 'fresh-slice', caseIds: [sceneCase.id] })
    const stale = sceneReview({ id: 'stale-slice', caseIds: [heroCase.id], sourceSha256: 'd'.repeat(64) })
    const state = stateFixture({ audit: { status: 'in-progress', catalogSha256: catalogHash, sourceSha256: sourceHash,
      reportIds: ['fresh-slice', 'stale-slice'], cursor: null, completedVisualTasks: 0, lastFullAudit: null } })
    const covered = auditCoverage(state, [fresh, stale], { sourceSha256: sourceHash, catalogSha256: catalogHash })
    expect(covered.has(sceneCase.id)).toBe(true)
    expect(covered.has(heroCase.id)).toBe(false)
  })
  it('treats model-resolved owner feedback as owner action, not loop action', () => {
    expect(actionableFindings(emptyFindings)).toEqual([])
    const pending: Findings = { schemaVersion: 1, findings: [pendingFindingFixture()] }
    expect(actionableFindings(pending)).toEqual(['OWNER-1'])
    pending.findings[0]!.status = 'model-resolved'
    pending.findings[0]!.resolution.model = 'Repaired and recorded; owner retest pending.'
    expect(actionableFindings(pending)).toEqual([])
  })
  it('orders actionable findings by explicit priority rank before severity', () => {
    const lower = structuredClone(pendingFindingFixture('OWNER-LOW', 2, 'minor'))
    const higher = structuredClone(pendingFindingFixture('OWNER-HIGH', 1, 'minor'))
    expect(actionableFindings({ schemaVersion: 1, findings: [lower, higher] })).toEqual(['OWNER-HIGH', 'OWNER-LOW'])
  })
})

describe('static outcome validation', () => {
  function doneInputs(report: Review | null) {
    return { queue: parseQueue(queueMd([['ART-99', 'DONE']])), progressMd: progressMd([]),
      state: stateFixture(), findings: emptyFindings, catalog,
      reviews: report ? [{ fileId: report.id, report }] : [] as { fileId: string; report: Review }[] }
  }
  it('rejects DONE with pending review or a rejecting latest review', () => {
    const pending = stateFixture({ pendingReview: [
      { taskId: 'ART-99', captureRun: 'run-a', caseIds: [sceneCase.id], submittedAt: '2026-09-28T11:00:00.000Z', note: '' },
    ] })
    const awaiting = doneInputs(null)
    awaiting.state = pending
    const awaitingErrors = staticErrors(awaiting)
    expect(awaitingErrors).toContain('Completed task still awaits review: ART-99')
    expect(awaitingErrors).toContain('Pending review for non-active task ART-99 (DONE)')
    const failed = sceneReview({ taskId: 'ART-99' })
    failed.observations[0] = { ...failed.observations[0]!, verdict: 'FAIL', score: 2, findingIds: ['F-1'] }
    expect(staticErrors(doneInputs(failed))).toContain('Latest review does not accept completed task: ART-99')
  })
  it('accepts DONE backed by an accepted review, or with no review history', () => {
    expect(staticErrors(doneInputs(sceneReview({ taskId: 'ART-99' })))).toEqual([])
    expect(staticErrors(doneInputs(null))).toEqual([])
  })
  it('rejects reviews without image capability or joint observations', () => {
    const blind = heroReview({ reviewer: { provider: 'fixture', model: 'text-only', canInspectImages: false } })
    const blindErrors = staticErrors(doneInputs(blind))
    expect(blindErrors.some(e => e.includes('no image inspection capability'))).toBe(true)
    const partial = heroReview()
    partial.taskId = 'ART-99'
    partial.observations = partial.observations.filter(o => !(o.criterionId === 'forearm-hand' && o.side === 'far'))
    const errors = staticErrors(doneInputs(partial))
    expect(errors.some(e => e.includes('Missing observation:') && e.includes('forearm-hand:far'))).toBe(true)
    expect(errors).toContain('Latest review does not accept completed task: ART-99')
  })
  it('rejects oversized slices, filename mismatches and unknown tasks', () => {
    const bigIds = Array.from({ length: 11 }, (_unused, i) => sceneCase.id + '#' + i)
    const big = sceneReview({ caseIds: bigIds })
    expect(staticErrors(doneInputs(big))).toContain('Review slice exceeds ten cases: route-review')
    const renamed = sceneReview()
    const renamedInputs = doneInputs(null)
    renamedInputs.reviews = [{ fileId: 'other-name', report: renamed }]
    expect(staticErrors(renamedInputs)).toContain('Review filename does not match report ID: other-name')
    const ghost = doneInputs(sceneReview({ taskId: 'ART-404' }))
    expect(staticErrors(ghost)).toContain('Review for unknown task: route-review')
  })
  it('catches a fourth repair attempt but allows the third', () => {
    const queue = parseQueue(queueMd([['ART-99', 'IN_PROGRESS']]))
    const third = progressMd(['ART-99 (attempt 3)', 'ART-99 (attempt 2)', 'ART-99 (attempt 1)'])
    const fourth = progressMd(['ART-99 (attempt 4)', 'ART-99 (attempt 3)', 'ART-99 (attempt 2)', 'ART-99 (attempt 1)'])
    const base = { queue, state: stateFixture(), findings: emptyFindings, catalog, reviews: [] as { fileId: string; report: Review }[] }
    expect(staticErrors({ ...base, progressMd: third })).toEqual([])
    expect(staticErrors({ ...base, progressMd: fourth })).toContain('Task ART-99 was attempted a fourth time; mark it BLOCKED')
  })
})

describe('IDLE validation', () => {
  type ValidateArgs = Parameters<typeof validateIteration>[0]
  function idleInputs(over: Partial<ValidateArgs> = {}): ValidateArgs {
    return { root: repository, queue: parseQueue(queueMd([['ART-1', 'DONE'], ['ART-2', 'BLOCKED']])), progressMd: progressMd([]),
      state: stateFixture(), findings: emptyFindings, catalog, reviews: [],
      sourceSha256: sourceHash, catalogSha256: catalogHash, phase: 'producer', result: 'IDLE',
      calibrations: [calibrationFixture], calibrationContexts: new Map([[calibrationFixture.id, calibrationContext]]), ...over }
  }
  it('accepts IDLE only with no pending work, audit or actionable findings', () => {
    expect(validateIteration(idleInputs())).toEqual([])
  })
  it('rejects IDLE with unfinished tasks or pending review', () => {
    const todo = idleInputs({ queue: parseQueue(queueMd([['ART-99', 'TODO']])) })
    expect(validateIteration(todo).some(e => e.startsWith('IDLE with unfinished tasks'))).toBe(true)
    const pending = stateFixture({ pendingReview: [
      { taskId: 'ART-1', captureRun: 'run-a', caseIds: [sceneCase.id], submittedAt: '2026-09-28T11:00:00.000Z', note: '' },
    ] })
    const active = parseQueue(queueMd([['ART-1', 'IN_PROGRESS']]))
    const errors = validateIteration(idleInputs({ queue: active, state: pending }))
    expect(errors.some(e => e.startsWith('IDLE with tasks awaiting review'))).toBe(true)
  })
  it('rejects IDLE while an audit is pending or findings await triage', () => {
    const progress = stateFixture({ audit: { status: 'in-progress', catalogSha256: catalogHash, sourceSha256: sourceHash,
      reportIds: [], cursor: null, completedVisualTasks: 0, lastFullAudit: null } })
    const sliced = validateIteration(idleInputs({ state: progress }))
    expect(sliced.some(e => e.startsWith('IDLE with audit slices pending'))).toBe(true)
    const calibrated = stateFixture({ rollout: { contracts: 'complete', capture: 'complete', routing: 'complete', calibration: 'complete' }, calibrationIds: [calibrationFixture.id] })
    const due = validateIteration(idleInputs({ state: calibrated }))
    expect(due.some(e => e.startsWith('IDLE while an audit is due'))).toBe(true)
    const real: Findings = JSON.parse(readFileSync(resolve(repository, 'quality/ui/findings.json'), 'utf8'))
    const triage = validateIteration(idleInputs({ findings: real }))
    expect(triage.some(e => e.startsWith('IDLE with actionable findings'))).toBe(true)
  })
})

describe('submission and file-backed validation', () => {
  function runFixture(status: 'captured' | 'failed' = 'captured') {
    const root = resolve(repository, 'artifacts/routing-tests', randomUUID())
    mkdirSync(root, { recursive: true })
    const write = (path: string, text = 'fixture source') => {
      const absolute = safePath(root, path)
      mkdirSync(dirname(absolute), { recursive: true }); writeFileSync(absolute, text)
    }
    for (const path of ['src/actor.ts', 'public/test.svg', 'quality/ui/capture/test.ts', 'quality/ui/types.ts', 'quality/ui/contracts.ts',
      'quality/ui/schemas/test.json', 'index.html', 'package.json', 'package-lock.json', 'vite.config.ts', 'tsconfig.json',
      'playwright.config.ts', 'playwright.prodbuild.config.ts', 'vision/output.ts', 'vision/reporter.ts', 'vision/results.ts']) write(path)
    write('quality/ui/catalog.json', catalogText)
    const device = catalog.devices.find(d => d.id === sceneCase.deviceId)!
    const config = { scope: 'task' as const, mode: 'dev' as const, caseIds: [sceneCase.id], seed: 42, recipeVersion: 1 as const }
    const manifest: CaptureManifest = { schemaVersion: 1, runId: 'test-' + randomUUID(), createdAt: new Date().toISOString(), status: 'complete',
      source: fingerprint(root), catalogSha256: catalogHash, configSha256: jsonHash(config), config, browserVersion: 'synthetic-test',
      devices: catalog.devices.map(d => ({ ...d, deviceScaleFactor: 1, emulated: d.touch })), commands: [{ name: 'fixture', exitCode: 0 }], results: [], artifacts: [], errors: [] }
    const writer = new EvidenceWriter(root, manifest)
    const frameState: FrameState = { scene: 'title', activeScenes: ['title'], renderer: 'webgl', selection: null, stage: null, seed: null,
      tick: 1, timeMs: 100, autopilot: true, effectsEnabled: false, canvas: { x: 0, y: 0, width: device.width, height: device.height },
      particles: 0, cameraShake: false, actors: [] }
    const png = new PNG({ width: device.width, height: device.height })
    for (let p = 0; p < png.data.length; p += 4) { png.data[p] = p % 251; png.data[p + 1] = (p / 4) % 199; png.data[p + 2] = 170; png.data[p + 3] = 255 }
    const artifacts = writer.frame(PNG.sync.write(png), frameState, sceneCase)
    manifest.results.push({ caseId: sceneCase.id, status, purpose: 'screen', reason: status === 'captured' ? null : 'Browser crashed',
      artifactIds: status === 'captured' ? artifacts.map(a => a.id) : [], setup: ['Synthetic routing fixture'], limitations: [] })
    mkdirSync(dirname(safePath(root, 'artifacts/ui-review/' + manifest.runId + '/manifest.json')), { recursive: true })
    writeFileSync(safePath(root, 'artifacts/ui-review/' + manifest.runId + '/manifest.json'), JSON.stringify(manifest))
    return { root, manifest }
  }
  function liveReview(manifest: CaptureManifest, over: Partial<Review> = {}): Review {
    const full = manifest.artifacts.find(a => a.kind === 'full-frame')!
    const evidence: Review['evidence'] = [{ id: full.id, caseId: sceneCase.id, path: full.path, sha256: full.sha256,
      kind: 'full-frame', region: 'full', parentId: null, inspected: true, subjectVisible: true,
      width: full.width, height: full.height, timestampsMs: [100] }]
    const base: Review = { schemaVersion: 1, id: 'live-review', taskId: 'ART-99', createdAt: '2026-09-28T12:00:00.000Z',
      catalogSha256: manifest.catalogSha256, sourceSha256: manifest.source.sha256,
      reviewer: { provider: 'fixture', model: 'no-model-was-invoked', canInspectImages: true },
      caseIds: [sceneCase.id], evidence, observations: [] }
    base.observations = passObservations(base.caseIds, [full.id])
    return { ...base, ...over, evidence: over.evidence ?? evidence }
  }
  it('accepts a submission only for an active task with a complete covering run', () => {
    const { root, manifest } = runFixture()
    const state = stateFixture()
    const queue = parseQueue(queueMd([['ART-99', 'IN_PROGRESS']]))
    const args = { root, state, queue, catalog, taskId: 'ART-99', run: manifest.runId }
    expect(submitErrors({ ...args, cases: [sceneCase.id] })).toEqual([])
    expect(submitErrors({ ...args, taskId: 'ART-404', cases: [sceneCase.id] })).toContain('Unknown task: ART-404')
    const todo = parseQueue(queueMd([['ART-99', 'TODO']]))
    expect(submitErrors({ ...args, queue: todo, cases: [sceneCase.id] }).some(e => e.startsWith('Only IN_PROGRESS tasks'))).toBe(true)
    const missing = submitErrors({ ...args, cases: [sceneCase.id, heroCase.id] })
    expect(missing.some(e => e.startsWith('Case not captured in run'))).toBe(true)
    const eleven = Array.from({ length: 11 }, () => sceneCase.id)
    expect(submitErrors({ ...args, cases: eleven })).toContain('Review slices hold at most ten cases; split the submission')
  }, 15_000)
  it('rejects submissions resting on failed or missing runs', () => {
    const { root, manifest } = runFixture('failed')
    const state = stateFixture()
    const queue = parseQueue(queueMd([['ART-99', 'IN_PROGRESS']]))
    const args = { root, state, queue, catalog, taskId: 'ART-99', cases: [sceneCase.id] }
    expect(submitErrors({ ...args, run: manifest.runId }).some(e => e.startsWith('Capture run incomplete'))).toBe(true)
    expect(submitErrors({ ...args, run: 'no-such-run' }).some(e => e.startsWith('Cannot read capture run'))).toBe(true)
  })
  it('validates live claims against evidence bytes and run provenance', () => {
    const { root, manifest } = runFixture()
    const report = liveReview(manifest)
    const base = { root, queue: parseQueue(queueMd([['ART-99', 'DONE']])), progressMd: progressMd([]),
      state: stateFixture(), findings: emptyFindings, catalog, reviews: [{ fileId: report.id, report }],
      sourceSha256: manifest.source.sha256, catalogSha256: catalogHash, phase: 'consumer' as const, result: 'COMPLETED' as const }
    expect(validateIteration(base)).toEqual([])
    const pixels = PNG.sync.read(readFileSync(safePath(root, report.evidence[0]!.path)))
    pixels.data[0] = (pixels.data[0]! + 1) % 256
    writeFileSync(safePath(root, report.evidence[0]!.path), PNG.sync.write(pixels))
    expect(validateIteration(base).some(e => e.startsWith('Review evidence bytes changed'))).toBe(true)
    const moved = liveReview(manifest, { id: 'moved-review', sourceSha256: 'e'.repeat(64) })
    const movedErrors = validateIteration({ ...base, reviews: [{ fileId: moved.id, report: moved }] })
    expect(movedErrors.some(e => e.startsWith('Review evidence bytes changed') || e.startsWith('Review provenance mismatch'))).toBe(true)
    const goneEvidence: Review['evidence'] = [{ ...report.evidence[0]!, id: 'gone-frame', path: 'artifacts/ui-review/' + manifest.runId + '/deleted.png' }]
    const gone = liveReview(manifest, { id: 'gone-review', evidence: goneEvidence })
    gone.observations = passObservations(gone.caseIds, ['gone-frame'])
    expect(validateIteration({ ...base, reviews: [{ fileId: gone.id, report: gone }] }).some(e => e.startsWith('Review evidence missing'))).toBe(true)
  })
  it('rejects pending submissions whose runs went stale or never covered the slice', () => {
    const { root, manifest } = runFixture()
    const pending = stateFixture({ pendingReview: [
      { taskId: 'ART-99', captureRun: manifest.runId, caseIds: [sceneCase.id], submittedAt: '2026-09-28T11:00:00.000Z', note: '' },
    ] })
    const base = { root, queue: parseQueue(queueMd([['ART-99', 'IN_PROGRESS']])), progressMd: progressMd([]),
      state: pending, findings: emptyFindings, catalog, reviews: [] as { fileId: string; report: Review }[],
      sourceSha256: manifest.source.sha256, catalogSha256: catalogHash, phase: 'review' as const, result: 'IN_PROGRESS' as const }
    expect(validateIteration(base)).toEqual([])
    const uncovered = stateFixture({ pendingReview: [
      { taskId: 'ART-99', captureRun: manifest.runId, caseIds: [heroCase.id], submittedAt: '2026-09-28T11:00:00.000Z', note: '' },
    ] })
    expect(validateIteration({ ...base, state: uncovered }).some(e => e.startsWith('Pending case not captured'))).toBe(true)
    writeFileSync(safePath(root, 'src/actor.ts'), 'changed after capture')
    expect(validateIteration(base).some(e => e.startsWith('Pending capture run incomplete'))).toBe(true)
  })
})
