# ostack

Multi-harness engineering workflow plugin for **Claude Code**, **Codex**, **Antigravity**, and **OpenCode**: a single-source-of-truth `orchestrator` mode, 7 delegated sub-agent roles, 60 bundled skills, 22 playbooks, and 24 principles.

> **Origin:** `ostack` started from Lauren Tan's Cursor plugin [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT License). While `ostack` adds its own workflows and multi-harness architecture on top, `pstack` was the starting point and basis. See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md) for full upstream attribution.

All harness launch templates, native fallbacks, role defaults, and orchestrator paths live in one reference: [`skills/ostack-mode/references/harnesses.md`](skills/ostack-mode/references/harnesses.md).

## Orchestrator mode

The `orchestrator` is the engineering lead. It starts all `ostack` work, plans, splits work into roles, launches sub-agents, tracks them, reviews diffs and verification evidence, and ends them. It plans and delegates; it does not do the role work itself.

Every harness's orchestrator file is generated from one source of truth: [`orchestrator/instructions.md`](orchestrator/instructions.md).

Regenerate and install orchestrator mode into your harness configs:

```sh
node plugins/ostack/scripts/sync-orchestrator.mjs --write
node plugins/ostack/scripts/sync-orchestrator.mjs --install all
```

Pass a comma-separated subset (for example `--install claude,codex`) to install only specific harnesses, or `--copy` instead of symlinks. Run without flags to verify generated files have not drifted from `orchestrator/instructions.md`.

| Harness | Mechanism | Generated file | Install target | Activate / switch |
| --- | --- | --- | --- | --- |
| `claude` | Custom agent (Markdown + YAML frontmatter) | [`orchestrator/claude/orchestrator.md`](orchestrator/claude/orchestrator.md) (plus plugin-bundled [`agents/orchestrator.md`](agents/orchestrator.md)) | `~/.claude/agents/orchestrator.md` (or `.claude/agents/orchestrator.md`) | `claude --agent orchestrator` (or `claude --agent ostack:orchestrator` via plugin; or `"agent": "orchestrator"` in `~/.claude/settings.json`) |
| `codex` | Config profile (`developer_instructions`) | [`orchestrator/codex/orchestrator.config.toml`](orchestrator/codex/orchestrator.config.toml) | `$CODEX_HOME/orchestrator.config.toml` (default `~/.codex/orchestrator.config.toml`) | `codex --profile orchestrator` (or `codex -p orchestrator`) |
| `antigravity` | Custom main agent (`mainAgent: true`) | [`orchestrator/antigravity/orchestrator.md`](orchestrator/antigravity/orchestrator.md) | `~/.gemini/config/agents/orchestrator.md` (or `.agents/agents/orchestrator.md`) | `agy --agent orchestrator` (or `/agents` in the TUI and select `orchestrator`) |
| `opencode` | Primary agent (`mode: primary`) | [`orchestrator/opencode/orchestrator.md`](orchestrator/opencode/orchestrator.md) (plus plugin-registered [`agents/orchestrator.md`](agents/orchestrator.md)) | `~/.config/opencode/agents/orchestrator.md` (or via [`index.js`](index.js)) | `opencode --agent orchestrator`, Tab in TUI, or `"default_agent": "orchestrator"` in `~/.config/opencode/opencode.jsonc` |

## Sub-agent modes: Rex vs native fallback

The orchestrator checks Rex once at the start of a run (always running `rex` outside the sandbox in sandboxed harnesses):

```sh
rex whoami --json
```

It prints one line stating the chosen mode before delegating:

- `Sub-agent mode: Rex floating panes (session <session_id>, window <window_id>).` (default, `OSTACK_REX_LAYOUT=floating`) or `Sub-agent mode: Rex tabs (session <session_id>).` (`OSTACK_REX_LAYOUT=tabs`)
- `Sub-agent mode: native sub-agents (Rex not available).`

### Rex mode

When `rex` is on `PATH` and connected to a live session, each sub-agent runs in its own new tab in the current Rex session using the harness CLI configured for its role.

- **Fail fast on misconfiguration:** If `OSTACK_<ROLE>_HARNESS` names an unknown harness or the harness CLI is missing from `PATH`, preflight (`node plugins/ostack/scripts/run-role.mjs --check --role <role>`) fails loudly with a clear error. Rex mode never silently falls back to native sub-agents.
- **Result handoff:** Each sub-agent writes its final structured report to a dedicated per-tab result file (`.result.md`), and `run-role.mjs` guarantees the file is written even when a harness prints only to stdout. The orchestrator reads the result file instead of scraping terminal scrollback.

### Fallback mode (without Rex)

When `rex` is unavailable or has no live session, the orchestrator falls back to the active harness's native sub-agent tool:

| Harness | Native sub-agent mechanism |
| --- | --- |
| `claude` | `Agent` tool (formerly `Task`) targeting `ostack:<role>` or built-in `Explore` / `general-purpose` |
| `codex` | Built-in sub-agent dispatch (`spawn_agent` / `--subagents`; inspect with `/subagents`) |
| `antigravity` | `invoke_subagent` (and `define_subagent` for custom roles) |
| `opencode` | `subagent` tool targeting `<role>` |

In fallback mode, `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL` do not apply because the active harness selects its own sub-agent. The same one-job scoping rules apply, and native sub-agents end automatically when their task completes.

## Roles, environment variables, and defaults (Rex mode)

Each delegated role has `OSTACK_<ROLE>_HARNESS`, `OSTACK_<ROLE>_MODEL`, and optional `OSTACK_<ROLE>_EFFORT` (or `<model>#<effort>` in `OSTACK_<ROLE>_MODEL`).

Valid harness values: `claude`, `codex`, `antigravity`, `opencode`.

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

Override any role in your shell before starting an orchestrator session:

```sh
export OSTACK_WORKER_HARNESS=codex
export OSTACK_WORKER_MODEL=gpt-6.2-sol
export OSTACK_ADVERSARIAL_REVIEW_HARNESS=antigravity
export OSTACK_ADVERSARIAL_REVIEW_MODEL=gemini-4-carbon
export OSTACK_ADVERSARIAL_REVIEW_EFFORT=high
```

If you change `OSTACK_<ROLE>_HARNESS` without setting `OSTACK_<ROLE>_MODEL`, `run-role.mjs` omits `--model` and `--effort` so the chosen harness uses its own defaults.

Verify your current env vars and installed CLIs:

```sh
for role in explore worker specialist general adversarial-review ui comment-sicko; do
  node plugins/ostack/scripts/run-role.mjs --check --role "$role"
done
```

## Sub-agent scope and tab lifecycle

- **Scoped to one job:** Every sub-agent gets a clear task, file pointers to the exact context it needs, the required output, and explicit do-not-touch boundaries. The orchestrator never shares its full conversation context.
- **Configurable Rex layout (`OSTACK_REX_LAYOUT`):** Defaults to `floating` — each sub-agent runs in a named `<role>: <short-task>` floating layer inside the orchestrator's starting tab (`session.new_layer` + `session.set_layer_state` with `state: "minimized"`), keeping the sidebar clean while still letting you expand any pane on demand. Set `OSTACK_REX_LAYOUT=tabs` to open separate named tabs (`rex window new`) instead.
- **Tracked surfaces:** The orchestrator tracks `(role, task, layer_id|window_id, block_id, status, result_file)` for every open sub-agent and checks status with `rex wait`, `rex block call -b <block_id> process`, or `rex session inspect --json` / `rex window ls --json`.
- **Closed as soon as done:** The orchestrator closes each floating layer (`session.close_layer`) or tab (`rex window close`) immediately after collecting its result file when no follow-up is expected. A pane or tab stays open only while more work is expected for it.
- **No orphan tabs:** Before ending any run — including on failure or cancellation — the orchestrator closes all remaining tracked tabs and verifies none remain.
