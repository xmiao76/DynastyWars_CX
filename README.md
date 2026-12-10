# Red Cliffs Ablaze · 赤壁烽火

[Play the live demo on Cloudflare Pages](https://dynasty-wars-cx.pages.dev/)

Fight across six shipside arenas as Guan Yu and challenge Yu Jin on the command deck. Arcade uses authored formations. Remix selects deck variants from a displayed seed, which you can replay from results. The game runs entirely in the browser.

This project was developed with the **GPT 6.2 SOL** model in **Codex DeskTop**. It serves as a baseline demo for comparison with other demos I developed using different loop engineering frameworks.

## Run locally

Requires Node.js 22.12 or newer and a modern desktop browser.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The ready screen has a **Motion Test** in development. To access it from a production preview, open `/?practice` and select **Start Game**.

## Controls

| Key | Action |
| --- | --- |
| WASD or arrows | Move horizontally and across the deck. Double-tap left or right to dash. |
| J | Strike. Tap again on a confirmed hit to continue the four-hit chain. Strike during a dash for a knockdown. |
| K, then J | Jump and attack in the air. Moving changes the air attack. |
| J within grabbing distance | Grab a vulnerable enemy. Press J to pummel, or direction + J to throw. |
| J + K | Dragon Cleave · 青龙斩. A connecting sweep costs up to 8 HP and leaves at least 1 HP. |
| Enter | Start, confirm, or retry. |
| P or Esc | Pause or resume. |
| M | Toggle sound. The preference is stored locally. |

Walk over food to heal when hurt. After a defeat, Continue restores the encounter at full health and rolls back rewards earned since entering it. Defeats, throw-throughs, barrel tactics, boss punishes and clear bonuses contribute to rank. Arcade bests require a clear without Continues. Remix keeps a separate best for each seed.

## Test and build

```sh
npm run typecheck
npm test
npm run build
npm run test:browser
npm run preview
```

The browser tests serve `dist/` temporarily and use installed Chrome and Edge. Close the preview on port 4173 before running them. Unit tests run the same combat simulation used by Phaser. The verification report includes commands for the full Arcade keyboard runs and the release package results. [Verification report](docs/verification.md)

## Manual Cloudflare Pages handoff

Build with `npm ci` and `npm run build`, then preview `dist/` over HTTP. In an owner-managed Cloudflare Pages project, use Direct Upload with the contents of `dist/` or configure a Git build with `npm run build` and output directory `dist`. Vite emits relative asset URLs. The static game needs no API tokens, environment variables, functions, or account sign-in at runtime.

## Art and release status

The runtime contains original illustrated fighters, scenery, props, and synthesized audio. Guan Yu's locomotion, attacks and damage reactions and the Spearman's thrust use poses from archived Grok Imagine and Muse footage. The painted rigs supply Guan Yu's ready stance and grapples, the regular enemy reactions, and Yu Jin's attacks and defeat. Automated keyboard runs cleared all six decks and verified retries in Chrome and Edge. Full hands-on playthroughs remain open for human pacing, readability and combat feel. [Motion workflow](art/references/README.md) · [Runtime software notices](public/assets/THIRD-PARTY-SOFTWARE.txt)
