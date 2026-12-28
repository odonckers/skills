# Harnesses, Rex tabs, and coordinator setup

This is the single reference for launching `ostack` sub-agents (in Rex mode or native fallback mode) and setting up `coordinator` mode across all supported harnesses.

## 1. Detect sub-agent mode once at run start

Run this check once at the beginning of a coordinator run:

```sh
command -v rex >/dev/null 2>&1 && rex whoami --json >/dev/null 2>&1
```

Announce the chosen mode in one line before delegating:

- **Rex mode** (`rex` on `PATH` and `rex whoami --json` succeeds with a live session):
  `Sub-agent mode: Rex tabs (session <session_id>).`
- **Native fallback mode** (`rex` missing or no live session):
  `Sub-agent mode: native sub-agents (Rex not available).`

Do not silently fall back to native sub-agents when Rex mode is active and a role's harness or CLI is misconfigured. Fail fast with a clear error instead.

## 2. Roles, environment variables, and defaults (Rex mode)

Each role has one environment variable pair: `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL`.

Valid values for `OSTACK_<ROLE>_HARNESS`: `claude`, `codex`, `antigravity`, `opencode`.

| Role | Harness env var | Model env var | Default harness | Default model | Access |
| --- | --- | --- | --- | --- | --- |
| `explore` | `OSTACK_EXPLORE_HARNESS` | `OSTACK_EXPLORE_MODEL` | `claude` | `haiku` | Read-only |
| `worker` | `OSTACK_WORKER_HARNESS` | `OSTACK_WORKER_MODEL` | `claude` | `sonnet` | Read/write |
| `specialist` | `OSTACK_SPECIALIST_HARNESS` | `OSTACK_SPECIALIST_MODEL` | `claude` | `opus` | Read/write |
| `general` | `OSTACK_GENERAL_HARNESS` | `OSTACK_GENERAL_MODEL` | `codex` | `gpt-6.2-sol` | Read/write |
| `adversarial-review` | `OSTACK_ADVERSARIAL_REVIEW_HARNESS` | `OSTACK_ADVERSARIAL_REVIEW_MODEL` | `codex` | `gpt-6.2-sol` | Read-only |
| `ui` | `OSTACK_UI_HARNESS` | `OSTACK_UI_MODEL` | `antigravity` | `gemini-4-neon-medium` | Read/write |
| `comment-sicko` | `OSTACK_COMMENT_SICKO_HARNESS` | `OSTACK_COMMENT_SICKO_MODEL` | `claude` | `sonnet` | Read/write |

If `OSTACK_<ROLE>_HARNESS` is overridden to a different harness without setting `OSTACK_<ROLE>_MODEL`, `--model` is omitted so the selected harness uses its own configured default model rather than a model name from another harness.

## 3. Harness launch command map (Rex mode)

Every non-interactive launch template is kept here and mirrored in `plugins/ostack/scripts/run-role.mjs`.

| Harness | CLI binary | Write role command template | Read-only role command template (`explore`, `adversarial-review`) |
| --- | --- | --- | --- |
| `claude` | `claude` | `claude -p --model <model> --permission-mode bypassPermissions --no-session-persistence < <prompt-file>` | `claude -p --model <model> --permission-mode bypassPermissions --disallowedTools Edit,Write,NotebookEdit --no-session-persistence < <prompt-file>` |
| `codex` | `codex` | `codex exec -m <model> --approve-for-me --ephemeral -C <workdir> -o <result-file> - < <prompt-file>` | `codex exec -m <model> -s read-only --ephemeral -C <workdir> -o <result-file> - < <prompt-file>` |
| `antigravity` | `agy` | `agy --model <model> --dangerously-skip-permissions -p "<prompt>"` | `agy --model <model> --mode plan --dangerously-skip-permissions -p "<prompt>"` |
| `opencode` | `opencode` | `opencode run --agent <role> --model <model> --auto --archived "<prompt>"` | `opencode run --agent <role> --model <model> --auto --archived "<prompt>"` |

Notes:
- For `antigravity`, `-p` consumes the next argument as the prompt, so `--model` and other flags must precede `-p`.
- For `opencode`, passing `--agent <role>` prevents inheriting `default_agent: coordinator` and enforces role permissions such as `edit: deny` on `adversarial-review`.
- Omit `--model` / `-m` when no model is resolved (for example, when `OSTACK_<ROLE>_HARNESS` is switched without setting `OSTACK_<ROLE>_MODEL`).
- Use `node <ostack-dir>/scripts/run-role.mjs --check --role <role>` before opening a Rex tab to fail fast if the harness name is invalid or its CLI binary is missing from `PATH`.
- Run sub-agents via `node <ostack-dir>/scripts/run-role.mjs --role <role> --prompt-file <prompt-file> --result-file <result-file> --workdir <workdir>` inside each Rex tab to avoid shell-quoting issues, stream live output to the tab, and guarantee the result file is written.

## 4. Rex tab control and lifecycle

Keep per-run prompt and result files under a private run directory (for example `.audit/ostack-runs/<run-id>/` or `${TMPDIR:-/tmp}/ostack-<run-id>/`).

### Fail-fast preflight

```sh
node "<ostack-dir>/scripts/run-role.mjs" --check --role "<role>"
```

If this exits non-zero, stop immediately and surface the error. Never fall back to native sub-agents.

### Open and name a tab

Name every tab `<role>: <short-task>` and record its `window_id` and `block_id`:

```sh
created=$(rex window new "<role>: <short-task>" -c "$WORKDIR" --focus=false --keep-open --json \
  --env "OSTACK_<ROLE>_HARNESS" --env "OSTACK_<ROLE>_MODEL" -- \
  node "<ostack-dir>/scripts/run-role.mjs" \
    --role "<role>" \
    --prompt-file "$PROMPT_FILE" \
    --result-file "$RESULT_FILE" \
    --workdir "$WORKDIR")
window_id=$(printf '%s' "$created" | jq -er '.window_id')
block_id=$(printf '%s' "$created" | jq -er '.block_ids[0]')
```

Passing `--env OSTACK_<ROLE>_HARNESS --env OSTACK_<ROLE>_MODEL` forwards session-scoped overrides into the new Rex tab (and is a no-op when unset).

### Track open tabs

Keep a live ledger of every tab you open (`role`, `task`, `window_id`, `block_id`, `status`, `result_file`) in coordinator state (or `.audit/ostack-runs/<run-id>/tabs.tsv`). Inspect live tabs at any time with:

```sh
rex window ls --json
```

### Wait for completion and inspect progress

Wait for a tab's command to exit (returns the child exit status):

```sh
rex wait "$block_id" --for 15m --json
```

Check process status without blocking:

```sh
rex block call -b "$block_id" process
```

Read terminal scrollback for live progress or failure diagnostics:

```sh
rex capture -b "$block_id" --trim --unwrap
```

### Result handoff

Pass `<result-file>` in every sub-agent brief and instruct the sub-agent to write its final structured report there; `run-role.mjs` also captures final output to `<result-file>` if the agent only printed to stdout (`codex exec` writes it directly via `-o`). Reading a dedicated result file avoids terminal ANSI noise, line wrapping, and scrollback truncation.

### Close tabs and prevent orphans

- **Close immediately when done:** Once you have read `<result-file>` and expect no follow-up on that tab, close it right away:
  ```sh
  rex window close "$window_id"
  ```
- **Keep open only for expected follow-ups:** Only leave a tab open while you plan to send follow-up work to it.
- **Always close remaining tabs at run end:** Before finishing, failing, or canceling a run, iterate every tracked `window_id` still marked open and run `rex window close "$window_id"`. Verify no `ostack` tabs remain with `rex window ls --json`.

## 5. Native sub-agent fallback map (non-Rex mode)

When `rex` is not on `PATH` or has no live session, delegate with the active harness's native sub-agent feature. Apply the same one-job scoping, file pointers, do-not-touch boundaries, and kickoff brief. `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL` do not apply in fallback mode; native sub-agents end automatically when their task finishes.

| Harness | Native sub-agent mechanism | Fallback call / usage |
| --- | --- | --- |
| `claude` | `Agent` tool (formerly `Task`) | `Agent({ subagent_type: "ostack:<role>", description: "<role>: <short-task>", prompt: "<brief>" })` (or built-in `Explore` / `general-purpose` when appropriate) |
| `codex` | Built-in sub-agent dispatch (`spawn_agent`, enabled by default / `--subagents`) | Spawn a scoped sub-agent thread with the role instructions and kickoff brief; inspect active threads with `/subagents` |
| `antigravity` | `invoke_subagent` (and `define_subagent` for custom roles) | `invoke_subagent({ TypeName: "<role>\|research\|self", Role: "<role>: <short-task>", Prompt: "<brief>" })` |
| `opencode` | `subagent` tool | `subagent({ agent: "<role>", description: "<role>: <short-task>", prompt: "<brief>" })` (omit `model` to use `agents.<id>.model` from `opencode.jsonc`; omit `sessionID` for a fresh child) |

## 6. Coordinator mode setup map

All four coordinator files are generated from one source of truth: `plugins/ostack/coordinator/instructions.md`.

Regenerate or verify them with:

```sh
node plugins/ostack/scripts/sync-coordinator.mjs --write
node plugins/ostack/scripts/sync-coordinator.mjs --install all
```

| Harness | Mechanism | Generated file in repo | Install target | How to activate / switch into it |
| --- | --- | --- | --- | --- |
| `claude` | Custom agent (Markdown + YAML frontmatter) | `plugins/ostack/coordinator/claude/coordinator.md` (and bundled `plugins/ostack/agents/coordinator.md`) | `~/.claude/agents/coordinator.md` (or `.claude/agents/coordinator.md`) | `claude --agent coordinator` (or `claude --agent ostack:coordinator` when installed as a plugin; or `"agent": "coordinator"` in `~/.claude/settings.json`) |
| `codex` | Config profile (`developer_instructions`) | `plugins/ostack/coordinator/codex/coordinator.config.toml` | `$CODEX_HOME/coordinator.config.toml` (default `~/.codex/coordinator.config.toml`) | `codex --profile coordinator` (or `codex -p coordinator`) |
| `antigravity` | Custom main agent (`mainAgent: true`) | `plugins/ostack/coordinator/antigravity/coordinator.md` | `~/.gemini/config/agents/coordinator.md` (or `.agents/agents/coordinator.md`) | `agy --agent coordinator` (or `/agents` in the TUI and select `coordinator`) |
| `opencode` | Primary agent (`mode: primary`) | `plugins/ostack/coordinator/opencode/coordinator.md` (and plugin-registered `plugins/ostack/agents/coordinator.md`) | `~/.config/opencode/agents/coordinator.md` (or registered automatically via `plugins/ostack/index.js`) | `opencode --agent coordinator`, Tab key in TUI, or `"default_agent": "coordinator"` in `~/.config/opencode/opencode.jsonc` |

## 7. Shared runtime conventions

- **Parallel write isolation:** Create one git worktree per concurrent writer with `git worktree add <path> -b <branch> <base-ref>`, pass `-c <path>` / `--workdir <path>` to the sub-agent, and have it verify `pwd` and `git rev-parse HEAD` before writing. Remove finished worktrees with `git worktree remove <path>` after verifying results.
- **Checklists:** Use the active harness's checklist/todo tool when available, or keep an uncommitted checklist at `.audit/<task-slug>.todo.md`.
- **Verification surfaces:** Prefer a repo-local `verify-<app>` skill (created by `create-verification-skill`), your harness's browser tools (or Playwright/CDP) for web UIs, and shell commands for CLIs and services.
- **Session history and transcripts:** Use your active harness's native session/transcript export when auditing or recalling prior work, scoped strictly to the active workspace.
- **Scheduling and wake-ups:** Use your active harness's scheduling/automation tool when authorized by the user, or blocking watch commands (`gh pr checks --watch`, `scripts/watch-pr/watch-pr`) for concrete events.
