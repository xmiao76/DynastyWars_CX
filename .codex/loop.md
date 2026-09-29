Read `AGENTS.md`, `PROJECT.md`, `TASKS.md`, and `PROGRESS.md`.

Execute exactly one bounded development iteration:

1. Work the routed task when routing context names one. If it carries mustBlock,
   mark that task `BLOCKED` with its evidence and stop; do not implement.
   Without routing context, continue the `IN_PROGRESS` task, else the first
   `TODO` task in `TASKS.md`.
2. Otherwise, select the first `TODO` task in `TASKS.md`.
3. If there is no actionable task, report `IDLE - NO READY WORK` and make no
   code changes. Also list any `BLOCKED` tasks and what each one needs: a
   blocked task is work waiting on a person, and only a person returns it to
   `TODO`. If `PROJECT.md` names a producer signal, a producer iteration
   (`.codex/eval-loop.md`) is the useful next move - it runs BOTH the logic
   signal (`npm run signal`) and the visual signal (`npm run vision`).
4. Confirm the selected task has clear acceptance criteria. If not, mark it `BLOCKED` and explain what information is missing.
5. Count how many consecutive iterations have already worked this task, from `PROGRESS.md`. `REVIEW` entries and producer passes never count; only repair attempts do. If this would be the fourth, stop and mark it `BLOCKED` instead, recording what was tried and why it did not work. Repeating a failing approach unsupervised burns hours and tells nobody.
6. Inspect the relevant code and implement the smallest coherent change that advances or completes the task.
7. Add or update tests when behavior changes. When a test exists to pin a defect, confirm it fails without the fix - a regression test that passes either way proves nothing.
8. Run the relevant verification commands from `PROJECT.md`. For UI-related
   work, also run `npm run vision`: it screenshots every core
   screen and asserts visual-health metrics. A failed vision gate means the
   render is broken/unattractive - the iteration is NOT done; either fix the
   render now or leave the task `IN_PROGRESS` so the producer can file a
   UI-FIX task. When reworking after a review rejection, address every failing
   observation and finding first; a resubmission that ignores feedback wastes
   the next review round.
9. If the task changed anything visual, capture matched evidence with
   `npm run ui:capture` at task scope, submit it with
   `npm run ui:submit -- --task <id> --run <run-id> --case <id>...`
   (at most ten cases per submission; split larger scopes), and keep the task
   `IN_PROGRESS` with review pending. Never mark visual work `DONE`
   yourself: the reviewer decides acceptance in a fresh session. A technically
   verified checkpoint may be committed, clearly labeled as awaiting visual
   acceptance.
10. If verification passes, all acceptance criteria are met, and the task needs
    no visual review, mark it `DONE`. "Passes" for a game means: logic is
    green AND, where UI changed, the visual gate is green (the render looks
    like it should). Otherwise keep it `IN_PROGRESS`.
11. If a genuine blocker remains after reasonable investigation, mark it `BLOCKED`.
12. Prepend a concise evidence-based entry at the top of the Entries section in `PROGRESS.md`, including which attempt this was. Rework after a review rejection is the next attempt number; the review round itself is logged separately and never increments the budget.
13. If verification passed, create a local git commit for the iteration. A scheduled loop that never commits accumulates hours of work with no restore point, and one bad edit can lose all of it. Commit locally only; never push.
14. Keep the working files small, because every iteration re-reads them in full. If `TASKS.md` holds more than 20 `DONE` tasks, move the oldest of them to `TASKS-ARCHIVE.md`; if `PROGRESS.md` exceeds 500 lines, move its oldest entries to `PROGRESS-ARCHIVE.md`. Create either archive if it does not exist, move only finished work - never a `TODO`, `IN_PROGRESS` or `BLOCKED` task - and do not read the archives during an iteration.

Do not create new requirements, start a second task, push, deploy, access credentials, or perform unrelated refactoring.


End with the exact LOOP_RESULT line required by AGENTS.md. Never invoke another runner.
