# Progress Log

Add one entry at the TOP after every manual or scheduled iteration - newest
first, so the most recent state is the first thing an iteration reads.

Keep this file short. Once it passes about 500 lines, move the oldest entries to
`PROGRESS-ARCHIVE.md`: every iteration reads this file in full, so an unbounded
history slowly crowds out the work it is supposed to support.

## Template

### YYYY-MM-DD HH:MM - TASK-ID (attempt N)

- Status before:
- Work completed:
- Files changed:
- Verification run:
- Result:
- Status after:
- Remaining work or blocker:
- Next recommended task:

## Entries

### 2026-09-29 01:52 - LOOP-UI-4 (attempt 2)

- Status before: IN_PROGRESS after calibration rollout gating; framework still
  lacked dense motion sampling provenance and structured finding triage fields.
- Work completed: completed the remaining loop-framework changes. Motion capture
  now samples the live canvas on animation frames with the exact visible state,
  preserves repeated samples when the host renders slowly, writes full-viewport
  PNGs plus a 640x360 continuous WebM, and validates trace/frame timestamp
  equality. Review observations require confidence for judged verdicts and no
  confidence for unresolved/occluded cases. Findings now require concrete
  reproduction, observed/expected appearance, impact, cause confidence, bounded
  proposal, disposition/deduplication and priority rank; actionable findings are
  returned in rank order. Updated schemas, contracts, producer/reviewer prompts,
  task template and README. Final real capture
  `artifacts/ui-review/20260929084929221-9999b3ee` validates complete and covers
  idle, windup, attack and recovery; its best maximum sample gap is 100.20ms, so
  motion remains explicitly UNRESOLVED against the 80ms readiness threshold.
- Verification run: lint PASS; typecheck PASS; unit 303/303 PASS; quality
  contracts 114/114 PASS; offline runner 26/26 PASS; e2e 48/48 PASS; vision 5/5
  PASS including renderer parity and negative controls; signal 13/13 PASS;
  prodbuild 5/5 PASS; final `ui:capture` and `ui:check` PASS.
- Files changed: capture types/browser/recipes/manifest and tests; finding/review/
  calibration schemas, types and contracts; findings/calibration records; routing
  ordering; loop prompts, visual task template, README, TASKS.md and PROGRESS.md.
  No `src/` game-code changes, deployment, push, cloud or DNS action.
- Result: loop engineering framework implementation complete. LOOP-UI-4 remains
  IN_PROGRESS for evidence workload, not missing framework code.
- Status after: LOOP-UI-4 IN_PROGRESS; rollout.calibration remains pending.
- Remaining work or blocker: inspect/file the full 1,624-case catalog in bounded
  slices and obtain motion samples at or below 80ms (or inspect a sufficiently
  dense continuous recording) before claiming motion quality or audit completion.
- Next recommended task: continue LOOP-UI-4 with bounded real audit slices and a
  denser motion capture environment. No loop, scheduler, push or deployment
  started.

### 2026-09-28 23:58 - LOOP-UI-4 (attempt 1)

- Status before: TODO after LOOP-UI-3; calibration schema work was partially
  present but state/tests lacked calibration IDs and routing trusted the
  rollout flag without independent evidence verification.
- Work completed: implemented real calibration records and strict rollout
  gating. `quality/ui/calibration.ts` loads tracked records and independently
  hashes every referenced artifact; routing/consistency/validate now require
  verified records and `auditDue` requires a complete assessment, not just
  `rollout.calibration`. Added the portable calibration schema/types,
  positive/negative contract tests, fixture-boundary checks and state wiring.
  Recorded `CAL-20260928-REAL-01` from inspected face, joint and weapon
  before/after sheets, with localized known failures and passing controls.
  Motion remains explicitly UNRESOLVED: the linked normal-play WebM/trace has
  36 screenshots, a 229.86ms maximum gap and `timingReviewReady: false`, so no
  smoothness defect or pass was fabricated. Added the deduplicated historical
  weapon baseline finding linked to ART-15; owner findings remain pending.
- Verification run: lint PASS; typecheck PASS; unit 299/299 PASS; quality
  contracts 110/110 PASS; offline runner 26/26 PASS; vision 5/5 PASS including
  renderer parity and both negative controls; signal 13/13 PASS; e2e 48/48
  PASS; prodbuild 5/5 PASS; `ui:route` selects LOOP-UI-4 attempt 1;
  `ui:validate --phase consumer --result IN_PROGRESS` PASS.
- Files changed: quality/ui calibration schema/loader/types/contracts, routing
  consistency/routing/validate/cli, state/findings, README, TASKS.md,
  test/quality contract/routing fixtures and calibration tests, PROGRESS.md.
  No `src/` game-code changes, deployment, push, cloud or DNS action.
- Result: calibration framework implemented and verified; task remains
  IN_PROGRESS because the full 1,624-case catalog audit and dense motion review
  are not complete.
- Status after: LOOP-UI-4 IN_PROGRESS; rollout.calibration remains pending.
- Remaining work or blocker: capture/review the full catalog or explicitly
  unresolved slices, obtain dense continuous motion evidence, then diagnose and
  file the next ranked enhancement batch. No owner acceptance is claimed.
- Next recommended task: continue LOOP-UI-4 with a bounded real audit slice and
  denser motion evidence. No loop, scheduler, push or deployment started.

### 2026-09-28 20:48 - LOOP-UI-3 (attempt 1)

- Status before: IN_PROGRESS framework wiring task; capture existed but routing
  was still manual prompt reading with no reviewer phase or outcome validation.
- Work completed: implemented the full LOOP-UI-3 routing layer.
  `quality/ui/routing/` adds queue/progress parsing, phase routing
  (review > unfinished task > audit slices > TODO > producer), pending-review
  submission checks, and post-iteration validation with live evidence bytes and
  run provenance. `.codex/visual-review.md` defines the fresh reviewer phase;
  `continue.md` routes through `ui:route`, `loop.md` submits visual work and
  never self-marks DONE, `eval-loop.md` gains bounded audit slices, and the
  runner adds Reviewer mode, reviewer provider overrides, per-iteration routing
  and mandatory `check` gating. Review/state schemas gain task linkage,
  timestamps, pending-review metadata, audit cursor and completion records.
- Verification run: lint PASS; typecheck PASS; unit 289/289 PASS (101 quality
  contract/routing tests); offline runner 26/26 PASS; deploy tests 8/8 PASS;
  e2e 48/48 PASS; vision 5/5 PASS; signal 13/13 PASS zero violations; prodbuild
  5/5 PASS. Live pipeline smoke-tested: capture > submit > route(review) >
  validate, then reverted the smoke submission. No thresholds touched.
- Files changed: routing/queue+consistency+routing+validate+cli, routing tests,
  review/state schemas and types, contracts, capture manifest draft, all loop
  prompts, AGENTS.md, FIRST_RUN_PROMPT.md, PROJECT.md, LOOP_ENGINEERING.md,
  visual-review plan status, UI README, state.json, package scripts, runner and
  runner tests, TASKS.md, TASKS-ARCHIVE.md, PROGRESS.md. No `src/` game-code
  changes in this task.
- Result: LOOP-UI-3 complete. Local checkpoint prepared after verification.
- Status after: LOOP-UI-3 DONE; LOOP-UI-4 TODO; DIFF-1 stays BLOCKED.
- Remaining work: LOOP-UI-4 calibration and full-game audit before the new
  visual workflow is active. No loop, scheduler, push or deployment started.
- Next recommended task: LOOP-UI-4.

### 2026-09-28 13:20 - LOOP-UI-2 (attempt 1)

- Status before: IN_PROGRESS with recipes, manifests, freshness validation and
  per-run aggregation implemented but never proven live and undocumented.
- Work completed: proved every capture path with real runs, all validating
  complete with zero errors: dev pose-probe with native face/body crops plus
  4x face enlargement (guanyu idle, eye-verified real gameplay pixels),
  normal-play motion (39 trace states, 36 timed frames, live keyboard inputs,
  567KB WebM; 230ms max gap honestly recorded as too sparse for smoothness
  claims), title scene, phone portrait + landscape, and production mode on
  owned port 4320 (fresh dist build). `ui:check` re-validates runs and
  `ui:index` rebuilds navigation without duplicating artifacts. Documented all
  three commands in `quality/ui/README.md` (new Capture section) and
  `PROJECT.md`; plan status and `state.json` rollout.capture now complete.
  Added an index-idempotence contract test. Archived ART-2 (queue back to 20
  DONE). No `src/` game-code changes in this task.
- Verification run: lint PASS; typecheck PASS; unit 256/256 PASS (67 quality
  contract tests); vision 5/5 PASS with per-run aggregation verified live
  (runs/<id>/summary.json complete, 5 attempts preserved, findings.jsonl 0
  bytes, last-complete advanced); signal 13/13 PASS zero violations/page
  errors; prodbuild 5/5 PASS. e2e 48/48 green across runs: two parallel full
  runs showed 6 then 3 timeout/timing failures while the owner GA loop ran
  heavy suites concurrently on this host (verified PIDs/ports; GA uses 5177,
  no port conflict); every failed spec passes serially on identical code,
  including finalstage in 43s vs 5.1m under contention. No thresholds touched.
- Files changed: `test/quality/capture.test.ts`, `quality/ui/README.md`,
  `quality/ui/state.json`, `PROJECT.md`, `docs/LOOP_VISUAL_REVIEW_PLAN.md`,
  `TASKS.md`, `TASKS-ARCHIVE.md`, `PROGRESS.md`, plus the prior uncommitted
  LOOP-UI-2 implementation (`quality/ui/capture/`, schemas, `vision/output.ts`,
  `vision/reporter.ts`, `vision/results.ts`, vision specs, `vite.config.ts`,
  `playwright.config.ts`, `package.json`/lockfile with tsx).
- Result: LOOP-UI-2 complete. Local checkpoint prepared after verification.
- Status after: LOOP-UI-2 DONE; LOOP-UI-3..4 TODO; DIFF-1 stays BLOCKED.
- Remaining work: sequential reviewer routing (LOOP-UI-3), then calibration and
  full-game audit (LOOP-UI-4) before the new visual workflow is active.
- Next recommended task: LOOP-UI-3. No loop, scheduler, push or deployment started.

### 2026-09-28 11:19 - LOOP-UI-1 (attempt 1)

- Status before: owner authorized implementation of the approved visual-loop
  plans; filed LOOP-UI-1..4 and selected only the first task for this iteration.
- Work completed: visual standard and actionable finding/task template; versioned
  catalog covers the current 17 humanoids, 11 poses, both facings, nine stages,
  eight scenes, selection states, props/mount, devices and controls. Expands to
  1,624 cases / 30,092 criterion-side observations (coverage required, NOT reviewed).
- Added portable schemas, strict semantic validators, independently discovered
  inventory drift checks, per-link near/far observations, linked face/body crop
  requirements, timed-motion evidence and freshness/reference consistency checks.
  Missing/uninspected evidence, stale fingerprints, low-scored passes and partial
  audits cannot pass the contract. Schema validity does not prove visual quality.
- Owner face/joint reports persist in quality/ui/findings.json with ART-17..20
  repair links; formal new-contract review and owner acceptance remain pending.
  State honestly records capture/routing/calibration pending and audit not-started.
- Files changed: quality/ui, test/quality, standards/templates and integration
  docs, package/lockfile (Ajv), tsconfig, queue/progress and bounded archives.
- Verification run: lint PASS; typecheck PASS; unit 224/224 PASS including 35
  positive/negative contract tests; offline runner 15/15 PASS; diff whitespace
  check PASS. New tests reject dropped coverage and individual joints, stale or
  unverified artifacts, crop-only review, still-only motion and false acceptance.
- Browser/e2e/vision/signal/prodbuild not rerun: this task changes contracts and
  documentation, not game art, UI, simulation or the active runner. Previous
  game-gate evidence remains historical; no new screenshot approval is claimed.
- Result: LOOP-UI-1 complete. Local checkpoint prepared after verification.
- Status after: LOOP-UI-1 DONE; LOOP-UI-2..4 TODO; DIFF-1 stays BLOCKED.
- Remaining work: actual fresh captures/manifests, sequential reviewer routing,
  calibration and full audit remain required before the new workflow is active.
- Next recommended task: LOOP-UI-2. No loop, scheduler, push or deployment started.

### 2026-09-28 10:33 - PRODUCER PASS (quiet hour)
- Status before: only DIFF-1 BLOCKED + 20 DONE; tree clean, no owner input.
- Signals stand green from ART-20; all cheap probe axes already covered.
- Proposals: none. TASKS.md untouched. Files changed: PROGRESS.md.
- Result: IDLE - NO NEW FINDINGS. Standing by for owner retest/decision.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1, LOOP-UI filing, owner retest (all owner).
- Next recommended task: none available without the owner.

### 2026-09-28 09:31 - PRODUCER PASS (quiet hour)
- Status before: only DIFF-1 BLOCKED + 20 DONE; tree clean, no owner input.
- Signals stand green from ART-20; all cheap probe axes already covered.
- Proposals: none. TASKS.md untouched. Files changed: PROGRESS.md.
- Result: IDLE - NO NEW FINDINGS. Standing by for owner retest/decision.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1, LOOP-UI filing, owner retest (all owner).
- Next recommended task: none available without the owner.

### 2026-09-28 08:31 - PRODUCER PASS (quiet hour)
- Status before: only DIFF-1 BLOCKED + 20 DONE; tree clean, no owner input.
- Signals stand green from ART-20; all cheap probe axes already covered.
- Proposals: none. TASKS.md untouched. Files changed: PROGRESS.md.
- Result: IDLE - NO NEW FINDINGS. Standing by for owner retest/decision.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1, LOOP-UI filing, owner retest (all owner).
- Next recommended task: none available without the owner.

### 2026-09-28 07:30 - PRODUCER PASS (quiet hour)
- Status before: only DIFF-1 BLOCKED + 20 DONE; tree clean, no owner input.
- Signals stand green from ART-20; all cheap probe axes covered last hour.
- Proposals: none. TASKS.md untouched. Files changed: PROGRESS.md.
- Result: IDLE - NO NEW FINDINGS. Standing by for owner retest/decision.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1, LOOP-UI filing, owner retest (all owner).
- Next recommended task: none available without the owner.

### 2026-09-28 06:29 - PRODUCER PASS (quiet hour)
- Status before: only DIFF-1 BLOCKED + 20 DONE; tree clean, no owner input.
- Signals stood as green from ART-20 (game code byte-identical); phone axis
 already probed last hour. No new probe with information value available.
- Proposals: none. TASKS.md untouched. Files changed: PROGRESS.md.
- Result: IDLE - NO NEW FINDINGS. Standing by for owner retest/decision.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1, LOOP-UI filing, owner retest (all owner).
- Next recommended task: none available without the owner.

### 2026-09-28 05:35 - PRODUCER PASS (retest packaging + phone probe)
- Status before: anatomy batch DONE and committed; queue holds only DIFF-1
 (BLOCKED) + 20 DONE. Tree clean, no owner commits or UX notes since.
- Signals: not re-run. Game code is byte-identical to the ART-20 green gates
 (13/13 logic, 5/5 visual, empty findings) from 30 minutes prior; per the
 eval-loop's repeat-IDLE guidance this pass probes a new axis instead.
- New probe: fresh desktop/phone-portrait/phone-landscape captures with the
 repaired art (face-review art20). Judged: HUD portraits crisp, new faces
 and gripping hands read at phone scale, touch controls on-screen in both
 orientations, no overflow or page errors. NO DEFECT.
- Owner feedback status: OWNER-20260928-FACES/JOINTS are model-resolved
 through ART-17..20 with matched before/after evidence linked below. Owner
 acceptance still requires actual owner retest; nothing here simulates it.
 Evidence: artifacts/art17-compare, artifacts/joint-review/*before+after,
 artifacts/gameface-review/*before+after+art20, artifacts/face-review/*art20.
- Proposals: none. TASKS.md untouched.
- Files changed: PROGRESS.md.
- Result: IDLE - NO NEW FINDINGS. Model verdict: READY FOR OWNER RETEST.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1 BLOCKED; LOOP-UI framework awaits owner
 filing decision; owner retest of faces/joints pending.
- Next recommended task: none available without the owner.

### 2026-09-28 05:05 - ART-20 (attempt 1)
- Status before: last TODO of the anatomy batch; OWNER-20260928-FACES identity half.
- Audit: extended gameface-review to all 9 bosses (17-kind sheet, idle/attack
 x both facings, native + 4x) plus hero gameplay frames and a scar closeup.
 All 5 heroes match briefs (red/phoenix/beard Guan Yu; dark/fierce/bearded
 Zhang Fei; fair/calm/helmeted Zhao Yun; white/aged Huang Zhong; red/open-eyed
 unbearded Wei Yan, distinct from Guan Yu by gear, jaw and eyes). All 9
 bosses match ART-2 designs incl. Xiahou Dun's socket scar, which reads as a
 wound. Troops are credible uniform humans with role gear, no invented
 designs. No gameplay-vs-doc mismatches found, so no art changed and no
 follow-ups filed.
- Design observations (not defects): lidian/zhanghe share calm+helmet+beardless
 with near-identical complexions, differing only by gear color/cape; Lu Bu's
 conventional sneer is not specifically drawn (no mouth-shape system exists).
 Both are properties of the approved designs, left for the owner to weigh.
- Verification: lint, typecheck, unit 189/189, e2e 48/48, vision 5/5, signal
 13/13, prodbuild 5/5. One co-op signal flake (P2 vanished) on identical
 game code; passed alone in 21s and in full re-run with zero violations.
- Files changed: scripts/gameface-review.mjs, TASKS.md, PROGRESS.md.
- Result: all acceptance criteria met without art changes.
- Status after: ART-20 DONE. Queue: only DIFF-1 BLOCKED + 24 DONE.
- Status after: ART-20 DONE. Queue: only DIFF-1 BLOCKED + 20 DONE (4 oldest
 archived per size limits; ART-10 retained for DIFF-1 evidence).
- Remaining work or blocker: none for this task.
- Next recommended task: none available without the owner.

### 2026-09-28 03:45 - ART-19 (attempt 1)
- Status before: third TODO of the anatomy batch; OWNER-20260928-FACES.
- Audit: new scripts/gameface-review.mjs crops heads from live source art
 for 5 heroes + 3 troops x idle/attack x both facings (native + 4x) plus
 gameplay frames. Diagnosis: mixed perspective - eyes arranged for 3/4
 view while the nose ran to the silhouette like a profile nose, reading
 as an edge notch; far eye a micro-dot that vanishes at display size.
- Repair: nose rebuilt as bridge-between-eyes with inset tip; far eye
 enlarged and pulled toward the pair; near iris gaze strengthened. Brows,
 mouth, headgear untouched. Landmarks extracted into spriteFaceGeometry so
 drawing and gate share one table. Eye-judged after sheets + gameplay:
 all 8 kinds read as plausible humans at display size with distinct
 temperaments; portraits used as identity reference only.
- Tests: test/game/facelandmarks.test.ts asserts relations (tip inset,
 bridge between eyes, far/near area share, shared eye line, mouth below
 nose, forward gaze) over every cast face with real drops; legacy layout
 fails 3/7 as the negative control. Proven red pre-fix, green post-fix.
- Verification: lint, typecheck, unit 189/189, e2e 48/48, vision 5/5
 (202 sprites, both negative controls), signal 13/13, prodbuild 5/5.
- Files changed: src/game/art/draw.ts, test/game/facelandmarks.test.ts,
 scripts/gameface-review.mjs, TASKS.md, PROGRESS.md.
- Result: all acceptance criteria met.
- Status after: ART-19 DONE. Queue: ART-20 TODO + DIFF-1 BLOCKED.
- Remaining work or blocker: none for this task.
- Next recommended task: ART-20.

### 2026-09-28 03:23 - ART-18 (attempt 1)
- Status before: second TODO of the anatomy batch; OWNER-20260928-JOINTS.
- Audit: new scripts/joint-review.mjs crops 7 links from live textures for
 all 5 heroes x idle/walk0/attack/down x both facings (4x nearest, joint
 crosshairs) plus real idle+strike gameplay frames per hero. Verdicts:
 shoulder/torso, shoulder-arm, elbow, neck, hips/knees/ankles/feet and
 ground contact PASS everywhere (ART-17 removed the pinches); forearm-hand
 and hand-weapon FAIL (no hand construction; shafts pass beside sleeve
 stumps); down-pose links OCCLUDED but the pose reads as a fallen fighter,
 with every link covered in other poses. Two capture-script bugs fixed
 along the way (flipped-cell transform, double-mirrored left sampling).
- Diagnosis: missing hands are independent of ART-17 (never drawn, not a
 primitive defect); grip weakness follows from them. Shoulders/elbows show
 no residual defect in these crops.
- Repair: mitten palms on both arms (far behind torso, near over weapon)
 plus two finger bands wrapped across the shaft flanking the grip, in
 figureShapes so the whole cast shares it. Bow verified: adjusted joints
 keep hand and riser together. Eye-judged after sheets + gameplay frames:
 grasps read on spear/pike/glaive/dao/bow, no adjacent breaks.
- Tests: test/game/grasp.test.ts asserts finger skin on both shaft sides
 (floor 2/4; belt occludes the upper band at idle for some kinds).
 Calibrated via stash A/B: pre-fix max 1, post-fix min 2; gate proven to
 fail without hands. A near-mass floor and far-hand probe were measured
 and rejected as non-discriminating.
- Verification: lint, typecheck, unit 187/187, e2e 48/48, vision 5/5
 (202 sprites, both negative controls), signal 13/13, prodbuild 5/5.
- Files changed: src/game/art/draw.ts, test/game/grasp.test.ts,
 scripts/joint-review.mjs, TASKS.md, PROGRESS.md.
- Result: all acceptance criteria met.
- Status after: ART-18 DONE. Queue: ART-19/20 TODO + DIFF-1 BLOCKED.
- Remaining work or blocker: none for this task.
- Next recommended task: ART-19.

### 2026-09-28 02:55 - ART-17 (attempt 1)
- Status before: first TODO of the anatomy batch; owner feedback
 OWNER-20260928-JOINTS plus a confirmed rig.ts probe.
- Work completed: fixed `limbPath`/`chainPath` winding in `src/game/art/rig.ts`
 (each edge now leaves on the same side its cap ends on) with a comment
 recording why the signs must stay consistent. Added `test/game/rig.test.ts`
 (5 tests: diagnostic span, angles/taper, straight/bent chains, plus the
 pre-fix paths kept verbatim as negative controls). Two gates needed
 documented recalibration because solid fills merge split runs: appendage
 floor 0.15 -> 0.08 (population now 0.087-0.807, floor still above the 0
 failure mode) and hero-silhouette floor 0.1 -> 0.09 (guanyu/weiyan 0.0954;
 a true palette swap still scores 0).
- Verification: new gate proven able to fail (4 failed pre-fix, incl. the exact
 probe alpha 32; all pass post-fix). Eye-judged before/after sprite captures
 (hollow vs solid hafts on caocao/lubu down, zhaoyun attack) and gameplay
 frames (solid spear, limbs, crate). Full sequence green: lint, typecheck,
 unit 186/186, e2e 48/48, vision 5/5 (202 sprites, both negative controls
 still failing, incl. appendage 0 < 0.08), signal 13/13, prodbuild 5/5.
 No thresholds weakened without measurement, eye evidence and preserved
 failure modes. Temp capture scripts deleted; evidence kept as ignored
 artifacts/art17-compare PNGs.
- Files changed: `src/game/art/rig.ts`, `test/game/rig.test.ts`,
 `test/game/artquality.test.ts`, `vision/thresholds.ts`, `TASKS.md`,
 `PROGRESS.md`.
- Result: all acceptance criteria met.
- Status after: ART-17 DONE. Queue: ART-18/19/20 TODO + DIFF-1 BLOCKED.
Remaining work or blocker: none for this task.
Next recommended task: ART-18.

### 2026-09-28 02:19 - PRODUCER PASS (anatomy batch from owner rejection)

- Status before: queue held only DIFF-1 (BLOCKED) + 20 DONE. Owner commit
  3ed798a then carried durable feedback OWNER-20260928-FACES and
  OWNER-20260928-JOINTS: gameplay faces, body shapes and joint connections
  are rejected and must be investigated as defects, with my 01:44
  nine-frame NO-DEFECT sweep recorded as a visual-review false negative.
- Signals: not re-run. Tree is clean at 3ed798a (docs-only owner commit);
  game code is byte-identical to the 01:40 green run (13/13 logic, 5/5
  visual, empty findings). Re-running identical suites adds nothing.
- New probe: judged parity-webgl-select and parity-webgl-game_combat by eye
  (the renderer players actually get). They match canvas; no NEW defect
  beyond the owner's reported faces/joints, which display-size inspection
  corroborates (small isolated face marks, weak connections).
- Investigation: read rig.ts `limbPath`/`chainPath` and confirmed the planning
  doc's mechanism from source - the start-cap arc ends on one side while the
  first edge leaves to the opposite side, so the path self-crosses and the
  fill cancels mid-limb. ART-17's root cause is therefore established before
  filing, not assumed.
- Proposals (scratch: artifacts/producer/scratch-20260928-anatomy.md): filed
  ART-17 (confirmed primitive repair, first), ART-18 (joint construction),
  ART-19 (face structure), ART-20 (named identity) as TODO, in the doc's
  candidate order. Rejected a movement/feedback audit (no concrete
  observations; the doc forbids inventing defects from stills). Deferred
  LOOP-UI-1..4 framework tasks (owner still editing that plan).
- Files changed: `TASKS.md`, `PROGRESS.md`.
- Result: COMPLETED - four producer proposals accepted and filed. No code
  touched; no source files edited.
- Status after: 4 TODO (ART-17..20) + DIFF-1 BLOCKED + 20 DONE.
- Remaining work or blocker: ART-17 is the next consumer iteration.
- Next recommended task: ART-17.

### 2026-09-28 02:14 - LOOP-VISUAL-PLAN (planning refinement 2)

- Status before: owner rejected gameplay faces and joint connections and asked
  /plan to strengthen automatic visual/gameplay review and follow-up task creation.
- Work completed: expanded docs/LOOP_VISUAL_REVIEW_PLAN.md and added
  docs/CHARACTER_GAMEPLAY_REVIEW_PLAN.md. Require per-actor face/identity and
  per-link anatomy observations, real-gameplay crops and timed player-action
  evidence, explicit owner-feedback closure, and known-defect reviewer calibration.
- Visual evidence: inspected two saved September 28 gameplay frames (Zhao Yun
  and soldiers), showing small isolated face marks and pinched/angular limbs.
  Preserved copies under artifacts/anatomy-review. These were existing captures,
  not fresh gameplay runs or a complete cast audit; source provenance is limited.
- Root-cause evidence: rasterized current rig.ts without edits. A straight
  limbPath has transparent interior samples (alpha 0) and disconnected caps;
  chainPath produces a pinched strip (alpha 32 at an interior sample). Source
  uses crossed cap-to-edge connections; helpers serve body, face and weapon parts.
  Full-cast impact and other anatomy causes remain for implementation/audit.
- Verification: source/screenshot inspection, isolated canvas diagnostic and
  documentation diff checks. No full game suites, deployment or model loop run.
- Result: planning refinement complete. Live prompts, runner, TASKS.md and game
  code are unchanged. Both plans explicitly say the workflow is not implemented.
- Housekeeping: archived old finished ART-12/ART-13 progress to meet the size
  limit; preserved the latest signal snapshot and ART-10's unfinished DIFF-1 evidence.
- Next action: implement the four planned framework tasks, calibrate on these
  actual misses, then audit the full cast and file the next repair batch.

### 2026-09-28 01:44 - PRODUCER PASS (frame sweep of fresh screens)

- Status before: queue holds only DIFF-1 (BLOCKED on an owner decision) + 20
  DONE. Both signals ran green 10 minutes earlier on this same tree
  (13/13 logic, 5/5 visual, empty findings), so re-running the identical
  suites could add no information; this pass judges the fresh captures
  directly instead, per the eval-loop's standing guidance for repeat IDLEs.
- Frame sweep, all 9 judged by eye from the 01:31-01:34 captures: title
  lineup with controls, painted five-hero select, idle, both combats (spear
  and serpent spear read in situ with tassels), night boss scene, stage
  clear, game over, game complete. NO DEFECT: no clipping, no weapon over
  a face, HUD/portrait/bars all legible, night palette coherent. The 0
  score / 0.0s time on the result screen is the capture harness's synthetic
  state, not a game bug; real scoring is covered by self-play marathons.
- Housekeeping: git log shows ART-16 (bd32785) and the visual-review plan
  (0ea2fe5) are now committed, so the earlier no-restore-point risk is
  resolved. Only this log entry was pending; committed below.
- Proposals: none. No scratch file written; TASKS.md untouched.
- Files changed: `PROGRESS.md`.
- Result: IDLE - NO NEW FINDINGS. No code touched.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1 BLOCKED on an owner design decision;
  LOOP-UI plan pending owner filing decision. Standing owner items unchanged
  (visual/play test, deploy).
- Next recommended task: none available without the owner.

### 2026-09-28 01:40 - PRODUCER PASS (post-ART-16 signals)

- Status before: queue holds only DIFF-1 (BLOCKED on an owner decision) + 20
  DONE. ART-16 done with all suites green; its changes remain uncommitted
  because repository metadata is read-only in this sandbox.
- LOGIC signal: `npm run signal` 13/13 green, zero invariant violations and
  zero page errors across idle, co-op, seeds, weapon, perf and all five
  marathons (zhaoyun 9-stage campaign continues 0,0,2,1,1,0,1,2,2 -
  DIFF-1's standing shape, not a new finding). No regression.
- VISUAL signal: `npm run vision` 5/5 green. All 9 screens pass at the same
  levels as the ART-16 snapshot (static screens byte-identical; combat/idle
  colorRichness within run-to-run jitter). Sprite gate 202/202, weapons
  34/34, retracts 68/68, renderer parity clean on all 7 screens, both
  negative controls still failing correctly, HUD 1/1. `findings.jsonl`
  empty (0 bytes, fresh timestamp). No `UX_REVIEW.md` note on file.
- Proposals: none. No scratch file written; TASKS.md untouched.
- Not filed: LOOP-UI-1 through LOOP-UI-4 from docs/LOOP_VISUAL_REVIEW_PLAN.md
  are framework tasks from a planning document, not findings from either
  signal, so this producer pass does not insert them. They await the owner's
  go-ahead to file as TODO work.
- Test-host note: the Windows webserver-teardown stall recurred after both
  suites (all tests passed, runner hung at shutdown). Stopped only each
  verified suite-owned Vite PID; both suites then exited 0. No thresholds
  touched.
- Files changed: `PROGRESS.md`.
- Local commit unavailable: git could not create .git/index.lock because
  repository metadata is read-only in this sandbox. Permissions left unchanged.
- Result: IDLE - NO NEW FINDINGS. No code touched.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1 BLOCKED on an owner design decision;
  LOOP-UI plan pending owner filing decision; ART-16 + this entry uncommitted
  (sandbox .git read-only). Standing owner items unchanged (visual/play
  test, deploy).
- Next recommended task: none available without the owner.

### 2026-09-28 01:03 - LOOP-VISUAL-PLAN (planning attempt 1)

- Status before: owner requested /plan for a more thorough loop engineering
  workflow covering UI detail, motion, visual judgment and root-cause task creation.
- Work completed: inspected prompts, runner, existing visual/browser checks,
  capture helpers and source. Saved docs/LOOP_VISUAL_REVIEW_PLAN.md with four
  proposed framework tasks; actual framework/game behavior and TASKS.md unchanged.
- Findings: completion rules equate numerical visual health with art acceptance;
  subjective producer input depends on owner notes; desktop/autopilot captures
  omit live effects and systematic device/state review; evidence lacks enforced
  freshness/coverage; shared findings output depends on spec ordering.
- Plan: systematic catalog and visual standard, fresh capture manifests and motion
  evidence, separate sequential reviewer, grounded task proposals, validated
  completion and bounded periodic audits. Preserve model/provider compatibility,
  one writer, attempt limits, current art direction and owner-only deployment.
- Verification: source/document review and installed CLI help; documentation diff
  checks only. No game tests, fresh screenshots or model loop run in this turn.
- Result: planning complete. Proposed commands and reviewer mode do not yet exist.
- Remaining work: implement LOOP-UI-1 through LOOP-UI-4 from the saved plan, then
  consume the findings from its first complete visual audit. DIFF-1 stays BLOCKED.
- Housekeeping: archive the old finished ART-11 entry to keep this log below 500
  lines; retain the older ART-10 entry because it contains unfinished DIFF-1 evidence.

### 2026-09-22 23:43 - ART-16 (implementation attempt 1)

- Status before: owner approved painted portraits and matching gameplay faces;
  implementation resumed across service-interrupted turns as one iteration.
- Work completed: five original 432x480 transparent paintings (1,512,244 bytes),
  identity-specific skull/jaw/nose/skin/beard/age cues, proportional selection
  and HUD face frames, build-owned asset loading and per-hero fallback. Added
  prompts/provenance, repeatable asset preparation and browser capture scripts.
  Combat geometry and ART-15 weapon shapes remain unchanged.
- Verification: lint and typecheck passed; unit 181/181; e2e 48/48;
  vision 5/5 (202 sprites, 34 weapon reaches, 68 retracts, both negative
  controls, HUD and seven-screen Canvas/WebGL parity); prodbuild 5/5 including
  build and exact opaque face samples against all five hashed image assets.
  Signal 13/13, including the nine-stage campaign, with no invariant violations
  or page errors. Vision findings.jsonl is empty. No thresholds were relaxed.
- Test-host finding: ordinary Playwright suites stalled at "Terminating the
  WebServer" after all tests passed. Its Windows cleanup uses taskkill /T;
  stopping only each verified, suite-owned Vite PID let the runner complete
  with exit 0. The first incomplete e2e run was interrupted and fully rerun.
- 429 diagnosis: six recorded Codex task failures reported HTTP 429; the latest
  explicitly occurred during remote conversation compaction. The available
  error events omit provider response body, Retry-After and quota subtype, so
  the precise upstream trigger cannot be established. Codex usage reported
  ordinary usage allowed, no spend-control block and 62% weekly remaining.
  This is separate from the game and Windows test-server shutdown. Continued
  local work with small requests; did not alter credentials or evade limits.
  Recovery reference: https://developers.openai.com/api/docs/guides/rate-limits
- Visual evidence: artifacts/face-review/*{before,after}.png; color/grayscale,
  live selection, HUD and gameplay on desktop and both phone orientations.
  Five distinct anatomies remain legible at display size. Gameplay deliberately
  remains simplified. artifacts/weapon-review/*faces-after.png covers all five
  heroes, eleven poses and both facings; shared-cast probe found no face overlap.
- Files changed: hero art/assets, loader, selection/HUD sizing, supporting
  unit/browser/production checks and scripts, PROJECT.md and hero-face docs.
- Status after: ART-16 DONE. Old finished queue/history entries archived under
  size limits. DIFF-1 remains BLOCKED on its separate owner decision.
- Local commit unavailable: git add could not create .git/index.lock because
  repository metadata is read-only in this sandbox. Permissions left unchanged.
- Next action: owner visual/play review. No push or deployment occurred.

### 2026-09-19 15:10 - ART-10 (attempt 1) + a DIFF-1 finding

- Status before: only DIFF-1 in the queue, blocked. Rather than make an unasked
  balance change, went back to the fourth defect the owner confirmed in ART-9 -
  "they don't look like the specific heroes" - which is the one that round
  addressed least.
- ONE CLEAR ERROR, live since ART-1: 关羽 Guan Yu is named for 面如重枣, 美髯
  and 卧蚕眉 - "reclining silkworm" brows, meaning THICK and curved. The
  `phoenix` row gave him `browWeight: 0.95`, the SECOND LIGHTEST of the six
  face kinds. One of the three features the sources name him for was drawn
  backwards. Now 1.32, with the steep -0.55 angle softened to -0.36 because a
  silkworm brow curves rather than slants.
- One mismatch, and labelled honestly as a judgement call rather than a
  citation: `sharp` - severe and hard - carried the lightest brow of the six at
  0.8, which reads as delicate. Now 1.06. No source describes those brows.
- Checked the other three and LEFT THEM ALONE, which is worth recording because
  the temptation was to tune all five: 张飞's 豹头环眼 already has the round
  glare and the largest head, 赵云's 浓眉大眼 already has thick brows and big
  eyes, and 黄忠 already has the heaviest brows and hooded eyes.
- A DIFF-1 FINDING, free and worth having: `git log src/core` since the
  measurements were filed is EMPTY. The sim is deterministic and nothing under
  it has changed in fifty-odd commits, so the difficulty numbers in DIFF-1
  still stand exactly as measured - the owner's decision rests on current data
  and does not need re-measuring first.
- Files changed: `src/game/art/faces.ts`, `TASKS.md`, `PROGRESS.md`.
- Verification: lint, typecheck, unit 155/155, e2e 43/43, vision 5/5 with the
  sprite gate 148/148 and renderer parity, prodbuild 4/4, signal 13/13, build.
  `FACES` is shared with the in-play face, so the sprite gates were the ones
  that mattered here. One signal contention flake (guanyu's 2-stage marathon),
  which passed alone in 36s with no violations and then passed in a full
  re-run - signal guards this project's load-bearing property, so it was
  re-run rather than reasoned away.
- Result: the five read as five specific people rather than five complexions.
- Status after: ART-10 DONE. Queue has only DIFF-1 BLOCKED.
- Remaining work or blocker: DIFF-1 needs a person. Nothing else is ready.
- Next recommended task: none exists.
