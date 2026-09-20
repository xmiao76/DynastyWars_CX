Read `AGENTS.md`, `PROJECT.md`, `TASKS.md`, and `PROGRESS.md`.

Execute exactly one bounded development iteration:

1. If a task is `IN_PROGRESS`, continue that task.
2. Otherwise, select the first `TODO` task in `TASKS.md`.
3. If there is no `IN_PROGRESS` or `TODO` task, report `IDLE - NO READY WORK` and make no code changes. Also list any `BLOCKED` tasks and what each one needs: a blocked task is work waiting on a person, and only a person returns it to `TODO`. If `PROJECT.md` names a producer signal, a producer iteration (`.codex/eval-loop.md`) is the useful next move - it runs BOTH the logic signal (`npm run signal`) and the visual signal (`npm run vision`).
4. Confirm the selected task has clear acceptance criteria. If not, mark it `BLOCKED` and explain what information is missing.
5. Count how many consecutive iterations have already worked this task, from `PROGRESS.md`. If this would be the fourth, stop and mark it `BLOCKED` instead, recording what was tried and why it did not work. Repeating a failing approach unsupervised burns hours and tells nobody.
6. Inspect the relevant code and implement the smallest coherent change that advances or completes the task.
7. Add or update tests when behavior changes. When a test exists to pin a defect, confirm it fails without the fix - a regression test that passes either way proves nothing.
8. Run the relevant verification commands from `PROJECT.md`. For UI-related
   work, also run `npm run vision`: it screenshots every core
   screen and asserts visual-health metrics. A failed vision gate means the
   render is broken/unattractive - the iteration is NOT done; either fix the
   render now or leave the task `IN_PROGRESS` so the producer can file a
   UI-FIX task.
9. If verification passes and all acceptance criteria are met, mark the task `DONE`.
   "Passes" for a game means: logic is green AND, where UI changed, the visual
   gate is green (the render looks like it should).
10. If work remains, keep it `IN_PROGRESS`.
11. If a genuine blocker remains after reasonable investigation, mark it `BLOCKED`.
12. Prepend a concise evidence-based entry at the top of the Entries section in `PROGRESS.md`, including which attempt this was.
13. If verification passed, create a local git commit for the iteration. A scheduled loop that never commits accumulates hours of work with no restore point, and one bad edit can lose all of it. Commit locally only; never push.
14. Keep the working files small, because every iteration re-reads them in full. If `TASKS.md` holds more than 20 `DONE` tasks, move the oldest of them to `TASKS-ARCHIVE.md`; if `PROGRESS.md` exceeds 500 lines, move its oldest entries to `PROGRESS-ARCHIVE.md`. Create either archive if it does not exist, move only finished work - never a `TODO`, `IN_PROGRESS` or `BLOCKED` task - and do not read the archives during an iteration.

Do not create new requirements, start a second task, push, deploy, access credentials, or perform unrelated refactoring.


End with the exact LOOP_RESULT line required by AGENTS.md. Never invoke another runner.
