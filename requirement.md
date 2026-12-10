# Red Cliffs Ablaze · 赤壁烽火

## Complete implementation plan for a realistic browser beat ’em up

Build a single-player browser game from an empty repository. The player controls **Guan Yu / 关羽**, fighting with a guandao across the burning, chained fleet at **Red Cliffs / 赤壁**. The run begins with one soldier on the prow and ends in a duel with **Yu Jin / 于禁** on the command deck. Victory opens a results screen where the player can immediately retry the fixed stage or play a seeded variation.

The game draws on the belt movement, crowd fights, weapon reach, and pacing of *Warriors of Fate / 吞食天地2：赤壁之战*. Give it original artwork, animations, layouts, interface, music, and sound. Detailed illustrated realism is a release requirement. A visually convincing Guan Yu who is fun to control matters more than the number of frames or enemies produced.

### 1. What ships

| Area | Finished game |
| --- | --- |
| Scope | One hero, one fleet stage, five encounters leading to one boss arena, four regular enemy roles, and one three-phase boss. The opening decks serve as the small playable demo during development. |
| Run length | Target about six minutes for a successful fixed Arcade run, measured from gaining control to defeating Yu Jin. Start around 40 opponents including the boss and reinforcements. Adjust wave sizes after playtesting. |
| Play loop | Title → single-hero ready screen and controls → short stage intro → fleet battles → boss → victory and results. On defeat offer Continue, Retry, and Title. Pause and restart work without reloading the page. |
| Replay | Fixed Arcade, same-stage seeded Remix, scoring and ranks, three mastery medals, local records, and immediate retries. |
| Delivery | Static desktop-browser game for manual Cloudflare Pages deployment. All finished media ships with the game. Runtime needs no AI provider, keys, login, backend, or paid service. |

Additional heroes, stages, multiplayer, inventories, and equipment systems are outside this plan. The fleet and its command deck are the complete battlefield. Build and polish this route before considering further content.

### 2. Start from an empty repository

1. Initialize Git and scaffold **TypeScript, Vite, and Phaser**. Add development, type-check, test, build, and local production-preview commands. Keep one keyboard-playable test scene accessible during development.
2. Use the currently configured **Muse-Wonder-Full-1.0-contributor** as the lead coding and orchestration model where available. Keep the lead agent responsible for implementation, asset processing, browser inspection, debugging, and verification. Media providers can be called separately.
3. Inventory actual tools for image generation, reference-based editing, image-to-video generation, start/end-frame control, downloading, segmentation, frame extraction, atlas packing, browser automation, and screenshots. Record what was tested, which provider/model actually ran, and which capabilities remain unavailable. A model picker or image-input capability alone does not demonstrate generation.
4. Keep editable sources, generation records, and processing scripts in development directories. Put only approved runtime atlases, metadata, scenery, UI assets, and audio in the shipping asset tree. Use existing authorized access and quotas. Keep secrets out of Git and browser files. Leave purchases, new billing, production configuration, and deployment to the owner.
5. Create the first test space with a ground plane, a shadow, depth markers, a movable actor, and one damageable target. Debug shapes are acceptable here. Replace them for the visual acceptance test.

Keep the implementation small enough to debug one hit or one wave in isolation:

| Component | Owns |
| --- | --- |
| Game scenes and input | Loading, title/ready, gameplay, pause and results; keyboard actions, short input buffering, focus changes. |
| Fighter simulation | Ground and air movement, action state, hit/hurt volumes, damage, throws, hit-stop and invulnerability. Each simulation tick emits events for presentation. |
| Animation and feedback | Select atlas poses from fighter state and timing data; place sprites and shadows, play sound, and apply camera effects. Keep the visible contact pose aligned with the simulation tick. |
| Encounter director | Deck bounds, camera locks, waves, attack slots, authored hazards, boss thresholds and seeded variant selection. Keep wave layouts in data so balance changes are easy to replay. |
| Run and records | Encounter checkpoints, score events, medals, results, continue tracking and local records. Reset run data between attempts while preserving eligible personal bests. |

### 3. Prove the art and animation workflow first

**First playable proof:** at normal game size, the player must be able to idle, walk, approach a target, strike it once, and return to idle. Record the sequence in the browser. This becomes the visual baseline for every later move.

**Create the reference.** Paint or generate a full-body master Guan Yu in a side or slight three-quarter view. Lock the face, beard silhouette, head-to-body proportions, garment layers and palette, hand spacing, guandao shaft and blade length, camera, scale, and light direction. Create a ready pose, a ground line, a weapon clearance guide, and a scale chart. Keep the master immutable. Use the same chart for each enemy and a distinct reference for Yu Jin. Muse Image, GPT Image, or another accessible image tool may be used after verifying its capabilities.

**Make and retrieve a real motion clip.** Use any accessible image-to-video model; do not depend on a single provider. Muse video, Grok Imagine Video, or another configured video model may each be used after verifying its capabilities, and when one is unavailable, rate-limited, or produces a rejected clip, try another. Record which provider and model actually produced each clip. Supply the approved character image as the reference. Request one action, a locked camera, fixed scale, full body and weapon in frame, stable light, plain contrasting background, and minimal motion blur. For a walk, request a cycle in place. For an attack, specify preparation, contact, and return to ready. Use start/end controls when supported. Save and locally decode the original video before counting a generation as successful.

After the pilot passes, use this video-to-sprite workflow for new character actions. Track each required action as planned, generated, extracted, accepted in game, or replaced with a matching rig. Record why a replacement was necessary. Produce moves in milestone order so each batch is tested in a fight before generating the next batch.

**Turn motion into responsive sprites.** Extract candidate frames, remove the background, and hand-select anticipation, contact, follow-through, and recovery. Align feet against a shared ground origin and keep the same pixels-per-unit throughout. Preserve the intended jump or lunge once across art and code. Retain per-frame offsets when trimming transparent bounds. Pack accepted sprites into transparent atlases and store frame order, individual durations, pivot, loop mode, and named gameplay markers. Record source, prompt, model, reference image, settings, and processing command for each accepted clip.

**Test motion in context.** Inspect idle → walk → attack → idle at normal speed, facing both directions, against bright fire and dark water. Check for beard or face drift, changing grips, bending or cropped blades, inconsistent scale, sliding feet, cutout halos, blurry contact, and snapping loops. Match the visible blade contact to the damage tick. Review the Guan Yu throw and a separately placeable victim reaction next, using a shared grip point and release tick. Test alignment with a moving victim.

**Bound the experiment.** Spend at most three generation attempts per action within the available budget. Re-extract or retime a sound clip before generating another. When a move still fails, use a matching textured 3D rig rendered to sprites, or a high-quality textured 2D skeletal rig. Keep camera, materials, and weapon proportions consistent. If video access is missing, save the reference and runnable shot brief, mark video generation pending, and continue simulation, encounters, and tests with provisional art. The final media deliverable includes a real, traceable video-derived action in play. Placeholder shapes, independent unrelated frame generations, and unverified provider claims cannot satisfy the visual milestone.

| Character or asset | Minimum coverage for production |
| --- | --- |
| Guan Yu | Idle, walk, dash, rise/air/land, four ground strikes, two jump attacks, dash attack, grab hold, pummel, throw and release, Dragon Cleave, hit, knockdown, wake-up, defeat. Reuse transitions where the motion reads correctly. |
| Sword Soldier and Spearman | Each needs an identifiable silhouette and weapon, a readable signature strike, and recovery. Share compatible locomotion, damage, grab, airborne-thrown, landing, and defeat motions. |
| Archer and Brute | Bow raise, aimed hold, release and flinch for the Archer. Heavy windup, armored swing, long recovery and visible grab resistance for the Brute. Add locomotion, damage and defeat for each. |
| Yu Jin | Ready stance, sabre sequence, lane charge, turn for second charge, flag signal, volley cue, leap/landing, guard burst, recovery, damage, defeat. Reuse the validated charge for both passes. |
| Fleet and effects | Six identifiable deck compositions using modular hulls, railings, masts, flags and river parallax. Create crates, barrels, food, arrows, fire and mast warnings, grounded shadows, hit effects and legible HUD art. |

### 4. Build the movement and combat rules

Use a fixed gameplay tick, initially 60 Hz, with rendering independent of simulation speed. Represent horizontal position, ground depth, and airborne height separately. Place shadows and sort fighters by ground depth while drawing airborne bodies above their shadows. Movement, damage, invulnerability, collision, and attack windows belong to game code. Atlas metadata synchronizes them with the art.

| Player input | Behavior and feedback |
| --- | --- |
| WASD or arrows | Move along the deck and across its depth. Horizontal input controls facing. Double-tap forward to dash. |
| J on the ground | Buffer a short four-hit chain on confirmed hits: shaft jab → slash → rising slash → heavy knockdown. A miss has visible recovery. During a dash, J gives a knockdown attack. |
| K, then J in the air | Jump. J performs a neutral jump chop or moving jump slash according to movement. Height and depth both matter to whether the blow connects. |
| Move into grab range, then J or direction + J | Enter a hold on a vulnerable soldier. Neutral J pummels up to three times. Direction + J throws and takes priority over pummel. A thrown body can hit other soldiers once each. Brutes and Yu Jin resist and give visible feedback. |
| J + K | Dragon Cleave / 青龙斩, a short invulnerable sweep. Resolve the chord before consuming either key. Charge a small HP cost once if it connects, even against a group. Leave at least 1 HP. A whiff has recovery. |
| Walk over food | Pick up a steamed bun, roast chicken, or other clearly drawn heal when eligible. Give visual and audio feedback. The player can leave food on the ground by walking around it. |
| Enter, P or Esc, M | Enter starts, confirms, or selects a retry. P or Esc toggles pause. M toggles mute. Show controls on the ready and pause screens. Clear held input on focus loss. |

Give each attack data for reach, lane tolerance, startup, active and recovery ticks, damage, knockback, armor, and hit-stop. Track targets already struck by an attack instance so one overlap across multiple frames deals one intended hit. Use matching hurtboxes, hit reactions, knockdown, wake-up protection, and health for both sides. Limit screen shake to readable levels and reserve the strongest feedback for heavy contact. The HUD shows Guan Yu’s HP, score, combo, and the name and health of the last enemy hit. Bring up the boss bar on the command deck.

### 5. Author one complete fleet stage

Give players time to read one new threat before mixing it with familiar ones. Use short travel beats, encounter camera locks, and a visible **GO** arrow after each clear. The following counts and times are an initial tuning budget including travel. The fixed Arcade layout must provide a fair opportunity for every mastery medal.

| Section | First fixed Arcade layout | Purpose | Budget |
| --- | --- | --- | --- |
| 1. Prow | Begin on a safe patch with one visible Sword Soldier. Introduce the remaining soldiers in two small waves with staggered entries. Place a breakable crate and steamed bun. | Teach movement, four-hit combo, grab, throw and healing. Allow a throw into a group. | 6 soldiers · 40 s |
| 2. Gangplank | Alternate visible entrances for three Sword Soldiers and four Spearmen. Place at least two potential secondary targets behind a throwable soldier. Preserve a sidestep lane on the narrow bridge. | Bait a thrust, step out of its lane, then throw through the line. | 7 · 50 s |
| 3. Archer deck | Four Sword Soldiers and two Spearmen screen two Archers. Place a reachable oil barrel near a group. An explosion can hurt Guan Yu and enemies. | Choose between rushing an archer, throwing through the screen, or setting up a two-defeat barrel explosion. | 8 · 60 s |
| 4. Burning deck | Mark fire patches. Cue one falling mast with an advancing shadow and sound. Introduce the first Brute after the player has read the mast. Mix three Sword Soldiers, two Spearmen, two Archers and the Brute across waves. Add roast chicken. | Lure enemies under the mast and punish a heavy swing. Keep warning marks visible through smoke. | 8 · 60 s |
| 5. Flagship foredeck | Stagger two Brutes, two Archers, two Spearmen and two Sword Soldiers. Put a visible large heal on the way to the command deck. | Choose which threat to close on and whether to save the heal until the exit. | 8 · 65 s |
| 6. Command deck | Lock the arena and introduce Yu Jin alone. Add one Sword Soldier and one Spearman on his single reinforcement signal. | Read the boss’s stance, cross a threatened lane, and punish a missed charge. End on his defeat animation and score tally. | Boss + 2 · 85 s |

**Crowd rules.** Sword Soldiers teach the short windup and grab opportunity. Spearmen plant a foot before committing to a long, narrow thrust. Archers raise, hold aim, and release along the indicated lane. Brutes absorb light strikes during the armored part of a heavy windup and expose a long punish window after a miss. Enemies approach and position before attacking. Across the arena allow at most two melee attackers and one ranged attacker at once, counting Yu Jin and his reinforcements. Enemies enter visibly before attacking. Suspend new attacks against a downed player. When fire, volleys, and charges overlap, leave a reachable safe lane.

**Boss phases.** Above 60% HP, teach a two-hit sabre sequence and a lane-locked charge. On the first crossing of 60%, signal the two reinforcements once and unlock a marked arrow volley and leaping cleave. On crossing 30%, unlock a double charge with a visible turn and longer recovery after the second pass. Latch thresholds so skipping across them in one heavy hit cannot duplicate or lose a phase event. Prevent three consecutive repeats of one pattern. Give the anti-stunlock guard burst its own tell and recovery. End hostile spawns and resolve the victory path when Yu Jin falls.

### 6. Give a successful run a reason to be replayed

- **Arcade and Remix.** Keep Arcade formations, hazards, and food fixed. Results offers **Retry Arcade**, **Play Remix**, and **Title**. For each of decks 2–5, author at least two Remix variants that change entry side, lane, formation, or prop placement. Preserve introductions, attack caps, guaranteed heals, and the boss phases. Display the seed and offer **Retry This Seed** and **New Seed**. A seed reproduces the initial encounters; player choices can still change the outcome.
- **Score and rank.** Award defeats and skill events such as throw-through hits, multi-enemy barrel hits, and clean boss punishes. Count an event once and cap repeatable encounter bonuses. Show the breakdown, best combo, clear time, continues, rank, personal best, and next-rank target. Calibrate ranks with actual first-clear, practiced score, and fast-clear runs.
- **Mastery medals.** **Line Breaker** requires one thrown soldier to hit two other enemies. **Deck Tactician** requires one barrel explosion to defeat two enemies. **Steady Nerve** requires defeating Yu Jin without taking damage in the command-deck encounter. Show all three conditions on results and track them separately from score.
- **Defeat and continue.** At encounter entry, snapshot its initial wave and hazard state, score, and run statistics. Continue restores that checkpoint with a fresh player life and marks the run continued. Roll back provisional rewards from the failed attempt so a player cannot farm points, combos, or medals by dying. Keep the total continue count. A full retry resets the entire run, camera, inputs, health, score and HUD.
- **Local records.** Persist mute preference, earned medals, and personal bests. Use separate records for fixed Arcade and Remix by seed. Only a no-continue Arcade clear qualifies for its ranked best. Handle corrupt or unavailable storage gracefully and keep retry options playable in memory.

### 7. Build order and exit checks

Each milestone produces something a developer can run. Use the exit checks to decide when to produce more content. Art capability, game logic, and playthrough evidence should be tracked separately so a missing media tool does not hide progress elsewhere.

| Milestone | Implement | Move on when |
| --- | --- | --- |
| M0 · Empty repo to browser | Scaffold, controls input, fixed tick, loading and error display, capability inventory, local build and preview. | A clean checkout opens the test scene in a browser and serves a production build locally. Actual media capabilities and gaps are recorded. |
| M1 · Guan Yu in motion | Create the master reference and first idle, walk, basic strike, and damageable target. Process and pack the first sprites through the real pipeline. | Watch the transition sequence and actual hit at game size. Save a screenshot plus a clip or contact sheet. Record visual issues and the video-source evidence before mass production. |
| M2 · First real fight | Build the prow/gangplank slice with Sword Soldier, Spearman, combo, dash, jump, grab, pummel, throw, special, health, hit feedback and healing. | Play from a safe start through a cleared lock. Throw a soldier into two others. Verify grip/release alignment, hit registration, ground depth, and the HP floor on Dragon Cleave. |
| M3 · Full fleet route | Author the five deck encounters, Archers, Brutes, food, barrels, fire, mast, scrolling, GO cues and crowd budgets. | Reach the boss entrance by normal play. A hazard kill, thrown enemy, broken prop, or cleared wave cannot leave a gate locked. |
| M4 · Complete Arcade run | Implement Yu Jin, reinforcements, title, ready/controls, pause, game over, continue, victory and retry. Integrate HUD, SFX, music and mute. | Win the complete stage and deliberately lose. Continue in the correct encounter, restart without refreshing, and confirm all three boss phases work. |
| M5 · Replay and tuning | Finish Remix variants, seed controls, medals, ranks, records, continue rollback and score breakdown. Tune crowd density, readability, healing and pacing. | Retry the same seed, play a tactically different seed, demonstrate an earned and a missed medal, and improve a score through a different tactic. Record actual clear times. |
| M6 · Static release candidate | Finish realistic art and transitions, English UI with bilingual names, audio, scaling, asset provenance, and release docs. | Play the production build locally at two desktop sizes. Verify the checks below and document any gaps. Give the owner the release build and manual deployment instructions. |

### 8. Browser presentation, verification, and handoff

Use a readable, high-resolution desktop layout. Keep the HUD, guandao tips, warning shadows, lane markers, and pickups visible at typical window sizes. Keep menu text and instructions in English, with Chinese alongside important names. Use fonts containing the required Chinese glyphs. Start audio after user interaction. Use original or legitimately licensed sounds and distinct stage and boss music. Add windup, contact, hazard, pickup and victory cues. Handle pause, mute, tab switching, loading progress, and missing assets clearly.

**Automated checks**

- Exercise the input buffer, J+K priority, whiff recovery, one hit per intended target, hit-stop, jump height versus ground depth, grab resistance, throw-through, and one-time special cost. Compare behavior at different rendering refresh rates.
- Check wave locks after every defeat path, boss threshold latches, no attacks on downed players, attack budgets, and safe lane combinations. Verify fixed Arcade restarts and same-seed encounter selection.
- Check continue rollback, full retry, one-time bonuses, all medal conditions, separate bests, and disabled or corrupt local storage. Verify complete scene transitions and pause/resume.
- Run type-check, tests and production build. Serve the built files over local HTTP. Verify relative asset paths, case-sensitive filenames, fonts, sprites, audio, and absence of blocking console errors. Confirm no AI requests or credentials appear in the runtime bundle.

**Hands-on acceptance**

1. Start from title, learn the controls in play, reach the command deck, beat Yu Jin and retry from results. Also deliberately lose, continue, and verify no duplicate score. Log what was actually played.
2. Inspect transitions and contact frames at normal speed on a light and a dark deck. Test attacks from close, far, and visibly different depth lanes. Confirm that boss and hazard tells remain readable with a crowd on screen and with audio muted.
3. Compare Arcade with two visibly different Remix layouts. Re-run one seed. Verify a throw-through setup, a barrel medal opportunity, and a damage-free boss opportunity through actual play. Try a score-focused run and a fast clear. Use the findings to adjust thresholds and wave pacing.
4. Check at two common desktop sizes and in the intended modern desktop browsers. Exercise audio unlock, mute persistence and input after tab switching. Record browser, viewport, result, and any untested configurations. A headless clear supports progression checks; a real browser playthrough establishes controls, readability and combat feel.

**Deliverables.** Working source; finished local game assets; production build; available editable art, reference sheets and original video clips; reproducible extraction and atlas scripts/settings; asset provenance and license notes; README with install, development, build, preview, controls, and owner-operated Cloudflare Pages steps; a concise verification report with screenshots or clips, results, and remaining limitations. Keep development media out of the production bundle. Leave deployment and Cloudflare settings to the owner.

**Definition of done.** From a clean checkout, the owner can build and serve the game, play Guan Yu from the prow to victory with coherent realistic animation, see what earned a score or medal, and immediately replay a fixed or seeded challenge. Report generation, visual review, tests, and playthroughs as complete only when the corresponding evidence exists.
