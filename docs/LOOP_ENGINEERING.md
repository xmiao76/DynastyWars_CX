# Loop engineering with Codex

The queue, acceptance criteria, progress, archives, and logic/visual gates are
retained from the source project. `AGENTS.md` is the durable instruction entry
point; `.codex/loop.md` consumes tasks, and `.codex/eval-loop.md` produces tasks.
`.codex/continue.md` selects exactly one of those modes from the current queue.

## Visual review upgrade

LOOP-UI-1 implements the standard, catalog, strict review contracts and durable
owner feedback in `quality/ui/`. Run `npm run ui:contracts` for contract checks;
see `docs/VISUAL_STANDARD.md` and `quality/ui/README.md`. Individual face and
near/far joint observations cannot be replaced by an overall visual score.

LOOP-UI-2 added fresh capture/manifests (`npm run ui:capture`, `ui:check`,
`ui:index`). LOOP-UI-3 adds the sequential reviewer (`.codex/visual-review.md`),
machine routing (`npm run ui:route`, `ui:submit`) and post-iteration validation
(`npm run ui:validate`). LOOP-UI-4 calibrates judgment and audits the game. These
tasks are authorized in TASKS.md; continue one task per iteration. No new
runner, timer or deployment is started by this upgrade.

## Start locally

1. Use Node 20.19+ (a supported current LTS is recommended), npm and PowerShell 7.
2. Run `npm ci` and, if needed, `npx playwright install chromium`.
3. Open this folder in Codex, or run `codex` from the repository root. Authenticate
   using your existing Codex account setup. Trust this repository so its project
   configuration and rules load. Do not copy account credentials into the repo.
4. Inspect the copied working tree and `docs/MIGRATION.md`, then paste
   `FIRST_RUN_PROMPT.md` for a supervised first iteration after your local test.
5. For later app/CLI sessions, say: `Continue using .codex/continue.md`.

The project does not pin a model or change your global configuration. It uses
the model selected in the app or your Codex user configuration. The migration
was checked against Codex CLI 0.153.1.

## Command-line runner

From PowerShell or Command Prompt:

```text
run-loop.bat -DryRun
run-loop.bat
run-loop.bat -Mode Consumer
run-loop.bat -Mode Producer
run-loop.bat -Mode Reviewer
run-loop.bat -Iterations 10 -IntervalSeconds 60
run-loop.bat -Model YOUR_AVAILABLE_MODEL_ID
run-loop.bat -Profile compatible -Model YOUR_PROVIDER_MODEL_ID
run-loop.bat -LocalProvider ollama -Model YOUR_INSTALLED_MODEL_ID
run-loop.bat -ReviewerModel YOUR_IMAGE_CAPABLE_MODEL_ID
```

In PowerShell prefix the command with `.\`, for example `.\run-loop.bat`.
Offline checks are `npm run loop:test` (26 runner cases) and `npm run deploy:test` (8 deployment cases). Both replace real external commands with local stubs.

The npm equivalents are `npm run loop:check`, `npm run loop`, and
`npm run loop -- -Mode Producer`. The implementation is `scripts/run-loop.ps1`
and can also be invoked directly with `pwsh -File` on other operating systems.

Defaults are one iteration, Auto mode, no wait. Each iteration starts a fresh
`codex exec` session, reads the durable state, and exits after one consumer task
or producer pass. Repetition is bounded by `-Iterations`; Ctrl+C stops it.
There is no copied Claude timer, background service, installed scheduled task,
or automatically started Codex automation.

Auto routes one phase per iteration through `npm run ui:route`: pending visual
review first, then an unfinished task, then audit slices when one is due, then
the first TODO, then a producer pass when signals are configured. Each phase
runs as a fresh `codex exec` session with its prompt and routing scope. A
producer may file work for the next iteration, but must not implement its
proposals. BLOCKED tasks remain blocked until the owner resets them. The
three-attempt repair budget lives in PROGRESS.md, so it survives new sessions
and model changes; review rounds never consume it.

The runner holds an exclusive OS lock at `artifacts/loop/run.lock` and writes
unique final reports beside it. The empty lock file is harmless after a run;
the open handle, not its existence, prevents overlap. Never run an interactive
writer alongside the runner: the lock only coordinates runner instances.

Each iteration must end with the exact `LOOP_RESULT` line specified in AGENTS.md.
COMPLETED and IN_PROGRESS permit another requested iteration. IDLE stops
successfully; BLOCKED and REGRESSION stop with exit code 2. After every
iteration the runner validates the claimed result against queue, evidence,
and review state (`npm run ui:validate`): DONE with pending or rejecting
review, IDLE with actionable work, and inconsistent routing state all stop
with a diagnostic instead of another model call. A failed CLI call, missing
report or malformed result stops with exit code 1 and is not retried. This
avoids spending repeated calls on an unknown outcome. Review the evidence
and task state before restarting.

The runner explicitly uses workspace-write and approval_policy=never. It cannot
answer interactive approval prompts or silently elevate access. Install required
dependencies and verify commands in a supervised session first. If the host
blocks browsers, local commits or network access, use the interactive Codex app
to resolve the concrete blocker; do not bypass the sandbox. On this machine the
Windows sandbox failed to start during migration (error 1058); local shell checks
ran through approved host execution. Check sandbox health in your supervised
session before starting unattended runs.

## Other models and providers

- For another Codex-accessible model, select it in the app or pass `-Model`.
- Review calls inherit that selection unless `-ReviewerModel`, `-ReviewerProfile`
  or `-ReviewerLocalProvider` overrides it; when any reviewer override is set,
  review calls use only the reviewer selection. Visual verdicts need a model
  that can inspect images; a text-only reviewer session must stop BLOCKED.
- For a compatible remote provider, copy `docs/codex-compatible.example.toml`
  to `~/.codex/compatible.config.toml` (on Windows,
  `%USERPROFILE%\.codex\compatible.config.toml`). Replace its URL and model,
  authenticate through the provider, and run `-Profile compatible`.
  The named environment variable carries the credential; the template contains
  none. Provider settings belong in user configuration, not the project's
  `.codex/config.toml`.
- The installed CLI uses separate `<name>.config.toml` profile files. Do not use
  the retired `[profiles.name]` layout.
- The example requires a Codex-compatible Responses API with streaming and tool
  calling. A chat-completions-only endpoint is not sufficient. Provider/model
  support and quality must be checked with a supervised iteration; no external
  provider was called during migration.
- For local models, start your own Ollama or LM Studio server, install a model
  supported by that server and Codex, then use `-LocalProvider ollama` or
  `-LocalProvider lmstudio` together with `-Model`. Do not combine that flag
  with `-Profile`.
- Another coding agent can read AGENTS.md and the same Markdown prompts directly.
  The queue and evidence format have no vendor-specific API dependency. The
  supplied executable runner launches the Codex CLI.

## Permissions and deployment

`.codex/config.toml` supplies workspace-write and on-request approvals for
interactive work, with sandbox network access disabled. The runner tightens
approvals to never. `.codex/rules/default.rules` rejects common direct publishing
and destructive commands outside the sandbox. These rules are defense in depth:
they are prefix rules, not a universal command filter or a replacement for
AGENTS.md, host permissions, or credential isolation. The old Claude JSON
permission syntax has not been represented as if Codex could execute it.

Deployment remains owner-only: run `deploy.bat` manually after local testing.
It verifies the project and deploys to the fixed Pages project
`dynasty-wars-cx`, explicitly on production branch `main`.
`deploy.bat --check` runs only local verification.
Neither the loop runner nor npm's build/test commands call deploy.bat.

## Official references

- [Codex project instructions](https://developers.openai.com/codex/guides/agents-md/)
- [Codex configuration, profiles and providers](https://developers.openai.com/codex/config-advanced/)
- [Codex non-interactive execution](https://developers.openai.com/codex/noninteractive/)
- [Codex command rules](https://developers.openai.com/codex/rules/)
- [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
