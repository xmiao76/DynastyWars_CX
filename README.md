# Dynasty Wars CX

A browser beat'em up inspired by classic Three Kingdoms arcade games, built
with the loop-engineering template below. TypeScript + Phaser 3 + Vite, pure
deterministic game core (`src/core/`), fully self-verifying (unit tests, e2e,
self-play producer signal).

## Play locally

```bash
npm ci
npm run dev    # http://localhost:5174
```

Controls: arrows move, Z attack, X jump, C desperation special, M mute.
Gamepad: left stick or D-pad moves, A attacks, B jumps, X/Y fires the special,
Start confirms. Touch: tap to confirm a menu or pick a hero; in a stage an
on-screen pad and A/B/C buttons appear. Keyboard, pad and touch all work at
the same time.
Walk into an enemy to grab, Z to throw.
2-player co-op: player two presses F to drop in at any time, then plays on
WASD with F attack, G jump, H special. They get whichever hero player one did
not pick, and both share the pool of continues. A player who goes down while
the other fights on presses their own attack key to spend a continue and get
back up, and after a party wipe whoever answers the prompt is who returns.
Two controllers also work: pad one drives player one, pad two drives player two.

## Loop engineering with Codex

Open this folder in Codex after your local game test. Paste FIRST_RUN_PROMPT.md
for a supervised iteration, then use "Continue using .codex/continue.md".
AGENTS.md preserves the one-task consumer, logic/visual producer, three-attempt
limit, progress history, and local checkpoint workflow.

For the CLI runner (PowerShell 7 and Codex CLI required):

```powershell
.\run-loop.bat -DryRun                         # inspect only, no model call
.\run-loop.bat                                 # exactly one Auto iteration
.\run-loop.bat -Iterations 10 -IntervalSeconds 60
.\run-loop.bat -Model YOUR_AVAILABLE_MODEL_ID
```

Models are selected by the owner. See [the loop guide](docs/LOOP_ENGINEERING.md)
for remote provider profiles, Ollama/LM Studio, result codes, and permissions.
No recurring loop or scheduler starts automatically.
[The migration record](docs/MIGRATION.md) documents the copied in-progress work.

## Verification

```text
npm run lint
npm run typecheck
npm test
npm run e2e
npm run signal
npm run vision
npm run prodbuild
npm run loop:test
npm run deploy:test
```

Install Chromium with `npx playwright install chromium` if it is missing.
Tests start an isolated server at port 5175; production checks use 4320.
Your interactive game uses 5174, so the source and copy can run separately.

## Deploy to Cloudflare Pages (owner-only manual step)

Run `deploy.bat` when you are ready. Its fixed project is `dynasty-wars-cx`,
production branch `main`, and intended URL
[https://dynasty-wars-cx.pages.dev/](https://dynasty-wars-cx.pages.dev/).
The script installs locked dependencies, lints, typechecks, runs unit tests,
then builds and runs the production browser gate before calling Wrangler.

If authentication is needed, run `npx wrangler@4 login` yourself. On the first
deployment, create a Pages **Direct Upload** project named `dynasty-wars-cx`
with production branch `main` when prompted, or create it in the dashboard.
The intended subdomain depends on Cloudflare project-name availability.
Do not connect Git auto-deploy if you want deployment to remain manual.

`deploy.bat --check` runs only the local checks. The loop never runs deploy.bat.
No Cloudflare project has been created or deployed by this migration.