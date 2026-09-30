import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { CHARACTER_ORDER } from '../../src/core/characters'
import { ENEMIES } from '../../src/core/enemies'
import { STAGES } from '../../src/core/stage'
import { neutralInput } from '../../src/core/types'
import { HERO_FIGURES, ENEMY_FIGURES } from '../../src/game/art/figures'
import { POSE_TABLE } from '../../src/game/art/poses'
import { VECTOR_ART } from '../../src/game/art/registry'
import { assessCalibration, assessReview, calibrationErrors, catalogErrors, expandCatalog, findingErrors, inventoryErrors, pendingReviewErrors, schemaErrors, stateErrors } from '../../quality/ui/contracts'
import type { Calibration, CalibrationContext, Catalog, Findings, Inventory, Review, ReviewContext, State } from '../../quality/ui/types'

const root = resolve(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')
const catalog: Catalog = JSON.parse(read('quality/ui/catalog.json'))
const findings: Findings = JSON.parse(read('quality/ui/findings.json'))
const initialState: State = JSON.parse(read('quality/ui/state.json'))
const realCalibration: Calibration = JSON.parse(read('quality/ui/calibrations/calibration-20260928.json'))
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const catalogHash = hash(read('quality/ui/catalog.json'))
const sourceHash = hash('fixture source, not a real gameplay capture')
const bytesHash = hash('synthetic test evidence, never a visual approval')
const realCalibrationContext: CalibrationContext = {
  catalogSha256: realCalibration.catalogSha256,
  sourceSha256: realCalibration.sourceSha256,
  verifiedEvidence: new Map(realCalibration.evidence.map(e => [e.id, e.sha256])),
}

function nodes(path: string): ts.Node[] {
  const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true)
  const result: ts.Node[] = []
  function visit(node: ts.Node) { result.push(node); ts.forEachChild(node, visit) }
  visit(source)
  return result
}
function actualInventory(): Inventory {
  const main = nodes('src/game/main.ts')
  const sceneList = main.find(node => ts.isPropertyAssignment(node) && node.name.getText() === 'scene') as ts.PropertyAssignment
  if (!ts.isArrayLiteralExpression(sceneList.initializer)) throw new Error('Scene registration changed; update discovery')
  const scenes = sceneList.initializer.elements.map(item => {
    const declaration = main.find(node => {
      if (!ts.isImportDeclaration(node)) return false
      const bindings = node.importClause?.namedBindings
      return node.importClause?.name?.text === item.getText()
        || (bindings && ts.isNamedImports(bindings) && bindings.elements.some(e => e.name.text === item.getText()))
    }) as ts.ImportDeclaration | undefined
    if (!declaration || !ts.isStringLiteral(declaration.moduleSpecifier)) throw new Error(`Cannot discover scene ${item.getText()}`)
    const scene = nodes(`src/game/${declaration.moduleSpecifier.text}.ts`).find(node =>
      ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.SuperKeyword)
    if (!scene || !ts.isCallExpression(scene) || !scene.arguments[0] || !ts.isStringLiteral(scene.arguments[0])) throw new Error('Cannot discover scene key')
    return scene.arguments[0].text
  })
  const states = nodes('src/core/types.ts').find(node => ts.isTypeAliasDeclaration(node) && node.name.text === 'EntityState') as ts.TypeAliasDeclaration
  if (!ts.isUnionTypeNode(states.type)) throw new Error('EntityState is no longer a union; update discovery')
  const entityStates = states.type.types.map(node => {
    if (!ts.isLiteralTypeNode(node) || !ts.isStringLiteral(node.literal)) throw new Error('Unsupported entity state')
    return node.literal.text
  })
  return {
    heroes: [...CHARACTER_ORDER], troops: Object.keys(ENEMIES).filter(id => !ENEMIES[id]!.boss),
    bosses: Object.keys(ENEMIES).filter(id => ENEMIES[id]!.boss), scenes, stages: Object.keys(STAGES),
    props: Object.keys(VECTOR_ART).filter(id => VECTOR_ART[id]!.type === 'prop'),
    mounts: Object.keys(VECTOR_ART).filter(id => VECTOR_ART[id]!.type === 'horse'),
    controls: Object.keys(neutralInput()), poses: Object.keys(POSE_TABLE), entityStates,
  }
}

/** Deliberately synthetic. Fixtures exercise the contract, never claim image judgment. */
function reviewFixture(mode: 'gameplay-frame' | 'gameplay-motion' = 'gameplay-frame') {
  const c = expandCatalog(catalog).find(c => c.subject === 'guanyu' && c.state === 'attack' && c.mode === mode)!
  const frame: Review['evidence'][number] = { id: 'test-frame', caseId: c.id, path: 'artifacts/test-only/frame.png', sha256: bytesHash,
    kind: 'full-frame', region: 'full', parentId: null, inspected: true, subjectVisible: true, width: 1280, height: 720, timestampsMs: [0] }
  const evidence: Review['evidence'] = [frame]
  if (mode === 'gameplay-motion') evidence.push({ ...frame, id: 'test-motion', path: 'artifacts/test-only/motion.webm', kind: 'motion', timestampsMs: [0, 80, 160] })
  for (const region of ['face', 'body'] as const) evidence.push({ ...frame, id: `test-${region}`, path: `artifacts/test-only/${region}.png`,
    kind: 'crop', region, parentId: frame.id, width: 80, height: 120 })
  const report: Review = { schemaVersion: 1, id: 'synthetic-contract-test', catalogSha256: catalogHash, sourceSha256: sourceHash,
    reviewer: { provider: 'fixture', model: 'no-model-was-invoked', canInspectImages: true }, caseIds: [c.id], evidence,
    taskId: null, createdAt: '2026-09-28T00:00:00.000Z',
    observations: c.criteria.map(check => ({ caseId: c.id, criterionId: check.id, side: check.side, verdict: 'PASS', score: 4,
      confidence: 'high' as const,
      observation: 'Synthetic assertion for a contract test; this is not a real visual observation.', evidenceIds: evidence.map(e => e.id), findingIds: [] })),
  }
  const context: ReviewContext = { catalogSha256: catalogHash, sourceSha256: sourceHash, verifiedEvidence: new Map(evidence.map(e => [e.id, e.sha256])) }
  return { report, context }
}

describe('visual coverage catalog', () => {
  it('matches live code registries, including art, scenes, states and controls', () => {
    expect(catalogErrors(catalog)).toEqual([])
    expect(inventoryErrors(catalog, actualInventory())).toEqual([])
    expect(Object.keys(HERO_FIGURES).sort()).toEqual([...catalog.inventory.heroes].sort())
    expect(Object.keys(ENEMY_FIGURES).sort()).toEqual([...catalog.inventory.troops, ...catalog.inventory.bosses].sort())
    const touchCount = nodes('src/game/adapters/touch.ts').find(n => ts.isVariableDeclaration(n) && n.name.getText() === 'TOUCH_ZONE_COUNT') as ts.VariableDeclaration
    expect(Number(touchCount.initializer?.getText())).toBe(catalog.inventory.controls.length)
    for (const reference of catalog.references) expect(existsSync(resolve(root, reference.path)), reference.path).toBe(true)
  })
  it('expands unique stable cases and separate near/far observations', () => {
    const cases = expandCatalog(catalog)
    expect(new Set(cases.map(c => c.id)).size).toBe(cases.length)
    const guanyu = cases.find(c => c.subject === 'guanyu' && c.state === 'attack' && c.mode === 'gameplay-frame')!
    expect(guanyu.criteria.filter(c => c.id === 'upperarm-forearm').map(c => c.side)).toEqual(['near', 'far'])
    expect(expandCatalog({ ...catalog, rules: [...catalog.rules].reverse() }).map(c => c.id).sort()).toEqual(cases.map(c => c.id).sort())
  })
  it.each(['heroes', 'troops', 'bosses', 'scenes', 'stages', 'props', 'mounts', 'controls', 'poses', 'entityStates'] as const)('rejects newly added %s until cataloged', key => {
    const actual = actualInventory()
    actual[key].push('new-unreviewed-item')
    expect(inventoryErrors(catalog, actual)).toContain(`Inventory drift: ${key}`)
  })
  it('rejects lost far-side joints, coverage rules and design references', () => {
    const changed = structuredClone(catalog)
    changed.criteria.find(c => c.id === 'forearm-hand')!.sides = ['near']
    expect(catalogErrors(changed)).toContain('Required criterion/sides missing: forearm-hand')
    const noBoss = { ...catalog, rules: catalog.rules.filter(r => r.id !== 'bosses-anatomy') }
    expect(catalogErrors(noBoss).some(e => e.includes('Missing coverage: lubu/'))).toBe(true)
    expect(catalogErrors({ ...catalog, references: [] }).length).toBeGreaterThan(0)
  })
  it('rejects duplicate rule IDs and nonexistent devices/criteria', () => {
    const changed = structuredClone(catalog)
    changed.rules.push(changed.rules[0]!)
    changed.rules[0]!.deviceIds.push('imaginary-phone')
    changed.rules[0]!.criteria.push('not-an-observation')
    expect(catalogErrors(changed)).toEqual(expect.arrayContaining(['Duplicate rules', 'Unknown device: imaginary-phone', 'Unknown criterion: not-an-observation']))
  })
  it('rejects removal of each required review surface instead of quietly shrinking the denominator', () => {
    for (const rule of catalog.rules) {
      expect(catalogErrors({ ...catalog, rules: catalog.rules.filter(r => r.id !== rule.id) }).length, rule.id).toBeGreaterThan(0)
    }
    const changed = structuredClone(catalog)
    changed.rules.find(r => r.id === 'heroes-motion')!.states = ['attack']
    expect(catalogErrors(changed).some(e => e.includes('guanyu/jump/'))).toBe(true)
  })
})

describe('review records fail closed', () => {
  it('accepts complete structurally consistent slices without claiming a whole audit', () => {
    for (const mode of ['gameplay-frame', 'gameplay-motion'] as const) {
      const { report, context } = reviewFixture(mode)
      const result = assessReview(report, catalog, findings, context)
      expect(result.errors).toEqual([])
      expect(result.accepted).toBe(true)
      expect(result.passed).toBe(result.expected)
      expect(report.caseIds.length).toBeLessThan(expandCatalog(catalog).length)
    }
  })
  it('rejects a missing individual joint observation even if all supplied scores pass', () => {
    const { report, context } = reviewFixture()
    report.observations = report.observations.filter(o => !(o.criterionId === 'forearm-hand' && o.side === 'far'))
    const result = assessReview(report, catalog, findings, context)
    expect(result.accepted).toBe(false)
    expect(result.errors.some(e => e.startsWith('Missing observation:') && e.endsWith('forearm-hand:far'))).toBe(true)
    expect(result.unresolved).toBe(1)
  })
  it.each([0, 3, 6, null])('rejects a PASS with score %s', score => {
    const { report, context } = reviewFixture()
    report.observations[0]!.score = score
    expect(assessReview(report, catalog, findings, context).accepted).toBe(false)
  })
  it('keeps occlusion unresolved and disallows a score for an unseen joint', () => {
    const { report, context } = reviewFixture()
    Object.assign(report.observations[0]!, { verdict: 'OCCLUDED', score: null, confidence: null, observation: 'Face hidden by the weapon in this frame; request another view.' })
    const result = assessReview(report, catalog, findings, context)
    expect(result.valid).toBe(true)
    expect(result.accepted).toBe(false)
    expect(result.unresolved).toBe(1)
    report.observations[0]!.score = 5
    expect(assessReview(report, catalog, findings, context).valid).toBe(false)
  })
  it.each(['inspected', 'subjectVisible'] as const)('rejects claimed passes when evidence %s is false', field => {
    const { report, context } = reviewFixture()
    report.evidence[0]![field] = false
    expect(assessReview(report, catalog, findings, context).accepted).toBe(false)
  })
  it('rejects text-only judgment and stale source/catalog/evidence fingerprints', () => {
    const { report, context } = reviewFixture()
    report.reviewer.canInspectImages = false
    report.sourceSha256 = hash('stale source')
    report.catalogSha256 = hash('stale catalog')
    report.evidence[0]!.sha256 = hash('different bytes')
    expect(assessReview(report, catalog, findings, context).errors).toEqual(expect.arrayContaining([
      'Reviewer has no image inspection capability', 'Stale source fingerprint', 'Stale catalog fingerprint', 'Unverified evidence bytes: test-frame',
    ]))
  })
  it('requires confidence for judged observations and forbids confidence without a verdict', () => {
    const { report, context } = reviewFixture()
    report.observations[0]!.confidence = null
    expect(assessReview(report, catalog, findings, context).errors).toContain(`Judged observation needs confidence: ${report.observations[0]!.caseId}:${report.observations[0]!.criterionId}:${report.observations[0]!.side}`)
    Object.assign(report.observations[0]!, { verdict: 'UNREVIEWED', score: null, confidence: 'high' })
    expect(assessReview(report, catalog, findings, context).errors.some(e => e.startsWith('Unresolved observation must not claim confidence'))).toBe(true)
  })
  it('rejects an evidence claim without independent verification', () => {
    const { report, context } = reviewFixture()
    expect(assessReview(report, catalog, findings, { ...context, verifiedEvidence: new Map() }).accepted).toBe(false)
  })
  it('rejects evidence paths that escape artifacts and references from another case', () => {
    const { report, context } = reviewFixture()
    report.evidence[0]!.path = 'artifacts/../outside.png'
    expect(assessReview(report, catalog, findings, context).errors).toContain('Unsafe evidence path: test-frame')
    report.evidence[0]!.caseId = 'not-the-selected-case'
    expect(assessReview(report, catalog, findings, context).errors.some(e => e.startsWith('Invalid evidence reference:'))).toBe(true)
  })
  it('rejects crop-only review and orphan crops', () => {
    const { report, context } = reviewFixture()
    report.evidence[0]!.kind = 'crop'
    report.evidence[0]!.parentId = 'missing-full-frame'
    expect(assessReview(report, catalog, findings, context).errors).toContain('Crop lacks inspected gameplay parent: test-frame')
  })
  it('requires inspected face and body crops as well as the gameplay frame', () => {
    const { report, context } = reviewFixture()
    report.observations.forEach(o => { o.evidenceIds = ['test-frame'] })
    const result = assessReview(report, catalog, findings, context)
    expect(result.accepted).toBe(false)
    expect(result.errors.some(e => e.startsWith('Missing inspected face crop:'))).toBe(true)
    expect(result.errors.some(e => e.startsWith('Missing inspected body crop:'))).toBe(true)
  })
  it('requires timed motion, not a static screenshot labelled as animation', () => {
    const { report, context } = reviewFixture('gameplay-motion')
    report.observations.forEach(o => { o.evidenceIds = ['test-frame'] })
    expect(assessReview(report, catalog, findings, context).errors.some(e => e.startsWith('Motion cannot'))).toBe(true)
    report.evidence[1]!.timestampsMs = [160, 80, 0]
    expect(assessReview(report, catalog, findings, context).errors).toContain('Motion needs ordered timestamps: test-motion')
  })
  it('requires a matching finding for a failure, without averaging it away', () => {
    const { report, context } = reviewFixture()
    const face = report.observations.find(o => o.criterionId === 'face-human')!
    Object.assign(face, { verdict: 'FAIL', score: 2, findingIds: ['OWNER-20260928-FACES'] })
    expect(assessReview(report, catalog, findings, context)).toMatchObject({ valid: true, accepted: false, failed: 1 })
    face.findingIds = ['nonexistent-finding']
    expect(assessReview(report, catalog, findings, context).valid).toBe(false)
  })
  it('rejects duplicate/unknown observations, empty prose, unknown fields and coercion', () => {
    const { report, context } = reviewFixture()
    report.observations.push(report.observations[0]!)
    expect(assessReview(report, catalog, findings, context).errors.some(e => e.startsWith('Duplicate observation:'))).toBe(true)
    const unknown = structuredClone(report)
    unknown.observations[0]!.criterionId = 'not-a-criterion'
    expect(assessReview(unknown, catalog, findings, context).errors.some(e => e.startsWith('Unexpected observation:'))).toBe(true)
    expect(schemaErrors('review', { ...report, averageScore: 5 }).length).toBeGreaterThan(0)
    report.observations[0]!.observation = '   '
    expect(schemaErrors('review', report).length).toBeGreaterThan(0)
    expect(schemaErrors('review', { ...report, schemaVersion: '1' }).length).toBeGreaterThan(0)
  })
})

describe('owner feedback and rollout state', () => {
  it('preserves both owner reports, historical repairs and pending acceptance', () => {
    expect(findingErrors(findings, catalog)).toEqual([])
    expect(findings.findings.map(f => f.id).sort()).toEqual([
      'AUDIT-20260929-FAR-ARM-EVIDENCE',
      'CAL-WEAPON-BASELINE',
      'OWNER-20260928-FACES',
      'OWNER-20260928-JOINTS',
    ])
    expect(findings.findings.filter(f => f.source === 'owner').every(f => f.status === 'needs-review' && f.resolution.owner === 'pending')).toBe(true)
    expect(findings.findings.flatMap(f => f.relatedTaskIds)).toEqual(expect.arrayContaining(['ART-17', 'ART-18', 'ART-19', 'ART-20']))
    const { context } = reviewFixture()
    expect(stateErrors(initialState, catalog, findings, [], context, [realCalibration], new Map([[realCalibration.id, realCalibrationContext]]))).toEqual([])
    expect(initialState.audit.status).toBe('in-progress')
  })
  it('rejects simulated owner acceptance and silently dropped feedback', () => {
    const changed = structuredClone(findings)
    changed.findings[0]!.status = 'owner-accepted'
    expect(findingErrors(changed, catalog)).toContain('Missing owner acceptance: OWNER-20260928-FACES')
    const { context } = reviewFixture()
    expect(stateErrors({ ...initialState, ownerFeedbackIds: [] }, catalog, findings, [], context)).toContain('Dropped owner feedback: OWNER-20260928-JOINTS')
  })
  it('rejects duplicate ranks, invalid deduplication and incomplete reproducibility', () => {
    const changed = structuredClone(findings)
    changed.findings[1]!.priorityRank = changed.findings[0]!.priorityRank
    expect(findingErrors(changed, catalog)).toContain('Duplicate finding priority ranks')

    const duplicate = structuredClone(findings)
    duplicate.findings[0]!.disposition = { status: 'duplicate', rationale: 'Synthetic duplicate disposition test.', duplicateOf: null }
    expect(findingErrors(duplicate, catalog)).toContain('Duplicate disposition needs another finding: OWNER-20260928-FACES')

    const scope = structuredClone(findings)
    scope.findings[0]!.scope.caseIds = ['invented-case']
    scope.findings[0]!.reproduction.deviceIds = ['imaginary-phone']
    expect(findingErrors(scope, catalog)).toEqual(expect.arrayContaining([
      'Unknown finding case: invented-case', 'Unknown finding device: imaginary-phone',
    ]))

    const cause = structuredClone(findings)
    cause.findings[2]!.rootCause.confidence = 'medium'
    expect(findingErrors(cause, catalog)).toContain('Confirmed cause needs a source location and high confidence: CAL-WEAPON-BASELINE')
  })
  it('rejects a whole-audit pass from a single passing slice or historical task status', () => {
    const { report, context } = reviewFixture()
    const state: State = { ...initialState, audit: { status: 'complete', catalogSha256: catalogHash, sourceSha256: sourceHash,
      reportIds: [report.id], cursor: null, completedVisualTasks: 0, lastFullAudit: '2026-09-28T00:00:00.000Z' } }
    expect(stateErrors(state, catalog, findings, [report], context, [realCalibration], new Map([[realCalibration.id, realCalibrationContext]])))
      .toEqual(expect.arrayContaining(['Audit coverage incomplete', 'Audit has unresolved findings']))
    state.audit.catalogSha256 = hash('old catalog')
    state.audit.reportIds = ['ART-20']
    expect(stateErrors(state, catalog, findings, [report], context)).toEqual(expect.arrayContaining(['Stale audit catalog', 'Missing audit report: ART-20']))
  })
  it('rejects duplicated, oversized or off-catalog pending reviews', () => {
    const pending = { taskId: 'ART-99', captureRun: 'run-a', caseIds: [expandCatalog(catalog)[0]!.id], submittedAt: '2026-09-28T11:00:00.000Z', note: '' }
    expect(pendingReviewErrors({ ...initialState, pendingReview: [pending] }, catalog)).toEqual([])
    expect(pendingReviewErrors({ ...initialState, pendingReview: [pending, { ...pending }] }, catalog)).toContain('Duplicate pending reviews')
    const big = { ...pending, caseIds: Array.from({ length: 11 }, () => pending.caseIds[0]!) }
    expect(pendingReviewErrors({ ...initialState, pendingReview: [big] }, catalog)).toContain('Review slice exceeds ten cases: ART-99')
    const lost = { ...pending, caseIds: ['invented-case'] }
    expect(pendingReviewErrors({ ...initialState, pendingReview: [lost] }, catalog)).toContain('Pending review outside catalog: ART-99')
  })
  it('rejects audit cursors outside the catalog and completion without a record', () => {
    const { report, context } = reviewFixture()
    const cursor = { ...initialState, audit: { ...initialState.audit, status: 'in-progress' as const, catalogSha256: catalogHash, reportIds: [] as string[], cursor: 'invented-case' } }
    expect(stateErrors(cursor, catalog, findings, [report], context)).toContain('Audit cursor outside catalog: invented-case')
    const unrecorded = { ...initialState, audit: { status: 'complete' as const, catalogSha256: catalogHash, sourceSha256: sourceHash,
      reportIds: [report.id], cursor: null, completedVisualTasks: 0, lastFullAudit: null } }
    expect(stateErrors(unrecorded, catalog, findings, [report], context)).toContain('Completed audit needs its completion record')
    const early = { ...initialState, audit: { ...initialState.audit, status: 'not-started' as const,
      catalogSha256: null, sourceSha256: null, cursor: expandCatalog(catalog)[0]!.id } }
    expect(stateErrors(early, catalog, findings, [], context)).toContain('Unstarted audit cannot claim reports')
  })
})

describe('real-model calibration records fail closed', () => {
  it('accepts independently verified dense motion evidence as complete', () => {
    const result = assessCalibration(realCalibration, catalog, realCalibrationContext)
    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
    expect(result.complete).toBe(true)
    expect(realCalibration.cases.some(c => c.domain === 'motion' && c.role === 'known-failure')).toBe(true)
    expect(realCalibration.cases.some(c => c.domain === 'motion' && c.role === 'positive-control')).toBe(true)
  })
  it('rejects fixture or stub reviewer declarations and unverified evidence bytes', () => {
    const stub = structuredClone(realCalibration)
    stub.reviewer.model = 'fixture-no-model-was-invoked'
    expect(calibrationErrors(stub, catalog, realCalibrationContext)).toContain('Calibration reviewer must be a real model, not a fixture or stub')
    expect(calibrationErrors(realCalibration, catalog, { ...realCalibrationContext, verifiedEvidence: new Map() }))
      .toContain('Unverified calibration evidence bytes: CAL-FACE-BEFORE')
  })
  it.each(['face', 'joint', 'motion'] as const)('rejects a calibration with no known %s failure', domain => {
    const changed = structuredClone(realCalibration)
    changed.cases = changed.cases.filter(c => c.domain !== domain)
    const result = assessCalibration(changed, catalog, realCalibrationContext)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain(`Calibration lacks a known ${domain} failure`)
  })
  it.each(['face', 'joint', 'motion'] as const)('rejects a calibration with no passing %s control', domain => {
    const changed = structuredClone(realCalibration)
    changed.cases = changed.cases.filter(c => c.domain !== domain)
    const result = assessCalibration(changed, catalog, realCalibrationContext)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain(`Calibration lacks a passing ${domain} control`)
  })
  it('rejects an unresolved case that claims a score', () => {
    const changed = structuredClone(realCalibration)
    const motion = changed.cases.find(c => c.id === 'CAL-MOTION-FAILURE-POSE-POPS')!
    motion.role = 'unresolved'
    motion.expectedVerdict = 'UNRESOLVED'
    motion.observedVerdict = 'UNRESOLVED'
    motion.unresolvedObservations = ['The test fixture intentionally keeps this motion case unresolved.']
    motion.findingIds = []
    expect(calibrationErrors(changed, catalog, realCalibrationContext)).toContain('Unresolved calibration must remain unscored and explicit: CAL-MOTION-FAILURE-POSE-POPS')
  })
  it('rejects a complete rollout flag without a complete calibration record', () => {
    const incomplete = structuredClone(realCalibration)
    const motion = incomplete.cases.find(c => c.id === 'CAL-MOTION-FAILURE-POSE-POPS')!
    motion.role = 'unresolved'
    motion.expectedVerdict = 'UNRESOLVED'
    motion.observedVerdict = 'UNRESOLVED'
    motion.score = null
    motion.unresolvedObservations = ['The dense motion evidence is intentionally unavailable in this negative control.']
    motion.findingIds = []
    const state: State = { ...structuredClone(initialState), rollout: { ...initialState.rollout, calibration: 'complete' } }
    const errors = stateErrors(state, catalog, findings, [], realCalibrationContext, [incomplete], new Map([[incomplete.id, realCalibrationContext]]))
    expect(errors).toContain('Calibration rollout cannot be complete without an accepted real calibration record')
  })
})
