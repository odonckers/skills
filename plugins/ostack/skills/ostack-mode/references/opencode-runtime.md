# OpenCode V2 runtime reference

`ostack` runs natively on OpenCode V2. Use these conventions across all skills and playbooks.

## Core tools

- **Files:** `read`, `write`, `edit`, `glob`, `grep`
- **Shell:** `shell` (`command`, `workdir`, `timeout`, `background`)
- **Web:** `webfetch`, `websearch`
- **Skills:** `skill` (`id`)
- **Subagents:** `subagent` (`agent`, `description`, `prompt`, optional `model`, optional `sessionID`)
- **Code Mode:** `execute` (accesses `tools.opencode.*`, `tools.automation.*`, `tools.browser.*`, `tools.browse.*`, and MCP namespaces via `search(...)`)
- **User input:** `question` (only in primary sessions; subagents never ask the user)
- **Checklists:** `todowrite` when `experimental.todo: true` is enabled in `opencode.jsonc`; otherwise keep an uncommitted checklist at `.audit/<task-slug>.todo.md`

## Subagents and model selection

- Configure models per role agent in `~/.config/opencode/opencode.jsonc` under `agents.<id>.model` using `providerID/modelID` or `providerID/modelID#variant`.
- Omit `model` on `subagent` calls unless the user explicitly asks for a specific model override. Never guess model IDs; query `tools.opencode.models` inside `execute` or run `opencode models` in `shell`.
- `subagent` always runs in the background and reports back via `<background-result kind="subagent">` when the child goes idle. An idle notification is not proof of completion; verify the result and working tree against the brief.
- Omit `sessionID` to start a fresh child. Pass `sessionID` only to continue an existing child whose local state (worktree, uncommitted edits, running server) is costly to move.

## Worktree isolation for parallel writers

`subagent` starts at the parent session's directory. To isolate parallel writers (`arena`, overlapping `swarm`, parallel `hillclimb`, or feature delegates):

1. Create a worktree via `execute` using `await tools.opencode.worktree_create({ name })` (or `git worktree add <path> -b <branch> <base-ref>` when branching from a specific unpushed commit).
2. Spawn the subagent with a read-only bootstrap brief asking it to acknowledge readiness without editing files, then wait for it to go idle and note its `sessionID`.
3. Move the child session into its worktree via `execute`: `await tools.opencode.session.move({ sessionID, directory })`.
4. Send a follow-up to that `sessionID` asking it to verify `pwd` and `git rev-parse HEAD` match the assignment before performing any writes, or include the verification as step 1 of its write brief.
5. Never edit files or run destructive commands in a worktree while a delegate still holds it. Remove finished worktrees with `tools.opencode.worktree_remove` (only set `force: true` with explicit confirmation).

## Session history and transcripts

Use OpenCode's native CLI rather than reading other harnesses' directories:

1. Run `opencode session list --format json` from the target workspace or worktree.
2. Filter entries strictly by canonical worktree root (`git rev-parse --show-toplevel`) or workspace directory so sessions from unrelated projects or other worktrees are excluded.
3. Exclude the active session via `$OPENCODE_SESSION_ID` when scanning prior sessions (`recall`, `automate-me`), or target `$OPENCODE_SESSION_ID` exclusively when auditing the current session (`reflect`).
4. Export selected sessions to a temporary file (`opencode session export <id> > <tmpfile>`, adding `--sanitize` when redaction is needed), verify `info.id` and `info.location.directory` match scope, and remove the temporary file when done.

## Scheduling and wake-ups

When the user explicitly authorizes a recurring check, delayed wake-up, or autonomous loop (`babysit`, `shipping`, `autonomous-run`, `autopilot-full`):

- Discover available automation tools via `execute`: `search({ namespace: "automation" })`.
- Do not sleep or poll in loops when an automation trigger or blocking watch command (`gh pr checks --watch`, `scripts/watch-pr/watch-pr`) fits better.
- Schedule recurring jobs only with user authorization.

## Verification surfaces

- **Project verification harness:** Prefer `.opencode/skills/verify-<app>/SKILL.md` (created by `create-verification-skill`).
- **Web UIs:** Use OpenCode's `browser` or `browse` tools (`search({ namespace: "browser" })` / `search({ namespace: "browse" })`) to navigate, snapshot, click, check console/network errors, and capture screenshots.
- **CLIs, TUIs, and services:** Drive them directly via `shell` (with `background: true` for servers) and verify real output.
