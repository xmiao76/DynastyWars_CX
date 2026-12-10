# Local verification

## Executed checks

| Check | Observed result |
| --- | --- |
| Dependency install and production build | A source snapshot previously built after `npm ci`. The release rebuild refreshed that snapshot and reused its isolated install with the identical lockfile. With Node.js 26.13.1 and Vite 7.3.8, all output paths and SHA-256 hashes matched the workspace build. |
| Unit and run checks | 21 passing tests. Coverage includes buffered input and J+K priority, contact and whiffs, hit-stop, depth and jump height, throw-through, grips, attack caps, fixed-tick movement, seed replay, wave locks, boss thresholds, volley lane lock and interruption, all medal conditions, Continue rollback, clear bonuses, arcade ranks and local records. |
| Production Chrome, 1280×720 | Started from title, defeated the first opponent, verified the grab, pummel and directional throw through keyboard input, paused and resumed, and verified restart, mute persistence and focus handling. Deliberate defeat restored the opening encounter via Continue. |
| Production Edge, 1920×1080 | Repeated the opening fight, keyboard motion and grappling tests, pause, restart, mute persistence and focus checks. The deliberate defeat sequence ran in Chrome. |
| Final production browser suite | Seven checks passed with `node node_modules/playwright/cli.js test --workers=1 --trace off`. The suite runs its deliberate defeat check once, in Chrome. The three Guan Yu pages contain 157 frames combined, the four regular enemy pages contain 125, and Yu Jin's two pages contain 98. Original and review material remain in the development tree. |
| Strike contact poses in Chrome, 1280×720 | A controlled run played all four combo strikes facing right on the lit prow and facing left on the darker command deck. Each strike used its contact frame on the first damage tick, with a shared foot origin through the flip. |
| Grok video-derived walk in Chrome, 1280×720 | The live scene selected walk frames from the archived Grok source during real keyboard input. The browser recording shows idle, an approach, a confirmed jab, and return to idle, facing right on the prow and left on the command deck. |
| Muse video-derived jab in Chrome, 1280×720 | The live atlas used the selected Muse frames in both facings. The controlled jab selected its contact on tick 6, dealt 9 damage once, held the contact through hit-stop, and showed early and late recovery at the grounded pivot. The hit spark used the measured height of the weapon in the contact frame. |
| Muse video-derived slash in Chrome, 1280×720 | A second keyboard press on the confirmed jab chained into the new slash in both facings. The controlled slash selected its contact on tick 8, dealt 13 damage once, and held the contact pose through hit-stop. The blade, trail and spark aligned in the reviewed contact frames. |
| Four-hit ground combo in Chrome, 1280×720 | Confirmed the jab, slash, rising slash and heavy cut from keyboard input in both facings and returned to ready. Each strike displayed its authored contact and held it in hit-stop. The rising slash dealt 17 damage on tick 10. The heavy cut dealt 24 damage and knocked the target down on tick 13. |
| Dash strike and neutral jump chop in Chrome, 1280×720 | Double-tap movement then J landed the dash strike in both facings for 20 damage. K followed by J once airborne landed the neutral chop in both facings for 18 damage. Both knocked the target down and returned to ready. The dash advanced about 51 simulation pixels by contact. The neutral chop connected about 63 pixels above the deck with zero horizontal drift. The rendered root matched the simulation position at both contacts. |
| Moving jump slash and Dragon Cleave in Chrome, 1280×720 | The moving slash dealt 15 damage in both directions after advancing about 55 simulation pixels and while still about 49 pixels above the deck. J + K hit and knocked down one soldier on each side for 28 damage per target and charged 8 HP total. Both moves used their own authored contact frames. |
| Dash stride and neutral jump in Chrome, 1280×720 | A double-tap played the dedicated dash frames and moved about 129 simulation pixels from first tap to stop in each facing. A neutral K jump played distinct takeoff, apex, descent, and landing frames at the simulation's position, then returned to ready. |
| Guan Yu's damage reactions in Chrome, 1280×720 | In a controlled Motion Test, a Sword Soldier dealt 9 damage and triggered recoil. A Brute dealt 23 damage and triggered knockdown, protected wake-up and return to guard. Both sequences kept the rendered root aligned in both facings. Fatal hits played the collapse through the frozen combat clock and held the grounded pose through the Continue prompt. A separate midair defeat rendered the fall down to the deck with the combat altitude frozen at 36.6 px. |
| Sword Soldier signature strike in Chrome, 1280×720 | The AI raised its sabre before damage, used the contact pose on tick 28, dealt 9 damage once, and held the pose during hit-stop. It played its recovery and returned to its original guard. Both facings kept their deck origin. A 36 px keyboard sidestep before contact avoided the strike. |
| Spearman thrust on the gangplank in Chrome, 1280×720 | At 134 px on the same lane, the AI dealt 12 damage once on tick 35 in either facing. The contact pose held through hit-stop. A 24 px keyboard sidestep avoided the thrust and a jab interrupted the recovery on tick 58. Stepping back to 149.2 px also avoided damage while staying in the lane. |
| Archer on the Archer Deck in Chrome, 1280×720 | The Archer drew and held the bow, fired one arrow on tick 58 from the authored bow position in each facing, and returned to the lowered guard. A same-lane shot dealt 10 damage. Keyboard sidesteps of 30 px on either side avoided damage and rendered Guan Yu on the correct side of the arrow. A jab during the draw canceled the shot. The transformed collar and Guan Yu's hand aligned within one pixel at grab and release in both facings. |
| Brute on the Burning Deck in Chrome, 1280×720 | The same-lane strike dealt 23 damage and knocked Guan Yu down on tick 53 in both facings. The Brute rejected a grab and absorbed a jab on tick 17 of the armored windup, with a visible block at the chest. A 48 px keyboard sidestep avoided damage. Guan Yu stepped back into range and interrupted the recovery with a 9-damage jab on tick 87. |
| Yu Jin's sabre sequence in Chrome, 1280×720 | The Command Deck director selected the two-hit sabre from phase one. The low cut and high return stroke used different poses and effect heights on ticks 29 and 44. Against a stationary same-lane player, the hits dealt 12 damage each on ticks 29 and 48 in both facings. The second hit landed after the first hit's invulnerability elapsed. |
| Yu Jin's lane charge in Chrome, 1280×720 | Each facing used all six stride poses and traveled 468 px on the same lane before recovery. A stationary target 216 px away took 21 damage and fell. A separate phase-three fixture showed Yu Jin turn and reuse the stride in the other direction. A 36 px keyboard sidestep cleared both passes and the second pass used its 55-tick recovery. |
| Yu Jin's signal and volley in Chrome, 1280×720 | Crossing 60% HP selected the pennant signal. The Sword Soldier and Spearman entered 22 and 60 ticks after the signal on tick 35. The volley held its original lane and dealt 21 damage on tick 55. A 36 px keyboard sidestep cleared it. The run tests also checked that hit-stop holds the warning and an interrupted command clears it. |
| Yu Jin's leap and guard burst in Chrome, 1280×720 | The leap followed the simulation height and traveled 140 px. The blade contacted at deck height on tick 47, dealing 21 damage. Six keyboard jabs in succession triggered the closed guard tell. The outward sweep dealt 15 damage on tick 24 and the 38-tick recovery displayed its own poses. |
| Yu Jin's damage and defeat in Chrome, 1280×720 | A 9-damage jab held the recoil through hit-stop in both facings. Dragon Cleave did 28 damage and played knockdown and wake-up. A fatal jab cleared the pending reinforcement. Guan Yu finished his jab recovery and Yu Jin dropped his sabre, then held his grounded pose from tick 40 to the score tally at tick 89. In a separate jump-chop finish, the combat state froze with Yu Jin about 85 px above the deck and Guan Yu about 91 px above it. Both rendered fighters landed before results. |
| Grappling in Chrome, 1280×720 | Grabbed a moving soldier, pummelled while retaining the hold, and released into flight in both facings. The illustrated hand and collar anchors matched at hold and release. Each throw hit two secondary targets and earned Line Breaker in the controlled browser scene. |
| Guan Yu's idle and grapple transitions in Chrome, 1280×720 | All eight idle poses played with a common grounded origin in both facings. Catch, brace, pummel and release kept the hand within one pixel of the collar for each grabbable role. The direct throw, reverse throw, lethal pummel, grip timeout and interrupted grip used their corresponding poses. Real keyboard input recorded the idle, approach, grapple, pummel, throw and full return to guard in a 4.05-second clip. |
| Regular enemy motion and reactions in Chrome, 1280×720 | Each role rendered all six step poses in both facings and used its authored recoil when hit. Sword Soldier, Spearman and Archer stayed within one pixel of the hand at grip, pummel and release in both facings. Each returned to its simulation root during flight, registered deck contact and played its wake-up. The same throws registered both secondary targets for Line Breaker. A fatal throw kept each victim in flight to the deck before selecting its defeat pose. The Brute played its knockdown, protected wake-up and grounded defeat in each facing. |
| Network and fonts | The browser smoke tests observed no console errors or external HTTP requests. The two Latin families, subset Chinese font and game media are served locally. |
| Production build under a subdirectory | Chrome and Edge started Arcade at `/red-cliffs/` on a case-sensitive local HTTP server. Both loaded all nine atlas pages, all three font families, and their other runtime requests under the mount, without console or page errors. Web Audio started after interaction, and the mute setting survived reload. Chrome displayed the missing-asset screen when the fleet texture returned HTTP 404. |
| Production tab switching | The desktop Chrome and Edge windows emitted `blur`, `hidden` and `visible` with focus emulation disabled. Switching away with a movement key down paused the game. On return, Resume left Guan Yu stationary until a fresh movement key was pressed. |
| Static package contents | The build contains 47 files totaling 12,929,312 bytes. The inventory contains runtime assets and license notices. The scan found no source video, source maps, AI provider endpoints or recognizable credential markers. [Runtime software notices](../public/assets/THIRD-PARTY-SOFTWARE.txt) |
| FFmpeg extraction | Decoded all 145 native frames of the original Grok walk and all 144 or 240 native frames of each selected Muse clip. The atlas builder verifies their source hashes, re-extracts the selected samples, keys the cyan plates, and aligns the sprites to a shared ground origin. |
| Art rebuilds | The four regular enemy atlas rebuilds reproduced their updated texture pages and timing metadata byte for byte in isolated directories. Yu Jin's two texture pages and timing metadata also matched in a separate rebuild. |

The opening fight and motion test used normal keyboard events in both production browsers. The tuning replays fed recorded inputs through the live Chrome scene and checked the result screens, medals and rank labels. **Retry Arcade** restored the Prow and reset the score. **Retry This Seed** restored the same formations and reset the score on both Remix seeds. Combat feel through the complete route still needs a hands-on pass.

## Grok Web MCP

The extension opened Video mode and saved the text-to-video deck-fire test. The original decoded at 960 × 960, 24 fps, and 6.04 seconds. The flames stayed within the fixed cyan frame in the samples reviewed. The image-to-video attempt stopped before submission because the composer did not show the reference attachment. The test clip is archived locally at `art/references/video/deck-fire-grok-mcp-01.mp4`.

## Muse-Chat MCP

Muse accepted the Guan Yu reference and returned fifteen downloadable image-to-video MP4s. All decoded at 960 × 960 and 24 fps. Dragon Cleave, the standalone flinch, and the fall-and-rise clip ran ten seconds each. The other clips ran six seconds. The first jab and rising slash exceeded the frame bounds, and the first moving jump slash altered the blade's shape. The wider plate yielded usable material for all eight weapon attacks, the sprint and neutral jump, and the hit, knockdown, wake-up and defeat poses from the fall-and-rise take. The standalone flinch cut off the blade. The provider left the exact model ID undisclosed. [Generation record](../art/references/generation.json)

After the subscription changed, Muse generated a Spearman clip with 240 decoded frames at 960 × 960 and 24 fps. The extraction uses 15 frames for one left-facing thrust from the 10-second take. The subsequent Sword Soldier request reached the usage limit. [Original Spearman clip](../art/references/video/spearman-thrust-muse-01.mp4)

## Pacing and rank checks

The deterministic driver used ordinary movement and combat inputs. Each run visited all six sections and encountered all three boss phases.

| Scripted run | Clear time, rounded | Score | Rank | Continues | Mastery medals |
| --- | ---: | ---: | --- | ---: | --- |
| Arcade, direct | 3:47 | 8,154 | B | 1 | Deck Tactician |
| Arcade, fast | 3:12 | 8,770 | A | 0 | Deck Tactician |
| Arcade, tactical | 3:12 | 8,952 | S | 0 | Line Breaker, Deck Tactician, Steady Nerve |
| Remix 1729, direct | 4:30 | 7,759 | B | 2 | None |
| Remix 5020, direct | 4:22 | 7,786 | B | 2 | None |

The earlier Arcade replay reached the Command Deck at 8 HP and missed both early mastery medals. The revised direct replay reached it at 47 HP. The first Prow soldier now lasts through the full four-hit chain. The Gangplank's second wave lines up a throwable Sword Soldier ahead of two Spearmen, and the Archer Deck's first wave brings two Sword Soldiers past the oil barrel. The Foredeck's large heal sits beside the exit lane.

The tactical run used the Gangplank throw-through and Archer Deck barrel before playing the Command Deck without taking damage. Its six deck splits were 17.8 s, 26.6 s, 23.4 s, 29.8 s, 33.3 s and 60.8 s. The comparable fast route had a 55.9 s Command Deck clear and earned fewer skill points. Both runs passed the Arcade personal-best eligibility check.

Rank thresholds are C at 5,000, B at 7,100, A at 8,500 and S at 8,900. The clear bonus starts at 1,600 time points and reaches zero at eight minutes. A six-minute clear earns 400 time points, plus 500 for clearing without a Continue. The six-minute target and the rank spread for human first clears still need hands-on samples.

## Full Arcade keyboard runs

The browser driver sent `KeyboardEvent`s through the game's window listeners while the development build ran at its normal cadence. The game handled live input buffering, audio, hit-stop and rendering. These headless runs cleared all six decks and all three Yu Jin phases. Enter retried Arcade and returned to the Prow at 120 HP and zero score in both browsers.

| Browser and viewport | Sound | Clear time shown | Score | Rank | Continues | Medals |
| --- | --- | ---: | ---: | --- | ---: | --- |
| Chrome 158.0.8127.108, 1280×720 | On | 3:21 | 8,918 | S | 0 | Line Breaker, Deck Tactician |
| Edge 158.0.4370.61, 1920×1080 | Muted | 3:34 | 8,194 | B | 1 | Deck Tactician |

The underlying game times were 201.73 and 214.98 seconds. Chrome recorded a ranked personal best. Edge fell on the Burning Deck. Continue restarted that encounter at 120 HP and restored the entry score of 2,650 from 2,985 at defeat. The continued clear remained ineligible for an Arcade personal best. The local results screenshots are `art/evidence/arcade-keyboard-chrome.webp` and `art/evidence/arcade-keyboard-edge.webp`.

Start `npm run dev` on its default port and run either command in a separate terminal. Pass the dev URL as the final argument when using a different port.

```sh
node scripts/verify-keyboard-run.mjs chrome
node scripts/verify-keyboard-run.mjs msedge
```

## Browser evidence

The local capture `art/evidence/chrome-motion-sheet.webp` shows idle, walk, confirmed strike and ready stance. The local recording `art/evidence/guan-yu-grok-walk-in-game.mp4` shows the video-derived walk in both facings. [Original Grok reference-to-video MP4](../art/references/video/guan-yu-walk-grok-01.mp4)

Additional attack, hazard, and encounter review captures are archived locally in `art/evidence/`.

To reproduce the development-browser replay, start `npm run dev` first, then use the following in a separate PowerShell terminal.

```powershell
$env:FLEET_REPLAY_DIR = 'art/raw/tuning-replays'
npm test -- test/playthrough.test.ts
node scripts/verify-replay.mjs art/raw/tuning-replays/arcade-tactical.json
node scripts/verify-replay.mjs art/raw/tuning-replays/remix-1729.json
```

With the development server running, `node scripts/verify-combat-poses.mjs` checks the live atlas source hashes and records Guan Yu's locomotion, eight weapon attacks and damage reactions, plus the four regular enemy signature attacks, to `art/raw/video-walk-in-game.webm`. It checks all four enemy gaits, recoil, armor and grab resistance, and the hero's idle, grip, pummel, throw and recovery poses. It verifies nonfatal and fatal throws, timeout and interrupted grip in both facings. It saves JPEGs to `art/raw/strike-review/`. Pass the dev URL as the first argument if the server is on a different port.

`node scripts/verify-boss-poses.mjs` runs the Command Deck fixtures through Yu Jin's director and the live sprite renderer. It checks the attack tells and contacts, hit-stop, wake-up in both facings, ground and midair finishing blows, the result delay, and Retry Arcade. It saves the boss JPEGs in the same directory.

## Release checks still open

- Complete full hands-on runs in both intended desktop browsers. Review the grappling transitions at normal speed against all grabbable roles, crowd and hazard tells with sound muted, and the mastery setups during ordinary keyboard play.
- Validate the six-minute pacing target and rank spread against human first-clear, score-focused and fast runs. The owner handles Cloudflare Pages deployment.
