# Plan: evidence-based visual review for loop engineering

Status: approved for implementation; LOOP-UI-1 supplies the standard, catalog and
review contracts as of 2026-09-28, and LOOP-UI-2 supplies capture recipes with
validated manifests. LOOP-UI-3 supplies the sequential reviewer, machine routing
and post-iteration validation. LOOP-UI-4 remains queued for the calibrated
audit. The runner routes consumer, producer, and reviewer phases and validates
each claimed outcome. Initial
inspection was at `bd32785`; this revision inspected `7bdb84e` and saved gameplay
captures plus a source-only geometry probe. See CHARACTER_GAMEPLAY_REVIEW_PLAN.md
for the detailed mandatory review protocol and findings.

## Outcome and scope

Make visual judgment a required, repeatable part of development. The loop should
discover detailed UI problems without waiting for the owner to identify each
one, explain their causes, file focused tasks, and inspect the actual result of
each fix. Passing technical tests remains necessary; it does not establish that
the game looks polished.

The first implementation upgrades the framework and performs an initial visual
audit that produces the next task batch. Subsequent consumer iterations implement
those game changes. Preserve the owner's established direction: original Three
Kingdoms art, legend-faithful identities and naturalistic painted portraits.
The owner has explicitly rejected the current gameplay faces and joint shapes.
Gameplay characters must read as plausible humans with connected anatomy and
recognizable design identities at display size. Their current simplification and
shared rig are implementation choices that may need revision. Record the desired
art direction without grandfathering rejected artwork into an approved baseline.

Retain one writer, bounded owner-started runs, three implementation attempts per
task, local checkpoints, current permission boundaries and manual deployment.
No background agents, nested runners or scheduler activation. DIFF-1 remains
blocked on its separate balance decision.

## Findings in the current framework

| Evidence | Gap | Planned correction |
| --- | --- | --- |
| `.codex/loop.md`, steps 8-9 | A green visual-health gate is equated with the render looking right. | Require technical, coverage and visual-review evidence separately. |
| `.codex/eval-loop.md`, step 3 | Subjective feedback explicitly depends on an optional owner `UX_REVIEW.md` note; direct image inspection has no required rubric or coverage record. | Make model visual inspection mandatory even when numerical findings are empty. |
| `.codex/continue.md` | Producer work waits until the implementation queue empties. | Add initial and periodic audits and prioritize pending fix reviews. |
| `vision/vision.spec.ts` | Main frame sweep uses nine desktop captures at 960x540; it includes two heroes in combat and one boss setting. | Maintain explicit screen, cast, state, device and stage coverage. |
| `vision/renderer-parity.spec.ts` | Seven screens are compared through aggregate metrics; agreement cannot establish composition or readability. | Keep parity and inspect actual WebGL output, including missing states. |
| `src/game/scenes/GameScene.ts:418` | Autopilot suppresses presentation effects through `applyJuice`. | Add normal-play motion/effect evidence alongside deterministic pose captures. |
| `e2e/anim.spec.ts` | Pose selection and retract order are checked, but natural movement and visual rhythm are not judged. | Review timed sequences for anticipation, contact, recovery and continuity. |
| `scripts/weapon-review.mjs`, `scripts/face-review.mjs` | Useful detailed captures exist as separate manual scripts. | Reuse their capture methods in a common review pack. |
| `scripts/run-loop.ps1` | The runner validates a final result line, but does not validate visual evidence or completeness. | Validate review records before accepting DONE or IDLE outcomes. |
| Both files under `vision/` | Shared filenames are overwritten. One spec resets findings while another appends to them; report aggregation depends on execution order. | Give each run/spec distinct outputs and aggregate only after completion. |
| Latest producer log versus owner feedback | A nine-frame sweep declared no defect, followed by owner rejection of faces and joints. | Track this as a visual-review false negative; unresolved feedback prevents another unqualified IDLE or visual approval. |
| `src/game/art/rig.ts`, diagnostic raster | Straight `limbPath` has no opaque middle; `chainPath` pinches the filled limb. Shared primitives also draw face details. | Calibrate review with actual current defects and add meaningful primitive/topology regression checks during implementation. |

Existing checks already cover many important cases: touch input and orientation,
layout occlusion, portraits and fallback, sprite shape, weapon geometry, renderer
parity, self-play and production loading. Extend those checks and reuse helpers.
Do not replace them with a single aesthetic score or weaken their thresholds.
These are framework findings from source inspection, not a claim that a fresh
visual audit of every game screen has already been performed.

## 1. Define the visual standard and coverage catalog

Add `docs/VISUAL_STANDARD.md` with the established art direction, owner-approved
references and concrete examples of acceptable identity, anatomy, materials,
weapon silhouettes, typography, spacing and feedback. Existing screenshots are
comparison evidence, not automatically approved quality baselines. Distinguish
owner-approved references from provisional model judgments.

Add `quality/ui/catalog.json`. Each case has a stable ID, scenario recipe,
required states/regions, device and renderer, dependencies, evidence type and
review criteria. Derive cast, pose and stage inventories from existing registries
and assert that every registered item is accounted for. New scenes, characters,
poses or controls must produce a coverage gap until a case is added. Explicitly
record genuinely unsupported combinations as not applicable with a reason.

| Area | Required inspection |
| --- | --- |
| Screens and navigation | Boot/loading, title, all five selection states, gameplay, result, game over, game complete, and transitions; visible hover/pressed/selected/focus states where implemented. |
| HUD and controls | Both players, full/low/empty HP, score/combo/lives, boss bars and warnings, stage banners, continue countdown/confirmation, touch controls, keyboard/gamepad prompts and overlap cases. |
| Characters and weapons | All five heroes, all enemy/boss kinds, horse and props; all existing poses and both facings; faces, proportions, silhouettes, anatomy, grip, clothing, outlines, clipping and foreground/background separation. |
| Movement and feedback | Idle/walk/start/stop/turn, repeated combos, jump and landing, jump attack, specials/projectiles, hitstun, knockdown/getup, grab/throw, mount/dismount, death and scene transitions. Examine effects during ordinary live play. |
| World and composition | All nine stages and bosses, representative camera positions and edges, crowded combat, shadows/depth, backdrop readability, pickups and effects. |
| Devices and output | Desktop 1280x720 and 960x540; phone 390x844 and 844x390 with touch; resize/orientation changes; actual WebGL rendering, Canvas parity, and a freshly built production sample. |
| Fallbacks | Missing/corrupt portraits and available recovery states, using existing tests as scenario foundations. |

Within every humanoid case, require separate face-humanity and design-fidelity
verdicts, body-proportion observations, and checks for every link in the torso to
shoulder to upper arm to forearm to hand to weapon chain. Also cover neck/head
attachment, hips/knees/ankles/feet, near/far layering and ground contact. A full
frame marked reviewed does not imply these component checks were performed.
Use the per-actor/per-link contract in CHARACTER_GAMEPLAY_REVIEW_PLAN.md.

Coverage is systematic without multiplying every possible axis into an enormous
Cartesian product. Every catalog item must be inspected in its relevant context;
targeted combinations cover shared-renderer risks, and known failures add exact
regression cases. Maintain a list of omitted combinations and their rationale.
Phone emulation is recorded as emulation, not claimed as a physical-device test.

## 2. Generate fresh, inspectable evidence

Add a common capture entry point, proposed as `npm run ui:capture`, with `smoke`,
`full` and `task` scopes. These commands do not exist until implementation.
Use the installed Playwright/canvas dependencies and existing debug bridge.
Own port 5175 for development capture and 4320 for production capture, with no
server reuse. Run browser suites serially to avoid port/contention conflicts.

Each capture creates `artifacts/ui-review/<run-id>/` containing:

- Full viewport screenshots at actual display size, annotated copies and detail
  crops linked back to their full frame. Contact sheets help navigation but are
  insufficient for judging small details by themselves.
- Pose/facing sheets for the whole cast and per-action sequences for all heroes.
- Successful-run motion recordings, timed filmstrips and state/input traces.
  Capture exact tick-by-tick pose transitions for diagnosis and ordinary live
  gameplay with effects enabled for timing, impact and perceived motion.
- A manifest with source commit and hashes of relevant working files, capture
  configuration, viewport/device scale, actual renderer, seed, stage, character,
  pose/tick/time, asset hashes, command exit statuses and artifact hashes.
- A local HTML contact sheet and machine-readable capture/coverage report.

Validate expected scene, character, state and renderer before taking a capture.
Use scene readiness and render completion instead of arbitrary waits wherever
possible. A filename does not prove the intended state was reached. Record
incomplete scenarios, failed captures and missing files explicitly. A partial
run never replaces the last complete report or turns untested cases green.

Use a separate output per suite/spec and a single aggregation step so failure
records survive test ordering and aborted runs. Reject stale, mismatched or
missing evidence. Source/asset changes invalidate dependent coverage; shared
rendering, layout or camera changes invalidate all affected screens. Unknown
dependencies conservatively require a broader recapture. Documentation-only
changes do not invalidate screenshots of unchanged game content.

For model compatibility, provide both still images and timestamped motion frames.
Video-capable reviewers may additionally inspect clips directly. A reviewer must
not claim smoothness from endpoints or a sparse strip; insufficient temporal
evidence remains unreviewed and requires denser capture. Actual frame timing and
capture limitations remain visible in the report.

Real gameplay frames are the acceptance evidence for characters. Isolated
textures, rig overlays and unshaded masks support diagnosis. Each actor crop must
link to an actual unmodified full frame and retain its display scale. Verify that
named combat/boss scenarios actually show the attack/boss, and that required
joints are inspectable somewhere in the sequence; offscreen or occluded content
does not count as reviewed. Live-play checks also exercise action intent and
observable feedback as described in CHARACTER_GAMEPLAY_REVIEW_PLAN.md.

## 3. Require a structured visual judgment

Add `.codex/visual-review.md` and `quality/ui/review.schema.json`. The reviewer
first inspects the result against the visual standard without reading the
implementer's claim that it is better. It then compares matched before/after
evidence and investigates the relevant code. Review work does not edit game
source or verification thresholds.

For each required case, record exactly which evidence was opened, which regions
and motion intervals were inspected, observed defects, confidence, rubric
judgments and remaining uncertainty. Separate observations from hypotheses.
Record positive acceptance reasons as specifically as failures; generic wording
such as "looks good" is insufficient evidence.

Use these dimensions where applicable: composition/hierarchy, text/readability,
character identity/anatomy, weapon/material clarity, motion/physical coherence,
interaction/feedback and consistency across devices/screens.

Split character identity/anatomy into non-compensating checks for a believable
human face, fidelity to the intended character, body proportions, and each joint
connection. Pose-specific intentional occlusion is documented separately from
missing inspection. The schema must reject a generic actor pass with missing
link observations. Skin-color differences, visible pixel counts and matching
joint coordinates are insufficient evidence of a plausible face or connection.

Use an anchored five-level rubric: 1 broken, 2 visibly distracting, 3 functional
but visibly rough, 4 polished within the established style, 5 exemplary. Missing
inspection is `UNREVIEWED`, never a numeric passing score. Every required
dimension needs at least 4 with evidence for release readiness. An average
cannot hide an unreadable label or malformed face. Scores organize judgment;
they cannot prove beauty or replace the underlying observations.

Task acceptance is scoped to its approved criteria and regression neighborhood.
Existing unrelated defects become findings for later tasks; they do not expand
every fix into a whole-game redesign. Overall visual readiness has the broader
catalog-wide bar.

Define finding severity independently from aesthetic score:

- P0: broken rendering/navigation or a critical action cannot be completed.
- P1: major readability, character/weapon identity, clipping or motion problem.
- P2: visible, reproducible polish defect against the recorded visual standard.
- P3: optional direction or preference requiring evidence/owner choice before
  it becomes mandatory work.

Calibrate with existing known-bad weapon paths, flattened sprites, disconnected
bowstrings and approved/correct examples. Add fixtures for covered text, missing
controls and frozen movement. The reviewer must identify what is wrong and where;
merely assigning a low score is not sufficient. Correct examples guard against
inventing issues or endlessly oscillating between equally valid designs.

Include the owner's currently rejected face and joint examples as required
calibration cases, together with detached shoulders, pinched elbows, missing
wrists and floating grips. Confirmed positive examples must also pass. If the
reviewer repeats the earlier false negative on these cases, the framework is not
ready, even if its schema and numerical tests pass.

## 4. Turn observations into root-cause tasks

Maintain a compact tracked findings ledger under `quality/ui/`, linked to the
existing `TASKS.md` queue. Each finding includes:

- Stable fingerprint, severity, case/region and screenshot or timed-frame link.
- Reproduction steps including device, renderer, seed, character and state.
- Observed appearance, expected appearance and user-visible impact.
- Suspected cause, source location, confidence and evidence supporting it.
- A confirmed cause after reproduction/code tracing, or a bounded investigation
  task if the cause remains uncertain. Do not manufacture certainty.
- Proposed smallest fix, acceptance criteria, regression neighborhood and tests.
- Disposition: accepted, duplicate, intended, needs investigation, owner decision
  or detector issue; include rationale and related task IDs.

Producer iterations inspect all evidence in their scheduled slice even when
metrics pass. Reproduce and diagnose defects, deduplicate by cause/component and
case rather than wording, then rank by player impact, frequency, shared reach and
confidence. Promote at most five ready tasks per batch; retain every additional
confirmed finding in the ledger for subsequent batches. Shared root causes should
produce one coherent task, with all affected screens listed.

Keep proposal review before queue insertion. A producer may read code and inspect
the game to investigate, but does not implement fixes. Detector failures become
detector tasks. Owner feedback is durable tracked input with an ID and disposition,
not solely an ignored note in `artifacts/`. Feed each recurring owner correction
back into the standard and a meaningful regression check.

The two explicit face/joint reports in CHARACTER_GAMEPLAY_REVIEW_PLAN.md must
enter that ledger at rollout. Until investigated and addressed they prevent an
unqualified IDLE or visual acceptance; lack of reproduction creates capture or
investigation work. Record which earlier verdict missed the issue. Keep model
resolution separate from actual owner acceptance, and do not ask for approval of
every ordinary repair within this authorized framework scope.

## 5. Route development, review and audits explicitly

Extend the runner with `-Mode Reviewer` and update `AGENTS.md`, all three existing
loop prompts, `FIRST_RUN_PROMPT.md`, `PROJECT.md` and `docs/LOOP_ENGINEERING.md`.
Keep the current queue statuses; add review metadata rather than inventing a
second independent task queue. A compact tracked `quality/ui/state.json` stores
pending review, coverage progress, source fingerprints and last full audit.

The owner-started runner continues to execute one bounded phase per iteration:

1. **Consumer:** implement one task; reproduce the defect; add meaningful tests;
   run relevant gates; capture matched evidence. For visual work keep the task
   `IN_PROGRESS` with review pending. A technically verified local checkpoint may
   be committed, clearly labeled as awaiting visual acceptance.
2. **Reviewer:** a fresh sequential session inspects the exact candidate and
   affected neighbors. Pass marks the task DONE. Failure records actionable
   feedback and returns the same task for another implementation attempt.
   Missing evidence or image capability cannot produce a pass.
3. **Producer:** systematically audit the current catalog slice, diagnose and
   file the next batch. It may also consume findings recorded during fix reviews.

Auto routing prioritizes pending review, then continues an unfinished task.
Between tasks it performs an audit when one is due, otherwise consumes the first
TODO. An initial complete audit is due after framework setup. Later audits are
due after three completed visual tasks, when the queue empties, and after broad
renderer/layout/asset changes. A large audit can span bounded slices; persist its
cursor and retain unresolved coverage instead of claiming completion early.
Start with a maximum of ten catalog cases per audit/review slice, splitting larger
task reviews across slices when necessary. Finish pending audit slices before
starting new unrelated TODO work. Reuse unchanged technical results across those
slices when their fingerprints match.

The existing three-attempt rule counts implementation-and-review attempts on the
same task. Review sessions and capture-only recovery do not consume a new repair
attempt or reset the budget. After three unsuccessful repairs, block with the
evidence and owner action needed. Avoid retrying unchanged evidence indefinitely.

Keep the exact final `LOOP_RESULT` protocol. Before accepting DONE/IDLE, a local
validator checks evidence freshness, required coverage, structured verdicts and
outstanding findings. A mismatched claimed outcome stops with a diagnostic.
`IN_PROGRESS` covers pending review/audit slices; `IDLE` requires no actionable
unreviewed coverage or ready findings within the current audit scope. Explicit
owner-only blocked items are reported separately and do not masquerade as visual
readiness. A genuine new regression stops the runner as today.

Preserve one iteration by default and bounded `-Iterations`. Add optional reviewer
model/profile/provider overrides using the existing provider pattern, inheriting
the selected model when omitted. Never silently substitute models or edit user
authentication. Text-only models can implement/test; a model that can inspect
images must supply visual verdicts. If none is available, stop that review with
the precise capability gap. The same prompts, JSON records and capture commands
remain usable by compatible coding agents outside the Codex runner.

The installed `codex exec --help` confirms image attachments, JSON event output
and output schemas. Preserve the plain-text final loop line; validate the separate
review JSON file locally rather than replacing that final line with JSON. Record
image attachments/viewing events where available to audit whether evidence was
actually supplied. This proves exposure to evidence, not correctness of judgment.
No real model/provider session is launched while developing offline runner tests.

## 6. Verification and completion criteria

Add local schema/state tests and extend the offline runner fixtures. Required
cases include:

- All ordinary tests pass but visual review rejects the candidate: task stays open.
- Old images, modified assets, wrong renderer/state, missing phone/pose coverage,
  absent files or an interrupted capture cannot satisfy completion.
- A declared visual pass without inspected evidence or a compatible image path
  is rejected; inspectable artifacts and reasoned acceptance pass validation.
- A parity failure survives aggregation regardless of spec execution order.
- An unseen catalog state cannot silently disappear from the coverage denominator.
- Repeated findings deduplicate; uncertain causes create investigations; owner
  feedback persists; blocked tasks are never automatically reopened.
- Auto routing honors review, audit cadence, resume cursors, attempt limits,
  bounded runs, locks, provider forwarding and all existing stop outcomes.
- Prompt/capture failures do not cause extra model calls or unlimited retries.
- Reference controls expose known visual defects while correct controls remain
  acceptable. Review disagreement is recorded and investigated, not averaged away.
- A generic frame/actor pass cannot replace missing face or individual joint-link
  observations. Occlusion requires another usable view; wrong mirrored/scrolled
  crop coordinates fail validation instead of inspecting empty pixels.
- Owner-rejected face/joint cases are detected and diagnosed even with green
  existing metrics. Source-only masks support diagnosis but cannot replace the
  required actual-gameplay before/after evidence.
- A filename claiming combat/boss action cannot pass without the required visible
  actor/action. Motion judgments require timed evidence and live-effect coverage.

Run lint, typecheck, unit tests and offline loop tests for framework changes.
Run e2e, signal, vision and prodbuild sequentially when integrating the capture
harness, and before declaring the framework rollout complete. Keep existing
negative controls and production checks. Reuse results only when their recorded
source/configuration fingerprints still match; do not rerun unchanged suites
merely to fill out a report.

Acceptance for this framework upgrade:

1. Fresh full-catalog evidence is captured, viewable and explicitly reviewed,
   including motion, phones, all heroes and all stage/boss families.
2. The reviewer can fail an aesthetically poor result that passes numeric gates.
   It detects the current reported faces and joint defects, identifies individual
   regions and distinguishes confirmed shared causes from remaining hypotheses.
3. Confirmed findings produce a prioritized, deduplicated first task batch with
   root-cause evidence and specific visual acceptance criteria.
4. One rejection/repair/acceptance workflow is proven with offline fixtures and
   the initial real visual audit; stub tests are labeled as such. Real alternate
   provider support remains unverified until exercised with the owner's setup.
5. Framework gates pass, evidence is linked in PROGRESS.md, and local commits
   contain only the relevant iteration's source/configuration/documentation.

For eventual game visual readiness, require a complete current audit, all
mandatory rubric dimensions at least 4, no unresolved accepted P0/P1/P2 visual
defects, and green relevant technical/production gates. Recheck after the last
fix. Model-reviewed readiness is distinct from the owner's final playtest and
release decision. The process can reduce missed details; it cannot guarantee
that every possible UI defect or aesthetic disagreement has been eliminated.

## Implementation order and deliverables

Each row becomes one bounded framework task when implementation starts. This
planning pass does not add or execute the tasks.

| Order | Proposed task | Deliverable |
| --- | --- | --- |
| 1 | LOOP-UI-1: standard and contracts | Visual standard, actor/region/link catalog, face and identity criteria, owner feedback records, rubric/schema, task template and state tests. |
| 2 | LOOP-UI-2: capture and evidence | Actual gameplay frames, actor-linked crops, timed motion/phone evidence, visible-state and freshness checks, isolated reports and evidence index. |
| 3 | LOOP-UI-3: review and routing | Reviewer prompt/mode, producer/consumer revisions, per-link acceptance, feedback closure, bounded audit cadence and offline runner tests. |
| 4 | LOOP-UI-4: calibrate and audit | Detect current face/joint failures, validate positive controls, audit the cast and player actions, diagnose causes and file the first enhancement batch. |

The result is a runnable local workflow, concise review reports with annotated
evidence, a visible coverage backlog, and tasks the loop can implement without
repeated owner micromanagement. Deployment remains an owner-only action.

## Documentation basis

The separation of deterministic checks, recorded execution evidence and a
structured qualitative review follows [OpenAI's eval guidance](https://developers.openai.com/blog/eval-skills).
The game-specific catalog, rubric, cadence and acceptance rules above are proposed
design decisions grounded in this repository and the owner's request.
