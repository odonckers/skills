# NOTICE

`ostack` started from Lauren Tan's Cursor plugin [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT License, commit `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`). While `ostack` builds on and diverges from `pstack` with its own additions and multi-harness architecture, `pstack` was the starting point and basis.

All upstream copyright notices and MIT license terms are preserved in [LICENSE](LICENSE).

## What changed in the adaptation

- Replaced Cursor-specific primitives (`Task`, `AskQuestion`, `TodoWrite`, `/loop`, `generalPurpose`, `poteto-agent`, `~/.cursor/rules/pstack-models.mdc`, `.cursor/skills/`, `~/.cursor/projects/*/agent-transcripts/`, Cursor cloud agents) with harness-agnostic workflows across Claude, Codex, Antigravity, and OpenCode.
- Replaced `/poteto-mode` Custom Mode with a single-source-of-truth `orchestrator` mode generated for Claude, Codex, Antigravity, and OpenCode, plus `ostack-mode`, `ostack-help`, and `setup-ostack`.
- Mapped delegation to seven roles (`explore`, `worker`, `specialist`, `general`, `adversarial-review`, `ui`, `comment-sicko`) launched in minimized Rex floating panes inside the orchestrator's tab when Rex is available (configured via `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL`) or native sub-agents when Rex is not available.
- Included an OpenCode V2 server plugin (`index.js`) alongside Claude and Codex plugin manifests so all 60 skills and role definitions load without external dependencies.
