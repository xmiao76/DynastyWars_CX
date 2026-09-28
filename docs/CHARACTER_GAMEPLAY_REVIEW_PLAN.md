# Plan refinement: inspect people, connections and gameplay

Status: approved protocol, 2026-09-28. LOOP-UI-1 implements its standard, catalog,
review contracts and durable owner findings. Capture, live prompt/runner wiring
and calibrated audit remain LOOP-UI-2..4. ART-17..20 have since repaired the
historical defects discussed below; fresh formal review and owner retest remain
pending. This document preserves planning evidence, not a verdict on today's art.

## Owner feedback is a required input

Carry these reports into the first implementation/audit as durable findings:

- `OWNER-20260928-FACES`: heroes and NPCs do not read as their intended character
  designs or as believable human faces.
- `OWNER-20260928-JOINTS`: body/shoulder, shoulder/upper arm, upper arm/forearm,
  forearm/hand and hand/weapon connections look wrong.

Both are required defects to investigate, not optional polish preferences. A
previous DONE task, green signal or "NO DEFECT" review does not dismiss them.
Keep the scope of the owner's report distinct from what has been independently
verified; the planning inspection below samples Zhao Yun and ordinary soldiers,
not every hero or boss. Do not report a whole-cast audit from those samples.

The target is plausible human construction and recognizable character identity
in the game as played. Stylization permits simplification, but does not justify
disconnected limbs, incoherent facial landmarks or broken grips. Current sprites
are a rejected baseline. Existing portraits and written character briefs are
identity references to evaluate, not proof that gameplay faces are acceptable.

## Planning evidence and likely causes

The latest producer record at `7bdb84e` calls nine saved screenshots defect-free.
This inspection opened the actual 960x540 `game_combat.png` and `boss_fight.png`
from the September 28 01:33-01:34 capture batch. Preserved local copies are:

- `artifacts/anatomy-review/planning-game-combat.png`
- `artifacts/anatomy-review/planning-boss-fight.png`
- `artifacts/anatomy-review/planning-rig-probe.png` and its JSON measurements

The saved gameplay frames show Zhao Yun and soldiers with small isolated face
marks and angular/pinched limb fills. The painted HUD portrait is substantially
more coherent than the gameplay face. The second image does not visibly establish
the named boss's presence; a filename and a request to spawn a boss cannot prove
that the required subject was visible. These are visual observations from saved
frames, not new live-play captures or proof about every pose. The old capture
pipeline has no per-frame source manifest; this provenance limitation is retained.

A minimal raster experiment executed the current `src/game/art/rig.ts` exports
through the installed TypeScript compiler and canvas library, without changing
source. It drew filled paths without the surrounding body, ink or shading:

| Primitive | Input | Observed result |
| --- | --- | --- |
| `limbPath` | A=(30,40), B=(190,40), widths 20/20 | Two separate end caps; alpha is 0 at (70,40), (110,40), (150,40) and (110,35). |
| `chainPath` | (30,40), (110,40), (190,40), widths 20/20/20 | Pinched strip instead of a uniform bent/straight limb; alpha is 32 at (70,40), versus 255 at the middle joint. |

Source tracing explains this primitive failure: the first arc ends on one side
of the limb, but the next edge goes to the opposite side. The resulting path
crosses back through itself. `chainPath` also crosses from its start cap to the
opposite elbow edge. This is confirmed for the diagnostic inputs above. The
impact across all poses and the full composited cast still needs verification.

`figureShapes` in `draw.ts` uses these helpers for torso, neck, arms, legs and
boots. `drawDetails` uses `limbPath` for nose, brows and mouth; weapons use it for
shafts and grips. A shared primitive defect can therefore affect multiple visual
categories. Other possible causes remain separate: face-landmark placement,
head-to-body proportions, shoulder overlap, hand modeling and draw order. Do not
assume fixing the primitive alone will satisfy the owner's entire complaint.

The current art tests check distinguishable face crops, skin placement, weapon
reach and texture health. Those properties can pass for an implausible face or a
pinched arm. The missing judgment is semantic and anatomical, with geometry tests
providing supporting evidence for specific reproducible defects.

## Required review sequence for each actor

1. Inspect the unmodified full gameplay frame at display size. Identify the actor,
   active action, body silhouette, readable face and held weapon. Assess how the
   figure reads against the backdrop and nearby actors.
2. Inspect linked face and body crops at native pixels and a clearly labeled
   nearest-neighbor enlargement. Crops must come from that real frame. Do not use
   AI enhancement or smoothing that can invent a missing feature or hide a gap.
3. Inspect each visible near/far connection in the table below, and inspect an
   additional pose when a required connection is hidden. Record intentional
   occlusion explicitly; do not equate "could not see it" with "looks correct".
4. Follow the same actor through timed movement/attack frames and normal-play
   footage. Check whether anatomy and contact remain coherent as poses change.
5. Only after recording observations, inspect source, masks and rig overlays to
   reproduce and diagnose. Revisit the unmodified frame to confirm the proposed
   cause explains the visible defect.

For every humanoid, review face plausibility and identity separately:

- Human face: coherent skull, eye line, eye/nose/mouth spacing and perspective,
  jaw/chin, neck attachment, age cues and an expression that reads at gameplay
  size. An arbitrary arrangement of contrasting marks is a failure.
- Character identity: named heroes and bosses match their documented design
  traits across portraits and gameplay, including distinguishing face structure,
  hair/beard, age and headgear. Color or a name label alone cannot establish it.
- Ordinary NPCs: a credible human face and consistent role/age/design treatment.
  Uniform troops may share a design; do not invent individual historical
  likeness requirements for unnamed soldiers.
- Missing or ambiguous target designs: create a bounded design-definition task
  and record uncertainty. Do not fabricate an authoritative "actual face".

| Region or connection | Inspect for |
| --- | --- |
| Head, neck and torso | Head/body proportion, plausible neck attachment, shoulder line, torso/pelvis volume and balanced stance. |
| Body to shoulder | Shoulder seated on the torso, credible arm origin, no detached disc or unexplained gap; armor overlap has a readable construction. |
| Shoulder to upper arm | Continuous silhouette and sensible volume/taper through the shoulder; no abrupt slice, crossed fill or disconnected cap. |
| Upper arm to forearm | Plausible elbow location/bend, continuous volume, no narrow hourglass joint, impossible reversal or unstable length. |
| Forearm to hand | Wrist attachment, hand orientation/size, visible hand construction where required; cuff and skin do not float apart. |
| Hand to weapon | A readable grasp around the intended handle, correct front/back occlusion and wrist orientation; no floating shaft or weapon passing through a palm. A coordinate match alone is insufficient. |
| Hips, knees, ankles and feet | Continuous leg construction, plausible bending and weight, boots attached, ground/shadow contact, no sliding or popping when weight transfers. |
| Near/far limbs and armor | Consistent depth and expected number of visible limbs; distinguish intentional overlap from missing parts and accidental fusions. |

Apply the joint checks to both arms and relevant existing poses, both facings,
all humanoid kinds and differing builds. Do not require two-handed grips in poses
intended to be one-handed. Horse anatomy receives its own applicable limb/contact
checks; humanoid shoulder or hand requirements are not assigned to props.

## Gameplay must be judged as an experience

Supplement deterministic bot traces with short, repeatable player-intent sessions
using real keyboard, touch and gamepad input paths. Cover these intentions:

- Move, stop, reverse and approach an enemy: responsiveness, foot placement,
  facing, depth ordering and readable separation from other actors.
- Attack, chain a combo and recover: a connected body/weapon motion, visible
  anticipation/contact/recovery and feedback aligned with the actual hit.
- Jump, land, use a special, grab/throw and mount/dismount: correct attachment,
  momentum cues, collision presentation and continuity across state changes.
- Read a telegraph, take damage, get knocked down, recover and continue: the
  player can understand cause and effect; effects and overlays do not hide the
  action or contradict HP/state changes.
- Pick up an item, fight in a crowd, join co-op and change stages: ownership,
  HUD feedback, depth, controls and screen transitions remain understandable.

For each session record intended action, input/tick/time, observed response,
relevant sim event/state and verdict. Timed video and dense frame sequences are
required for timing claims; static screenshots cannot establish responsiveness,
smoothness, game feel or fairness. Cover live effects that autopilot suppresses.
Keep exact visual hit/collision mismatches distinct from subjective balance
judgments. DIFF-1 is not automatically unblocked by this review request.

## Per-region evidence contract and gates

Extend the planned review schema with an actor observation list. Each observation
needs `caseId`, `actorKind`, `entityId`, `poseOrAction`, `facing`, `regionOrLink`,
`side`, `frameIds`, `cropBounds`, `timeRange` when relevant, `referenceIds`,
`observation`, `verdict`, `confidence` and linked `findingIds`.

Use verdicts `PASS`, `FAIL`, `UNREVIEWED` and `OCCLUDED`. Inapplicable anatomy is
declared in the catalog with a reason, not silently omitted. An occluded link
requires another visible sample, unless expected occlusion itself is the tested
case and the underlying connection is covered elsewhere. Validate crops against
actual actor/frame coordinates after camera movement, scaling and mirroring.

Report expected, captured, inspected, failed and unresolved counts separately
for actors, poses, regions, actions and devices. Broad statements such as "all
characters look good" cannot satisfy a missing actor/link record. A high frame
score cannot compensate for a failed face or joint. Pose tests passing does not
turn uninspected motion into approved gameplay.

Add geometry checks during implementation for filled limb interiors, path
continuity, self-intersection/pinching, attachment overlap and grip construction.
Calibrate tolerances against intentional taper, armor gaps, occlusion, anti-aliasing
and project-specific builds; do not demand a rigid photorealistic skeleton in
every stylized pose. Test unshaded fills and the final composite because an ink
stroke can hide a missing fill, and armor can bridge unrelated disconnected parts.
Avoid a global "one connected component" rule that passes an incoherent body.

Every new detector must fail when its target defect is deliberately restored.
Keep the current broken primitive paths as negative controls once repaired.
Add separate controls for a detached shoulder, pinched elbow, missing wrist,
floating grip, misplaced facial landmarks and frozen/populated-but-static motion.
Use correct overlaps and proper small-scale faces as positive controls. Small
pose/build variations guard against recognizing only one memorized screenshot.

Before trusting automated visual approval, the model reviewer must correctly
locate and describe every known defect in this required calibration set, and
accept the confirmed positive examples. If it misses the current limb/face
problems, improving the reviewer is still required; green schema validation is
not evidence that visual judgment works.

## Root-cause tasks and feedback closure

An accepted finding contains the exact actor/pose/link, annotated evidence,
observed versus intended appearance, reproducible input, confirmed or suspected
cause, affected shared code, proposed bounded change, visual acceptance criteria
and regression neighborhood. Bundle symptoms sharing one confirmed mechanism;
do not create a separate repair for every character using the same broken helper.

The initial audit should investigate these candidate batches, in this order.
They are planning candidates, not newly filed TODO tasks or a completed cast audit:

| Candidate | Evidence status | What must be proven before closing a later task |
| --- | --- | --- |
| Shared primitive continuity | Confirmed failure in isolated `limbPath`/`chainPath` probes; visible pinches in sampled gameplay. | Valid fill/outline at required angles and bends, with matching gameplay improvement and regressions checked across faces, bodies and weapons. |
| Shoulder, elbow, wrist and grip construction | Owner-reported across the cast; sampled game frames show weak connections. Primitive defects, layering and missing hand form may contribute. | All named links read as connected anatomy in actual gameplay across required poses/facings/builds; diagnosis assigns shared versus independent causes. |
| Gameplay face structure | Owner-reported across the cast; sampled Zhao Yun/soldier faces read as isolated marks. Primitive paths and landmark placement need investigation. | Faces read as plausible humans at display size in gameplay; unchanged color/contrast metrics cannot stand in for this judgment. |
| Named-character identity | Owner-reported; the complete hero/boss comparison remains to be performed. | Separate per-character evidence against documented designs, with no automatic pass from portrait quality or palette differences. |
| Movement/contact/feedback | Full temporal audit still pending. | File only concrete observed problems, with matched action/state traces and motion evidence; do not invent gameplay defects from still frames. |

Consumer iterations fix one accepted cause, run relevant tests and capture the
same before/after gameplay cases. A fresh reviewer checks the requested links,
adjacent anatomy and affected shared cast. On rejection, keep the task open and
retain specific feedback; do not change the rubric merely to accept the result.

Record each owner correction as a visual-review false negative linked to the
earlier verdict. While it remains uninvestigated or reproducibly unfixed, the
producer cannot claim no new findings just because numerical signals are green.
If evidence is missing, capture/investigation is actionable work, not IDLE.
Historical DONE entries remain historical; their acceptance does not suppress
new evidence or successor tasks.

Track model resolution and owner acceptance separately. After verified repairs,
the model may report "ready for owner retest" with matched evidence. Only actual
owner feedback marks owner acceptance. Ordinary repairs within the established
scope proceed without asking the owner to approve every generated task. The
owner's final playtest remains the release decision; do not simulate it.

## Integration into the four framework tasks

- **LOOP-UI-1:** include face/identity and per-link contracts, owner feedback IDs,
  reference status and the region/state coverage denominator.
- **LOOP-UI-2:** capture full gameplay frames, actor-linked crops, near/far joints,
  both facings and normal-play motion; validate that the required subject/action
  is visible before counting a scenario as covered.
- **LOOP-UI-3:** make producer/consumer/reviewer follow this protocol; validate
  missing observations, unresolved owner feedback and honest model/owner status.
- **LOOP-UI-4:** calibrate on the actual current failures, perform the complete
  character/gameplay audit, diagnose causes and file the next enhancement batch.

Implementation acceptance requires a real demonstration that the upgraded
reviewer catches the currently reported faces and connections without a separate
owner prompt for each actor. Coverage and success are reported honestly: no finite
automated audit guarantees detection of every visual or gameplay problem.
