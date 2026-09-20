Read `AGENTS.md`, `PROJECT.md`, `TASKS.md`, and `PROGRESS.md`.

Execute exactly ONE bounded iteration:
- If any task is IN_PROGRESS, follow `.codex/loop.md` for that task.
- Otherwise, if any task is TODO, follow `.codex/loop.md` for the first TODO.
- Otherwise, if PROJECT.md configures producer signals, follow `.codex/eval-loop.md`.
- Otherwise, report IDLE - NO READY WORK, list blocked tasks and their blockers,
  and finish with LOOP_RESULT: IDLE.

Read and follow the selected prompt. Do not run both modes in one iteration.
Never reopen a blocked task, start another agent/runner, schedule future work,
push, deploy, or run deploy.bat. End with the result line required by AGENTS.md.