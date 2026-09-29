/** Provider-neutral records. Schemas are in ./schemas for non-TypeScript agents. */
export type Side = 'whole' | 'near' | 'far'
export type Group = 'heroes' | 'troops' | 'bosses' | 'scenes' | 'stages' | 'props' | 'mounts' | 'controls'
export type Inventory = Record<Group | 'poses' | 'entityStates', string[]>
export interface Catalog {
  schemaVersion: 1
  standardVersion: 1
  inventory: Inventory
  devices: { id: string; width: number; height: number; touch: boolean }[]
  references: { id: string; path: string; purpose: string }[]
  criteria: { id: string; question: string; sides: Side[]; referenceIds: string[] }[]
  rules: {
    id: string; group: Group; states: string[]; facings: ('left' | 'right' | 'na')[]
    deviceIds: string[]; renderers: ('webgl' | 'canvas')[]
    mode: 'gameplay-frame' | 'gameplay-motion' | 'screen'
    criteria: string[]; recipe: string
  }[]
}
export interface ReviewCase {
  id: string; subject: string; group: Group; state: string; facing: 'left' | 'right' | 'na'
  deviceId: string; renderer: 'webgl' | 'canvas'; mode: Catalog['rules'][number]['mode']
  criteria: { id: string; side: Side }[]
}
export interface Finding {
  id: string; source: 'owner' | 'reviewer'
  status: 'open' | 'needs-review' | 'model-resolved' | 'owner-accepted'
  summary: string; severity: 'blocking' | 'major' | 'minor'
  scope: { groups: Group[]; criteria: string[]; caseIds: string[] }
  evidenceIds: string[]; relatedTaskIds: string[]
  priorityRank: number | null
  reproduction: {
    deviceIds: string[]; renderers: ('webgl' | 'canvas')[]; seed: number | null
    subject: string | null; state: string | null; facing: 'left' | 'right' | 'na'
    mode: Catalog['rules'][number]['mode'] | null; steps: string[]
  }
  appearance: { observed: string; expected: string }
  impact: string
  rootCause: {
    status: 'uninvestigated' | 'hypothesis' | 'confirmed'
    confidence: 'low' | 'medium' | 'high'; description: string; codeLocations: string[]
  }
  proposal: { summary: string; acceptanceCriteria: string[]; regressionNeighborhood: string[]; tests: string[] }
  disposition: {
    status: 'accepted' | 'duplicate' | 'intended' | 'needs-investigation' | 'owner-decision' | 'detector-issue'
    rationale: string; duplicateOf: string | null
  }
  resolution: { model: string | null; owner: 'pending' | 'accepted' | 'rejected'; ownerEvidence: string | null }
  previousMiss: string | null; nextAction: string
}
export interface Findings { schemaVersion: 1; findings: Finding[] }
export interface Review {
  schemaVersion: 1; id: string; taskId: string | null; createdAt: string
  catalogSha256: string; sourceSha256: string
  reviewer: { provider: string; model: string; canInspectImages: boolean }
  caseIds: string[]
  evidence: {
    id: string; caseId: string; path: string; sha256: string
    kind: 'full-frame' | 'crop' | 'motion'
    region: 'full' | 'face' | 'body' | 'detail'
    parentId: string | null; inspected: boolean; subjectVisible: boolean
    width: number; height: number; timestampsMs: number[]
  }[]
  observations: {
    caseId: string; criterionId: string; side: Side
    verdict: 'PASS' | 'FAIL' | 'UNREVIEWED' | 'OCCLUDED'
    score: number | null; confidence: 'low' | 'medium' | 'high' | null
    observation: string; evidenceIds: string[]; findingIds: string[]
  }[]
}
export interface ReviewContext {
  /** Produced independently by the capture pipeline, never taken from the review. */
  catalogSha256: string
  sourceSha256: string
  /** Evidence IDs and byte hashes already checked against disk by the caller. */
  verifiedEvidence: ReadonlyMap<string, string>
}
export interface ReviewAssessment {
  valid: boolean; accepted: boolean; errors: string[]
  expected: number; inspected: number; passed: number; failed: number; unresolved: number
}
export type CalibrationDomain = 'face' | 'joint' | 'motion' | 'weapon'
export type CalibrationRole = 'known-failure' | 'positive-control' | 'additional' | 'unresolved'
export interface CalibrationEvidence {
  id: string; path: string; sha256: string
  kind: 'image' | 'motion'
  region: 'full' | 'face' | 'body' | 'detail' | 'motion'
  inspected: boolean; subjectVisible: boolean
  width: number; height: number; timestampsMs: number[]
}
export interface CalibrationObservation {
  region: 'face' | 'body' | 'detail' | 'motion'
  confidence: 'low' | 'medium' | 'high'
  text: string
}
export interface CalibrationCase {
  id: string; domain: CalibrationDomain; role: CalibrationRole
  criterionId: string; side: Side
  expectedVerdict: 'PASS' | 'FAIL' | 'UNRESOLVED'
  observedVerdict: 'PASS' | 'FAIL' | 'UNRESOLVED'
  score: number | null
  evidenceIds: string[]
  observations: CalibrationObservation[]
  unresolvedObservations: string[]
  findingIds: string[]
}
export interface Calibration {
  schemaVersion: 1; id: string; createdAt: string
  catalogSha256: string; sourceSha256: string
  reviewer: {
    provider: string; model: string; canInspectImages: boolean
    sessionId: string; startedAt: string; completedAt: string
  }
  declarations: {
    realModelJudgment: boolean; imageCapable: boolean; fixtureFree: boolean
    noModelSubstitution: boolean; evidenceIndependentlyVerified: boolean
    syntheticEvidenceUsed: boolean
  }
  evidence: CalibrationEvidence[]
  cases: CalibrationCase[]
  limitations: string[]
}
export interface CalibrationContext {
  catalogSha256: string
  sourceSha256: string
  verifiedEvidence: ReadonlyMap<string, string>
}
export interface CalibrationAssessment {
  valid: boolean; complete: boolean; errors: string[]
}
export interface State {
  schemaVersion: 1
  rollout: { contracts: 'complete'; capture: 'pending' | 'complete'; routing: 'pending' | 'complete'; calibration: 'pending' | 'complete' }
  pendingReview: { taskId: string; captureRun: string; caseIds: string[]; submittedAt: string; note: string }[]
  audit: { status: 'not-started' | 'in-progress' | 'complete'; catalogSha256: string | null; sourceSha256: string | null; reportIds: string[]
    cursor: string | null; completedVisualTasks: number; lastFullAudit: string | null }
  ownerFeedbackIds: string[]
  calibrationIds: string[]
}
