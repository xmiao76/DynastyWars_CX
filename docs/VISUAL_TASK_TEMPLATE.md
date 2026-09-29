# Visual finding and repair task template

Use with VISUAL_STANDARD.md and quality/ui/README.md. Fill from evidence; do not
invent inspected screenshots, diagnosis certainty or owner approval.

## Finding record

- Stable finding ID and source: owner feedback or actual reviewer observation.
- Symptom: what is visibly wrong, where, and why it affects the player.
- Scope: actor(s), scene/stage, action/transition, near/far side, facing, renderer,
  input method, viewport and catalog case/criterion IDs.
- Evidence: current capture/report IDs, full-frame path and hash, crop linked to
  its parent, pixel region or timestamp, plus native-size and motion observations.
- Reproduction: seed, inputs, stage and exact action sequence; record whether a
  diagnostic used a forced pose. Confirm actor presence from the frame.
- Expected appearance: specific reference/design trait and visible acceptance
  condition; distinguish human plausibility from named identity.
- Verdict: per-criterion score, observation and PASS/FAIL/UNREVIEWED/OCCLUDED.
- Cause: confirmed / hypothesis / uninvestigated; code location, diagnostic
  evidence and explicit confidence. One shared cause may link multiple actors;
  do not assume all do.
- Impact/severity and priority rank; deduplication links to existing findings/tasks.
- Reproduction fields: device, renderer, seed, subject/state/facing/mode and
  exact steps. Reviewer findings must include concrete catalog case IDs.
- Expected versus observed appearance and player-visible impact.
- Bounded proposal: smallest coherent fix, acceptance criteria, regression
  neighborhood and tests. Record disposition as accepted, duplicate, intended,
  needs-investigation, owner-decision or detector-issue with rationale.
- Previous miss: which capture, metric or review previously missed this and why.
- Resolution: model repair/review separately from owner retest and response.

## Queue entry

### UI-FIX-N — specific visible defect and bounded repair

- Status: TODO
- Finding IDs:
- Requirement: observed symptom, affected contexts and diagnosed cause.
- Scope: smallest coherent correction; shared cast/pose impact listed explicitly.
- Acceptance criteria:
  - [ ] Named visual criteria pass in matching current before/after gameplay.
  - [ ] Every affected near/far link and both facings have concrete observations.
  - [ ] Desktop and phone native-size frames and timed action evidence show the
    intended improvement without face obstruction, detached grips or clipping.
  - [ ] A targeted negative control reproduces the failure when appropriate;
    automated geometry or pixel checks support, but do not replace, visual review.
  - [ ] Unaffected cast/screens/controls receive appropriate regression checks.
  - [ ] Relevant lint, type, unit, e2e, vision, self-play and production gates pass.
- Review scope and dependencies:
- Remaining unknowns and exact follow-up evidence needed:

Write a repair prompt from those fields: “In [reproduction], [specific region]
shows [symptom], evidenced by [frame/region/time]. The expected construction is
[reference and criterion]. [Cause] is [confidence] because [probe/source]. Change
[bounded scope], preserve [gameplay constraints], and verify [cases/checks].”

Do not create a generic “make it look better” task, close owner feedback based
only on numerical tests, or file duplicate tasks for one confirmed shared cause.
