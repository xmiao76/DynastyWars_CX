import { readFileSync } from 'node:fs'
import Ajv from 'ajv'
import { PNG } from 'pngjs'
import { expandCatalog, catalogErrors } from '../contracts'
import type { Catalog, Review, ReviewContext } from '../types'
import { fingerprint, jsonHash, safePath, sha256 } from './files'
import type { CaptureArtifact, CaptureManifest, CaptureResult, FrameState, MotionTrace, Rect } from './types'
import { STAGES } from '../../../src/core/stage'

const validate = new Ajv({ strict: true, allErrors: true }).compile(
  JSON.parse(readFileSync(new URL('../schemas/capture.schema.json', import.meta.url), 'utf8')),
)
const validateTrace = new Ajv({ strict: true, allErrors: true }).compile(
  JSON.parse(readFileSync(new URL('../schemas/motion-trace.schema.json', import.meta.url), 'utf8')),
)
export function intersect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(Math.floor(a.x), Math.ceil(b.x)), y = Math.max(Math.floor(a.y), Math.ceil(b.y))
  const right = Math.min(Math.ceil(a.x + a.width), Math.floor(b.x + b.width))
  const bottom = Math.min(Math.ceil(a.y + a.height), Math.floor(b.y + b.height))
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null
}
export function captureStatus(requested: string[], results: CaptureResult[], errors: string[]): CaptureManifest['status'] {
  if (errors.length) return 'failed'
  if (requested.length === results.length && requested.every(id => results.filter(r => r.caseId === id && r.status === 'captured').length === 1)) return 'complete'
  return 'partial'
}
export function sceneMatches(scene: string, state: FrameState): boolean {
  return state.scene === scene || state.activeScenes.includes(scene)
}
export interface CaptureValidation {
  valid: boolean; complete: boolean; errors: string[]
  caseErrors: Record<string, string[]>
  requested: number; captured: number; failed: number; unsupported: number; missing: number
  /** Only independently checked evidence may be passed to the reviewer. */
  context: ReviewContext | null
}

export function validateCapture(root: string, value: unknown, catalog: Catalog): CaptureValidation {
  const errors: string[] = []
  const result: CaptureValidation = { valid: false, complete: false, errors, caseErrors: {}, requested: 0, captured: 0, failed: 0, unsupported: 0, missing: 0, context: null }
  if (!validate(value)) {
    errors.push(...(validate.errors ?? []).map(e => `${e.instancePath}: ${e.message}`))
    return result
  }
  errors.push(...catalogErrors(catalog))
  const manifest = value as CaptureManifest
  const cases = new Map(expandCatalog(catalog).map(c => [c.id, c]))
  result.requested = manifest.config.caseIds.length
  result.captured = manifest.results.filter(r => r.status === 'captured').length
  result.failed = manifest.results.filter(r => r.status === 'failed').length
  result.unsupported = manifest.results.filter(r => r.status === 'unsupported').length
  result.missing = manifest.config.caseIds.filter(id => !manifest.results.some(r => r.caseId === id)).length
  if (manifest.config.scope === 'full' && (manifest.config.caseIds.length !== cases.size || [...cases.keys()].some(id => !manifest.config.caseIds.includes(id)))) errors.push('Full scope omitted catalog cases')
  if (manifest.config.caseIds.some(id => !cases.has(id))) errors.push('Unknown requested case')
  if (manifest.configSha256 !== jsonHash(manifest.config)) errors.push('Capture configuration hash mismatch')
  const catalogHash = sha256(readFileSync(safePath(root, 'quality/ui/catalog.json')))
  if (manifest.catalogSha256 !== catalogHash) errors.push('Stale capture catalog')
  let currentSource: string | null = null
  try { currentSource = fingerprint(root, manifest.config.mode === 'production').sha256 }
  catch (error) { errors.push(`Cannot verify source: ${String(error)}`) }
  if (manifest.source.sha256 !== currentSource || manifest.source.sha256 !== jsonHash(manifest.source.files)) errors.push('Stale or inconsistent source/assets fingerprint')
  if (manifest.commands.some(c => c.exitCode !== 0)) errors.push('Unsuccessful or unfinished capture command')
  if (new Set(manifest.results.map(r => r.caseId)).size !== manifest.results.length) errors.push('Duplicate case results')
  if (new Set(manifest.artifacts.map(a => a.id)).size !== manifest.artifacts.length) errors.push('Duplicate artifact IDs')
  if (new Set(manifest.artifacts.map(a => a.path)).size !== manifest.artifacts.length) errors.push('Duplicate artifact paths')
  const artifacts = new Map(manifest.artifacts.map(a => [a.id, a]))
  const pixels = new Map<string, PNG>()
  const verified = new Map<string, string>()
  const traces = new Map<string, MotionTrace>()
  for (const artifact of manifest.artifacts) {
    try {
      if (!artifact.path.startsWith(`artifacts/ui-review/${manifest.runId}/`)) throw new Error('Artifact belongs to a different run')
      const bytes = readFileSync(safePath(root, artifact.path))
      if (bytes.length !== artifact.bytes || sha256(bytes) !== artifact.sha256) throw new Error('Artifact byte hash mismatch')
      if (['full-frame', 'crop', 'sheet', 'annotated'].includes(artifact.kind)) {
        const png = PNG.sync.read(bytes)
        if (png.width !== artifact.width || png.height !== artifact.height) throw new Error('PNG dimensions mismatch')
        pixels.set(artifact.id, png)
      } else if (artifact.kind === 'motion' && !bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) throw new Error('Not a WebM recording')
      else if (artifact.kind === 'trace') {
        const trace: unknown = JSON.parse(bytes.toString('utf8'))
        if (!validateTrace(trace)) throw new Error('Malformed motion trace')
        traces.set(artifact.id, trace as MotionTrace)
      }
      if (artifact.caseId !== null && !manifest.config.caseIds.includes(artifact.caseId)) throw new Error('Artifact outside requested cases')
      verified.set(artifact.id, artifact.sha256)
    } catch (error) { errors.push(`${artifact.id}: ${String(error)}`) }
  }
  for (const artifact of manifest.artifacts) {
    if (artifact.kind !== 'crop') continue
    const parent = artifact.parentId ? artifacts.get(artifact.parentId) : undefined
    const png = pixels.get(artifact.id), full = parent ? pixels.get(parent.id) : undefined, bounds = artifact.crop
    if (!parent || parent.kind !== 'full-frame' || parent.caseId !== artifact.caseId || !full || !png || !bounds) { errors.push(`Orphan crop: ${artifact.id}`); continue }
    const clipped = intersect(bounds, { x: 0, y: 0, width: full.width, height: full.height })
    if (JSON.stringify(clipped) !== JSON.stringify(bounds) || png.width !== bounds.width * artifact.scale || png.height !== bounds.height * artifact.scale) { errors.push(`Out-of-bounds crop: ${artifact.id}`); continue }
    let matches = true
    for (let y = 0; y < png.height && matches; y++) for (let x = 0; x < png.width && matches; x++) {
      const offset = ((bounds.y + Math.floor(y / artifact.scale)) * full.width + bounds.x + Math.floor(x / artifact.scale)) * 4
      for (let channel = 0; channel < 4; channel++) if (png.data[(y * png.width + x) * 4 + channel] !== full.data[offset + channel]) { matches = false; break }
    }
    if (!matches) errors.push(`Crop pixels differ from parent: ${artifact.id}`)
    const c = artifact.caseId ? cases.get(artifact.caseId) : undefined
    if (c && ['heroes', 'troops', 'bosses'].includes(c.group)) {
      const actor = parent.state?.actors.find(a => a.kind === c.subject && a.visible)
      const region = artifact.region === 'face' ? actor?.face : actor?.bounds
      if (!region || JSON.stringify(intersect(region, { x: 0, y: 0, width: full.width, height: full.height })) !== JSON.stringify(bounds)) errors.push(`Crop does not locate requested actor: ${artifact.id}`)
    }
  }
  for (const record of manifest.results) {
    const c = cases.get(record.caseId)
    if (!c || !manifest.config.caseIds.includes(record.caseId)) { errors.push('Unrequested case result'); continue }
    const owned = record.artifactIds.map(id => artifacts.get(id))
    if (owned.some(a => !a || a.caseId !== record.caseId)) errors.push(`Invalid artifact reference: ${record.caseId}`)
    if (record.status !== 'captured') { if (!record.reason) errors.push(`Missing failure reason: ${record.caseId}`); continue }
    if (record.reason !== null) errors.push(`Captured case has failure reason: ${record.caseId}`)
    const frames = owned.filter((a): a is CaptureArtifact => a?.kind === 'full-frame')
    const device = manifest.devices.find(d => d.id === c.deviceId)
    const expectedDevice = catalog.devices.find(d => d.id === c.deviceId)
    if (!device || device.width !== expectedDevice?.width || device.height !== expectedDevice.height || device.touch !== expectedDevice.touch) errors.push(`Device mismatch: ${record.caseId}`)
    if (!frames.length) errors.push(`Missing full frame: ${record.caseId}`)
    for (const frame of frames) {
      const state = frame.state
      if (!state || state.renderer !== c.renderer || frame.width !== device?.width || frame.height !== device.height) { errors.push(`Scene/renderer/viewport not established: ${frame.id}`); continue }
      if (c.group === 'scenes' && !sceneMatches(c.subject, state)) errors.push(`Wrong scene: ${frame.id}`)
      if (c.group === 'stages' && state.stage !== c.subject && !['result', 'gamecomplete', 'gameover'].includes(state.scene)) errors.push(`Wrong stage: ${frame.id}`)
      if (state.scene === 'game' && state.seed !== manifest.config.seed) errors.push(`Seed mismatch: ${frame.id}`)
      if (c.group === 'heroes' && c.mode === 'screen' && c.state !== 'confirmed') {
        if (!sceneMatches('select', state) || !state.selection || (c.state === 'unfocused' ? state.selection === c.subject : state.selection !== c.subject)) errors.push(`Wrong hero selection: ${frame.id}`)
      }
      if (c.group === 'heroes' && c.mode === 'screen' && c.state === 'confirmed' && !state.actors.some(a => a.kind === c.subject && a.visible)) errors.push(`Confirmed hero not visible: ${frame.id}`)
    }
    const humanoid = ['heroes', 'troops', 'bosses'].includes(c.group)
    if (humanoid && c.mode === 'gameplay-frame') {
      const actor = frames.flatMap(f => f.state?.actors ?? []).find(a => a.kind === c.subject && a.pose === c.state && a.facing === c.facing && a.visible && a.alpha > 0)
      if (!actor) errors.push(`Requested actor/pose/facing not visible: ${record.caseId}`)
      for (const region of ['face', 'body']) if (!owned.some(a => a?.kind === 'crop' && a.region === region && a.scale === 1)) errors.push(`Missing native ${region} crop: ${record.caseId}`)
    }
    if (c.mode === 'gameplay-motion') {
      if (record.purpose !== 'normal-play') errors.push(`Pose probe cannot prove live motion: ${record.caseId}`)
      const traceArtifact = owned.find(a => a?.kind === 'trace')
      const trace = traceArtifact ? traces.get(traceArtifact.id) : undefined
      if (!trace || !Array.isArray(trace.frameStates) || trace.frameStates.length < 3 || !owned.some(a => a?.kind === 'motion')) { errors.push(`Missing motion trace/recording: ${record.caseId}`); continue }
      const frameTimes = owned.flatMap(a => a && a.kind === 'full-frame' ? [a.timestampsMs[0] ?? -1] : []).sort((a, b) => a - b)
      if (JSON.stringify(frameTimes) !== JSON.stringify(trace.screenshotTimesMs)) errors.push(`Motion trace/frame timing mismatch: ${record.caseId}`)
      if (trace.frameStates.some((s, i) => s.autopilot || !s.effectsEnabled || (i > 0 && s.timeMs <= trace.frameStates[i - 1]!.timeMs))) errors.push(`Not timed normal play: ${record.caseId}`)
      if (!trace.frameStates.some(s => s.tick > trace.frameStates[0]!.tick)) errors.push(`Frozen simulation: ${record.caseId}`)
      if (humanoid && !trace.frameStates.some(s => s.actors.some(a => a.kind === c.subject && a.state === c.state && a.facing === c.facing && a.visible))) errors.push(`Requested action not observed: ${record.caseId}`)
      if (!trace.inputs.length) errors.push(`No player-intent input trace: ${record.caseId}`)
      if (trace.screenshotTimesMs.length < 3) errors.push(`Missing timed motion frames: ${record.caseId}`)
      const observed = trace.frameStates.flatMap(s => s.actors.filter(a => a.kind === c.subject && a.visible))
      if (c.group === 'mounts' && !observed.some(a => a.pose === c.state && a.facing === c.facing)) errors.push(`Requested mount pose not observed: ${record.caseId}`)
      if (c.group === 'props' && !observed.length) errors.push(`Requested object not visible: ${record.caseId}`)
      if (c.group === 'props' && c.state === 'interaction' && observed.length) {
        const first = observed[0]!
        const changed = observed.some(a => a.state !== first.state || Math.abs(a.bounds.x - first.bounds.x) > 2)
          || trace.frameStates.some(s => !s.actors.some(a => a.id === first.id && a.visible))
        if (!changed) errors.push(`Object interaction not observed: ${record.caseId}`)
      }
      if (c.group === 'stages' && c.state === 'boss' && !trace.frameStates.some(s => s.actors.some(a => a.kind === STAGES[c.subject]?.bossKind && a.visible))) errors.push(`Stage boss not visible: ${record.caseId}`)
      if (c.group === 'stages' && c.state === 'crowded-combat' && !trace.frameStates.some(s => s.actors.filter(a => catalog.inventory.troops.includes(a.kind) && a.visible).length >= 2)) errors.push(`Crowd not visible: ${record.caseId}`)
      if (c.group === 'stages' && ['exit', 'result-transition'].includes(c.state) && !trace.frameStates.some(s => ['result', 'gamecomplete'].includes(s.scene))) errors.push(`Stage transition not observed: ${record.caseId}`)
      if (c.group === 'controls') {
        if (!trace.inputs.some(input => input.adapter === c.state && input.action === c.subject && input.pressed)) errors.push(`Input adapter/action mismatch: ${record.caseId}`)
        const playerFrames = trace.frameStates.flatMap(s => s.actors.filter(a => a.kind === 'zhaoyun'))
        const target = ({ attackPressed: 'attack', jumpPressed: 'jump', specialPressed: 'special' } as Record<string, string>)[c.subject]
        const moved = playerFrames.some(a => Math.abs(a.bounds.x - playerFrames[0]!.bounds.x) > 2 || Math.abs(a.bounds.y - playerFrames[0]!.bounds.y) > 2)
        if (target ? !playerFrames.some(a => a.state === target) : !moved) errors.push(`Input produced no observed response: ${record.caseId}`)
      }
      const gaps = trace.screenshotTimesMs.slice(1).map((t, i) => t - trace.screenshotTimesMs[i]!)
      const maxGap = Math.max(0, ...gaps)
      if (gaps.some(g => g <= 0) || Math.abs(maxGap - trace.maxScreenshotGapMs) > 0.01 || trace.timingReviewReady !== (trace.screenshotTimesMs.length >= 20 && maxGap <= 80)) errors.push(`Incorrect timing coverage claim: ${record.caseId}`)
    }
  }
  const computed = captureStatus(manifest.config.caseIds, manifest.results, manifest.errors)
  if (manifest.status !== computed) errors.push(`Capture status must be ${computed}, not ${manifest.status}`)
  if (manifest.errors.length) errors.push(...manifest.errors)
  for (const record of manifest.results) {
    const issues = errors.filter(error => error.endsWith(record.caseId) || record.artifactIds.some(id => error.startsWith(`${id}:`) || error.endsWith(`: ${id}`)))
    if (issues.length) result.caseErrors[record.caseId] = [...new Set(issues)]
  }
  result.valid = errors.length === 0
  result.complete = result.valid && computed === 'complete'
  if (result.valid && currentSource) result.context = { sourceSha256: currentSource, catalogSha256: catalogHash, verifiedEvidence: verified }
  return result
}

/** Blank observations are UNREVIEWED; capture never marks its own evidence inspected. */
export function reviewDraft(manifest: CaptureManifest, catalog: Catalog): Review {
  const ids = manifest.results.filter(r => r.status === 'captured').map(r => r.caseId)
  const cases = expandCatalog(catalog).filter(c => ids.includes(c.id))
  return { schemaVersion: 1, id: `${manifest.runId}-unreviewed`, catalogSha256: manifest.catalogSha256, sourceSha256: manifest.source.sha256,
    reviewer: { provider: 'unassigned', model: 'unassigned', canInspectImages: false }, caseIds: ids,
    taskId: null, createdAt: manifest.createdAt,
    evidence: manifest.artifacts.filter(a => a.caseId && ids.includes(a.caseId) && ['full-frame', 'crop', 'motion'].includes(a.kind) && a.scale === 1).map(a => ({
      id: a.id, caseId: a.caseId!, path: a.path, sha256: a.sha256, kind: a.kind as 'full-frame' | 'crop' | 'motion', region: a.region,
      parentId: a.parentId, inspected: false, subjectVisible: a.state?.actors.some(actor => actor.visible) ?? false,
      width: a.width, height: a.height, timestampsMs: a.timestampsMs,
    })), observations: cases.flatMap(c => c.criteria.map(criterion => ({ caseId: c.id, criterionId: criterion.id, side: criterion.side,
      verdict: 'UNREVIEWED', score: null, confidence: null,
      observation: 'Capture only; an image-capable reviewer must inspect this criterion.', evidenceIds: [], findingIds: [],
    }))) }
}
