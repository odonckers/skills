# Harnesses, Rex layouts, and orchestrator setup

This is the single reference for launching `ostack` sub-agents (in Rex mode or native fallback mode) and setting up `orchestrator` mode across all supported harnesses.

## 1. Detect sub-agent mode once at run start

Run this standalone command once at the beginning of an orchestrator run (no `&&`, pipes, or `$(...)` wrappers):

```sh
rex whoami --json
```

In a sandboxed harness (such as Antigravity), Rex's binary (`~/Library/Application Support/com.superlogical.rex/...`) and Unix socket (`~/Library/Application Support/rex/server.sock`) live outside the default sandbox, so always run `rex` commands outside the sandbox (`BypassSandbox: true`). Do not fall back to native sub-agents because of a sandbox error.

Save `session_id`, `window_id`, and `block_id` from the JSON response. Announce the chosen mode in one line before delegating:

- **Rex mode** (`rex whoami --json` succeeds with a live session):
  Choose the Rex layout from `OSTACK_REX_LAYOUT` (`tabs` by default, or `floating` experimental; fail fast on any other value):
  - `tabs` (default): `Sub-agent mode: Rex tabs (session <session_id>).`
  - `floating` (experimental): `Sub-agent mode: Rex floating panes (session <session_id>, window <window_id>).`
- **Native fallback mode** (`rex` missing or no live session):
  `Sub-agent mode: native sub-agents (Rex not available).`

Do not silently fall back to native sub-agents when Rex mode is active and a role's harness or CLI is misconfigured. Fail fast with a clear error instead.

## 2. Roles, environment variables, and defaults (Rex mode)

Each role has an environment variable group: `OSTACK_<ROLE>_HARNESS`, `OSTACK_<ROLE>_MODEL`, and optional `OSTACK_<ROLE>_EFFORT` (you can also pass `<model>#<effort>` in `OSTACK_<ROLE>_MODEL`).

Valid values for `OSTACK_<ROLE>_HARNESS`: `claude`, `codex`, `antigravity`, `opencode`.

Recommended primary agent defaults (`orchestrator`, plus built-in `build` and `plan`): `antigravity` / `gemini-4-neon` (`high` effort).

| Role | Harness env var | Model env var | Default harness | Default model | Default effort | Access |
| --- | --- | --- | --- | --- | --- | --- |
| `explore` | `OSTACK_EXPLORE_HARNESS` | `OSTACK_EXPLORE_MODEL` | `antigravity` | `gemini-helium` | `low` | Read-only |
| `worker` | `OSTACK_WORKER_HARNESS` | `OSTACK_WORKER_MODEL` | `antigravity` | `gemini-helium` | `medium` | Read/write |
| `specialist` | `OSTACK_SPECIALIST_HARNESS` | `OSTACK_SPECIALIST_MODEL` | `antigravity` | `gemini-4-carbon` | `high` | Read/write |
| `general` | `OSTACK_GENERAL_HARNESS` | `OSTACK_GENERAL_MODEL` | `codex` | `gpt-6.2-sol` | — | Read/write |
| `adversarial-review` | `OSTACK_ADVERSARIAL_REVIEW_HARNESS` | `OSTACK_ADVERSARIAL_REVIEW_MODEL` | `codex` | `gpt-6.3-astra` | `high` | Read-only |
| `ui` | `OSTACK_UI_HARNESS` | `OSTACK_UI_MODEL` | `codex` | `gpt-6.3-astra` | `medium` | Read/write |
| `comment-sicko` | `OSTACK_COMMENT_SICKO_HARNESS` | `OSTACK_COMMENT_SICKO_MODEL` | `antigravity` | `gemini-helium` | `medium` | Read/write |

If `OSTACK_<ROLE>_HARNESS` is overridden to a different harness without setting `OSTACK_<ROLE>_MODEL`, `--model` and `--effort` are omitted so the selected harness uses its own configured defaults rather than a model name from another harness.

## 3. Harness launch command map (Rex mode)

Every non-interactive launch template is kept here and mirrored in `plugins/ostack/scripts/run-role.mjs`.

| Harness | CLI binary | Write role command template | Read-only role command template (`explore`, `adversarial-review`) |
| --- | --- | --- | --- |
| `claude` | `claude` | `claude -p --model <model> --permission-mode bypassPermissions --no-session-persistence < <prompt-file>` | `claude -p --model <model> --permission-mode bypassPermissions --disallowedTools Edit,Write,NotebookEdit --no-session-persistence < <prompt-file>` |
| `codex` | `codex` | `codex exec -m <model> [--effort <effort>] --approve-for-me --ephemeral -C <workdir> -o <result-file> - < <prompt-file>` | `codex exec -m <model> [--effort <effort>] -s read-only --ephemeral -C <workdir> -o <result-file> - < <prompt-file>` |
| `antigravity` | `agy` | `agy --model <model> [--effort <effort>] --dangerously-skip-permissions -p "<prompt>"` | `agy --model <model> [--effort <effort>] --mode plan --dangerously-skip-permissions -p "<prompt>"` |
| `opencode` | `opencode` | `opencode run --agent <role> --model <model> --auto --archived "<prompt>"` | `opencode run --agent <role> --model <model> --auto --archived "<prompt>"` |

Notes:
- For `antigravity`, `-p` consumes the next argument as the prompt, so `--model`, `--effort`, and other flags must precede `-p`.
- For `opencode`, passing `--agent <role>` prevents inheriting `default_agent: orchestrator` and enforces role permissions such as `edit: deny` on `adversarial-review`.
- Omit `--model` / `-m` when no model is resolved (for example, when `OSTACK_<ROLE>_HARNESS` is switched without setting `OSTACK_<ROLE>_MODEL`).
- Use `node <ostack-dir>/scripts/run-role.mjs --check --role <role>` before opening a Rex tab (or experimental floating pane) to fail fast if the harness name is invalid or its CLI binary is missing from `PATH`.
- Run sub-agents via `node <ostack-dir>/scripts/run-role.mjs --role <role> --prompt-file <prompt-file> --result-file <result-file> --workdir <workdir>` inside each Rex tab (or experimental floating pane) to avoid shell-quoting issues, stream live output to the pane, and guarantee the result file is written.

## 4. Rex layout control and lifecycle

Keep per-run prompt and result files under a private run directory (for example `.audit/ostack-runs/<run-id>/` or `${TMPDIR:-/tmp}/ostack-<run-id>/`).

Select the Rex surface via `OSTACK_REX_LAYOUT`:

- `OSTACK_REX_LAYOUT=tabs` (**default**, or unset): launches each sub-agent in its own named tab in the current Rex session.
- `OSTACK_REX_LAYOUT=floating` (**experimental**): launches each sub-agent as a minimized floating layer inside the orchestrator's starting tab (`window_id` from `rex whoami --json`). Users can expand any minimized floating pane on demand without cluttering the tab sidebar.
- Any other value: stop immediately with a clear error.

### Fail-fast preflight

```sh
node "<ostack-dir>/scripts/run-role.mjs" --check --role "<role>"
```

If this exits non-zero, stop immediately and surface the error. Never fall back to native sub-agents.

### Sandboxed harnesses (Antigravity)

In a sandboxed harness, `rex` always runs outside the sandbox (`BypassSandbox: true`):

- Keep preparation steps (reading `OSTACK_*` env vars, writing prompt files, and running `run-role.mjs --check`) inside the sandbox.
- Run every `rex` invocation directly with `BypassSandbox: true` as its own standalone command with literal IDs (`<block_id>`, `<window_id>`, `<layer_id>`) and literal JSON payloads — no `&&`, `;`, pipes, `$VAR` expansions, or `$(...)` command substitutions — so "always allow" prefix-matching (`rex api call`, `rex wait`, `rex capture`, etc.) works without re-prompting.

### Launch a sub-agent (`tabs` layout — default)

Name every tab `<role>: <short-task>` and record `window_id` and `block_ids[0]` from the JSON response:

```sh
rex window new "<role>: <short-task>" -c "<workdir>" --focus=false --keep-open --json --env OSTACK_<ROLE>_HARNESS --env OSTACK_<ROLE>_MODEL --env OSTACK_<ROLE>_EFFORT -- node "<ostack-dir>/scripts/run-role.mjs" --role "<role>" --prompt-file "<prompt-file>" --result-file "<result-file>" --workdir "<workdir>"
```

### Launch a sub-agent (`floating` layout — experimental, `OSTACK_REX_LAYOUT=floating`)

Use `<window_id>` and `<block_id>` captured from `rex whoami --json` at run start. Read any session-scoped `OSTACK_<ROLE>_HARNESS`, `OSTACK_<ROLE>_MODEL`, and `OSTACK_<ROLE>_EFFORT` env vars in a sandboxed step first (pass `{}` for `env` when none are set).

Name every floating pane `<role>: <short-task>`, attach it to `<window_id>` with `focus: false` and `exit.on_completion: false`, then minimize it immediately using the `layer_id` and `block_ids[0]` from the response:

```sh
rex api call -s <orchestrator_block_id> session.new_layer '{"window_id":"<window_id>","bounds":[0.12,0.12,0.76,0.72],"focus":false,"layout":{"block":{"flavor":"com.superlogical.terminal.shell","label":"<role>: <short-task>","options":{"cwd":"<workdir>","command":["node","<ostack-dir>/scripts/run-role.mjs","--role","<role>","--prompt-file","<prompt-file>","--result-file","<result-file>","--workdir","<workdir>"],"env":{},"exit":{"on_completion":false}}}}}'
```

Minimize the created layer right away:

```sh
rex api call -s <orchestrator_block_id> session.set_layer_state '{"layer_id":"<layer_id>","state":"minimized"}'
```

Include any non-empty `OSTACK_<ROLE>_HARNESS`, `OSTACK_<ROLE>_MODEL`, or `OSTACK_<ROLE>_EFFORT` entries inside the `"env":{...}` object so session-scoped overrides forward into the floating pane.

### Track open tabs or panes

Keep a live ledger of every sub-agent surface you open (`role`, `task`, `window_id` or `layer_id`, `block_id`, `status`, `result_file`) in orchestrator state (or `.audit/ostack-runs/<run-id>/subagents.tsv`). Inspect live state at any time with:

```sh
rex window ls --json         # tabs (default)
rex session inspect --json   # floating layers and windows (experimental)
```

### Wait for completion and inspect progress

Wait for a sub-agent's command to exit (returns the child exit status):

```sh
rex wait <block_id> --for 15m --json
```

Check process status without blocking:

```sh
rex block call -b <block_id> process
```

Read terminal scrollback for live progress or failure diagnostics:

```sh
rex capture -b <block_id> --trim --unwrap
```

### Result handoff

Pass `<result-file>` in every sub-agent brief and instruct the sub-agent to write its final structured report there; `run-role.mjs` also captures final output to `<result-file>` if the agent only printed to stdout (`codex exec` writes it directly via `-o`). Reading a dedicated result file avoids terminal ANSI noise, line wrapping, and scrollback truncation.

### Close tabs or panes and prevent orphans

- **Close immediately when done:** Once you have read `<result-file>` and expect no follow-up on that sub-agent, close its surface right away:
  - In `tabs` layout (default):
    ```sh
    rex window close <window_id>
    ```
  - In `floating` layout (experimental — never `rex window close`, which would close the orchestrator's tab):
    ```sh
    rex api call -s <orchestrator_block_id> session.close_layer '{"layer_id":"<layer_id>"}'
    ```
- **Keep open only for expected follow-ups:** Only leave a tab or floating pane open while you plan to send follow-up work to it.
- **Always close remaining surfaces at run end:** Before finishing, failing, or canceling a run, iterate every tracked `window_id` (or `layer_id`) still marked open and close it. Verify no `ostack` tabs or floating layers remain with `rex window ls --json` / `rex session inspect --json`.

## 5. Native sub-agent fallback map (non-Rex mode)

When `rex` is not on `PATH` or has no live session, delegate with the active harness's native sub-agent feature. Apply the same one-job scoping, file pointers, do-not-touch boundaries, and kickoff brief. `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL` do not apply in fallback mode; native sub-agents end automatically when their task finishes.

| Harness | Native sub-agent mechanism | Fallback call / usage |
| --- | --- | --- |
| `claude` | `Agent` tool (formerly `Task`) | `Agent({ subagent_type: "ostack:<role>", description: "<role>: <short-task>", prompt: "<brief>" })` (or built-in `Explore` / `general-purpose` when appropriate) |
| `codex` | Built-in sub-agent dispatch (`spawn_agent`, enabled by default / `--subagents`) | Spawn a scoped sub-agent thread with the role instructions and kickoff brief; inspect active threads with `/subagents` |
| `antigravity` | `invoke_subagent` (and `define_subagent` for custom roles) | `invoke_subagent({ TypeName: "<role>\|research\|self", Role: "<role>: <short-task>", Prompt: "<brief>" })` |
| `opencode` | `subagent` tool | `subagent({ agent: "<role>", description: "<role>: <short-task>", prompt: "<brief>" })` (omit `model` to use `agents.<id>.model` from `opencode.jsonc`; omit `sessionID` for a fresh child) |

## 6. Orchestrator mode setup map

All four orchestrator files are generated from one source of truth: `plugins/ostack/orchestrator/instructions.md`.

Regenerate or verify them with:

```sh
node plugins/ostack/scripts/sync-orchestrator.mjs --write
node plugins/ostack/scripts/sync-orchestrator.mjs --install all
```

| Harness | Mechanism | Generated file in repo | Install target | How to activate / switch into it |
| --- | --- | --- | --- | --- |
| `claude` | Custom agent (Markdown + YAML frontmatter) | `plugins/ostack/orchestrator/claude/orchestrator.md` (and bundled `plugins/ostack/agents/orchestrator.md`) | `~/.claude/agents/orchestrator.md` (or `.claude/agents/orchestrator.md`) | `claude --agent orchestrator` (or `claude --agent ostack:orchestrator` when installed as a plugin; or `"agent": "orchestrator"` in `~/.claude/settings.json`) |
| `codex` | Config profile (`developer_instructions`) | `plugins/ostack/orchestrator/codex/orchestrator.config.toml` | `$CODEX_HOME/orchestrator.config.toml` (default `~/.codex/orchestrator.config.toml`) | `codex --profile orchestrator` (or `codex -p orchestrator`) |
| `antigravity` | Custom main agent (`mainAgent: true`) | `plugins/ostack/orchestrator/antigravity/orchestrator.md` | `~/.gemini/config/agents/orchestrator.md` (or `.agents/agents/orchestrator.md`) | `agy --agent orchestrator` (or `/agents` in the TUI and select `orchestrator`) |
| `opencode` | Primary agent (`mode: primary`) | `plugins/ostack/orchestrator/opencode/orchestrator.md` (and plugin-registered `plugins/ostack/agents/orchestrator.md`) | `~/.config/opencode/agents/orchestrator.md` (or registered automatically via `plugins/ostack/index.js`) | `opencode --agent orchestrator`, Tab key in TUI, or `"default_agent": "orchestrator"` in `~/.config/opencode/opencode.jsonc` |

## 7. Shared runtime conventions

- **Parallel write isolation:** Create one git worktree per concurrent writer with `git worktree add <path> -b <branch> <base-ref>`, pass `-c <path>` / `--workdir <path>` to the sub-agent, and have it verify `pwd` and `git rev-parse HEAD` before writing. Remove finished worktrees with `git worktree remove <path>` after verifying results.
- **Checklists:** Use the active harness's checklist/todo tool when available, or keep an uncommitted checklist at `.audit/<task-slug>.todo.md`.
- **Verification surfaces:** Prefer a repo-local `verify-<app>` skill (created by `create-verification-skill`), your harness's browser tools (or Playwright/CDP) for web UIs, and shell commands for CLIs and services.
- **Session history and transcripts:** Use your active harness's native session/transcript export when auditing or recalling prior work, scoped strictly to the active workspace.
- **Scheduling and wake-ups:** Use your active harness's scheduling/automation tool when authorized by the user, or blocking watch commands (`gh pr checks --watch`, `scripts/watch-pr/watch-pr`) for concrete events.
