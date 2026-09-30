# Visual review contracts

This directory is the implemented LOOP-UI-1 foundation. Read
`docs/VISUAL_STANDARD.md` and `docs/VISUAL_TASK_TEMPLATE.md` first. These records
are provider-neutral: a compatible model can use the JSON and Markdown without
Codex-specific tool syntax. Image inspection capability is still required for a
visual verdict, regardless of provider.

Run `npm run ui:contracts` to validate the checked-in catalog, owner findings and
initial state and exercise the contract's rejection cases. It is part of
`npm test`. This command is a **contract test**, not a screenshot capture, model
review or art-quality pass. Fixtures are synthetic and explicitly labeled.

## Files and ownership

| File | Meaning |
| --- | --- |
| catalog.json | Versioned minimum coverage, reference paths, individual criteria and capture/review recipes. |
| schemas/*.schema.json | Strict portable JSON Schema draft 7 definitions for catalog, review, findings and state. |
| types.ts | Matching TypeScript records shared by capture and reviewer validation. |
| contracts.ts | Structural validation plus inventory, coverage, evidence and verdict consistency checks. |
| calibrations/ | Real-model calibration records with known failures, positive controls and explicit unresolved cases. |
| calibration.ts | Calibration loading and independent SHA-256 verification of every referenced artifact. |
| capture/ | Playwright recipes, provenance manifests, freshness validation and the capture/check/index CLI. |
| routing/ | Queue/progress parsing, phase routing, post-iteration validation and the route/submit/validate CLI. |
| reviews/ | Tracked review records (JSON verdicts only; pixels stay in ignored `artifacts/`). |
| findings.json | Durable owner feedback, diagnosis confidence, historical repair links and separate model/owner resolution. |
| state.json | Honest rollout and audit state; currently no audit has started. |

Generated screenshots, motion files, reports and logs belong under ignored
`artifacts/`, not here. Reference design/source files are not golden acceptance
images. Current ART-17..20 repair claims predate these contracts and do not become
passing reports. The two owner findings remain `needs-review`, owner `pending`.

## Coverage

The initial catalog expands to **1,624 cases / 30,092 criterion-side observations**.
This is an explicit audit denominator, not a count of screenshots already captured
or reviewed. Cases may share a capture only when the capture actually proves each
case's context; each still needs its own observations. A reviewer handles bounded
slices rather than claiming to inspect the whole matrix in one response.

Coverage includes all 17 humanoids, 11 authored poses, both facings, nine stages,
eight scenes, five selection identities, four props, the horse, seven abstract
controls, four viewport profiles and WebGL/Canvas comparison. Full desktop pose
coverage is supplemented by mobile idle/attack, normal-play transitions and
stage/UI journeys. The catalog intentionally does not multiply every axis by
every other axis. Newly discovered issues extend the required coverage.

`expandCatalog` generates stable IDs from rule/subject/state/facing/device/renderer
and expands each connection into distinct near/far checks. `catalogErrors` checks
references and minimum coverage. `inventoryErrors` takes independent inventories;
the test discovers these from the actual core/art registries and TypeScript AST
for registered scenes and entity states, without importing Phaser. A new actor,
pose, stage, scene, object or control cannot silently remain outside the catalog.

No silent skip or not-applicable pass exists. A pose probe can test authored
geometry in a gameplay frame but is not proof that normal play reaches that pose.
If a recipe is unreachable (for example, a control absent on a device), show the
actual behavior and expected absence, or explicitly revise the catalog with
reproduction evidence. A hidden body connection needs another view and remains
unresolved until visible evidence supports it.

## Capture

`npm run ui:capture` executes catalog cases in a real browser and writes one
run directory per invocation under ignored `artifacts/ui-review/<run-id>/`.
It owns its server and never reuses one: dev captures serve on 127.0.0.1:5175,
`--mode production` rebuilds `dist/` and serves it on 127.0.0.1:4320.

- `--scope smoke` captures the bounded 80-case slice (desktop pose matrix,
  mobile idle, hero attacks, title/select/result/gameover/gamecomplete,
  touch/gamepad controls, one landscape stage opening). `--scope full`
  captures all 1,624 catalog cases. `--scope task --case <id> ...` captures
  only the listed case IDs; `--preset cast` selects the cast/pose/facing
  matrix.
- Every run writes full-viewport PNGs at native size, native face/body crops
  plus a labeled 4x face enlargement, diagnostic overlays, per-action
  sequences, wall-clock live-canvas motion frames with exact input/state traces
  and a reduced-resolution WebM recording for continuous playback,
  a `manifest.json` (source/catalog/config hashes, devices, exit statuses,
  artifact hashes), a `review-draft.json` with every observation UNREVIEWED,
  a `validation.json` freshness verdict and an `index.html` contact sheet.
- `npm run ui:check -- artifacts/ui-review/<run-id>` re-validates a run:
  source and catalog freshness, artifact byte hashes, pixel-exact crops,
  visible scene/actor/pose/facing/renderer, device viewports, trace timing
  and run completeness. It exits non-zero unless the run is complete.
- `npm run ui:index -- artifacts/ui-review/<run-id>` rebuilds `index.html`
  navigation without duplicating artifacts.

A pose probe renders authored geometry deterministically; only `normal-play`
motion evidence (real inputs, advancing ticks, effects enabled) can support
timing judgments. Wall-clock samples preserve repeated frames when the host
renders slowly, so a gap is evidence of stutter rather than a reason to invent
interpolated motion. Phone viewports are browser emulation. Partial or
failed runs never advance the `last-complete-<scope>-<mode>` pointer. The
reviewer contract in the next section consumes only independently validated
runs; LOOP-UI-3 wired that reviewer step (`.codex/visual-review.md`, `ui:route`,
`ui:submit`, `ui:validate`).

## Routing

`npm run ui:route` selects exactly one phase per iteration: pending visual review first (oldest submission), then an unfinished task, then audit slices when one is due, then the first TODO, then the producer signals.

The runner calls it between fresh sessions and appends the decision (phase, task, slice, evidence run, attempt budget) to the phase prompt; interactive sessions run the same command through `.codex/continue.md`. Explicit runner modes skip routing but never skip validation. Without `state.json` or `findings.json` the router degrades to the legacy queue order with no review or audit phases.

`npm run ui:submit` files a review submission after the consumer captures matched evidence. The task must be IN_PROGRESS, the run must validate complete and fresh, and every submitted case must belong to the catalog and to that run. Slices hold at most ten cases. `npm run ui:validate` runs after every iteration: pending submissions rest on complete fresh runs, DONE tasks have no pending or rejecting review, review evidence bytes and run provenance back every live claim, and IDLE requires no pending review, unfinished tasks, audit slices, due audits, or actionable findings. A mismatch stops the loop.

Attempt accounting: only repair attempts consume the three-attempt budget. `REVIEW` progress entries carry no attempt number. A TODO re-queue after an exhausted budget re-arms supervised attempts; only the owner may reset a blocked task that way. Audits run in bounded resumable slices from a persisted cursor; only accepted slice reports count as covered, and stale slices are re-captured rather than trusted. One writer at a time is preserved: the router and validator never mutate state except `ui:submit`, which the single active consumer session calls explicitly.

## Validation boundary and integration contract

1. Call `schemaErrors(kind, unknownJson)` for portable structure checking.
   Validators use strict Ajv without coercion, defaults or removing unknown
   fields. Then use the semantic functions; JSON Schema alone does not establish
   coverage, freshness, reference integrity or an acceptable verdict.
2. Validate the catalog and inventory, then call `findingErrors`. Owner acceptance
   requires a distinct recorded owner response. A historical model claim is kept
   separately. Confirmed causes require code locations and high confidence;
   reviewer findings require concrete catalog cases, evidence references,
   reproduction/appearance/impact fields, a bounded proposal and a disposition.
   Human prose and evidence truth still need inspection.
3. `assessReview(report, catalog, findings, context)` assesses one selected slice.
   The caller must independently compute source and catalog SHA-256 hashes and
   verify each supplied artifact's bytes before populating `verifiedEvidence`.
   Never copy these expected hashes from the report being checked. A missing
   verified-evidence entry fails closed. The capture layer (`quality/ui/capture/`)
   implements that I/O, including actor visibility, crop coordinates, metadata and provenance.
4. Every selected case needs every expected criterion/side exactly once. A judged
   observation must reference inspected, visible evidence from that case plus an
   inspected full frame. Gameplay anatomy also requires a referenced face crop
   for face/identity judgments and a body crop for the other checks; each crop
   must link to that full frame. Motion needs a
   referenced motion artifact with at least three increasing timestamps; frame
   labels alone cannot establish it. The capture layer proves that those
   timestamps describe actual frames, speed and actions.
5. A valid review can still fail or remain unresolved. `accepted` is true only
   when all expected observations pass at score 4–5 with evidence. Missing,
   duplicated, stale, unknown or uninspected records invalidate it. No average
   score is used. Assessment counters are meaningful only with `valid: true`.
6. `stateErrors` checks report/feedback references and a claimed completed audit.
   Audit report IDs are ordered oldest to newest; a newer unsuccessful slice
   invalidates earlier passes for the same cases. Completion requires coverage
   of the whole current catalog, completed rollout and no unresolved findings.
   Model audit completion and owner acceptance are separate. This function does
   not authorize IDLE, task DONE, deployment or dismissal of owner feedback.

## Calibration and rollout

Calibration is a real-model judgment exercise, not a synthetic contract fixture.
Each record under `quality/ui/calibrations/` names an image-capable reviewer
session and declares that the judgment used real model reasoning, no fixture or
model substitution, and independently verified evidence. The loader hashes every
`artifacts/...` byte from disk before the record can pass. A record must localize
known failures and passing positive controls for face, joint and motion quality;
an `unresolved` case is valid only when it has no score and states the exact
evidence limitation. Synthetic review fixtures remain useful for parser and
rejection tests, but their provider/model or declarations can never satisfy this
calibration layer.

`state.json` tracks calibration record IDs separately from the rollout flag.
`rollout.calibration` may become `complete` only when a referenced record is
valid, independently verified, and complete across the required domains. An
explicitly unresolved case keeps rollout `pending` and prevents the initial full
audit from starting. This is intentional: sparse motion captures cannot support
a human-like smoothness verdict, and a green schema check never substitutes for
opening the pixels or recording a real reviewer observation.

The contract can verify records, not whether someone really looked, whether a
face looks human, or whether a model is a good critic. A fabricated observation
can be schema-valid. Independent evidence validation, fresh reviewer sessions,
known-defect calibration, preserved misses and actual owner retesting are the
remaining necessary layers. Do not claim the new process is active until those
tasks pass.

## Remaining implementation

- LOOP-UI-2: implemented - capture recipes, validated manifests, native crops,
  timed normal-play evidence, freshness checks and per-run aggregation. See the
  Capture section above; `npm run ui:contracts` runs the rejection tests.
- LOOP-UI-3: implemented - sequential reviewer prompt, pending-review state, bounded
  audit slices, cadence, validated DONE/IDLE routing and explicit reviewer provider
  overrides. See the Routing section above; `npm run ui:contracts` and
  `npm run loop:test` run the routing and runner tests.
- LOOP-UI-4: framework implementation complete; real model calibration against
  known defects is recorded and verified, live-canvas motion samples are tied to
  exact states, and findings carry confidence, reproduction, bounded proposals,
  deduplication and rank. Calibration now includes a 32-sample phone sequence
  with a 77.9ms maximum gap: contact feedback passes, while static pose holds and
  hard attack/recovery pops fail. The task remains in progress for the 1,624-case
  audit and broader motion coverage.

The owner starts the runner. Do not launch a nested loop or scheduler, change
provider credentials, push or deploy while integrating this work.
`npm run ui:route` selects exactly one phase per iteration: pending visual review first (oldest submission), then an unfinished task, then audit slices when one is due, then the first TODO, then the producer signals.

`npm run ui:submit` files a review submission after the consumer captures matched evidence. `npm run ui:validate` runs after every iteration against queue, evidence, and review state.
