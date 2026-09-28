# Visual review standard — version 1

The target is a coherent, readable arcade game with believable stylized people,
recognizable character and weapon identities, convincing motion and carefully
composed screens. A metric passing, an image existing, or a previous task being
DONE is not visual acceptance. The owner is the final judge of satisfaction.

This standard is implemented as the contract foundation in LOOP-UI-1. Fresh
capture, sequential review routing and calibrated model judgment are separate
tasks LOOP-UI-2 through LOOP-UI-4. Until those are implemented, the current loop
does not automatically enforce this protocol. No existing screenshot is silently
promoted to a fresh, inspected or accepted record.

## Evidence before opinion

1. Read the relevant design references and outstanding owner feedback. Identify
   what should be visible without treating source code or an old screenshot as
   proof of quality. Use authored hero traits in HERO_FACE_ART.md and source
   figure briefs for bosses; unnamed troops need believable faces and readable
   roles, not invented historical likenesses. Portraits are identity references,
   not evidence that small gameplay faces are good.
2. Open the unmodified full gameplay frame at its native display size. Identify
   the visible actor, action, facing, scene, device and renderer from the actual
   frame and capture metadata. A filename such as boss_fight cannot prove the
   boss appeared. Review the whole screen first, before overlays or numbers.
3. Open linked face/body crops from that exact frame, at native pixels and a
   labeled nearest-neighbour enlargement. Never smooth, enhance or regenerate
   review evidence. Texture sheets and rig overlays are diagnostic supplements;
   they do not replace gameplay context or motion.
4. Record each catalog criterion separately. Both near and far limbs need their
   own observations. If hidden, too small, off-screen or not inspected, record
   OCCLUDED or UNREVIEWED and request an alternate view. Never infer a pass from
   symmetry, a passing neighbour, high averages or a model's confidence.
5. Follow the same actor through timed action frames and full-speed normal play.
   Effects, shake, flashes and hitstop must remain enabled for movement review.
   Forced poses help isolate geometry but cannot prove transitions feel right.
6. Then inspect source and controlled probes to explain the visible defect.
   Distinguish confirmed causes from hypotheses and revisit the original frame
   to check that the diagnosis explains the observation. File the next bounded
   repair using VISUAL_TASK_TEMPLATE.md; group shared causes, not unrelated art.

## People and motion

| Region | Required judgment |
| --- | --- |
| Human face | Coherent skull, eye line, nose/mouth spacing, perspective, jaw/chin, age and expression. Contrasting dots alone are not a face. |
| Character identity | Distinguishing shape, hair/beard, headgear, age and written traits carry through portrait and gameplay. Color alone is insufficient. |
| Proportions | Head, torso, pelvis and limb lengths suit the design; no unintended distortion across poses or texture margins. |
| Head/neck | Skull, neck and collar attach continuously and turn coherently. |
| Torso/shoulder | Shoulder belongs to the torso; armour overlap does not conceal a gap or floating cap. |
| Shoulder/upper arm | Continuous upper-arm emergence, plausible thickness and attachment. |
| Upper arm/forearm | A readable elbow and plausible bend, without pinched, crossed or hollow fills. |
| Forearm/hand | Wrist joins a real palm with sensible orientation and thickness. |
| Hand/weapon | Palm encloses the shaft/grip; fingers and draw order explain contact. An intentionally free hand must visibly read as free. |
| Hip/thigh, thigh/shin, ankle/foot | Continuous pelvis, knee and ankle construction on each side; sensible boot orientation. |
| Ground/depth | Foot plants, shadows, jumps and landings agree; near/far limbs and neighbouring actors layer correctly. |
| Weapon/silhouette | Assigned weapon has recognizable construction and tip, connected grip, visible reach and no clipping or face obstruction. |
| Movement/contact | Anticipation, strike, hit reaction and recovery convey weight and timing. No limb pops, sliding planted feet, length jumps or drifting grips. |

Review every registered humanoid and pose, both facings, against actual gameplay
at desktop size. Review the complete cast at idle/attack on both phone
orientations, plus Canvas/WebGL parity at the small desktop size. Follow normal
movement and combat on desktop and phone, including bosses, damage, knockdown,
recovery, throws and death. Inspect horse/rider and prop interactions separately.
Unreachable actor/state combinations require a documented catalog correction
with reproduction evidence; they cannot disappear as an unexplained skip.

## Screens and interactions

Inspect boot/loading, title, every hero's focused/unfocused/confirmed selection,
painted and fallback portraits, game, HUD, result, game over and game complete.
Check layout hierarchy, text and Chinese glyphs, spacing, alignment, contrast,
icons, bars, values, focus/selection and feedback at native size. Check clipped
edges, aspect ratio, letterboxing and overlapping layers in both phone
orientations and the two desktop sizes. An enlargement cannot prove readability.

Play every stage opening, crowded encounter, boss and exit. Track camera bounds,
background/foreground separation, shadows, props, projectiles and off-screen
threats. Inspect co-op join and player-two HUD, low health, boss health,
continue/retry countdown, failure and success transitions. Exercise keyboard,
gamepad and touch inputs, including held directions and action feedback. Touch
targets must be distinguishable and reachable without obscuring crucial action;
their intentional absence on a non-touch device requires a concrete observation.

## Verdicts and evidence limits

| Score | Meaning |
| --- | --- |
| 1 | Broken or misleading form/interaction; blocks understanding. |
| 2 | Obvious distracting defect or implausible construction. |
| 3 | Readable but visibly rough; a specific repair is needed. |
| 4 | Coherent and polished at the intended size and in motion. |
| 5 | Exceptionally clear and consistent with the design intent. |

PASS requires score 4 or 5, a concrete observation and inspected current evidence.
FAIL requires score 1–3 and a linked finding. UNREVIEWED/OCCLUDED has no score and
remains unresolved. Never average away a failing face, individual joint, control
or screen. A review slice is accepted only when every required observation passes.
Reviewer confidence cannot replace evidence. Schema-valid prose is not proof of
an honest or correct visual judgment; known-defect calibration and owner retest
remain required. A text-only compatible model may develop or test, but must not
pretend it viewed images or approve the art.

The catalog is a minimum, not a prohibition on noticing new problems. Record
off-catalog discoveries, extend coverage for genuinely new surfaces and retain
the original failed evidence. Repeated misses require reviewing the capture,
rubric and reviewer calibration as well as the game fix. Do not loosen existing
gates to conceal a defect. A justified metric recalibration needs preserved
negative controls and separately recorded visual evidence.

## Durable feedback and bounded iterations

Owner findings remain in quality/ui/findings.json through model repairs and
formal review. Model resolution and owner acceptance are distinct. Record the
owner's actual retest response before marking owner-accepted; silence is not
acceptance. Current ART-17..20 repairs are historical evidence to re-evaluate,
not proof the owner has approved the faces or joints.

The future reviewer should file at most five prioritized, deduplicated tasks per
batch: broken anatomy/controls first, then identity/readability, then polish.
Each task needs a visible symptom, reproducible context, cause confidence,
bounded repair, matching before/after evidence and meaningful regression checks.
The consumer still implements one task per iteration, with at most three attempts
and one repository writer. Missing evidence or image capability is a blocker,
not a no-findings verdict. User acceptance, deployment and the manual deploy.bat
remain owner actions.
