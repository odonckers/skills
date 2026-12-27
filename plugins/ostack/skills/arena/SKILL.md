---
name: arena
description: "Spawn N parallel candidates across models at the same task, cross-judge, pick a base, and graft the strongest parts of the losers into it. Use for @arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
---

# Arena

Open a todolist (`todowrite` or `.audit/<task-slug>.todo.md`) with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Pick the runners from your configured OpenCode role agents to get cross-family diversity:
   - Default 2-3 runner panel: `worker` (or `specialist` for deep/hard work) on the primary model family, `general` on a second model family, and optionally `ui` (for UI tasks) or an explicit user-requested model override via `subagent`'s `model` parameter (verified with `tools.opencode.models`).
   - Spawn more arms when exploring multiple distinct design directions; repeat a single agent when the work is generation-bound rather than judgment-sensitive.
4. Give each candidate its own isolated output location per **principle-separate-before-serializing-shared-state**:
   - For repository changes, create one OpenCode worktree per candidate via `execute` (`tools.opencode.worktree_create`) and move each child session into its worktree (`tools.opencode.session.move`, verifying `pwd` and `HEAD` before writing; see `../ostack-mode/references/opencode-runtime.md`).
   - For non-repo artifacts, give each candidate its own scratch folder under the session temp directory (`/tmp/arena-<slug>/candidate-<n>/`).

## Phase B: Fan out

Spawn all N subagents in one message via `subagent` (OpenCode runs subagents in the background automatically). Give each candidate the task, file pointers to shared grounding, its own output path/worktree, and instructions to produce the artifact plus a short rationale naming the alternatives it considered and what it rejected.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

After all Phase B candidates complete, spawn `adversarial-review` as the independent cross-family judge (it denies `edit` and uses a different model family from the coordinator in standard `ostack` configs). Give it the rubric and the candidate paths labeled neutrally (`candidate-1`, `candidate-2`, ...) without naming which agent or model produced each. While you read in Phase D, the judge scores each candidate criterion by criterion and recommends a base.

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
