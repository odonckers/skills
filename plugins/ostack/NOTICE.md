# NOTICE

`ostack` is an OpenCode-native adaptation of Lauren Tan's Cursor plugin [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT License, commit `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`).

All upstream copyright notices and MIT license terms are preserved in [LICENSE](LICENSE).

## What changed in the OpenCode adaptation

- Replaced Cursor-specific primitives (`Task`, `AskQuestion`, `TodoWrite`, `/loop`, `generalPurpose`, `poteto-agent`, `~/.cursor/rules/pstack-models.mdc`, `.cursor/skills/`, `~/.cursor/projects/*/agent-transcripts/`, Cursor cloud agents) with native OpenCode V2 tools, subagents, worktrees, automations, session exports, and `opencode.jsonc` agent configuration.
- Replaced `/poteto-mode` Custom Mode with the `coordinator` primary agent (leaving OpenCode's `build` and `plan` primary agents clean for quick actions) plus the `ostack-mode`, `ostack-help`, and `setup-ostack` skills.
- Mapped delegation to OpenCode role agents (`explore`, `worker`, `specialist`, `general`, `adversarial-review`, `ui`, `comment-sicko`) whose models and variants are configured in `opencode.jsonc`.
- Added an OpenCode V2 server plugin (`index.js`) that registers all 60 skills and the bundled role agents without external dependencies.
