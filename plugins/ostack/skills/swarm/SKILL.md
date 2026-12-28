---
name: swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for @swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
---

# Swarm

## Start

Open a todolist (your harness's checklist tool or `.audit/<task-slug>.todo.md`) with one entry per phase before launching anything.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the swarm must return.
2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
3. Choose the `ostack` role for the swarm:
   - `worker` for parallel implementation, verification lanes, or checks.
   - `explore` for pure read-only codebase/web discovery slices.
   - `specialist` or `general` when a specific arm needs deep forensics or cross-family diversity (name each arm's role up front for a race).
4. Give each writer its own isolated output location (a dedicated git worktree via `git worktree add <path> -b <branch> <base-ref>`, or disjoint output paths). When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## Phase B: Fan out

Launch all N workers in parallel per [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md) (Rex tabs (or experimental floating panes) in Rex mode, or native sub-agents in fallback mode). Start each brief with `Read <ostack-mode-dir>/worker.md before anything else.`

When a worker must start from a non-default branch or commit, create a git worktree at that exact ref, pass its directory as the worker's working directory, and confirm `pwd` and `HEAD` match before writing (see [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md)).

Every brief stands alone. Include the goal, scope, exact slice or race arm, what it must not touch, how to verify, and what to report (plus its result file path in Rex mode). Reports use `PASS`, `ISSUES`, or `BLOCKED` with evidence. A worker that can prove a defect reports `ISSUES` and lists every issue it can prove, not only the first.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Collect each worker's result (closing each Rex tab (or floating pane) as soon as its result is collected and no follow-up is expected). Drop a result that does not record the SHAs and method its brief names, and respawn a fresh worker once. After a second miss, record a gap. A gap does not count as a pass. For coverage, every required slice needs a result. For a race, apply the selection rule declared up front (`first pass`, `rank all`, or `best-of`). Do not paste raw worker dumps. Close all remaining swarm tabs or floating panes before returning.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, and the race rule when used.
