Read `AGENTS.md`, `PROJECT.md`, `TASKS.md`, and `PROGRESS.md`.

Execute exactly ONE bounded iteration, routed by machine state rather than by
re-reading the queue yourself. Run `npm run ui:route` and follow its decision:
- phase review: follow `.codex/visual-review.md` for the named task and slice.
- phase consumer: follow `.codex/loop.md` for the named task (honor mustBlock:
  mark the task BLOCKED with its evidence instead of implementing).
- phase producer-audit or producer: follow `.codex/eval-loop.md` (an audit
  slice narrows it to those catalog cases; otherwise it runs the full signals).
- If the router itself fails, stop and report the diagnostic with
  LOOP_RESULT: BLOCKED. Never guess a phase or run two in one iteration.

The owner-started runner performs this routing between fresh sessions and
validates each result with `npm run ui:validate`. Interactive sessions use
this file directly and run the same commands. Never reopen a blocked task,
start another agent/runner, schedule future work, push, deploy, or run
deploy.bat. End with the result line required by AGENTS.md.
