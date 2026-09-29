# Dynasty Wars CX — loop engineering rules

Read `PROJECT.md`, `TASKS.md`, and the current `PROGRESS.md` before changing code.
This is the existing game and queue copied from DynastyWars, not an empty scaffold.

## Choosing an iteration

- When asked to continue or run the loop, follow `.codex/continue.md`.
- Consumer: `.codex/loop.md` implements one ready task.
- Producer: `.codex/eval-loop.md` judges both logic and visual signals and files tasks.
- Reviewer: `.codex/visual-review.md` decides visual acceptance for one
  submitted task in a fresh session. Visual work is DONE only through review.
- An explicit user request takes priority over automatic queue selection.
- These Markdown instructions also work with other coding agents: provide this
  file and the selected loop prompt explicitly if the agent does not load AGENTS.md.

## Working rules

1. Work on only one task per consumer iteration. Continue `IN_PROGRESS` before
   choosing the first `TODO`. Never restart completed scaffolding.
2. Inspect existing code. Make the smallest coherent change within acceptance criteria.
3. Run the relevant `PROJECT.md` checks. Behavior changes need meaningful tests;
   UI changes also require `npm run vision`; shipping changes require `npm run prodbuild`.
4. Mark a task `DONE` only when its acceptance criteria and relevant checks pass.
   Visual work additionally needs an accepted review record; the consumer
   submits it and stays `IN_PROGRESS`, and only the reviewer marks it DONE.
   Otherwise retain `IN_PROGRESS`, or record an exact blocker as `BLOCKED`.
5. Do not attempt the same task a fourth consecutive time. Count repair attempts
   from the newest entries of `PROGRESS.md` (`REVIEW` rounds never count),
   and block after three unsuccessful attempts. Only the owner may reset a
   blocked task to `TODO`; that re-queue re-arms supervised attempts.
6. For attempted work or new findings, record evidence, attempt number, remaining work and next action at the TOP of
   the Entries section in `PROGRESS.md`. Never claim an unrun check passed.
7. After successful verification, make a local Git commit containing only this
   iteration's changes. Inspect existing changes first; do not stage unrelated
   user work or include credentials, generated artifacts, or logs. If a local
   commit is denied, record that limitation without weakening host permissions.
8. Move the oldest finished tasks to `TASKS-ARCHIVE.md` above 20 DONE tasks, and
   old finished progress entries to `PROGRESS-ARCHIVE.md` above 500 lines. Preserve
   unfinished-task evidence and the latest signal snapshot. Do not read archives
   during ordinary iterations.
9. Run only one writer in this repository at a time. Do not start nested loops,
   background agents, timers, or scheduled tasks. The owner starts the runner.

## Boundaries

- Work only in this repository. Never modify `C:\GitHub\DynastyWars`.
- Never read, print, copy, or commit secrets (`.env*`, credential files, `secrets/`).
  Provider authentication belongs in the owner's user-level Codex setup.
- Never push, deploy, run `deploy.bat`, change cloud resources, or modify DNS.
  Deployment is an owner-only manual action targeting `dynasty-wars-cx`.
- Never run destructive Git/filesystem commands or bypass sandbox/approval controls.
- Never weaken verification merely to obtain a green result.
- Use the CX local ports: dev 5174, browser checks 5175, production checks 4320.
  Browser checks must start their own server and must not reuse the source game's server.

## Runner result

End every loop iteration with exactly one plain final line:
`LOOP_RESULT: COMPLETED`, `LOOP_RESULT: IN_PROGRESS`, `LOOP_RESULT: IDLE`,
`LOOP_RESULT: BLOCKED`, or `LOOP_RESULT: REGRESSION`.
Use COMPLETED for a finished task or accepted producer proposals; IN_PROGRESS for
an unfinished attempted task (including a rejected review awaiting rework);
IDLE for no actionable work/new findings; BLOCKED
for missing inputs, access, tools or an exhausted retry budget; REGRESSION for a
previously passing signal that now fails. After every iteration the runner
validates the claimed result against queue, evidence, and review state
(`npm run ui:validate`); a mismatch stops the loop with a diagnostic. The
runner stops on the last three results or
on a missing/invalid result. Explain the evidence before that final line.
