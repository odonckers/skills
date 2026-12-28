---
name: arena
description: "Spawn N parallel candidates across models at the same task, cross-judge, pick a base, and graft the strongest parts of the losers into it. Use for @arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
---

# Arena

Open a todolist (your harness's checklist tool or `.audit/<task-slug>.todo.md`) with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Pick the runners from `ostack` roles to get cross-family diversity (see [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md)):
   - Default 2-3 runner panel: `worker` (or `specialist` for deep/hard work) on the primary model family, `general` on a second model family, and optionally `ui` (for UI tasks).
   - Spawn more arms when exploring multiple distinct design directions; repeat a single role when the work is generation-bound rather than judgment-sensitive.
4. Give each candidate its own isolated output location per **principle-separate-before-serializing-shared-state**:
   - For repository changes, create one git worktree per candidate (`git worktree add <path> -b <branch> <base-ref>`), pass that path as the candidate's working directory, and verify `pwd` and `HEAD` before writing (see [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md)).
   - For non-repo artifacts, give each candidate its own scratch folder under the session temp directory (`/tmp/arena-<slug>/candidate-<n>/`).

## Phase B: Fan out

Launch all N candidates in parallel per [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md). Give each candidate the task, file pointers to shared grounding, its own output path/worktree, what it must not touch, and instructions to produce the artifact plus a short rationale naming the alternatives it considered and what it rejected. Close each candidate's Rex tab (or floating pane) as soon as its result is collected.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

After all Phase B candidates complete, launch `adversarial-review` as the independent cross-family judge (read-only for edits, using a different model family from the primary writer in default `ostack` configs). Give it the rubric and the candidate paths labeled neutrally (`candidate-1`, `candidate-2`, ...) without naming which role, harness, or model produced each. While you read in Phase D, the judge scores each candidate criterion by criterion and recommends a base. Close the judge's Rex tab (or floating pane) once its verdict is collected.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with `adversarial-review`'s verdict. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per **principle-laziness-protocol**.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold each graft in by hand, per **principle-redesign-from-first-principles**, so the result stays coherent under one mental model. Do not paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify

Verify the synthesized artifact like any other output, per **principle-prove-it-works**. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Do not paper over it. Clean up temporary candidate worktrees once the synthesized result is verified.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, `adversarial-review`'s verdict, each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result.
