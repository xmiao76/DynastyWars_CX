# Character art and motion

The master images and the recorded prompts are versioned here. Runtime files in `public/assets/` are generated from these originals. Barlow, Cormorant Garamond, and the Noto Serif SC glyph subset are distributed under the SIL Open Font License, with their notices in `public/assets/`. Game audio is original procedural synthesis in `src/game/audio.ts`.

## Rebuild the current atlas

Install FFmpeg and Pillow. The builder reads the approved sample manifests in `video/` and verifies the referenced MP4 hashes before extraction. Pass `--ffmpeg` with the executable path if FFmpeg lives outside `PATH`.

```sh
python -m pip install Pillow
python scripts/build-art.py
```

The [scale and clearance sheet](scale-guide.png) records relative display heights, ground origins and Guan Yu's ready-pose weapon clearance. The atlas contains eight idle frames, thirty-three video-derived movement frames, seventy-nine video-derived attack frames, twenty-three video-derived reaction frames, four [illustrated strike contacts](guan-yu-strikes.png) that serve as fallback art, and ten grapple and return-to-guard poses. The builder aligns the artwork to a common ground origin and packs it into Phaser atlas pages, each at most 4,096 pixels per side.

The [grappling pose sheet](guan-yu-grapples.png) provides the closed fist and open-hand release. The ready rig gives the catch, brace, pummel, follow-through and guard recovery their own poses. It rotates the guandao as one piece during recovery. Per-pose hand anchors meet the enemy collar through the hold and pummel. The throw detaches on the open-hand pose and blends the victim back to its simulation root during the first six ticks of flight. Hit-stop holds the animation at the same pose as the combat tick.

The ready stance uses a measured mesh from the original master. The blade, shaft and both grip regions share a rigid transform during each breath, while the shoulders and robe shift above the planted boots. Rebuild the hero atlas with `python scripts/build-art.py --hero-only --ffmpeg PATH_TO_FFMPEG`. [Editable rig and clip timings](guan-yu-ready-rig.json)

| Fighter | Present in the current build | Remaining animation work |
| --- | --- | --- |
| Guan Yu | Articulated idle, clip-derived movement, all eight weapon attacks, hit, knockdown, wake-up and defeat, plus dedicated grapple entry, pummel, release and recovery. | Full-route review at normal speed. |
| Regular enemies | Four signature attacks, six-pose walks, recoil, knockdown, wake-up and defeat. Sword Soldier, Spearman and Archer also have grip, pummel, release and airborne throw poses. | Full-fight review at normal speed. |
| Yu Jin | Dedicated poses for the two-hit sabre, lane charge and turnaround, pennant signal, volley command, leaping cleave, guard burst, recoil, knockdown, wake-up and defeat. | Full-fight review at normal speed. |

## Grok Imagine walk pilot

The [original Grok MP4](video/guan-yu-walk-grok-01.mp4) came from a single image-to-video run in Chrome using the [cyan reference plate](guan-yu-motion-input.jpg). Grok's browser UI offered aspect ratio, resolution, and duration controls for the job. I selected square, 720p, and six seconds. FFmpeg decoded 145 video frames at 960 × 960 and 24 fps from the 6.04-second file. The original includes an AAC stream. The sprite extractor reads the H.264 video stream.

The [sample manifest](video/guan-yu-walk.approved.json) selects twelve consecutive samples at 12 fps between approximately 1.83 and 2.75 seconds. It records the source hash, scale, boot origins, and durations for the retimed 800 ms loop. The pipeline keys the cyan plate and its shadow, reduces color spill at the silhouette edge, and packs the extracted art alongside the existing poses. The [generation record](generation.json) preserves the exact prompt and requested settings.

## Muse shaft jab

The [second Muse jab MP4](video/guan-yu-jab-muse-02.mp4) used a [wider cyan version of the same character plate](guan-yu-motion-wide-input.jpg). The [manifest](video/guan-yu-jab.approved.json) selects nine full-outline samples from the 24 fps source. It skips the cropped windup frames, the blurred transition, and the prolonged extension. Phase-relative ticks put the selected contact on the same tick as damage, freeze it during hit-stop, and return control on the existing recovery schedule. The raw clip finishes in a lower guard, so the selected recovery ends earlier and the game resumes its normal ready pose.

## Muse ground slash

The [source MP4](video/guan-yu-slash-muse-01.mp4) used the same wide reference plate. The [manifest](video/guan-yu-slash.approved.json) uses nine full-outline frames, with a later clean silhouette for contact in place of the blurred and edge-cropped swing frames. Both attacks use the same display scale and ground pivot. The second hit lands on tick 8 of the slash, and its effect height follows the blade in the contact sample.

## Muse rising slash and heavy cut

The [rising slash source](video/guan-yu-rising-muse-02.mp4) has a low windup and a clear lowering motion near the end. The [rising manifest](video/guan-yu-rising.approved.json) reverses a short section of that lowering motion to give the attack an upward contact and follow-through while keeping the blade in view. It uses eleven frames, with damage on tick 10.

The [heavy cut source](video/guan-yu-heavy-muse-01.mp4) has a readable raised guard and a low finish. The [heavy manifest](video/guan-yu-heavy.approved.json) uses eleven frames and selects a crisp low contact after the blurred swing. Damage and knockdown land on tick 13. The contact spark and trail meet near the low end of the swing.

## Muse dash strike and jump chop

The [dash source](video/guan-yu-dash-muse-01.mp4) provides a low forward contact silhouette. The [dash manifest](video/guan-yu-dash-strike.approved.json) uses nine samples and tracks the foot origin across the source's shifts. The simulation advances the attack across the deck while the atlas supplies the windup, cut and recovery.

The [jump source](video/guan-yu-jump-chop-muse-01.mp4) provides a tucked airborne silhouette and a low blade. The [jump manifest](video/guan-yu-jump-chop.approved.json) uses nine samples, with early guard poses that keep the blade in view and a return to the opening ready pose. The source anchors track the boots through the rise and landing. Jump height comes from the simulation's `z` coordinate.

## Muse moving jump slash and Dragon Cleave

The [accepted jump slash source](video/guan-yu-jump-slash-muse-02.mp4) keeps the silver blade visible through the jump. The [manifest](video/guan-yu-jump-slash.approved.json) uses ten frames and follows the boots into the landing. The first take, archived locally as `video/guan-yu-jump-slash-muse-01.mp4`, changed the blade silhouette and was rejected.

Muse returned a [ten-second Dragon Cleave clip](video/guan-yu-cleave-muse-01.mp4). The [manifest](video/guan-yu-cleave.approved.json) selects eleven frames for the grounded turn, forward contact, rear follow-through, and recovery. The renderer draws a jade-and-gold sweep across both sides of the sprite.

## Muse sprint and neutral jump

The [sprint source](video/guan-yu-sprint-muse-01.mp4) provides one alternating stride. The [dash manifest](video/guan-yu-dash.approved.json) selects eight frames on a shared floor line and retimes them to one 250 ms pass. The combat simulation sets the distance traveled.

The [neutral jump source](video/guan-yu-jump-muse-01.mp4) supplies both the [nine flight poses](video/guan-yu-jump.approved.json) and [four landing poses](video/guan-yu-land.approved.json). Each airborne sample tracks the bottom boot, and the renderer uses jump velocity to select the pose across rise, apex, and descent. The simulation's landing event plays the 167 ms landing sequence. A new dash, attack, jump, or damage state takes precedence over that sequence.

## Muse hit, knockdown, and wake-up

The [fall-and-rise source](video/guan-yu-fall-rise-muse-01.mp4) supplies the [six hit poses](video/guan-yu-hit.approved.json), [nine fall poses](video/guan-yu-down.approved.json), and [eight wake-up poses](video/guan-yu-wake.approved.json). The ground anchors track the planted boot during recoil and move to the body’s contact with the deck during the fall. The wake-up starts on the same grounded pose and returns to guard within 16 ticks. On defeat the fall advances on the presentation clock and holds the final grounded pose through the Continue prompt. The separate flinch take, archived locally as `video/guan-yu-flinch-muse-01.mp4`, cuts off the blade during the recoil.

## Sword Soldier signature strike

The [editable rig manifest](video/sword-soldier-swing.approved.json) has 11 poses from the original painted roster. The builder separates the sword arm at the shoulder and elbow, overlaps the joint textures, and bends the torso above the belt. Both boots stay planted. The sprite raises the sabre before gameplay contact on tick 28, follows through on the six active ticks, and settles through the 25-tick recovery. The swing effect uses the blade tip height from the contact pose.

Use `python scripts/build-art.py --sword-only` to regenerate just this atlas. The video retry after the successful Spearman job reached the Muse usage limit. Grok Web MCP could not attach the image, and Windows denied pointer access in the dedicated Grok window. The [approved cyan plate](sword-soldier-motion-input.jpg) and submitted prompt are available for a later take.

> Generate one original six-second square image-to-video sprite clip from the attached approved Sword Soldier character plate for the fictional illustrated 2D game Red Cliffs Ablaze. Show one exaggerated arcade attack animation facing screen left. Start on the supplied low ready silhouette. Give the game sprite a clearly visible paused anticipation with the short sabre raised beside his head, then a single clean leftward sweep reaching forward at about belt height with the full short blade sharply readable. Follow with a low follow-through and settle toward the opening guard. Keep the feet on the same imaginary deck line, the character near the same center, the camera fixed, and the same painted character, dark lamellar armor, rust tunic, leg wraps, topknot and original short single-edged sabre. Maintain wide cyan margins around his entire figure and the whole weapon in every pose. Use a perfectly flat cyan backdrop and crisp silhouettes. No other actor, target, contact, injury, text, smear, scenery or generated effects. Attach the downloadable MP4.

## Muse Spearman thrust

Muse returned a 10-second square clip. The approved sequence uses 15 full-outline samples for the plant, thrust and withdrawal. It takes several ready and planting poses from the return to guard and places them before the windup. Sample 121 holds the weapon inside the frame while putting its tip at the simulated 138 px reach. The first contact pose plays on tick 35 and holds through hit-stop. The 32-tick recovery returns to the original standing sprite. [Reference plate](spearman-motion-input.jpg) · [Original MP4](video/spearman-thrust-muse-01.mp4) · [Sample manifest](video/spearman-thrust.approved.json)

Run `python scripts/build-art.py --spear-only` to rebuild the Spearman atlas. Pass `--ffmpeg` with the executable path if needed.

## Archer draw and release

The rig uses the painted Archer from the roster master. Separate sleeve and bow layers supply a lowered ready pose, five rising and drawing poses, the original held aim, and six release and recovery poses. The shot starts at the measured arrow tip on tick 58, sounds a short bow cue, and follows the marked lane. The ready pose also has a collar coordinate for grabs and throws. [Editable aim manifest](video/archer-aim.approved.json) · [Cyan reference plate](archer-motion-input.jpg)

Run `python scripts/build-art.py --archer-only` to rebuild the Archer atlas. For a future reference-to-video take, use the cyan plate and request a single left-facing arcade bow raise, held aim, release and return to a lowered guard. Keep the camera fixed and the painted character, both hands, bow and boots in frame.

## Brute mace swing

The rig uses the original pelt, plated armor and mace from the roster. The torso shifts over the same planted boots while the sleeve, forearm and mace turn around separate joints. Sixteen poses raise the mace, deliver the hit on tick 53 and return through the existing 51-tick recovery. The effect height comes from the head of the mace in the contact pose. Rejected grabs and light hits on the armor produce visible feedback at the Brute's chest. [Editable swing manifest](video/brute-smash.approved.json) · [Cyan reference plate](brute-motion-input.jpg)

Run `python scripts/build-art.py --brute-only` to rebuild the Brute atlas. A future reference-to-video take can use the supplied plate to show one left-facing arcade overhead swing with a held anticipation, a full-outline contact and a slower return to guard.

## Regular enemy locomotion and reactions

The shared rig moves the lower legs independently and tilts each ready silhouette through recoil, throws and recovery. Each role has its own knee and hip coordinates, with collar anchors for the three grabbable roles. The Brute has a slower gait and uses the same recoil and wake-up timing as the other regular enemies. The art starts from the three painted ready poses and the approved ready frame from the Spearman thrust clip. The four standalone atlas commands also rebuild these reactions. The gameplay contact sheet is archived locally as `art/evidence/regular-enemy-reactions.webp`. [Editable rig and timing](regular-enemy-reactions.json)

## Yu Jin attacks and reactions

The rig articulates the painted sabre arm and boots over the original armor and cape. Two contact poses support the low cut on tick 29 and the higher return stroke on tick 44. The lowered charge tell leads into an alternating six-pose stride that repeats every 12 ticks while the simulation drives travel. The second pass has a separate turn pose and reuses the charge stride. Each attack returns to its standing guard on the existing recovery schedule. [Editable attack manifest](video/yu-jin-opening.approved.json) · [Cyan reference plate](yu-jin-motion-input.jpg)

The same rig raises a painted pennant to call reinforcements on tick 35 and gives the volley a raised-sabre command. The volley marks Guan Yu's depth when Yu Jin starts the call and the arrows arrive on tick 55. The leaping cleave follows the simulation's travel and height and lands on tick 47. The guard burst closes the sabre across the chest before releasing on tick 24. These attacks share the same ground origin and have their own follow-through and recovery poses.

The damage clips use the simulation's hit, knockdown and wake-up states. The defeat clip uses the fixed results delay and holds Yu Jin on the deck from tick 40. It detaches the sabre as he collapses. An airborne finish uses the remaining descent before the score tally. The gameplay contact sheet is archived locally as `art/evidence/yu-jin-damage-and-defeat.webp`.

Run `python scripts/build-art.py --boss-only` to rebuild Yu Jin's atlas pages and timing metadata.

## Review another clip

```sh
python scripts/build-art.py --video art/references/video/guan-yu-walk-grok-01.mp4 --frames art/raw/walk
```

Save the original video, provider, model, file hash, prompt, reference, settings and available request identifiers. Use the cyan reference plate and ask for one action with locked camera, stable scale and lighting, and the full figure and blade in frame. Use start and end controls where the provider exposes them. Cap generation attempts at three per action and retime a usable clip before generating again.

Choose poses by hand, measure the boot origin in the original decoded pixels, and use one common scale for the clip. The checked-in walk manifest illustrates the zero-based `sample` format. List samples in the order they should appear in the game. For an attack, record `phase` as `startup`, `active`, or `recover` and `tick` relative to the start of that phase. Each phase needs a frame at tick zero. The first active frame displays on the first damage tick and stays on screen during hit-stop. Set `contact_y` to the blade height in that source sample to align the hit effect. A manifest can also reference manually cleaned PNGs:

```json
{
  "action": "walk",
  "scale": 0.58,
  "source": {
    "provider": "provider used",
    "model": "exact model ID",
    "original": "guan-walk.mp4"
  },
  "frames": [
    {"file": "frame-0003.png", "ground": [235, 410], "duration_ms": 83}
  ]
}
```

Build with `python scripts/build-art.py --approved art/raw/walk/manifest.json` and inspect the result at game size. Check both facings, boot alignment, weapon clearance, cutout edges and the return to idle against dark water and bright fire.

## Capability checks

| Capability | Observed |
| --- | --- |
| Lead coding model | The requested Muse-Wonder-Full-1.0-contributor route returned HTTP 401. The configured Muse model-list endpoint also returned HTTP 401. Implementation continued in the active coding session. |
| Still generation | OpenAI built-in image generation produced the tracked character, prop and environment masters. The tool omitted an exact backend model identifier. The [generation record](generation.json) contains the actual prompts and transparency settings. |
| Image-to-video | Grok Imagine Video generated and played the attached-reference clip in Chrome, and **Save media** retrieved the original. The browser UI did not expose an exact backend revision or a dedicated end-frame control. The earlier Runway workspace offered no fresh video models. Fal rejected the source upload for exhausted credits before the connector was removed. |
| Grok Web MCP | Video mode was ready and text-to-video returned a 6.04-second fire MP4, archived locally as `video/deck-fire-grok-mcp-01.mp4`. All 145 H.264 frames decoded and the flame stayed in view over the cyan plate. A separate attempt to animate an attached reference stopped before submission because the composer did not show the attachment. |
| Muse-Chat MCP | Generated and downloaded the first rising slash and jab candidates from the Guan Yu reference. The local copies are `video/guan-yu-rising-muse-01.mp4` and `video/guan-yu-jab-muse-01.mp4`. Each is 960 × 960, lasts six seconds, and decoded all 144 frames. Both clips lose part of the blade at the frame edge. The first jab also holds extension through the end. Muse exposed no exact backend model ID. |
| Local media processing | Pillow generated runtime WebP files and the transparent atlas. FFmpeg 9.0.2 was available through the development-only `imageio-ffmpeg` package. |
| Browser and screenshots | Playwright drove desktop Chrome and Edge and captured local production-game screenshots. |
