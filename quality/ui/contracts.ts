import { readFileSync } from 'node:fs'
import Ajv from 'ajv'
import type { Calibration, CalibrationAssessment, CalibrationContext, Catalog, Findings, Inventory, Review, ReviewAssessment, ReviewCase, ReviewContext, State } from './types'

const ajv = new Ajv({ allErrors: true, strict: true })
const schemaNames = ['catalog', 'review', 'findings', 'state', 'calibration'] as const
export type DocumentKind = typeof schemaNames[number]
const validators = Object.fromEntries(schemaNames.map(name => [name,
  ajv.compile(JSON.parse(readFileSync(new URL(`./schemas/${name}.schema.json`, import.meta.url), 'utf8'))),
]))

/** Structural validation only. Never coerce values, drop fields or manufacture defaults. */
export function schemaErrors(kind: DocumentKind, value: unknown): string[] {
  const validate = validators[kind]!
  if (validate(value)) return []
  return (validate.errors ?? []).map(error => `${kind}${error.instancePath}: ${error.message}`)
}

const humanGroups = ['heroes', 'troops', 'bosses'] as const
const jointCriteria = ['torso-shoulder', 'shoulder-upperarm', 'upperarm-forearm', 'forearm-hand',
  'hand-weapon', 'hip-thigh', 'thigh-shin', 'ankle-foot']
const humanCriteria = ['face-human', 'identity', 'proportions', 'head-neck', ...jointCriteria,
  'ground-contact', 'depth-layering', 'weapon-shape', 'silhouette']
// Acceptance floors are intentionally independent of editable recipe selectors.
const motionStates = {
  heroes: ['idle', 'walk', 'attack', 'jump', 'jumpattack', 'special', 'grab', 'hitstun', 'knockdown', 'getup', 'dying', 'dead'],
  troops: ['idle', 'walk', 'attack', 'grabbed', 'thrown', 'fleeing', 'hitstun', 'knockdown', 'getup', 'dying', 'dead'],
  bosses: ['idle', 'walk', 'attack', 'hitstun', 'dying', 'dead'],
}

function duplicates<T>(values: T[], label: string): string[] {
  return values.length === new Set(values).size ? [] : [`Duplicate ${label}`]
}
function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every(value => b.includes(value))
}
function statesFor(catalog: Catalog, states: string[]): string[] {
  return states.flatMap(state => state === '$poses' ? catalog.inventory.poses
    : state === '$entityStates' ? catalog.inventory.entityStates : [state])
}

/** Explicit denominator; stable IDs do not depend on array ordering or generated counters. */
export function expandCatalog(catalog: Catalog): ReviewCase[] {
  return catalog.rules.flatMap(rule => catalog.inventory[rule.group].flatMap(subject =>
    statesFor(catalog, rule.states).flatMap(state => rule.facings.flatMap(facing =>
      rule.deviceIds.flatMap(deviceId => rule.renderers.map(renderer => ({
        id: [rule.id, subject, state, facing, deviceId, renderer].join('/'),
        subject, group: rule.group, state, facing, deviceId, renderer, mode: rule.mode,
        criteria: rule.criteria.flatMap(id =>
          (catalog.criteria.find(c => c.id === id)?.sides ?? []).map(side => ({ id, side }))),
      })))))))
}

/** Compare against independently discovered registries, not a second hand-maintained cast list. */
export function inventoryErrors(catalog: Catalog, actual: Inventory): string[] {
  return (Object.keys(actual) as (keyof Inventory)[]).flatMap(key =>
    sameSet(catalog.inventory[key], actual[key]) ? [] : [`Inventory drift: ${key}`])
}

export function catalogErrors(value: unknown): string[] {
  const errors = schemaErrors('catalog', value)
  if (errors.length) return errors
  const catalog = value as Catalog
  for (const key of ['devices', 'references', 'criteria', 'rules'] as const) {
    errors.push(...duplicates(catalog[key].map(item => item.id), key))
  }
  const actors = humanGroups.flatMap(group => catalog.inventory[group])
  errors.push(...duplicates(actors, 'cast members'))
  for (const ref of catalog.references) {
    if (ref.path.includes('..') || /^(?:[A-Za-z]:|\/|https?:)/.test(ref.path)) errors.push(`Reference must be repository-relative: ${ref.id}`)
  }
  for (const criterion of catalog.criteria) {
    for (const id of criterion.referenceIds) {
      if (!catalog.references.some(ref => ref.id === id)) errors.push(`Unknown standard reference: ${id}`)
    }
  }
  for (const rule of catalog.rules) {
    for (const id of rule.criteria) if (!catalog.criteria.some(c => c.id === id)) errors.push(`Unknown criterion: ${id}`)
    for (const id of rule.deviceIds) if (!catalog.devices.some(d => d.id === id)) errors.push(`Unknown device: ${id}`)
    for (const state of rule.states) if (state.startsWith('$') && !['$poses', '$entityStates'].includes(state)) errors.push(`Unknown state selector: ${state}`)
  }
  for (const id of humanCriteria) {
    const criterion = catalog.criteria.find(c => c.id === id)
    const sides = jointCriteria.includes(id) ? ['near', 'far'] : ['whole']
    if (!criterion || !sameSet(criterion.sides, sides)) errors.push(`Required criterion/sides missing: ${id}`)
  }
  for (const [id, touch] of [['desktop', false], ['desktop-small', false], ['phone', true], ['phone-landscape', true]] as const) {
    if (!catalog.devices.some(d => d.id === id && d.touch === touch)) errors.push(`Required device missing: ${id}`)
  }
  if (errors.length) return errors
  const cases = expandCatalog(catalog)
  errors.push(...duplicates(cases.map(c => c.id), 'case IDs'))
  const has = (subject: string, state: string, facing: string, deviceId: string, renderer: string, mode: string, criteria: string[]) =>
    cases.some(c => c.subject === subject && c.state === state && c.facing === facing && c.deviceId === deviceId
      && c.renderer === renderer && c.mode === mode && criteria.every(id => c.criteria.some(check => check.id === id)))
  const requireCase = (subject: string, state: string, facing: string, device: string, renderer: string, mode: string, criteria: string[]) => {
    if (!has(subject, state, facing, device, renderer, mode, criteria)) errors.push(`Missing coverage: ${subject}/${state}/${facing}/${device}/${renderer}/${mode}`)
  }
  for (const actor of actors) for (const facing of ['left', 'right']) {
    for (const pose of catalog.inventory.poses) requireCase(actor, pose, facing, 'desktop', 'webgl', 'gameplay-frame', humanCriteria)
    for (const pose of ['idle', 'attack']) {
      for (const device of ['phone', 'phone-landscape']) requireCase(actor, pose, facing, device, 'webgl', 'gameplay-frame', humanCriteria)
      for (const renderer of ['webgl', 'canvas']) requireCase(actor, pose, facing, 'desktop-small', renderer, 'gameplay-frame', humanCriteria)
    }
  }
  for (const group of humanGroups) for (const actor of catalog.inventory[group]) for (const state of motionStates[group]) {
    for (const facing of ['left', 'right']) for (const device of ['desktop', 'phone']) {
      requireCase(actor, state, facing, device, 'webgl', 'gameplay-motion', ['face-human', 'head-neck', 'ground-contact', 'depth-layering', 'motion', 'interaction', ...jointCriteria])
    }
  }
  for (const state of catalog.inventory.entityStates) {
    if (!cases.some(c => c.state === state && c.mode === 'gameplay-motion')) errors.push(`Missing gameplay state: ${state}`)
  }
  for (const scene of catalog.inventory.scenes) for (const device of catalog.devices) {
    requireCase(scene, 'entry', 'na', device.id, 'webgl', 'screen', ['hierarchy', 'readability', 'feedback'])
  }
  for (const stage of catalog.inventory.stages) for (const state of ['opening', 'crowded-combat', 'boss', 'exit']) {
    for (const device of ['desktop', 'phone', 'phone-landscape']) requireCase(stage, state, 'na', device, 'webgl', 'gameplay-motion', ['environment', 'interaction'])
  }
  for (const hero of catalog.inventory.heroes) for (const state of ['focused', 'unfocused', 'confirmed', 'portrait-fallback']) {
    for (const device of catalog.devices) requireCase(hero, state, 'na', device.id, 'webgl', 'screen', ['face-human', 'identity', 'hierarchy', 'readability', 'feedback'])
  }
  for (const stage of catalog.inventory.stages) for (const state of ['coop-join', 'low-health', 'continue-retry', 'result-transition']) {
    for (const device of ['desktop', 'phone']) requireCase(stage, state, 'na', device, 'webgl', 'gameplay-motion', ['hierarchy', 'readability', 'feedback', 'interaction'])
  }
  for (const prop of catalog.inventory.props) for (const state of ['visible', 'interaction']) {
    for (const facing of ['left', 'right']) for (const device of ['desktop', 'phone']) requireCase(prop, state, facing, device, 'webgl', 'gameplay-motion', ['object-form', 'interaction'])
  }
  for (const mount of catalog.inventory.mounts) for (const state of ['idle', 'walk', 'attack', 'jump', 'hurt', 'down']) {
    for (const facing of ['left', 'right']) for (const device of ['desktop', 'phone']) requireCase(mount, state, facing, device, 'webgl', 'gameplay-motion', ['object-form', 'ground-contact', 'motion', 'interaction'])
  }
  for (const control of catalog.inventory.controls) for (const state of ['keyboard', 'gamepad', 'touch']) {
    for (const device of ['desktop', 'phone']) requireCase(control, state, 'na', device, 'webgl', 'gameplay-motion', ['readability', 'feedback', 'interaction', 'touch-access'])
  }
  return errors
}

export function findingErrors(value: unknown, catalog: Catalog): string[] {
  const errors = schemaErrors('findings', value)
  if (errors.length) return errors
  const { findings } = value as Findings
  errors.push(...duplicates(findings.map(f => f.id), 'findings'))
  const ranked = findings.map(f => f.priorityRank).filter((rank): rank is number => rank !== null)
  errors.push(...duplicates(ranked, 'finding priority ranks'))
  const byId = new Map(findings.map(f => [f.id, f]))
  const cases = new Map(expandCatalog(catalog).map(c => [c.id, c]))
  for (const finding of findings) {
    for (const id of finding.scope.criteria) if (!catalog.criteria.some(c => c.id === id)) errors.push(`Unknown finding criterion: ${id}`)
    for (const id of finding.scope.caseIds) if (!cases.has(id)) errors.push(`Unknown finding case: ${id}`)
    if (finding.source === 'reviewer' && finding.scope.caseIds.length === 0) errors.push(`Reviewer finding needs concrete cases: ${finding.id}`)
    for (const id of finding.reproduction.deviceIds) if (!catalog.devices.some(d => d.id === id)) errors.push(`Unknown finding device: ${id}`)
    if (finding.rootCause.status === 'confirmed' && (!finding.rootCause.codeLocations.length || finding.rootCause.confidence !== 'high')) {
      errors.push(`Confirmed cause needs a source location and high confidence: ${finding.id}`)
    }
    if (finding.rootCause.status === 'uninvestigated' && finding.rootCause.confidence !== 'low') errors.push(`Uninvestigated cause must keep low confidence: ${finding.id}`)
    if (finding.disposition.status === 'duplicate') {
      const original = finding.disposition.duplicateOf ? byId.get(finding.disposition.duplicateOf) : undefined
      if (!original || original.id === finding.id) errors.push(`Duplicate disposition needs another finding: ${finding.id}`)
    } else if (finding.disposition.duplicateOf !== null) {
      errors.push(`Only duplicate dispositions can link duplicateOf: ${finding.id}`)
    }
    if (['accepted', 'needs-investigation'].includes(finding.disposition.status) && finding.priorityRank === null) {
      errors.push(`Actionable finding needs a priority rank: ${finding.id}`)
    }
    if (finding.status === 'owner-accepted' && (finding.resolution.owner !== 'accepted' || !finding.resolution.ownerEvidence)) errors.push(`Missing owner acceptance: ${finding.id}`)
    if (finding.resolution.owner === 'accepted' && (finding.status !== 'owner-accepted' || !finding.resolution.ownerEvidence)) errors.push(`Inconsistent owner acceptance: ${finding.id}`)
    if (finding.status === 'model-resolved' && !finding.resolution.model) errors.push(`Missing model resolution: ${finding.id}`)
    if (finding.source === 'reviewer' && !finding.evidenceIds.length) errors.push(`Reviewer finding needs evidence: ${finding.id}`)
  }
  return errors
}

const calibrationDomainCriteria: Record<Calibration['cases'][number]['domain'], string[]> = {
  face: ['face-human', 'identity'],
  joint: jointCriteria,
  motion: ['motion', 'interaction'],
  weapon: ['weapon-shape', 'silhouette'],
}

/** Validate real-model calibration records. Fixtures can never satisfy these declarations. */
export function calibrationErrors(value: unknown, catalog: Catalog, context: CalibrationContext): string[] {
  const errors = schemaErrors('calibration', value)
  if (errors.length) return errors
  const calibration = value as Calibration
  errors.push(...catalogErrors(catalog))
  if (errors.length) return errors
  if (calibration.catalogSha256 !== context.catalogSha256) errors.push('Stale calibration catalog fingerprint')
  if (calibration.sourceSha256 !== context.sourceSha256) errors.push('Stale calibration source fingerprint')
  if (!calibration.reviewer.canInspectImages) errors.push('Calibration reviewer cannot inspect images')
  if (/\b(?:fixture|stub|synthetic|no-model)\b/i.test(`${calibration.reviewer.provider} ${calibration.reviewer.model}`)) {
    errors.push('Calibration reviewer must be a real model, not a fixture or stub')
  }
  const declarations = calibration.declarations
  if (!declarations.realModelJudgment || !declarations.imageCapable || !declarations.fixtureFree
    || !declarations.noModelSubstitution || !declarations.evidenceIndependentlyVerified || declarations.syntheticEvidenceUsed) {
    errors.push('Calibration requires real, image-capable, fixture-free model judgment with independently verified evidence')
  }
  errors.push(...duplicates(calibration.evidence.map(e => e.id), 'calibration evidence IDs'))
  errors.push(...duplicates(calibration.cases.map(c => c.id), 'calibration case IDs'))
  const evidence = new Map(calibration.evidence.map(e => [e.id, e]))
  for (const item of calibration.evidence) {
    if (item.path.split('/').some(part => !part || part === '.' || part === '..')) errors.push(`Unsafe calibration evidence path: ${item.id}`)
    if (context.verifiedEvidence.get(item.id) !== item.sha256) errors.push(`Unverified calibration evidence bytes: ${item.id}`)
    if (!item.inspected || !item.subjectVisible) errors.push(`Calibration evidence was not inspected and visible: ${item.id}`)
    if (item.kind === 'motion' && (item.region !== 'motion' || item.timestampsMs.length < 3
      || item.timestampsMs.some((t, i) => i > 0 && t <= item.timestampsMs[i - 1]!))) errors.push(`Motion calibration needs ordered timestamps: ${item.id}`)
    if (item.kind === 'image' && item.timestampsMs.length !== 1) errors.push(`Image calibration needs one timestamp: ${item.id}`)
  }
  const criteria = new Map(catalog.criteria.map(c => [c.id, c]))
  for (const item of calibration.cases) {
    const criterion = criteria.get(item.criterionId)
    if (!criterion) { errors.push(`Unknown calibration criterion: ${item.criterionId}`); continue }
    if (!criterion.sides.includes(item.side)) errors.push(`Invalid calibration side: ${item.id}`)
    if (!calibrationDomainCriteria[item.domain].includes(item.criterionId)) errors.push(`Criterion does not belong to ${item.domain}: ${item.id}`)
    const items = item.evidenceIds.map(id => evidence.get(id))
    if (items.some(e => !e)) errors.push(`Unknown calibration evidence: ${item.id}`)
    if (item.observations.length < 2 || item.observations.some(o => o.text.trim().length < 40)) errors.push(`Calibration needs detailed localized observations: ${item.id}`)
    if (item.expectedVerdict !== item.observedVerdict) errors.push(`Calibration expectation mismatch: ${item.id}`)
    if (item.role === 'known-failure') {
      if (item.expectedVerdict !== 'FAIL' || item.observedVerdict !== 'FAIL' || item.score === null || item.score > 3) errors.push(`Known failure must be observed as a low-score failure: ${item.id}`)
      if (!item.findingIds.length) errors.push(`Known failure needs a linked finding: ${item.id}`)
    } else if (item.role === 'positive-control') {
      if (item.expectedVerdict !== 'PASS' || item.observedVerdict !== 'PASS' || item.score === null || item.score < 4) errors.push(`Positive control must pass at score 4-5: ${item.id}`)
      if (item.findingIds.length) errors.push(`Positive control cannot carry a finding: ${item.id}`)
    } else if (item.role === 'unresolved') {
      if (item.expectedVerdict !== 'UNRESOLVED' || item.observedVerdict !== 'UNRESOLVED' || item.score !== null || !item.unresolvedObservations.length) {
        errors.push(`Unresolved calibration must remain unscored and explicit: ${item.id}`)
      }
    } else if (item.expectedVerdict === 'UNRESOLVED' || item.observedVerdict === 'UNRESOLVED' || item.score === null) {
      errors.push(`Additional calibration must be judged: ${item.id}`)
    }
  }
  return [...new Set(errors)]
}

/** A calibration is complete only when known failures and passing controls cover every required domain. */
export function assessCalibration(value: unknown, catalog: Catalog, context: CalibrationContext): CalibrationAssessment {
  const errors = calibrationErrors(value, catalog, context)
  const result: CalibrationAssessment = { valid: errors.length === 0, complete: false, errors }
  if (!result.valid) return result
  const calibration = value as Calibration
  const unresolvedDomains = new Set(calibration.cases.filter(c => c.role === 'unresolved').map(c => c.domain))
  if (!calibration.cases.some(c => c.role === 'known-failure')) errors.push('Calibration lacks a known failure')
  if (!calibration.cases.some(c => c.role === 'positive-control')) errors.push('Calibration lacks a positive control')
  for (const domain of ['face', 'joint', 'motion'] as const) {
    if (!unresolvedDomains.has(domain) && !calibration.cases.some(c => c.domain === domain && c.role === 'known-failure')) {
      errors.push(`Calibration lacks a known ${domain} failure`)
    }
    if (!unresolvedDomains.has(domain) && !calibration.cases.some(c => c.domain === domain && c.role === 'positive-control')) {
      errors.push(`Calibration lacks a passing ${domain} control`)
    }
  }
  result.valid = errors.length === 0
  result.complete = result.valid && unresolvedDomains.size === 0
    && ['face', 'joint', 'motion'].every(domain =>
      calibration.cases.some(c => c.domain === domain && c.role === 'known-failure')
      && calibration.cases.some(c => c.domain === domain && c.role === 'positive-control'))
  return result
}

/**
 * Assess a bounded slice. A valid partial/failed review is not accepted.
 * verifiedEvidence MUST come from independently hash-checked captures. This
 * function cannot prove that pixels were seen or that a model's opinion is true.
 */
export function assessReview(value: unknown, catalog: Catalog, findings: Findings, context: ReviewContext): ReviewAssessment {
  const errors = schemaErrors('review', value)
  const result: ReviewAssessment = { valid: false, accepted: false, errors, expected: 0, inspected: 0, passed: 0, failed: 0, unresolved: 0 }
  if (errors.length) return result
  errors.push(...catalogErrors(catalog), ...findingErrors(findings, catalog))
  if (errors.length) return result
  const report = value as Review
  if (report.catalogSha256 !== context.catalogSha256) errors.push('Stale catalog fingerprint')
  if (report.sourceSha256 !== context.sourceSha256) errors.push('Stale source fingerprint')
  if (!report.reviewer.canInspectImages) errors.push('Reviewer has no image inspection capability')
  const allCases = new Map(expandCatalog(catalog).map(c => [c.id, c]))
  const selected = new Map(report.caseIds.map(id => [id, allCases.get(id)]))
  const expected = new Set<string>()
  for (const [id, reviewCase] of selected) {
    if (!reviewCase) { errors.push(`Unknown case: ${id}`); continue }
    for (const criterion of reviewCase.criteria) expected.add(`${id}:${criterion.id}:${criterion.side}`)
  }
  result.expected = expected.size
  errors.push(...duplicates(report.evidence.map(e => e.id), 'evidence IDs'))
  const evidence = new Map(report.evidence.map(e => [e.id, e]))
  for (const item of report.evidence) {
    if (!selected.has(item.caseId)) errors.push(`Evidence outside selected cases: ${item.id}`)
    if (item.path.split('/').some(part => !part || part === '.' || part === '..')) errors.push(`Unsafe evidence path: ${item.id}`)
    if (context.verifiedEvidence.get(item.id) !== item.sha256) errors.push(`Unverified evidence bytes: ${item.id}`)
    if (item.kind === 'crop') {
      const parent = item.parentId ? evidence.get(item.parentId) : undefined
      if (!parent || parent.kind !== 'full-frame' || parent.caseId !== item.caseId || !parent.inspected || !parent.subjectVisible) errors.push(`Crop lacks inspected gameplay parent: ${item.id}`)
      if (item.region === 'full') errors.push(`Crop must identify its region: ${item.id}`)
    } else if (item.parentId !== null) errors.push(`Unexpected parent: ${item.id}`)
    if (item.kind !== 'crop' && item.region !== 'full') errors.push(`Full evidence must show context: ${item.id}`)
    if (item.kind === 'motion' && (item.timestampsMs.length < 3 || item.timestampsMs.some((t, i) => i > 0 && t <= item.timestampsMs[i - 1]!))) errors.push(`Motion needs ordered timestamps: ${item.id}`)
    if (item.kind !== 'motion' && item.timestampsMs.length !== 1) errors.push(`Frame needs one timestamp: ${item.id}`)
  }
  const seen = new Set<string>()
  for (const observation of report.observations) {
    const key = `${observation.caseId}:${observation.criterionId}:${observation.side}`
    if (!expected.has(key)) { errors.push(`Unexpected observation: ${key}`); continue }
    if (seen.has(key)) { errors.push(`Duplicate observation: ${key}`); continue }
    seen.add(key)
    const items = observation.evidenceIds.map(id => evidence.get(id))
    if (items.some(e => !e || e.caseId !== observation.caseId)) errors.push(`Invalid evidence reference: ${key}`)
    const checkable = items.length > 0 && items.every(e => e?.inspected && e.subjectVisible && e.caseId === observation.caseId)
    const reviewCase = selected.get(observation.caseId)!
    const fullFrame = report.evidence.some(e => e.caseId === observation.caseId && e.kind === 'full-frame' && e.inspected && e.subjectVisible)
    const motion = items.some(e => e?.kind === 'motion')
    const needsCrop = humanGroups.some(group => group === reviewCase.group) && reviewCase.mode !== 'screen'
    const region = ['face-human', 'identity'].includes(observation.criterionId) ? 'face' : 'body'
    const crop = !needsCrop || items.some(e => e?.kind === 'crop' && e.region === region && e.inspected && e.subjectVisible)
    const findingsForObservation = observation.findingIds.map(id => findings.findings.find(f => f.id === id))
    for (const finding of findingsForObservation) {
      if (!finding || !finding.scope.criteria.includes(observation.criterionId) || !finding.scope.groups.includes(reviewCase.group)) errors.push(`Missing or mismatched finding: ${key}`)
    }
    const judged = observation.verdict === 'PASS' || observation.verdict === 'FAIL'
    if (judged) {
      if (observation.confidence === null) errors.push(`Judged observation needs confidence: ${key}`)
      if (!checkable || !fullFrame) errors.push(`Uninspected or missing full-frame evidence: ${key}`)
      if (!crop) errors.push(`Missing inspected ${region} crop: ${key}`)
      if (reviewCase.mode === 'gameplay-motion' && !motion) errors.push(`Motion cannot be judged from stills: ${key}`)
      if (checkable && fullFrame && crop && (reviewCase.mode !== 'gameplay-motion' || motion)) result.inspected++
    } else {
      if (observation.score !== null) errors.push(`Unresolved observation must not have a score: ${key}`)
      if (observation.confidence !== null) errors.push(`Unresolved observation must not claim confidence: ${key}`)
    }
    if (observation.verdict === 'PASS') {
      if (observation.score === null || observation.score < 4 || observation.findingIds.length) errors.push(`PASS contradicts score or findings: ${key}`)
      result.passed++
    } else if (observation.verdict === 'FAIL') {
      if (observation.score === null || observation.score > 3 || !observation.findingIds.length) errors.push(`FAIL needs low score and finding: ${key}`)
      result.failed++
    }
  }
  for (const key of expected) if (!seen.has(key)) errors.push(`Missing observation: ${key}`)
  result.unresolved = result.expected - result.passed - result.failed
  result.valid = errors.length === 0
  result.accepted = result.valid && result.expected > 0 && result.passed === result.expected && result.inspected === result.expected
  return result
}

/** A complete audit is the union of accepted current slices, never an average score. */
export function pendingReviewErrors(state: State, catalog: Catalog): string[] {
  const errors: string[] = []
  errors.push(...duplicates(state.pendingReview.map(p => p.taskId), 'pending reviews'))
  const caseIds = new Set(expandCatalog(catalog).map(c => c.id))
  for (const pending of state.pendingReview) {
    if (pending.caseIds.length > 10) errors.push(`Review slice exceeds ten cases: ${pending.taskId}`)
    for (const id of pending.caseIds) if (!caseIds.has(id)) errors.push(`Pending review outside catalog: ${pending.taskId}`)
  }
  return errors
}

export function stateErrors(value: unknown, catalog: Catalog, findings: Findings, reports: Review[], context: ReviewContext,
  calibrations: Calibration[] = [], calibrationContexts: ReadonlyMap<string, CalibrationContext> = new Map()): string[] {
  const errors = schemaErrors('state', value)
  if (errors.length) return errors
  const state = value as State
  errors.push(...findingErrors(findings, catalog), ...duplicates(reports.map(r => r.id), 'report IDs'))
  errors.push(...duplicates(state.calibrationIds, 'calibration IDs'))
  const calibrationById = new Map(calibrations.map(c => [c.id, c]))
  const calibrationAssessments = new Map<string, CalibrationAssessment>()
  for (const id of state.calibrationIds) {
    const calibration = calibrationById.get(id)
    if (!calibration) { errors.push(`Missing calibration record: ${id}`); continue }
    const calibrationContext = calibrationContexts.get(id)
    if (!calibrationContext) { errors.push(`Missing independent calibration verification: ${id}`); continue }
    const assessment = assessCalibration(calibration, catalog, calibrationContext)
    calibrationAssessments.set(id, assessment)
    errors.push(...assessment.errors.map(error => `${id}: ${error}`))
  }
  if (state.rollout.calibration === 'complete' && ![...calibrationAssessments.values()].some(a => a.complete)) {
    errors.push('Calibration rollout cannot be complete without an accepted real calibration record')
  }
  for (const id of state.ownerFeedbackIds) if (!findings.findings.some(f => f.id === id && f.source === 'owner')) errors.push(`Unknown owner feedback: ${id}`)
  for (const finding of findings.findings.filter(f => f.source === 'owner')) if (!state.ownerFeedbackIds.includes(finding.id)) errors.push(`Dropped owner feedback: ${finding.id}`)
  errors.push(...pendingReviewErrors(state, catalog))
  const caseIds = new Set(expandCatalog(catalog).map(c => c.id))
  if (state.audit.status === 'not-started') {
    if (state.audit.catalogSha256 !== null || state.audit.sourceSha256 !== null || state.audit.reportIds.length
      || state.audit.cursor !== null || state.audit.lastFullAudit !== null) errors.push('Unstarted audit cannot claim reports')
    return errors
  }
  if (state.audit.catalogSha256 !== context.catalogSha256) errors.push('Stale audit catalog')
  if (state.audit.cursor !== null && !caseIds.has(state.audit.cursor)) errors.push(`Audit cursor outside catalog: ${state.audit.cursor}`)
  const covered = new Set<string>()
  for (const id of state.audit.reportIds) {
    const report = reports.find(r => r.id === id)
    if (!report) { errors.push(`Missing audit report: ${id}`); continue }
    const assessment = assessReview(report, catalog, findings, context)
    if (!assessment.valid) errors.push(...assessment.errors.map(error => `${id}: ${error}`))
    // Reports are ordered oldest to newest. A newer failure/unresolved view
    // must invalidate an older pass of the same case, not disappear in a union.
    report.caseIds.forEach(caseId => {
      if (assessment.accepted) covered.add(caseId)
      else covered.delete(caseId)
    })
  }
  if (state.audit.status === 'complete') {
    if (Object.values(state.rollout).some(status => status !== 'complete')) errors.push('Audit complete before framework rollout')
    if (state.audit.lastFullAudit === null) errors.push('Completed audit needs its completion record')
    if (expandCatalog(catalog).some(c => !covered.has(c.id))) errors.push('Audit coverage incomplete')
    if (findings.findings.some(f => f.status === 'open' || f.status === 'needs-review' || f.resolution.owner === 'rejected')) errors.push('Audit has unresolved findings')
  }
  return errors
}
