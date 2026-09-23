# Hero face redesign plan

Planning date: 2026-09-22. Implementation is tracked as ART-16; see
HERO_FACE_ART.md for the delivered assets, capture commands and design notes.

The owner selected naturalistic painted portraits based on Three Kingdoms
legends, with matching simplified faces during gameplay. This supersedes the
earlier constraint to retain the existing portrait drawing style. Scope is the
five playable heroes: Guan Yu, Zhang Fei, Zhao Yun, Huang Zhong and Wei Yan.

## Visual target and source standard

Use the descriptions in Romance of the Three Kingdoms as the primary likeness
brief. These descriptions constrain an original interpretation; they cannot
establish an exact historical likeness. Record what comes from the text and
what is an artistic choice. Do not use an actor or another game's face as the
identity reference.

| Hero | Textual basis | Painting direction |
| --- | --- | --- |
| Guan Yu | Chapter 1: deep date-red face, red lips, phoenix eyes, thick silkworm brows, long beard. | Dignified mature face; long narrow eyes beneath thick curved brows; dark flowing beard; rich red-brown skin with natural variation. |
| Zhang Fei | Chapter 1: leopard-like head, round eyes, powerful jaw and tiger-like whiskers. | Broad powerful head; alert rounder eyes held in natural eyelids; substantial jaw; dense coarse beard and moustache. Darker weathered complexion is an artistic choice, not a literal black mask. |
| Zhao Yun | Chapter 7: thick eyebrows, large eyes, broad face and full chin; commanding presence. | Broad cheek and jaw structure, full strong chin, clear attentive eyes and a composed expression. Avoid the current narrow shared jaw. Clean-shaven presentation is an artistic choice. |
| Huang Zhong | Chapter 53: nearly sixty and exceptionally capable; the accompanying poem mentions white hair. | Vigorous older warrior; believable forehead folds, crow's feet and cheek volume; white-grey hair, brows and beard. Beard styling and specific wrinkles are artistic choices. |
| Wei Yan | Chapter 53: date-red face and bright, star-like eyes. | Ruddy complexion and clear intense gaze. Give him his own jaw, nose and brow structure, distinct from Guan Yu. Beard choice is artistic, not established by this passage. |

Primary references checked during planning:

- [Chapter 1](https://zh.wikisource.org/wiki/三國演義/第001回)
- [Chapter 7](https://zh.wikisource.org/wiki/三國演義/第007回)
- [Chapter 53](https://zh.wikisource.org/wiki/三國演義/第053回)

Use a consistent painted finish, soft directional light, restrained highlights,
natural skin transitions and hair texture. Anatomical differences must carry
identity even when the clothing, labels and colors are hidden. Keep subtle
natural asymmetry and character-specific expressions. Color accents and
headgear should remain recognizable alongside the gameplay figures.

## Findings from the current implementation

- `src/game/art/portrait.ts` shares skull landmarks, nose and mouth geometry
  across all heroes. `faces.ts` primarily varies eyes and brows. The saved
  current selection frame shows smooth, mask-like faces with similar anatomy.
- `figures.ts` calls Wei Yan's complexion sallow and hard; chapter 53 instead
  explicitly describes a red face and bright eyes. Zhao Yun's broad face and
  full chin are not represented by individual skull geometry.
- `artifacts/vision/select.png` is the latest inspected selection capture,
  dated September 20. `artifacts/look/facesheet.png` is an older September 19
  capture of the replaced three-quarter portraits; it must not be reused as
  the implementation baseline.
- Current procedural portraits are 216x240 textures. The old, separate
  `scripts/bake-art.mjs` path produces 42x54 portraits and is unsuitable for
  the new paintings.
- `BootScene.ts` supports preloaded portrait textures, and
  `ensurePortraitTextures` already preserves a texture that exists. Those
  integration points can accept paintings without replacing the combat engine.
- Earlier stale-manifest failures are documented in `vite.config.ts` and
  tested in `prodbuild/prodbuild.spec.ts`. The new assets need build-owned URLs.
- Existing portrait tests check the procedural renderer's exact colors,
  coordinates and symmetry. They do not establish likeness or naturalness.

## Implementation sequence

Track implementation as one explicit owner-requested enhancement, ART-16,
with these phases. Follow repository attempt limits and local commit rules.
The plan itself does not change the ready queue or mark face work complete.

1. Capture a fresh baseline and author five identity briefs.
   - Capture the running selection screen, HUD and combat heads for all five.
   - Record source traits, artistic choices, headgear, skin, age and beard in
     a small hero identity catalog used to guide portraits and sprite art.
   - Keep the baseline and review sheets under ignored `artifacts/`.

2. Produce five original painted portraits.
   - Use the built-in image generation workflow, one asset per hero. Start
     with Guan Yu and Zhang Fei to establish contrasting anatomy and a common
     finish, then use that finish as reference for the remaining three.
   - Create high-resolution masters and consistent near-frontal head-and-
     shoulder compositions with room for the complete headgear and beard.
     Request real transparency, without labels, borders or baked UI.
   - Inspect each result for anatomy and textual fidelity. Revise defects
     before treating the images as final; image generation alone is not QA.
   - Target 432x480 shipped PNGs, preserving the existing 9:10 portrait ratio.
     Keep roughly 6% safety room around the headgear and essential face area.
     Target at most 1.5 MiB combined for the five shipped portraits.
   - Save selected source assets inside the repository and keep generation
     briefs/provenance. Exploratory outputs remain untracked. Final portraits
     are intentional source assets; build output and review captures are not.

3. Load the paintings reliably in selection and HUD views.
   - Add an explicit typed hero portrait catalog with Vite-imported asset URLs
     under `src/game/art/portraits/`. Vite supplies content-hashed build URLs
     and resolves the configured base path.
   - Preload those five known images in BootScene before entering the title.
     Keep the existing `portrait:<hero>` keys and procedural missing-image
     fallback. A failed individual load must not hang boot or erase other art.
   - Keep the new portraits independent of the legacy baked manifest and its
     42x54 key-color preparation. Preserve existing manifest regression tests.
   - Make all portrait placements preserve aspect ratio. Verify that texture
     swaps do not stretch faces, clip hair or reset intended display sizing.
   - Update facesheet capture to read both image and canvas texture sources;
     its current direct `toDataURL` call only works for canvas textures.

4. Match gameplay faces to the painted identities.
   - Add per-hero skull width, jaw/chin shape, nose, complexion, facial hair
     and age cues to the existing rig and drawing code. Use the identity
     catalog rather than changing generic face kinds shared by enemies.
   - Simplify small faces deliberately: prioritize brows, eye aperture,
     jaw/beard silhouette and skin value. Blend the head into neck/headgear
     with compatible shading rather than pasting a detailed photo onto a body.
   - Apply identity changes consistently to procedural portrait fallbacks.
   - Preserve world geometry, actor scale, combat behavior and the verified
     ART-15 weapon shapes. Review all eleven poses and both facings, including
     hurt/down poses and head/weapon clearance across the shared cast.

5. Review visual evidence and verify the shipped build.
   - Compare baseline and new five-hero sheets at native texture size and
     actual desktop display sizes: selection 136x152, roster 88x96, HUD 54x60.
     Capture actual phone portrait and landscape layouts as well.
   - Review faces without labels/clothing and in grayscale. A reviewer must
     be able to match them to the individual briefs; five differently colored
     versions of one face fail this review.
   - Require natural eyelids/irises, readable mouths, coherent lighting,
     recognizable age and beard forms, and agreement between portrait and
     gameplay face. Clear anatomy and likeness are visual acceptance criteria;
     aggregate color metrics cannot certify either.
   - Retain relevant procedural fallback tests. Add checks for complete and
     unique hero-to-asset mapping, real image loading, stable dimensions,
     missing/corrupt image fallback and production asset requests. Deliberately
     duplicate one mapped portrait and break one URL to prove checks fail or
     exercise the expected fallback. Do not relax unrelated visual thresholds.
   - Check Canvas/WebGL parity and the existing clipping, scale, weapon reach,
     face clearance and animation gates. Extend production checks to confirm
     the five painted images actually render in `dist/`, and stale legacy
     manifests cannot override them in normal play.
   - Run lint, typecheck, unit tests, e2e, vision, signal and prodbuild;
     prodbuild includes the production build. Browser suites own port 5175,
     production checks own 4320, and manual development uses 5174.
   - Update PROJECT.md's programmatic-art description to reflect the selected
     original painted assets, record evidence and results in PROGRESS.md, and
     mark ART-16 DONE only when its acceptance criteria pass. Commit only the
     enhancement's source assets/code/docs/tests. No push or deployment.

## Deliverables and completion

Deliver five shipped portraits, reproducible identity briefs and asset
provenance, matching gameplay faces, reliable portrait loading/fallbacks,
before/after desktop and phone evidence, and passing required checks. Present
the finished contact sheet to the owner for visual assessment; do not claim
an exact historical reconstruction or infer likeness from automated gates.

Planning verification: code inspection, saved-image review and primary-text
checks only. No game checks or fresh browser captures were run in this turn.
