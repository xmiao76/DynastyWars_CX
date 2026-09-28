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

### 2026-09-22 20:42 - HERO-FACE-PLAN (planning attempt 1)

- Status before: owner requested a plan for natural, legend-faithful faces;
  selected naturalistic painted portraits with matching simplified game faces.
- Work completed: documented the five-hero redesign and implementation phases
  in docs/HERO_FACE_PLAN.md. No implementation or queue selection was performed.
- Evidence: portrait.ts shares skull/nose/mouth geometry; figures.ts gives
  Wei Yan a sallow tone despite chapter 53's date-red face and bright eyes;
  Zhao Yun lacks chapter 7's individual broad face/full chin. References are
  linked in the plan, with textual traits separated from artistic choices.
- Visual review: artifacts/vision/select.png (September 20) shows the current
  mask-like shared anatomy. artifacts/look/facesheet.png is an older replaced
  three-quarter design and must not become the new baseline.
- Integration findings: BootScene and existing portrait keys support loaded
  images, but the old bake script shrinks them to 42x54. Plan uses imported,
  content-hashed portrait URLs and preserves stale-manifest protection.
- Files changed: docs/HERO_FACE_PLAN.md, PROGRESS.md.
- Verification: source/saved-image review, primary-text lookup and document
  diff checks only. No game tests or fresh browser captures run this turn.
- Result: planning complete; the game and TASKS.md remain unchanged.
- Local commit unavailable: git add could not create .git/index.lock because
  repository metadata is read-only in this sandbox; permissions left unchanged.
- Remaining work: implement proposed ART-16 and meet its visual and production
  acceptance criteria; existing DIFF-1 remains BLOCKED on its separate decision.
- Next action: capture a fresh baseline and produce the five original painted
  identities following docs/HERO_FACE_PLAN.md when implementation begins.

### 2026-09-20 18:44 - PRODUCER PASS (post-ART-15 signals + frame sweep)

- Status before: queue holds only DIFF-1 (BLOCKED on an owner decision) + 20
  DONE. ART-15 committed and green.
- LOGIC signal: `npm run signal` 13/13 green, zero invariant violations and
  zero page errors across idle, co-op, seeds, weapon, perf and all five
  marathons. No regression. The zhaoyun 9-stage marathon (continues
  0,0,2,1,1,0,1,2,2) reproduces DIFF-1's standing shape, which is the known
  blocked item, not a new finding.
- VISUAL signal: `npm run vision` 5/5 green. All 9 screens pass at the same
  levels as the ART-15 snapshot (static screens byte-identical; combat/idle
  colorRichness within run-to-run jitter, e.g. game_combat 1021->1038).
  Sprite gate 202/202, weapons 34/34, retracts 68/68, renderer parity clean
  on all 7 screens, both negative controls still failing correctly
  (empty-backdrop on shape, flat silhouette on shading), HUD 1/1.
  `findings.jsonl` empty (0 bytes). No UX_REVIEW.md note on file.
- Frame sweep, all 9 judged by eye: title lineup, select portraits, idle,
  both combats, boss night scene, result, game over, complete. NO DEFECT:
  the five ART-15 weapons read in situ (crescent asymmetric, serpent
  S-curved with hanging tassel, spear towering, dao broad, bow strung), no
  clipping, no weapon over a face, no palette surprises.
- Proposals: none. No scratch file written; TASKS.md untouched.
- Files changed: `PROGRESS.md`.
- Result: IDLE - NO NEW FINDINGS. No code touched; tree unchanged from
  c2b3753 where every suite was green.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1 BLOCKED on an owner design decision;
  standing owner items unchanged (local visual/play test, deploy).
- Next recommended task: none available without the owner.

### 2026-09-20 13:56 - ART-15 (attempt 1, approved five-hero scope)

- Status before: IN_PROGRESS. The owner approved legend-faithful silhouettes
  within the existing character style for all five heroes.
- Work completed: extracted shared weapon paths; redrew guandao, serpent
  spear, spearhead, dao and recurve bow; added restrained blade facets and a
  continuous bowstring. Corrected bow/prone grips to keep weapons off faces.
  Raised shared headroom from 24 to 27 based on measured top reach, retaining
  standH, displayed character scale, combat data, assignments and timing.
- Regression evidence: four new checks failed on the original shapes. Exact
  pre-fix paths remain negative controls. A continuity check also caught and
  now rejects a disconnected bowstring. All 374 cast/pose/facing combinations
  keep weapons clear of faces, and existing clipping/reach/tassel gates pass.
- Visual review: matching baseline 1e5e3f4 and final sheets; all five heroes
  across 11 poses in both facings; desktop/phone idle and attack sequences.
  The guandao is pointed and asymmetric, the serpent narrow and undulating,
  the spear ridged, the dao elongated/angled, and the bow visibly strung.
  Evidence and reproducible capture commands: docs/WEAPON_ART.md.
- Verification: lint, typecheck and unit 178/178; e2e 44/44; signal 13/13;
  vision 5/5 including renderer parity and both negative controls; prodbuild
  4/4 including the production build. No thresholds weakened. An earlier
  exploratory browser run was interrupted by a Vite source reload; the full
  suite was rerun successfully with source held unchanged.
- Status after: ART-15 DONE. Older completed queue/history entries archived
  under the repository's size limits. DIFF-1 remains BLOCKED for the owner.
- Remaining work: owner local visual/play test. No deployment or push occurred.
- Next recommended action: npm run dev at http://localhost:5174; inspect
  artifacts/weapon-review/weapon-shapes-after.png and the matching before image.

### 2026-09-20 - MIGRATION-CX (owner-requested framework migration)

- Status before: copied working snapshot from DynastyWars on 2026-09-20 at
  approximately 12:17 America/Los_Angeles; ART-15 IN_PROGRESS, DIFF-1 BLOCKED.
- Work completed: replaced the Claude framework with AGENTS.md, Codex project
  configuration/rules, consumer/producer/continuation prompts, and a bounded
  manual CLI runner with model/provider options and overlap protection.
  Deployment remains owner-only through deploy.bat, fixed to dynasty-wars-cx
  on production branch main. Isolated dev/test/production ports are 5174/5175/4320.
- Preserved game source and unfinished queue from the copy snapshot. The source
  loop remained active and changed afterward; no later edits were synchronized.
  Two inherited temporary art probes received only a concrete context type and
  output-directory creation so lint and a clean checkout work.
- Verification: npm ci; lint and typecheck PASS; unit 165/165 (adjusted probes
  also 2/2 on rerun); e2e 44/44; signal 13/13; vision 5/5 including renderer
  parity and both negative controls; prodbuild 4/4 including the fresh build;
  offline runner 15/15 and deployment script 8/8; script syntax and diff checks.
- Result: copied project and Codex framework ready for owner local testing.
  A local migration checkpoint is saved after this entry. No push, cloud
  creation/deployment, scheduler activation, or real model iteration was run.
- Limitation: Windows sandbox startup returned error 1058 in this host session.
  Checks used approved host execution. Supervise the first real Codex run before
  starting repeated unattended iterations; no sandbox bypass was introduced.
- Status after: ART-15 remains IN_PROGRESS; DIFF-1 remains BLOCKED. Their task
  content/status and the historical archives are preserved.
- Next action: owner runs npm run dev and tests http://localhost:5174, then
  uses FIRST_RUN_PROMPT.md or .codex/continue.md. See docs/MIGRATION.md and
  docs/LOOP_ENGINEERING.md for provenance, provider setup and verification.

### 2026-09-20 13:05 - PRODUCER PASS (the redrawn silhouettes in situ)

- Status before: ART-14 committed and green. The plates were judged by eye and
  the swing captures taken, but the vision frames had not been swept since the
  silhouettes changed.
- NO DEFECT:
    boss_fight       Xu Chu's crescent now shows the 偃月 profile at boss scale -
                     straight back edge, the back spike, the forward-swept
                     point, red tassel at the socket. The one frame that proves
                     the asymmetric silhouette reads at the size the game draws
                     a boss, not just on a plate
    title            all five heroes read: Guan Yu's asymmetric crescent,
                     Zhang Fei's serpent undulating above his head, Zhao Yun's
                     leaf, Huang Zhong's recurve, Wei Yan's broad dao
    game_combat_zf   the serpent's S-curve is unmistakable in the running game,
                     tassel hanging
  No clipping at any frame edge, no weapon over a face, no palette surprises.
- Files changed: `PROGRESS.md`.
- Verification run: the sweep itself. No code touched; tree unchanged from
  d28751c where every suite was green.
- Result: no defect. The reference silhouettes hold at every size the frames
  cover, including the boss scale no plate had shown them at.
- Status after: n/a - producer pass. ART-14 remains DONE.
- Remaining work or blocker: DIFF-1 BLOCKED on an owner decision; standing
  owner items unchanged (look at the game, delete node_modules.stuck/, deploy).
- Next recommended task: none available without the owner.

### 2026-09-20 12:30 - ART-14 (attempt 1)

- Status before: ART-13 committed. Owner's THIRD weapons report: the
  silhouettes are still wrong - naming 张飞's serpent, 关羽's crescent and
  魏延's dao, plus "all of them roughly equally". They did NOT flag Zhao Yun's
  spear or Huang Zhong's bow.
- Diagnosis from reference sources rather than from my own taste: fetched
  Wikipedia's guandao article and re-rendered all five heroes large plus a
  weapon-only extraction. Three errors, each a wrong assumption in my own
  ART-12/13 paths:
    - crescent: I drew a SYMMETRIC two-pronged crescent - horn and flare both
      at fore+13, both pointing forward. The reference is a STRAIGHT back edge
      with a small spike pointing BACK toward the shaft and a convex edge
      sweeping forward to the point; "a heavy blade with a spike at the back"
    - serpent: amplitude ~4.5, so it read as a leaf with a kink rather than a
      snake. Now +-10, and the blade runs fore-6..fore+22
    - dao: a rounded dome tip and a circular belly. Now a straighter spine to
      an ANGLED corner point (the first redraw of the tip still read round, so
      the wedge was sharpened with a straight back segment into the corner)
  Also redrew the ji's wings as FORWARD crescents (the classic orientation),
  for the "all of them" half of the report.
- Measured with the calibrated probe (per-kind dump, so the drivers are known
  rather than inferred): Zhang Fei's serpent now drives attack (59), attack2
  (41) and special (59); the others sit below. windup/recover/jump/hurt each
  came in 1-2 UNDER the previous table because the new crescent's horn is
  shallower than the old -20. The serpent tip was first drawn to fore+25 and
  measured 26 units above the pose space in walk0 against a 24-unit HEADROOM -
  it clipped, so the tip came back to fore+22 and HEADROOM stayed shared.
  Two clipping failures (zhangfei:attack, zhangfei:special) were exactly the
  stale-margin case, fixed by setting the table from the measurement.
- Files changed: src/game/art/draw.ts, registry.ts, TASKS.md, PROGRESS.md.
- Verification run: lint, typecheck, unit 163/163, e2e 44/44 (gamepad spec
  failed once under contention, passed 4/4 alone, full re-run clean), vision
  5/5 (202/202 sprites, 34/34 weapons, 68/68 retracts, parity), prodbuild 4/4,
  signal 13/13, build. In-situ swing captures at real render size for Guan Yu
  and Zhang Fei (artifacts/insitu14-*.png): the wavy serpent blade and the
  asymmetric crescent both read at game size with the tassel hanging. Both
  falsifications re-proven after the redraw: tassel draw off -> gate fails
  0-2 px; walk1 rot -1.5 -> head-cross fails on 5+ kinds.
- Result: all green. The three named silhouettes are redrawn to their
  reference profiles.
- Remaining work or blocker: DIFF-1 still BLOCKED on the owner's call. Stated
  plainly in the task entry rather than hidden: at in-game size these are
  still cel cutouts - the reference weapons also carry a butt counterweight, a
  socket collar and rings, which this round deliberately did not add because
  the owner identified silhouette, not missing details. If the report comes
  back a fourth time, the right move is a side-by-side reference-image
  comparison with the owner, not another guess.
- Next recommended task: none available without the owner.

### 2026-09-20 11:10 - PRODUCER PASS (the phased attacks, in situ)

- Status before: ART-11/12/13 all green, and the vision frames swept. But the
  one view nobody had taken was the ATTACK ANIMATION IN MOTION in the running
  game: ART-11's phases were verified by texture-key sampling plus static
  sheets, and the weapons changed shape afterwards - no frame had ever shown
  windup/strike/recover with the ART-13 spear and dao.
- Captured all four phases mid-swing in the live game (temp spec: mash attack
  one tick at a time, screenshot when the player's texture key reaches each
  new phase; deleted after). 8 frames, two heroes:
  NO DEFECT:
    zhaoyun  windup cocked with the point towering / attack driven forward /
             attack2 high thrust / recover visibly retracted - the whole
             ART-11 cycle readable in the game the owner plays
    weiyan   same cycle with the broad dao; the tassel hangs at the socket in
             every phase
  No clipping at any frame edge, no weapon over the face, no unreadable mass.
- Two selector notes from building the probe: the hero must be found by
  `entity:<hero>:` prefix - taking the first `entity:` sprite finds a soldier -
  and the pass had to be driven a tick at a time because `run()` queues every
  input before the frame renders.
- Files changed: `PROGRESS.md`.
- Verification run: the capture itself. No code touched, tree unchanged from
  00a682f where every suite was green.
- Result: no defect. The attack animation and the new weapons work together
  in situ.
- Status after: n/a - producer pass.
- Remaining work or blocker: DIFF-1 BLOCKED on an owner decision; standing
  owner items unchanged (look at the game, delete node_modules.stuck/, deploy).
- Next recommended task: none available without the owner.

### 2026-09-20 10:20 - PRODUCER PASS (the new weapons in situ)

- Status before: ART-13 committed and green. The weapon sheets were judged by
  eye, but no frame of the RUNNING game had been looked at since.
- Swept the fresh vision frames (all regenerated post-ART-13):
  NO DEFECT:
    title            all five heroes' new weapons read on the line-up
    game_combat      Zhao Yun's pointed leaf towers, tassel hanging - the exact
                     frame the owner's complaint screenshot came from, now
                     fixed in situ
    game_combat_zf   the serpent tip reads above Zhang Fei's head, tassel down
    boss_fight       Xu Chu's crescent + tassel reads at boss scale; soldier
                     jians' disc guards visible
  No clipping, no face overlap, no palette surprises in any frame.
- Files changed: `PROGRESS.md`.
- Verification run: the sweep itself; no code touched, tree unchanged from
  749fda9 where every suite was green.
- Result: no defect. The weapons work at every size the frames cover.
- Status after: n/a - producer pass. ART-13 remains DONE.
- Remaining work or blocker: DIFF-1 BLOCKED on an owner decision; standing
  owner items unchanged (look at the game, delete node_modules.stuck/, deploy).
- Next recommended task: none available without the owner.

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
