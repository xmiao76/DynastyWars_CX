Read `AGENTS.md`, `PROJECT.md`, `TASKS.md`, and `PROGRESS.md`.

This is the PRODUCER iteration. `.codex/loop.md` consumes tasks and stops with
`IDLE - NO READY WORK` when none remain; this one finds work, by running the
project's automated quality signals and judging what they report.

The project has TWO signals:
- `npm run signal` - the LOGIC signal: self-play drives the game, checks
  invariants (clear, hp, waves, death path, perf, seeds, weapons).
- `npm run vision` - the VISUAL signal, at two levels. FRAME: screenshots
  every core screen and asserts coverage, color richness, saturation and
  region fill. SPRITE + HUD: reads the running game's textures and asserts
  each reads as a shape (silhouette complexity, appendage ratio, opaque color
  count and dominance, outline ratio, tonal bands), that every armed kind's attack pose
  reaches past its idle pose, and that every HUD bar texture has visible
  pixels. Findings land in `artifacts/vision/findings.jsonl` tagged with a
  `kind` - `frame`, `sprite`, `weapon` or `hud` - plus
  `artifacts/vision/sprite-report.json` and screenshots in
  `artifacts/vision/*.png`.

  RENDERER PARITY is part of the same signal: the game ships on WebGL but
  the automated runs default to canvas, so the gate also draws every core
  screen under both and requires the measurements to agree (`kind: parity`
  findings, `artifacts/vision/parity-report.json`). A parity failure means
  players are seeing something the canvas-only checks cannot show you -
  treat it as a real break, not as test noise.

  The frame metrics are frame-GLOBAL and ride on the backdrop, so they cannot
  see a character: they once scored a cast of featureless rectangles at 0.93
  coverage and 730 colors. Treat a green FRAME result as evidence about the
  screen, never about the actors on it - that is what `sprite` findings are
  for. The suite carries TWO NEGATIVE CONTROLS: the character gate must reject
  a patch of empty backdrop, and it must reject a real sprite flattened to one
  colour. If either ever fails, the gate has gone vacuous and that outranks
  every other finding, because a gate that cannot fail will pass anything. Note
  that the backdrop control only bites while the backdrop is flat - if a richer
  background makes that patch start PASSING, move the sample, do not weaken the
  gate.

It is inert until configured. If `PROJECT.md` defines no producer signal
command, report `PRODUCER NOT CONFIGURED` and make no changes.

Execute exactly one bounded producer iteration:

0. If routing context names phase producer-audit with a slice, run an AUDIT
   SLICE instead of steps 1-3: capture the slice with `npm run ui:capture`
   at task scope, open every frame/crop/motion artifact at native size, and
   record one review to `quality/ui/reviews/audit-<yyyymmdd>-<nn>.json`
   (taskId null) with a verdict per expected criterion/side. File confirmed
   defects as reviewer findings, then continue at step 4 to turn them into
   tasks. Advance the audit cursor in `quality/ui/state.json` past covered
   cases; append the report ID only when the slice is accepted, and finalize
   the audit (status, fingerprints, completion record) only when coverage is
   whole and nothing accepted stays unresolved. An empty slice means coverage
   is complete: verify and finalize, or record exactly what is missing. Reuse
   unchanged technical results only while their recorded fingerprints match.
   Never invent observations for cases you did not open.
1. Prepare what the signals need - a build, a running instance - using
   commands that already exist in `PROJECT.md`.
2. Run the LOGIC signal (`npm run signal`).
   - If it reports a REGRESSION - something that used to pass and no longer
     does - stop and report it. A regression outranks every new finding.
   - Standing findings alongside a clean exit are normal: a mature project
     carries known ones. Absence of NEW findings is the success condition.
3. Run the VISUAL signal (`npm run vision`), which writes
   `artifacts/vision/report.json` and appends `artifacts/vision/findings.jsonl`
   for any screen whose metrics are below threshold.
   - A visual REGRESSION (a screen that used to pass and now fails) outranks
     every new finding - if any screen's metrics dropped below a level it
     previously met, stop and report it.
   - NEW visual findings (a screen below threshold that wasn't below before,
     tracked by screens in PROGRESS.md's last visual snapshot) become UI tasks.
   - Check `artifacts/vision/UX_REVIEW.md`: if a person dropped a note like
     "looks bad / X looks off / make Y prettier", file that as a task too
     (this is the subjective "attractive" channel the consumer loop can't
     measure). Archive the note after filing so the evidence remains available.
4. Turn findings into proposals, using the project's proposal tool if it has
   one. Reviewer findings recorded in `quality/ui/findings.json` during fix
   reviews are proposal input too: deduplicate by cause, not by wording,
   preserve the structured reproduction/appearance/impact/proposal fields, and
   promote at most five ready tasks per batch in `priorityRank` order. Write
   proposals to a scratch file; never straight into `TASKS.md`.
5. Judge every proposal (logic OR visual). A finding is evidence that
   something looked wrong, not a decision that it must be fixed. For each,
   choose exactly one:
   - **Real and worth fixing** - copy it into the enhancements section of
     `TASKS.md`, renumbered to the next free id. Keep whatever identifier
     links it back to the finding (screen name + metric for visual findings):
     that is what stops it being proposed again.
   - **Real but intended** - add no task. Record the decision in `PROGRESS.md`
     so the next iteration does not re-litigate it.
   - **A detector problem** - file a bounded detector-fix task with evidence
     and a regression-test criterion. Do not modify the detector or tests in
     this producer iteration; the consumer must verify that change separately.
6. Rank what you accepted. Findings produced by realistic play outrank ones
   from adversarial input. File order is priority; the consumer takes the
   first `TODO`.
7. Prepend a concise evidence-based entry at the top of the Entries section in `PROGRESS.md`: what ran, what was
   proposed, what you accepted, what you rejected and why, and the screens seen
   in this iteration's `artifacts/vision/report.json`. An unrecorded rejection
   is re-made from scratch every iteration.
8. If queue/progress changes were made, review them and create a local commit containing only this iteration's changes. Never push. Hand off. The next `.codex/loop.md` iteration picks up the first `TODO`.

Do not implement any proposal in this iteration, and do not edit source files,
push, deploy, or access credentials. Proposing and fixing in one pass is how an
unreviewed detector becomes an unreviewed code change.

If both signals report no new findings and no regressions, say
`IDLE - NO NEW FINDINGS` and make no changes. That is a good outcome, not a
failure. If it repeats, the useful next move is a new way to probe the system -
another input axis, another screen, another invariant - not a longer run of the
same one.

End with the exact LOOP_RESULT line required by AGENTS.md. Never invoke another runner.
