# ostack

Multi-harness engineering workflow plugin for **Claude Code**, **Codex**, **Antigravity**, and **OpenCode**: a single-source-of-truth `coordinator` mode, 7 delegated sub-agent roles, 60 bundled skills, 22 playbooks, and 24 principles.

All harness launch templates, native fallbacks, role defaults, and coordinator paths live in one reference: [`skills/ostack-mode/references/harnesses.md`](skills/ostack-mode/references/harnesses.md).

## Coordinator mode

The `coordinator` is the orchestrator. It starts all `ostack` work, plans, splits work into roles, launches sub-agents, tracks them, reviews diffs and verification evidence, and ends them. It plans and delegates; it does not do the role work itself.

Every harness's coordinator file is generated from one source of truth: [`coordinator/instructions.md`](coordinator/instructions.md).

Regenerate and install coordinator mode into your harness configs:

```sh
node plugins/ostack/scripts/sync-coordinator.mjs --write
node plugins/ostack/scripts/sync-coordinator.mjs --install all
```

Pass a comma-separated subset (for example `--install claude,codex`) to install only specific harnesses, or `--copy` instead of symlinks. Run without flags to verify generated files have not drifted from `coordinator/instructions.md`.

| Harness | Mechanism | Generated file | Install target | Activate / switch |
| --- | --- | --- | --- | --- |
| `claude` | Custom agent (Markdown + YAML frontmatter) | [`coordinator/claude/coordinator.md`](coordinator/claude/coordinator.md) (plus plugin-bundled [`agents/coordinator.md`](agents/coordinator.md)) | `~/.claude/agents/coordinator.md` (or `.claude/agents/coordinator.md`) | `claude --agent coordinator` (or `claude --agent ostack:coordinator` via plugin; or `"agent": "coordinator"` in `~/.claude/settings.json`) |
| `codex` | Config profile (`developer_instructions`) | [`coordinator/codex/coordinator.config.toml`](coordinator/codex/coordinator.config.toml) | `$CODEX_HOME/coordinator.config.toml` (default `~/.codex/coordinator.config.toml`) | `codex --profile coordinator` (or `codex -p coordinator`) |
| `antigravity` | Custom main agent (`mainAgent: true`) | [`coordinator/antigravity/coordinator.md`](coordinator/antigravity/coordinator.md) | `~/.gemini/config/agents/coordinator.md` (or `.agents/agents/coordinator.md`) | `agy --agent coordinator` (or `/agents` in the TUI and select `coordinator`) |
| `opencode` | Primary agent (`mode: primary`) | [`coordinator/opencode/coordinator.md`](coordinator/opencode/coordinator.md) (plus plugin-registered [`agents/coordinator.md`](agents/coordinator.md)) | `~/.config/opencode/agents/coordinator.md` (or via [`index.js`](index.js)) | `opencode --agent coordinator`, Tab in TUI, or `"default_agent": "coordinator"` in `~/.config/opencode/opencode.jsonc` |

## Sub-agent modes: Rex vs native fallback

The coordinator checks Rex once at the start of a run:

```sh
command -v rex >/dev/null 2>&1 && rex whoami --json >/dev/null 2>&1
```

It prints one line stating the chosen mode before delegating:

- `Sub-agent mode: Rex tabs (session <session_id>).`
- `Sub-agent mode: native sub-agents (Rex not available).`

### Rex mode

When `rex` is on `PATH` and connected to a live session, each sub-agent runs in its own new tab in the current Rex session using the harness CLI configured for its role.

- **Fail fast on misconfiguration:** If `OSTACK_<ROLE>_HARNESS` names an unknown harness or the harness CLI is missing from `PATH`, preflight (`node plugins/ostack/scripts/run-role.mjs --check --role <role>`) fails loudly with a clear error. Rex mode never silently falls back to native sub-agents.
- **Result handoff:** Each sub-agent writes its final structured report to a dedicated per-tab result file (`.result.md`), and `run-role.mjs` guarantees the file is written even when a harness prints only to stdout. The coordinator reads the result file instead of scraping terminal scrollback.

### Fallback mode (without Rex)

When `rex` is unavailable or has no live session, the coordinator falls back to the active harness's native sub-agent tool:

| Harness | Native sub-agent mechanism |
| --- | --- |
| `claude` | `Agent` tool (formerly `Task`) targeting `ostack:<role>` or built-in `Explore` / `general-purpose` |
| `codex` | Built-in sub-agent dispatch (`spawn_agent` / `--subagents`; inspect with `/subagents`) |
| `antigravity` | `invoke_subagent` (and `define_subagent` for custom roles) |
| `opencode` | `subagent` tool targeting `<role>` |

In fallback mode, `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL` do not apply because the active harness selects its own sub-agent. The same one-job scoping rules apply, and native sub-agents end automatically when their task completes.

## Roles, environment variables, and defaults (Rex mode)

Each delegated role has one environment variable pair: `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL`.

Valid harness values: `claude`, `codex`, `antigravity`, `opencode`.

| Role | Harness env var | Model env var | Default harness | Default model | Access |
| --- | --- | --- | --- | --- | --- |
| `explore` | `OSTACK_EXPLORE_HARNESS` | `OSTACK_EXPLORE_MODEL` | `claude` | `haiku` | Read-only |
| `worker` | `OSTACK_WORKER_HARNESS` | `OSTACK_WORKER_MODEL` | `claude` | `sonnet` | Read/write |
| `specialist` | `OSTACK_SPECIALIST_HARNESS` | `OSTACK_SPECIALIST_MODEL` | `claude` | `opus` | Read/write |
| `general` | `OSTACK_GENERAL_HARNESS` | `OSTACK_GENERAL_MODEL` | `codex` | `gpt-6.2-sol` | Read/write |
| `adversarial-review` | `OSTACK_ADVERSARIAL_REVIEW_HARNESS` | `OSTACK_ADVERSARIAL_REVIEW_MODEL` | `codex` | `gpt-6.2-sol` | Read-only |
| `ui` | `OSTACK_UI_HARNESS` | `OSTACK_UI_MODEL` | `antigravity` | `gemini-4-neon-medium` | Read/write |
| `comment-sicko` | `OSTACK_COMMENT_SICKO_HARNESS` | `OSTACK_COMMENT_SICKO_MODEL` | `claude` | `sonnet` | Read/write |

Override any role in your shell before starting a coordinator session:

```sh
export OSTACK_WORKER_HARNESS=codex
export OSTACK_WORKER_MODEL=gpt-6.2-sol
export OSTACK_ADVERSARIAL_REVIEW_HARNESS=claude
export OSTACK_ADVERSARIAL_REVIEW_MODEL=opus
```

If you change `OSTACK_<ROLE>_HARNESS` without setting `OSTACK_<ROLE>_MODEL`, `run-role.mjs` omits `--model` so the chosen harness uses its own default model.

Verify your current env vars and installed CLIs:

```sh
for role in explore worker specialist general adversarial-review ui comment-sicko; do
  node plugins/ostack/scripts/run-role.mjs --check --role "$role"
done
```

## Sub-agent scope and tab lifecycle

- **Scoped to one job:** Every sub-agent gets a clear task, file pointers to the exact context it needs, the required output, and explicit do-not-touch boundaries. The coordinator never shares its full conversation context.
- **Named tabs:** Each Rex tab is named `<role>: <short-task>` (`rex window new "<role>: <short-task>" -c "$WORKDIR" --focus=false --keep-open --json --env OSTACK_<ROLE>_HARNESS --env OSTACK_<ROLE>_MODEL -- ...`).
- **Tracked tabs:** The coordinator tracks `(role, task, window_id, block_id, status, result_file)` for every open tab and checks status with `rex wait`, `rex block call -b <block_id> process`, or `rex window ls --json`.
- **Closed as soon as done:** The coordinator closes each tab (`rex window close <window_id>`) immediately after collecting its result file when no follow-up is expected. A tab stays open only while more work is expected for it.
- **No orphan tabs:** Before ending any run — including on failure or cancellation — the coordinator closes all remaining tracked tabs and verifies none remain.
