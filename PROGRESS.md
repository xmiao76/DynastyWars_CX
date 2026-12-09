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

### 2026-09-29 23:33 - PRODUCER AUDIT (Guan Yu anatomy slice 1 recheck 4)

- Status before: the first ten-case Guan Yu anatomy slice remained routed and
  unaccepted after four reports, with 50 far shoulder-to-grip observations
  still blocked on `LOOP-UI-5`.
- Work completed: captured fresh task-scoped evidence in
  `artifacts/ui-review/20260930062557770-01c7ede7`, independently validated all
  10 cases, and opened all 65 hash-distinct full frames, annotations, native
  face/body crops and the detail sheet at original resolution; the remaining
  retained attack artifacts were verified as byte-identical duplicates.
  Recorded `audit-20260929-05`: 190 visible observations remain PASS, while all
  50 far torso-shoulder, shoulder-upperarm, upperarm-forearm, forearm-hand and
  hand-weapon observations remain OCCLUDED behind the torso, near arm or
  guandao.
- Proposal judgment: no duplicate proposal was filed. Existing finding
  `AUDIT-20260929-FAR-ARM-EVIDENCE` and TODO `LOOP-UI-5` already cover the
  unchanged evidence-detector cause and bounded repair. Hidden anatomy was not
  inferred from symmetry or source code.
- Files changed: `quality/ui/reviews/audit-20260929-05.json`, `PROGRESS.md`.
  The generated capture remains ignored. No source/game code, task status,
  audit cursor, deployment, push, cloud or DNS action changed.
- Verification run: fresh task capture 10/10 PASS; independent `ui:check` PASS;
  visual contracts 115/115 PASS.
- Result: audit remains IN_PROGRESS; this repeated slice cannot be accepted or
  advance until `LOOP-UI-5` supplies visible actor-linked far-side evidence.
- Status after: audit IN_PROGRESS with no accepted report IDs; LOOP-UI-5 TODO;
  LOOP-UI-4 TODO; DIFF-1 BLOCKED on its separate owner decision.
- Remaining work or blocker: producer-audit routing will keep returning this
  slice until a consumer iteration implements LOOP-UI-5 and fresh review turns
  all 50 OCCLUDED observations into evidence-backed PASS or FAIL verdicts.
- Next recommended task: LOOP-UI-5 in a consumer iteration. No nested loop,
  scheduler, push or deployment started.

### 2026-09-29 22:27 - PRODUCER AUDIT (Guan Yu anatomy slice 1 recheck 3)

- Status before: the first ten-case Guan Yu anatomy slice remained routed and
  unaccepted after three reports, with 50 far shoulder-to-grip observations
  still blocked on `LOOP-UI-5`.
- Work completed: captured fresh task-scoped evidence in
  `artifacts/ui-review/20260930052349569-05b7aa4e`, independently validated all
  10 cases, and inspected every distinct full frame, annotation, native
  face/body crop and the detail sheet; hash-identical retained attack artifacts
  were verified as duplicates. Recorded `audit-20260929-04`: 190 visible
  observations remain PASS, while all 50 far torso-shoulder,
  shoulder-upperarm, upperarm-forearm, forearm-hand and hand-weapon observations
  remain OCCLUDED behind the torso, near arm or guandao.
- Proposal judgment: no duplicate proposal was filed. Existing finding
  `AUDIT-20260929-FAR-ARM-EVIDENCE` and TODO `LOOP-UI-5` already cover the
  unchanged evidence-detector cause and bounded repair. Hidden anatomy was not
  inferred from symmetry or source code.
- Files changed: `quality/ui/reviews/audit-20260929-04.json`, `PROGRESS.md`.
  The generated capture remains ignored. No source/game code, task status,
  audit cursor, deployment, push, cloud or DNS action changed.
- Verification run: fresh task capture 10/10 PASS; independent `ui:check` PASS;
  typecheck PASS; lint PASS; visual contracts 115/115 PASS.
- Result: audit remains IN_PROGRESS; this repeated slice cannot be accepted or
  advance until `LOOP-UI-5` supplies visible actor-linked far-side evidence.
- Status after: audit IN_PROGRESS with no accepted report IDs; LOOP-UI-5 TODO;
  LOOP-UI-4 TODO; DIFF-1 BLOCKED on its separate owner decision.
- Remaining work or blocker: producer-audit routing will keep returning this
  slice until a consumer iteration implements LOOP-UI-5 and fresh review turns
  all 50 OCCLUDED observations into evidence-backed PASS or FAIL verdicts.
- Next recommended task: LOOP-UI-5 in a consumer iteration. No nested loop,
  scheduler, push or deployment started.

### 2026-09-29 21:26 - PRODUCER AUDIT (Guan Yu anatomy slice 1 recheck 2)

- Status before: the first ten-case Guan Yu anatomy slice remained routed and
  unaccepted after two reports, with 50 far shoulder-to-grip observations still
  blocked on `LOOP-UI-5`.
- Work completed: captured fresh task-scoped evidence in
  `artifacts/ui-review/20260930042246440-d9598e6f`, independently validated all
  10 cases, and inspected every distinct full frame, annotation, native face/body
  crop and the detail sheet; hash-identical retained attack artifacts were
  verified as duplicates. Recorded `audit-20260929-03`: the fresh pixels again
  support 190 PASS observations, while all 50 far torso-shoulder,
  shoulder-upperarm, upperarm-forearm, forearm-hand and hand-weapon observations
  remain OCCLUDED behind the torso, near arm or guandao.
- Proposal judgment: no duplicate proposal was filed. Existing finding
  `AUDIT-20260929-FAR-ARM-EVIDENCE` and TODO `LOOP-UI-5` already cover the
  unchanged evidence-detector cause and bounded repair. Hidden anatomy was not
  inferred from symmetry or source code.
- Files changed: `quality/ui/reviews/audit-20260929-03.json`, `PROGRESS.md`.
  The generated capture remains ignored. No source/game code, task status,
  audit cursor, deployment, push, cloud or DNS action changed.
- Verification run: fresh task capture 10/10 PASS; independent `ui:check` PASS;
  typecheck PASS; lint PASS; visual contracts 115/115 PASS.
- Result: audit remains IN_PROGRESS; this repeated slice cannot be accepted or
  advance until `LOOP-UI-5` supplies visible actor-linked far-side evidence.
- Status after: audit IN_PROGRESS with no accepted report IDs; LOOP-UI-5 TODO;
  LOOP-UI-4 TODO; DIFF-1 BLOCKED on its separate owner decision.
- Remaining work or blocker: producer-audit routing will keep returning this
  slice until a consumer iteration implements LOOP-UI-5 and fresh review turns
  all 50 OCCLUDED observations into evidence-backed PASS or FAIL verdicts.
- Next recommended task: LOOP-UI-5 in a consumer iteration. No nested loop,
  scheduler, push or deployment started.

### 2026-09-29 20:24 - PRODUCER AUDIT (Guan Yu anatomy slice 1 recheck)

- Status before: the first ten-case Guan Yu anatomy slice remained routed and
  unaccepted with 50 far shoulder-to-grip observations blocked on `LOOP-UI-5`.
- Work completed: captured fresh task-scoped evidence in
  `artifacts/ui-review/20260930032120871-c19d3229`, independently validated all
  10 cases, and inspected every distinct full gameplay frame and native body
  crop; hash-identical retained attack frames were treated as duplicates. The
  fresh pixels reproduce the prior result: 190 visible observations PASS, while
  the far shoulder, upper arm, elbow, wrist, palm and weapon contact remain
  covered by the torso, near arm or guandao in all ten cases. Recorded
  `audit-20260929-02` against the fresh evidence with 50 honest OCCLUDED verdicts.
- Proposal judgment: no duplicate proposal was filed. Existing finding
  `AUDIT-20260929-FAR-ARM-EVIDENCE` and TODO `LOOP-UI-5` already identify the
  unchanged evidence-detector cause and bounded repair. No art defect was
  inferred from hidden anatomy.
- Files changed: `quality/ui/reviews/audit-20260929-02.json`, `PROGRESS.md`.
  The generated capture remains ignored. No source/game code, task status,
  audit cursor, deployment, push, cloud or DNS action changed.
- Verification run: fresh task capture 10/10 PASS; independent `ui:check` PASS;
  typecheck PASS; lint PASS; visual contracts 115/115 PASS.
- Result: audit remains IN_PROGRESS; the repeated slice cannot be accepted or
  advance until `LOOP-UI-5` supplies visible linked far-side evidence.
- Status after: audit IN_PROGRESS with no accepted report IDs; LOOP-UI-5 TODO;
  LOOP-UI-4 TODO; DIFF-1 BLOCKED on its separate owner decision.
- Remaining work or blocker: the producer-audit router will keep returning this
  slice until a consumer iteration implements LOOP-UI-5 and fresh review turns
  all 50 OCCLUDED observations into evidence-backed PASS or FAIL verdicts.
- Next recommended task: LOOP-UI-5 in a consumer iteration. No nested loop,
  scheduler, push or deployment started.

### 2026-09-29 19:29 - PRODUCER AUDIT (Guan Yu anatomy slice 1)

- Status before: calibration complete and the 1,624-case audit not started;
  router selected the first ten Guan Yu desktop/WebGL anatomy cases.
- Work completed: captured and independently validated
  `artifacts/ui-review/20260930022127119-b002d819`, then inspected every
  routed full frame and native face/body crop. The retained 25-frame
  `attack/right` sequence contained five distinct pixel states; duplicate
  artifacts were verified by identical SHA-256 values rather than counted as
  new views. Recorded `audit-20260929-01`: 190 PASS observations cover the
  visible face, identity, proportions, near-side anatomy, legs, ground/depth,
  weapon and silhouette. Fifty far shoulder-to-grip observations remain
  explicitly OCCLUDED because every side-on pose keeps that chain behind the
  torso, near arm or guandao. No hidden joint was inferred from symmetry or
  source geometry.
- Proposal judgment: filed reviewer finding
  `AUDIT-20260929-FAR-ARM-EVIDENCE` as a detector/evidence problem and accepted
  bounded TODO `LOOP-UI-5`. No art defect was claimed from unseen pixels and
  no game/source implementation was changed. The report is valid but not an
  accepted audit slice, so it is intentionally absent from `audit.reportIds`.
- Files changed: `quality/ui/reviews/audit-20260929-01.json`,
  `quality/ui/findings.json`, `quality/ui/state.json`, `TASKS.md`,
  `test/quality/contracts.test.ts`, `PROGRESS.md`. The proposal scratch record
  remains under the ignored capture run. No deployment, push, cloud or DNS
  action.
- Verification run: task capture 10/10 PASS; independent `ui:check` PASS;
  typecheck PASS; lint PASS; visual contracts 115/115 PASS after updating the
  live-state fixture expectations.
- Result: the initial audit is now IN_PROGRESS with an honest evidence blocker;
  no regression was found in the 190 visible judgments.
- Status after: audit IN_PROGRESS; LOOP-UI-5 TODO; LOOP-UI-4 remains TODO;
  DIFF-1 remains BLOCKED on its owner design decision.
- Remaining work or blocker: expose the far-side arm chain in actor-linked
  current evidence, re-review these ten cases to an accepted slice, then
  continue the remaining 1,614 catalog cases and final gates.
- Next recommended task: LOOP-UI-5 capture-evidence repair. No nested loop,
  scheduler, push or deployment started.

### 2026-09-29 18:21 - LOOP-UI-4 (attempt 4)

- Status before: TODO after the owner's explicit re-queue; framework complete,
  but calibration rollout was pending because the recorded motion evidence had
  a 100.20ms maximum gap and remained unresolved.
- Work completed: independently inspected the historical face, joint and weapon
  controls plus the repaired phone motion case
  `artifacts/ui-review/20260929093501156-03a21833`. The final sequence has 32
  exact post-render samples and a 77.9ms maximum gap. It passes interaction:
  weapon contact, hit spark, hurt pose and recoil progression align. It fails
  motion at score 3: windup and recovery each hold one static silhouette for
  several samples, then the weapon and both arms pop directly between poses.
  Revised the real-model calibration record with separate PASS/FAIL judgments,
  linked the failure to OWNER-20260928-JOINTS and completed calibration rollout.
- Files changed: `quality/ui/calibrations/calibration-20260928.json`,
  `quality/ui/state.json`, `quality/ui/README.md`,
  `quality/ui/routing/queue.ts`, `test/quality/contracts.test.ts`,
  `test/quality/routing.test.ts`, `TASKS.md`, `PROGRESS.md`.
  No game code, deployment, push, cloud or DNS action.
- Verification run: lint PASS; typecheck PASS; unit 304/304 PASS; visual
  contracts 115/115 PASS; vision 5/5 PASS including Canvas/WebGL parity,
  202/202 sprites, 34/34 weapons, 68/68 retracts, both negative controls and
  HUD paint. `ui:validate --phase consumer --result IN_PROGRESS` PASS.
- Result: calibration can now route the initial catalog audit; LOOP-UI-4 remains
  IN_PROGRESS because the 1,624-case audit, broader motion coverage and final
  full gates are still open.
- Status after: LOOP-UI-4 remains TODO behind the now-due producer-audit
  slices; calibration rollout complete.
- Remaining work or blocker: inspect the full catalog in bounded audit slices or
  explicitly mark evidence-limited cases unresolved, then run final gates.
- Next recommended task: the router's first producer-audit slice in a fresh
  iteration. No nested loop, scheduler, push or deployment started.

### 2026-09-29 02:55 - OWNER REQUEUE

- Status before: LOOP-UI-4 BLOCKED after the three-attempt guard.
- Work completed: owner explicitly reset LOOP-UI-4 to TODO. Removed the stale
  blocked status and recorded that supervised repair attempts are re-armed.
- Verification run: `npm run ui:route` PASS and selected consumer
  `LOOP-UI-4 (attempt 4)` without `mustBlock`, explicitly noting that the
  owner re-queue re-arms supervised attempts. No code changed.
- Files changed: `TASKS.md`, `PROGRESS.md`.
- Result: LOOP-UI-4 restored to actionable TODO status.
- Status after: LOOP-UI-4 TODO; DIFF-1 remains BLOCKED.
- Remaining work or blocker: unchanged audit workload and final gates.
- Next recommended task: LOOP-UI-4 under the re-armed supervised attempt
  budget.

### 2026-09-29 02:50 - LOOP-UI-4 (attempt 4 guard)

- Status before: IN_PROGRESS after three repair attempts, with one repaired
  motion case passing but the full catalog audit and final gates still open.
- Work completed: ran `npm run ui:route` exactly as required. It selected
  consumer `LOOP-UI-4 (attempt 4)` with `mustBlock: mark BLOCKED, do not
  implement` because three consecutive repair attempts are already recorded.
  No implementation or new capture was attempted.
- Verification run: router decision PASS with the explicit fourth-attempt
  guard. No code checks were run because this iteration changed no code.
- Files changed: `TASKS.md`, `PROGRESS.md`. No `src/`, capture, deployment,
  push, cloud or DNS action.
- Result: BLOCKED - exhausted repair retry budget.
- Status after: LOOP-UI-4 BLOCKED; DIFF-1 remains separately BLOCKED.
- Remaining work or blocker: owner must reset LOOP-UI-4 to TODO to re-arm
  supervised attempts. Remaining work is the 1,624-case review/explicit
  unresolved coverage, broader dense motion evidence and final full
  game/production gates.
- Next recommended task: owner review of the capture fix and an explicit
  re-queue if supervised audit work should continue. No loop, scheduler, push
  or deployment started.

### 2026-09-29 02:37 - LOOP-UI-4 (attempt 3)

- Status before: IN_PROGRESS after two framework attempts; the full catalog
  audit was not started and the best live motion sample gap was 100.20ms.
- Work completed: ran the bounded 80-case smoke capture
  `artifacts/ui-review/20260929091222521-024e0e5f`. It produced 73 valid cases
  and exposed seven phone normal-play cases whose canvas-sized PNGs failed the
  full-viewport provenance check. Fixed `quality/ui/capture/browser.ts` so live
  motion samples composite the canvas into the actual emulated viewport and are
  captured from the exact `postrender` state. The repaired phone case
  `artifacts/ui-review/20260929093501156-03a21833` now validates complete with
  32 full `390x844` frames, 77.9ms maximum sample gap and
  `timingReviewReady: true`; the inspected frame shows the letterboxed game,
  HUD and touch controls in the full phone viewport.
- Verification run: lint PASS; typecheck PASS; unit 303/303 PASS; visual
  contracts 114/114 PASS; offline runner 26/26 PASS; repaired task capture and
  independent `ui:check` PASS. The earlier smoke run correctly remains partial:
  `ui:check` reports 73 captured / 7 failed and cannot count as audit coverage.
- Files changed: `quality/ui/capture/browser.ts`, `TASKS.md`, `PROGRESS.md`.
  No `src/` game-code changes, deployment, push, cloud or DNS action.
- Result: capture provenance and dense phone motion blockers are fixed and
  proven on a real case; LOOP-UI-4 remains IN_PROGRESS because its acceptance
  requires the remaining catalog review and final full gates.
- Status after: LOOP-UI-4 IN_PROGRESS; rollout.calibration remains pending.
- Remaining work or blocker: review the remaining catalog in bounded accepted
  slices (the smoke capture is not an accepted review report), extend dense
  motion evidence beyond the repaired sample, then run the full relevant
  game/production gates. This is attempt 3, so the next routed repair attempt
  must be blocked rather than retried unsupervised.
- Next recommended task: owner re-queue/reset LOOP-UI-4 for supervised audit
  slices after reviewing this capture fix. No loop, scheduler, push or
  deployment started.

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
