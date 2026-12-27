---
name: setup-ostack
description: Configure OpenCode agent models, coordinator default, and todo tracking for ostack in opencode.jsonc. Use for /setup-ostack, "configure ostack", or changing agent model mappings.
---

# Setup ostack

Configure `ostack`'s agents and defaults in OpenCode's configuration (`~/.config/opencode/opencode.jsonc` globally, or `./opencode.jsonc` / `./.opencode/opencode.jsonc` for a single project).

`ostack` routes work through OpenCode's named role agents rather than an external rules file:

| Agent | Mode | Role |
| --- | --- | --- |
| `coordinator` | `primary` | Default `ostack` lead: plans, selects playbooks, delegates, reviews diffs, verifies. |
| `build` | `primary` | Built-in OpenCode coding agent kept clean for quick direct actions. |
| `plan` | `primary` | Built-in OpenCode read-only planner kept clean for quick planning. |
| `explore` | `subagent` | Fast, cheap read-only discovery, subsystem tracing (`how`), history (`why`), and `recall` mining. |
| `worker` | `subagent` | Fast parallel implementation, verification runs, and `swarm` slices. |
| `specialist` | `subagent` | Deep debugging, forensics, performance, security/data invariants, and escalation. |
| `general` | `subagent` | Cross-family multi-step work and competing `arena` arms. |
| `adversarial-review` | `subagent` | Cross-family read-only adversary (`interrogate`) and `arena` cross-judge. |
| `ui` | `all` | UI, layout, visual design, modeling, motion, and visual parity. |
| `comment-sicko` | `subagent` | Comment and suppression auditor (`no-comments`). |

## Steps

### 1. Detect available models

Run `opencode models` via `shell` (or query `tools.opencode.models` in `execute`) to list configured `providerID/modelID` slugs and supported `#variant` suffixes. Never invent or guess a model ID.

### 2. Inspect current config

Read `~/.config/opencode/opencode.jsonc` (and any project `opencode.jsonc` if configuring per-project). Preserve unrelated settings (`mcp`, `providers`, `permissions`, `plugins`, etc.).

### 3. Confirm scope and agent models

Use `question` to confirm:

1. **Scope:** Global (`~/.config/opencode/opencode.jsonc`) or project (`./opencode.jsonc`).
2. **Default primary agent:** Set `"default_agent": "coordinator"` (recommended) while keeping `build` and `plan` available, or keep the existing default.
3. **Model mapping per role:** Show each role agent above with its current model and propose concrete `providerID/modelID#variant` values from step 1. Ensure `adversarial-review` (and ideally `general`) uses a different model family from `coordinator` and `worker` so `interrogate` and `arena` have real cross-family diversity.
4. **Native checklists:** Enable `"experimental": { "todo": true }` so `coordinator` can track playbook steps with `todowrite`.

### 4. Update `opencode.jsonc`

Edit the target `opencode.jsonc` cleanly, keeping `"$schema": "https://opencode.ai/config.json"` and preserving all unrelated keys. Example shape:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "default_agent": "coordinator",
  "agents": {
    "coordinator": { "model": "<provider>/<lead-model>#high" },
    "build": { "model": "<provider>/<lead-model>#high" },
    "explore": { "model": "<provider>/<fast-model>#low" },
    "worker": { "model": "<provider>/<fast-model>#medium" },
    "specialist": { "model": "<provider>/<deep-model>#high" },
    "general": { "model": "<other-provider>/<general-model>" },
    "adversarial-review": { "model": "<other-provider>/<strong-model>#high" },
    "ui": { "model": "<other-provider>/<ui-model>#medium" },
    "comment-sicko": { "model": "<provider>/<fast-model>#medium" }
  },
  "experimental": {
    "todo": true
  }
}
```

OpenCode reloads configuration automatically on save; no restart is needed. Verify active agents with `opencode api get /api/agent` when the local server is running.

### 5. Confirm

Report which config file was updated, the active `default_agent`, each role agent's model, and whether cross-family review diversity is active.

### 6. Offer a verification skill (optional)

Check whether the current repository already has a `.opencode/skills/verify-*/SKILL.md` (or `.opencode/skills/verify/SKILL.md`). If not, offer once to generate one with `create-verification-skill`.

### 7. Offer a formal verification skill (optional)

Check whether the repository already has a formal verification skill. If not, offer once to generate one with `create-formal-verification-skill`.
