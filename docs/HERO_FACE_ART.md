# Hero face artwork

ART-16 replaces the five hero portraits with original naturalistic paintings.
The textual traits and their primary sources are in HERO_FACE_PLAN.md. This is
an interpretation of the novel's descriptions, not an exact historical likeness.

## Identities and integration

- Guan Yu: date-red complexion, long narrow eyes, curved heavy brows, long beard.
- Zhang Fei: broad head and jaw, round alert eyes, dense coarse facial hair.
- Zhao Yun: broad face/full chin, substantial brows and large attentive eyes.
- Huang Zhong: vigorous older face, weathered skin and white-grey hair/beard.
- Wei Yan: ruddy face and bright open eyes, his own square jaw and strong nose.

The paintings use near-frontal bust compositions and consistent warm light.
Skin texture, beard style, headgear and costume details are artistic choices.
The full bust is shown in the large selection panel; a proportional face frame
improves legibility in the roster and HUD. The face frame intentionally crops
the long beards below the chin. Full busts extend to the bottom portrait edge.

Gameplay retains simplified faces in the existing rig. Hero-specific cheek,
jaw/chin, nose, mouth, skin, beard and age cues live in hero-identity.ts and are
also used by procedural fallbacks. Combat geometry and weapons are unchanged.

BootScene loads Vite-imported image URLs before entering the title. The five
432x480 transparent PNGs total 1,512,244 bytes, below the 1.5 MiB budget. Build
hashes prevent stale portrait URLs. A missing/corrupt image uses that hero's
procedural portrait; a legacy manifest cannot replace a painted hero identity.

## Asset provenance

Shipped source images: src/game/art/portraits/*.png.
Generation briefs and refinement prompts: HERO_PORTRAIT_PROMPTS.json.
Source/output SHA-256 hashes: src/game/art/portraits/provenance.json.

The original transparent masters are retained locally in ignored
art/raw/portraits/{hero}.png. Run `node scripts/prepare-portraits.mjs` from the
repository root to reproduce the shipped sizes using those masters. The script
preserves alpha, contains without stretching, reserves top clearance, compresses
losslessly and enforces the combined budget. Raw masters and review captures
are excluded from commits; the five shipped PNGs are intentional source assets.

## Review and verification

Run `node scripts/face-review.mjs after` to capture the actual loaded portraits,
grayscale faces, selection screens and five gameplay views on desktop and both
phone orientations. It owns port 5175 and closes its server/browser afterward.
Evidence is in artifacts/face-review; `before` captures preserve the baseline.

Run `node scripts/weapon-review.mjs faces-after --quick` to check the shared cast's
face clearance and capture all hero poses in both facings with the new heads.
Evidence is in artifacts/weapon-review. The normal unit suite also checks all
374 cast/pose/facing combinations, animation reach, clipping and weapon shapes.

Required gates: `npm run lint`, `npm run typecheck`, `npm run test`,
`npm run e2e`, `npm run vision`, `npm run signal`, `npm run prodbuild`.
Production checks compare opaque face pixels from the running dist build with
the shipped PNGs and require content-hashed requests. Browser tests exercise
missing/corrupt images, selection texture swaps, HUD and legacy-manifest safety.
PROGRESS.md records the actual check results and any host limitations.
