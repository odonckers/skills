---
name: swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for @swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
---

# Swarm

## Start

Open a todolist (`todowrite` or `.audit/<task-slug>.todo.md`) with one entry per phase before launching anything.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the swarm must return.
2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
3. Choose the OpenCode subagent role for the swarm:
   - `worker` for parallel implementation, verification lanes, or checks.
   - `explore` for pure read-only codebase/web discovery slices.
   - `specialist` or `general` when a specific arm needs deep forensics or cross-family diversity (name each arm's agent/model up front for a race).
4. Give each writer its own isolated output location (a dedicated OpenCode worktree via `tools.opencode.worktree_create` + `tools.opencode.session.move`, or disjoint output paths). When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## Phase B: Fan out

Spawn all N workers in one message using `subagent` (OpenCode runs subagents in the background automatically). Start each brief with `Read <ostack-mode-dir>/worker.md before anything else.`

When a worker must start from a non-default branch or commit, create a worktree at that exact ref and move the child session into it via `tools.opencode.session.move`, confirming `pwd` and `HEAD` match before writing (see `../ostack-mode/references/opencode-runtime.md`).

Every brief stands alone. Include the goal, scope, exact slice or race arm, how to verify, and what to report. Reports use `PASS`, `ISSUES`, or `BLOCKED` with evidence. A worker that can prove a defect reports `ISSUES` and lists every issue it can prove, not only the first.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Read the terminal results. Drop a result that does not record the SHAs and method its brief names, and respawn a fresh worker once (omit `sessionID`). After a second miss, record a gap. A gap does not count as a pass. For coverage, every required slice needs a result. For a race, apply the selection rule declared up front (`first pass`, `rank all`, or `best-of`). Do not paste raw worker dumps.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, and the race rule when used.
