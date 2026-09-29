Read `AGENTS.md`, `PROJECT.md`, `TASKS.md`, `PROGRESS.md`, and
`docs/LOOP_ENGINEERING.md`.

This is Dynasty Wars CX, an existing game copied with its unfinished queue.
Inspect the working tree and the migration validation record in
`docs/MIGRATION.md`. Do not re-scaffold, reset the queue, redo DONE tasks, or
touch the original DynastyWars directory.

Check that the selected task has testable acceptance criteria and that the
dependencies and browser needed by PROJECT.md are available. If an owner
decision or permission is required, explain it and end with LOOP_RESULT: BLOCKED.

Otherwise follow `.codex/continue.md` for exactly one bounded iteration
(it routes through `npm run ui:route`; visual work needs a separate review
phase before it can be DONE). Record which task/mode ran, changes,
verification results, remaining blockers, and the next recommended action.
End with the AGENTS.md result line. Never push, deploy, or run deploy.bat.
