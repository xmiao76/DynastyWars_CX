import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { aggregateResults } from '../../vision/results'
import { expandCatalog } from '../../quality/ui/contracts'
import type { Catalog } from '../../quality/ui/types'
import { EvidenceWriter, writeIndex } from '../../quality/ui/capture/evidence'
import { atomicJson, fingerprint, jsonHash, safePath, sha256 } from '../../quality/ui/capture/files'
import { captureStatus, reviewDraft, validateCapture } from '../../quality/ui/capture/manifest'
import { selectCases } from '../../quality/ui/capture/recipes'
import type { CaptureManifest, CaptureResult, FrameState, MotionTrace } from '../../quality/ui/capture/types'

const repository = resolve(import.meta.dirname, '../..')
const catalogText = readFileSync(resolve(repository, 'quality/ui/catalog.json'), 'utf8')
const catalog: Catalog = JSON.parse(catalogText)

/** Synthetic pixels exercise provenance, not aesthetic quality or model vision. */
function fixture() {
  const root = resolve(repository, 'artifacts/capture-contract-tests', randomUUID())
  mkdirSync(root, { recursive: true })
  const write = (path: string, text = 'fixture source') => {
    const absolute = safePath(root, path)
    mkdirSync(dirname(absolute), { recursive: true }); writeFileSync(absolute, text)
  }
  for (const path of ['src/actor.ts', 'public/test.svg', 'quality/ui/capture/test.ts', 'quality/ui/types.ts', 'quality/ui/contracts.ts',
    'quality/ui/schemas/test.json', 'index.html', 'package.json', 'package-lock.json', 'vite.config.ts', 'tsconfig.json',
    'playwright.config.ts', 'playwright.prodbuild.config.ts', 'vision/output.ts', 'vision/reporter.ts', 'vision/results.ts']) write(path)
  write('quality/ui/catalog.json', catalogText)
  const c = expandCatalog(catalog).find(c => c.subject === 'guanyu' && c.state === 'idle' && c.mode === 'gameplay-frame')!
  const config = { scope: 'task' as const, mode: 'dev' as const, caseIds: [c.id], seed: 42, recipeVersion: 1 as const }
  const manifest: CaptureManifest = { schemaVersion: 1, runId: `test-${randomUUID()}`, createdAt: new Date().toISOString(), status: 'complete',
    source: fingerprint(root), catalogSha256: sha256(catalogText), configSha256: jsonHash(config), config, browserVersion: 'synthetic-test',
    devices: catalog.devices.map(d => ({ ...d, deviceScaleFactor: 1, emulated: d.touch })), commands: [{ name: 'fixture', exitCode: 0 }], results: [], artifacts: [], errors: [] }
  const writer = new EvidenceWriter(root, manifest)
  const state: FrameState = { scene: 'game', activeScenes: ['game', 'hud'], renderer: 'webgl', selection: null, stage: 'stage1', seed: 42,
    tick: 1, timeMs: 100, autopilot: true, effectsEnabled: false, canvas: { x: 0, y: 0, width: 1280, height: 720 }, particles: 0, cameraShake: false,
    actors: [{ id: 1, kind: 'guanyu', state: 'idle', pose: 'idle', facing: 'left', alpha: 1, visible: true,
      bounds: { x: 100, y: 200, width: 200, height: 200 }, face: { x: 120, y: 210, width: 40, height: 50 } }] }
  const png = new PNG({ width: 1280, height: 720 })
  for (let p = 0; p < png.data.length; p += 4) { png.data[p] = p % 251; png.data[p + 1] = (p / 4) % 199; png.data[p + 2] = 170; png.data[p + 3] = 255 }
  const artifacts = writer.frame(PNG.sync.write(png), state, c)
  manifest.results.push({ caseId: c.id, status: 'captured', purpose: 'pose-probe', reason: null, artifactIds: artifacts.map(a => a.id), setup: ['Synthetic contract fixture'], limitations: [] })
  return { root, write, manifest, writer, c, state, pngBytes: PNG.sync.write(png) }
}

function motionFixture(control = false, frameCount = 3) {
  const f = fixture()
  const c = expandCatalog(catalog).find(c => control
    ? c.group === 'controls' && c.subject === 'jumpPressed' && c.state === 'gamepad' && c.deviceId === 'desktop'
    : c.group === 'heroes' && c.subject === 'guanyu' && c.state === 'attack' && c.mode === 'gameplay-motion' && c.facing === 'left' && c.deviceId === 'desktop')!
  f.manifest.config.caseIds = [c.id]; f.manifest.configSha256 = jsonHash(f.manifest.config)
  f.manifest.results[0]!.caseId = c.id; f.manifest.results[0]!.purpose = 'normal-play'
  f.manifest.artifacts.forEach(a => { a.caseId = c.id })
  f.state.autopilot = false; f.state.effectsEnabled = true
  f.state.actors[0]!.state = control ? 'jump' : 'attack'
  f.state.actors[0]!.kind = control ? 'zhaoyun' : 'guanyu'
  const frameStates = Array.from({ length: frameCount }, (_unused, i) => ({ ...structuredClone(f.state), tick: i + 1, timeMs: 100 + i * 40 }))
  const trace: MotionTrace = { frameStates,
    inputs: [{ timeMs: 100, tick: 1, adapter: control ? 'gamepad' : 'keyboard', action: control ? 'jumpPressed' : 'attackPressed', pressed: true }],
    screenshotTimesMs: frameStates.map(s => s.timeMs), maxScreenshotGapMs: frameCount > 1 ? 40 : 0,
    timingReviewReady: frameCount >= 20 && frameCount > 1 }
  const initialFrame = f.manifest.artifacts.find(a => a.kind === 'full-frame')!
  initialFrame.state = frameStates[0]!; initialFrame.timestampsMs = [frameStates[0]!.timeMs]
  const frameArtifacts = [initialFrame, ...frameStates.slice(1).map(state => f.writer.add(f.pngBytes, {
    caseId: c.id, kind: 'full-frame', region: 'full', width: 1280, height: 720, parentId: null, crop: null, scale: 1,
    state, timestampsMs: [state.timeMs],
  }))]
  const traceArtifact = f.writer.add(Buffer.from(JSON.stringify(trace)), { caseId: c.id, kind: 'trace', region: 'full', width: 0, height: 0,
    parentId: null, crop: null, scale: 1, state: null, timestampsMs: trace.screenshotTimesMs }, 'json')
  // Container signature only: synthetic contract tests do not claim video decoding or image judgment.
  const video = f.writer.add(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1]), { caseId: c.id, kind: 'motion', region: 'full', width: 1280, height: 720,
    parentId: null, crop: null, scale: 1, state: null, timestampsMs: trace.screenshotTimesMs }, 'webm')
  f.manifest.results[0]!.artifactIds.push(...frameArtifacts.slice(1).map(a => a.id), traceArtifact.id, video.id)
  const saveTrace = () => {
    const bytes = Buffer.from(JSON.stringify(trace)); writeFileSync(safePath(f.root, traceArtifact.path), bytes)
    traceArtifact.bytes = bytes.length; traceArtifact.sha256 = sha256(bytes)
  }
  return { ...f, trace, saveTrace }
}

describe('capture manifests and independently verified bytes', () => {
  it('verifies a complete slice with pixel-exact native and nearest-neighbour crops', () => {
    const { root, manifest } = fixture()
    const checked = validateCapture(root, manifest, catalog)
    expect(checked.errors).toEqual([])
    expect(checked.complete).toBe(true)
    expect(checked.context?.verifiedEvidence.size).toBe(manifest.artifacts.length)
  }, 15_000)
  it.each(['src/actor.ts', 'public/test.svg', 'vite.config.ts', 'quality/ui/capture/test.ts', 'package-lock.json'])('rejects changed %s independently of Git HEAD', path => {
    const { root, write, manifest } = fixture()
    write(path, 'changed after capture')
    expect(validateCapture(root, manifest, catalog).errors).toContain('Stale or inconsistent source/assets fingerprint')
  })
  it('allows documentation changes without pretending new pixels were captured', () => {
    const { root, write, manifest } = fixture()
    write('docs/notes.md', 'New review prose, same game')
    expect(validateCapture(root, manifest, catalog).complete).toBe(true)
  })
  it('rejects stale catalog/configuration and missing bytes', () => {
    const { root, manifest } = fixture()
    manifest.config.seed = 7
    manifest.catalogSha256 = '0'.repeat(64)
    manifest.artifacts[0]!.path = `artifacts/ui-review/${manifest.runId}/missing.png`
    const result = validateCapture(root, manifest, catalog)
    expect(result.complete).toBe(false)
    expect(result.errors).toEqual(expect.arrayContaining(['Capture configuration hash mismatch', 'Stale capture catalog']))
    expect(result.errors.some(e => e.includes('ENOENT'))).toBe(true)
  })
  it('rejects edited crop pixels even if their recorded hash was updated', () => {
    const { root, manifest } = fixture()
    const crop = manifest.artifacts.find(a => a.kind === 'crop')!
    const image = PNG.sync.read(readFileSync(safePath(root, crop.path)))
    image.data[0] = (image.data[0]! + 1) % 256
    const bytes = PNG.sync.write(image)
    writeFileSync(safePath(root, crop.path), bytes)
    crop.sha256 = sha256(bytes); crop.bytes = bytes.length
    expect(validateCapture(root, manifest, catalog).errors).toContain(`Crop pixels differ from parent: ${crop.id}`)
  })
  it('rejects a valid crop of the wrong region and crops outside the parent', () => {
    const { root, manifest } = fixture()
    const crop = manifest.artifacts.find(a => a.kind === 'crop')!
    crop.crop!.x = 5000
    expect(validateCapture(root, manifest, catalog).errors).toContain(`Out-of-bounds crop: ${crop.id}`)
    crop.crop!.x = 120
    manifest.artifacts.find(a => a.id === crop.parentId)!.state!.actors[0]!.face!.x = 130
    expect(validateCapture(root, manifest, catalog).errors).toContain(`Crop does not locate requested actor: ${crop.id}`)
  })
  it('rejects wrong actor, pose, facing, renderer and hidden subjects', () => {
    const { root, manifest } = fixture()
    const state = manifest.artifacts[0]!.state!
    Object.assign(state.actors[0]!, { kind: 'soldier', pose: 'attack', facing: 'right', visible: false })
    state.renderer = 'canvas'
    const result = validateCapture(root, manifest, catalog)
    expect(result.complete).toBe(false)
    expect(result.errors.some(e => e.startsWith('Requested actor/pose/facing not visible:'))).toBe(true)
    expect(result.errors.some(e => e.startsWith('Scene/renderer/viewport not established:'))).toBe(true)
  })
  it('rejects renamed or duplicate evidence and a full-scope claim from a slice', () => {
    const { root, manifest } = fixture()
    manifest.config.scope = 'full'; manifest.configSha256 = jsonHash(manifest.config)
    manifest.artifacts.push(manifest.artifacts[0]!)
    manifest.artifacts[0]!.path = 'artifacts/ui-review/other-run/picture.png'
    const result = validateCapture(root, manifest, catalog)
    expect(result.errors).toEqual(expect.arrayContaining(['Full scope omitted catalog cases', 'Duplicate artifact IDs']))
    expect(result.complete).toBe(false)
  })
  it('cannot certify an interrupted, partial or failed run as complete', () => {
    const { root, manifest } = fixture()
    manifest.results = []
    manifest.commands[0]!.exitCode = null
    const result = validateCapture(root, manifest, catalog)
    expect(result.missing).toBe(1)
    expect(result.complete).toBe(false)
    expect(result.errors).toContain('Capture status must be partial, not complete')
    expect(captureStatus(manifest.config.caseIds, [], ['browser crashed'])).toBe('failed')
  })
  it('rejects invalid JSON structure before following artifact paths', () => {
    expect(validateCapture(repository, { artifacts: [{ path: '../elsewhere' }] }, catalog).valid).toBe(false)
  })
  it.each(['../outside', 'C:/outside', 'artifacts/../../outside', '.env', 'secrets/file', 'credentials.json', 'public/key.pem'])('refuses unsafe/secret path %s before reading it', path => {
    expect(() => safePath(repository, path)).toThrow('Unsafe repository path')
  })
  it('creates an uninspected draft, never an automatic PASS or an owner acceptance', () => {
    const { manifest } = fixture()
    const draft = reviewDraft(manifest, catalog)
    expect(draft.reviewer.canInspectImages).toBe(false)
    expect(draft.evidence.every(e => !e.inspected)).toBe(true)
    expect(draft.observations.every(o => o.verdict === 'UNREVIEWED' && o.score === null)).toBe(true)
    expect(draft.taskId).toBe(null)
    expect(draft.createdAt).toBe(manifest.createdAt)
  })
  it('provides bounded smoke and explicit task selection without claiming full coverage', () => {
    const all = expandCatalog(catalog)
    const smoke = selectCases(catalog, all, 'smoke', [])
    expect(smoke.length).toBeLessThan(all.length)
    expect(new Set(smoke.filter(c => c.mode === 'gameplay-frame').map(c => c.subject)).size).toBe(17)
    expect(new Set(smoke.map(c => c.deviceId))).toEqual(new Set(catalog.devices.map(d => d.id)))
    expect(selectCases(catalog, all, 'task', [all[0]!.id])).toEqual([all[0]])
    expect(() => selectCases(catalog, all, 'task', ['invented-case'])).toThrow()
  })
})

describe('motion and action evidence', () => {
  it('accepts timed input/state provenance while explicitly marking sparse frames insufficient for smoothness', () => {
    const f = motionFixture()
    expect(validateCapture(f.root, f.manifest, catalog).errors).toEqual([])
    expect(f.trace.timingReviewReady).toBe(false)
  })
  it('rejects autopilot posing or a frozen simulation presented as normal motion', () => {
    const f = motionFixture()
    f.trace.frameStates.forEach(state => { state.tick = 1; state.autopilot = true; state.effectsEnabled = false })
    f.saveTrace()
    const errors = validateCapture(f.root, f.manifest, catalog).errors
    expect(errors.some(e => e.startsWith('Not timed normal play:'))).toBe(true)
    expect(errors.some(e => e.startsWith('Frozen simulation:'))).toBe(true)
  })
  it('rejects the observed pilot failure: a requested jump actually caused an attack', () => {
    const f = motionFixture(true)
    expect(validateCapture(f.root, f.manifest, catalog).complete).toBe(true)
    f.trace.frameStates.forEach(state => { state.actors[0]!.state = 'attack' })
    f.saveTrace()
    expect(validateCapture(f.root, f.manifest, catalog).errors.some(e => e.startsWith('Input produced no observed response:'))).toBe(true)
  })
  it('rejects duplicate timestamps and dishonest dense-frame claims', () => {
    const f = motionFixture()
    f.trace.screenshotTimesMs = [100, 100, 200]
    f.trace.timingReviewReady = true
    f.saveTrace()
    expect(validateCapture(f.root, f.manifest, catalog).errors.some(e => e.startsWith('Incorrect timing coverage claim:'))).toBe(true)
  })
  it('accepts dense live-canvas frames only when trace and artifact timestamps agree', () => {
    const f = motionFixture(false, 20)
    expect(f.trace.timingReviewReady).toBe(true)
    expect(validateCapture(f.root, f.manifest, catalog).errors).toEqual([])
    const frame = f.manifest.artifacts.filter(a => a.kind === 'full-frame').at(-1)!
    frame.timestampsMs = [frame.timestampsMs[0]! + 1]
    expect(validateCapture(f.root, f.manifest, catalog).errors)
      .toContain(`Motion trace/frame timing mismatch: ${f.manifest.results[0]!.caseId}`)
  }, 15_000)
})

describe('per-run/spec aggregation', () => {
  const ok = { id: 'frames', title: 'frames', retry: 0, status: 'passed', errors: [] }
  const bad = { id: 'parity', title: 'parity', retry: 0, status: 'failed', errors: ['WebGL mismatch'] }
  it('preserves failure regardless of spec order or a later passing retry', () => {
    for (const attempts of [[ok, bad], [bad, ok], [bad, { ...bad, retry: 1, status: 'passed' }, ok]]) {
      const result = aggregateResults(['frames', 'parity'], attempts, [{ kind: 'parity' }], [])
      expect(result.complete).toBe(false)
      expect(result.unsuccessful).toContainEqual(bad)
      expect(result.findings).toEqual([{ kind: 'parity' }])
    }
  })
  it('retains missing/aborted tests and global failures', () => {
    const result = aggregateResults(['frames', 'parity'], [ok], [], ['interrupted'])
    expect(result).toMatchObject({ complete: false, missing: ['parity'], runErrors: ['interrupted'] })
  })
  it('accepts only all expected passing tests with no findings', () => {
    expect(aggregateResults(['frames', 'parity'], [ok, { ...bad, status: 'passed', errors: [] }], [], []).complete).toBe(true)
    expect(aggregateResults([], [], [], []).complete).toBe(false)
  })
  it('does not let a partial run replace a prior complete pointer', () => {
    const { root, manifest } = fixture()
    const pointer = 'artifacts/ui-review/last-complete-task-dev.json'
    atomicJson(root, pointer, { runId: 'previous-good-run' })
    const failed: CaptureResult = { ...manifest.results[0]!, status: 'failed', reason: 'Browser disappeared', artifactIds: [] }
    expect(captureStatus(manifest.config.caseIds, [failed], [])).toBe('partial')
    // Same publication rule as the CLI: only a validated complete run can advance it.
    manifest.results = [failed]; manifest.status = 'partial'
    if (validateCapture(root, manifest, catalog).complete) atomicJson(root, pointer, { runId: manifest.runId })
    expect(JSON.parse(readFileSync(safePath(root, pointer), 'utf8')).runId).toBe('previous-good-run')
  })
})

describe('evidence index', () => {
  it('rebuilds navigation without duplicating artifacts (ui:index)', async () => {
    const { root, manifest, writer } = fixture()
    await writeIndex(writer, false)
    const before = manifest.artifacts.length
    expect(existsSync(safePath(root, `artifacts/ui-review/` + manifest.runId + '/index.html'))).toBe(true)
    await writeIndex(writer, false)
    expect(manifest.artifacts.length).toBe(before)
    expect(validateCapture(root, manifest, catalog).complete).toBe(true)
  })
})
