import type { ReviewCase } from '../types'

export interface Rect { x: number; y: number; width: number; height: number }
export interface ActorFrame {
  id: number; kind: string; state: string; pose: string; facing: 'left' | 'right'
  bounds: Rect; face: Rect | null; alpha: number; visible: boolean
}
export interface FrameState {
  scene: string; activeScenes: string[]; renderer: 'canvas' | 'webgl'
  selection: string | null
  stage: string | null; seed: number | null; tick: number; timeMs: number
  autopilot: boolean; effectsEnabled: boolean; canvas: Rect
  actors: ActorFrame[]; particles: number; cameraShake: boolean
}
export interface SourceStamp {
  commit: string
  sha256: string
  files: { path: string; sha256: string }[]
}
export interface CaptureOptions {
  scope: 'smoke' | 'full' | 'task'
  mode: 'dev' | 'production'
  caseIds: string[]
  seed: number
  recipeVersion: 1
}
export interface CaptureArtifact {
  id: string; caseId: string | null; path: string; sha256: string; bytes: number
  kind: 'full-frame' | 'crop' | 'motion' | 'trace' | 'sheet' | 'annotated'
  region: 'full' | 'face' | 'body' | 'detail'
  width: number; height: number
  parentId: string | null; crop: Rect | null; scale: number
  /** Exact renderer metadata for stills; wall-clock motion samples carry their sample time. */
  state: FrameState | null
  timestampsMs: number[]
}
export interface CaptureResult {
  caseId: string
  status: 'captured' | 'failed' | 'unsupported'
  purpose: 'pose-probe' | 'normal-play' | 'screen'
  reason: string | null
  artifactIds: string[]
  /** Setup is explicit. No forced pose is represented as normal player motion. */
  setup: string[]
  limitations: string[]
}
export interface CaptureManifest {
  schemaVersion: 1; runId: string; createdAt: string
  status: 'running' | 'complete' | 'partial' | 'failed'
  source: SourceStamp; catalogSha256: string; configSha256: string
  config: CaptureOptions; browserVersion: string
  devices: { id: string; width: number; height: number; touch: boolean; deviceScaleFactor: 1; emulated: boolean }[]
  commands: { name: string; exitCode: number | null }[]
  results: CaptureResult[]; artifacts: CaptureArtifact[]; errors: string[]
}
export interface InputEvent {
  timeMs: number; tick: number; adapter: 'keyboard' | 'touch' | 'gamepad' | 'debug-step'; action: string; pressed: boolean
}
export interface MotionTrace {
  frameStates: FrameState[]
  inputs: InputEvent[]
  /** Wall-clock live-canvas sample times; repeated ticks reveal slow rendering rather than hiding it. */
  screenshotTimesMs: number[]
  maxScreenshotGapMs: number
  /** Sparse captures cannot support smoothness judgments even with a valid clip. */
  timingReviewReady: boolean
}
export interface CapturedMotionFrame {
  pngBase64: string
  state: FrameState
}
export type CaptureCase = ReviewCase
