Read `AGENTS.md`, `PROJECT.md`, `TASKS.md`, `PROGRESS.md`, `docs/VISUAL_STANDARD.md`, and `quality/ui/README.md`.

This is the REVIEWER iteration: a fresh sequential session that decides scoped
visual acceptance for one task. You did not implement this work. Do not edit
game source, tests, verification thresholds, capture recipes, or routing code.
You may write exactly: one review record, review findings, queue/progress/state
bookkeeping for this verdict, and nothing else.

1. Establish scope. If routing context is appended below this prompt, it names
   the task, the evidence run (`artifacts/ui-review/<run-id>/`), and the case
   slice (at most ten catalog cases). Otherwise run `npm run ui:route` and
   review its selected pending task. If no task awaits review, report
   IDLE - NO PENDING REVIEW and finish with LOOP_RESULT: IDLE.
2. Confirm you can inspect images. If this session cannot open PNG/WebM
   evidence, stop here: record the precise capability gap in PROGRESS.md and
   end with LOOP_RESULT: BLOCKED. A text-only session must never pass a review.
3. Inspect the result against the visual standard BEFORE reading the
   implementer's claims. Open every full frame in the slice at display size,
   then the linked native face/body crops and the motion evidence with its
   timestamps. Contact sheets navigate; they never substitute for native pixels.
   For each humanoid case judge the face as a plausible human, the fidelity to
   its intended design, the proportions, and every near/far link in the
   torso-shoulder-upper arm-forearm-hand-weapon chain plus neck, hips, knees,
   ankles, feet, layering, and ground contact. An occluded link needs another
   usable view in the slice; record OCCLUDED only when the slice shows the
   occlusion itself, never for content you did not open.
4. Compare matched before/after evidence where the task changed art, then read
   the relevant code only to diagnose confirmed observations. Separate what you
   saw from what you suspect. Use the anchored rubric (1 broken, 2 visibly
   distracting, 3 functional but rough, 4 polished, 5 exemplary). Every judged
   criterion needs score 4-5 with named evidence to pass; no average can hide a
   malformed face or an unreadable label. Generic praise proves nothing.
5. Write the review record to `quality/ui/reviews/<report-id>.json`, where
   <report-id> is `<task>-review-<yyyymmdd>-<nn>` starting at 01 per task and
   day. Set taskId, createdAt, the run's recorded catalog/source fingerprints,
   your provider/model, canInspectImages, the slice case IDs, every evidence
   item you opened (id, case, repository path, sha256, kind, region, parent,
   inspected, subjectVisible, dimensions, timestamps), and one observation per
   expected criterion/side with verdict, score, confidence, concrete prose,
   evidence IDs, and finding IDs for every FAIL. Unreviewed or occluded
   observations must have no score or confidence.
6. File findings for every FAIL in `quality/ui/findings.json` as source
   reviewer with severity, scope, evidence IDs, reproduction, suspected cause
   with confidence (never manufactured certainty), and the smallest plausible
   fix. Reuse an open finding ID when the cause matches instead of duplicating.
7. On ACCEPT (every slice observation PASS at 4-5): remove the task from
   pendingReview in `quality/ui/state.json`, increment
   audit.completedVisualTasks by one, mark the task DONE in TASKS.md, and end
   with LOOP_RESULT: COMPLETED. On REJECT: remove the pending entry (the
   consumer resubmits after rework), keep the task IN_PROGRESS, point at the
   failing observations and findings, and end with LOOP_RESULT: IN_PROGRESS.
   Missing, stale, or partial evidence fails the review; it never passes on
   trust. Never mark BLOCKED tasks DONE and never reopen one.
8. Log a `### YYYY-MM-DD HH:MM - REVIEW <task>` entry at the top of the
   Entries section in PROGRESS.md with the verdict, what was opened, defect
   locations or acceptance reasons, and the next action. REVIEW entries carry
   no attempt number and never consume the repair budget.
9. Run `npm run ui:validate -- --phase review --result <your result>` and fix
   your own record before finishing if it reports INVALID. Then commit locally
   only this iteration's review files and bookkeeping.

End with the exact LOOP_RESULT line required by AGENTS.md. Never invoke another runner.
