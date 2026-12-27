---
name: recall
description: "Reconstruct your recent working context from OpenCode session history, live state, and the shared record (user reports, prior fixes, incidents), then hand back a tight current-state brief. Use for 'recall my work on X', 'catch me up', 'what have I been working on', 'where did I leave off', before starting or resuming work."
---

# Recall

**Before you start or resume work, rebuild the user's recent working context and hand back a tight capsule of where things stand now and what to do next.**

Keep it tight and on-topic. Read only what the in-scope threads need, then stop.

Your context lives in two records. Your own OpenCode session history holds what you did and decided. The shared record holds everything that happened around the same code under other names: the symptoms users keep reporting, the fixes that shipped and got reverted, the errors still firing in prod. That second record lives in source control, the issue tracker, chat and issue channels, long-form docs, and error tracking. A feature with a long bug tail keeps most of its story there, so do not reconstruct it from transcripts alone.

## OpenCode session history

1. From the target workspace or worktree, run `opencode session list --format json` (pass `--max-count` if needed so candidates are not truncated).
2. Filter strictly by canonical worktree root (`git rev-parse --show-toplevel`) or workspace directory. Never read another project's sessions without being asked.
3. Exclude the active session by `$OPENCODE_SESSION_ID` when available.
4. Export matching sessions to private temporary files (`opencode session export <id> > <tmpfile>`), verify `info.id` and `info.location.directory` match scope, read what is needed, and remove the temporary files when done.

## Steps

1. Classify, then route. One specific prior session to resume is the `session-pickup` playbook, not this. Turning habits into a durable skill is `automate-me`. A human-readable summary of your work is a different task. Recall loads working context across recent sessions before you act. If the user already gave you a full state capsule (paths, branch, the change), use it and skip the mining.
2. Lock the scope before searching. Pin the window ("recent" is a real range, default the last 7 days), the topic if named, and the workspace (default the active one). State the scope back. Never quietly turn "all" into "recent N".
3. Fan out across OpenCode session history. Spawn parallel `explore` subagents, each taking a slice of the scoped session IDs ordered by `updated` timestamp. Tell each subagent to export only candidate sessions to temp files, grep the topic first, read only matching regions, clean up temp files, and skip the current session plus subagent/eval noise. Each returns the same schema, one block per session: topic, the user's goal, decisions, open threads, struggles and corrections, and artifacts (PRs, tickets, branches), each citing the session ID. For one or two sessions, skip the fan-out and search directly. Raw exports stay in the subagents; the main thread gets only findings.
4. Sweep the shared record whenever the topic names a feature, file, subsystem, area, or bug. This is the default, not a judgment call, and "my work on X" does not exempt it. Spawn one investigator subagent (`general` or `explore` with the needed MCP access) per source and ask each "what's the current state, what's been tried and didn't hold, and what are users still reporting". Run them in parallel with session-history mining. Null results are findings. Skip an unavailable MCP and say so. Fold what comes back into the brief. Skip this step only for pure activity recall with no named target ("what did I do this week"), where your own history and live state are the entire answer.
5. Verify against live state. Take the PRs, branches, and tickets that mining and the sweep surfaced and check them with `git` and `gh` (or `glab`). When the answer hinges on what an agent actually did (tools run, files read, errors hit), inspect the full exported session rather than a summary.
6. Write the brief to the contract below. Group by thread. Stay on the named topic.

## Output contract

Lead with the capsule, then the thread status, then the problems, then the next move. Deeper detail goes below or gets cut.

- **Capsule.** At most 5 bullets. What this work is and where it stands overall.
- **Threads.** One line each, prefixed with exactly one status tag: `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`, `[reverted #N]`, or `[planned, not started]`. A thread with no tag is not done yet, so tag it.
- **Problems.** At most 5, the recurring ones. Include the symptoms users keep reporting and any fix that shipped and was reverted, so the next attempt starts where the last one failed.
- **Next move.** The single most useful next action, concrete.

An adjacent feature or ticket stays out unless it blocks this one. When the capsule and thread lines outgrow a screen, cut detail before you cut threads. Write the brief through the **unslop** skill, cite session findings by session ID and shared-record findings by their source (PR #, ticket ID, permalink, error-tracker issue), and sanitize private context before any public output.

**Reply:** the brief, to the contract above.
