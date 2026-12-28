---
name: setup-ostack
description: Configure ostack orchestrator mode, per-role harness and model environment variables for Rex mode, and project verification skills. Use for /setup-ostack, "configure ostack", or changing role harness/model mappings.
---

# Setup ostack

Configure `ostack`'s `orchestrator` mode for your active harness(es) and set per-role harness/model environment variables for Rex mode. All harness launch templates, defaults, native fallbacks, and orchestrator install paths live in [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md).

## Roles and environment variables (Rex mode)

Each delegated role has one variable pair: `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL`. See [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md) for the supported harness values and defaults.

| Role | Env var prefix | Purpose |
| --- | --- | --- |
| `explore` | `OSTACK_EXPLORE` | Fast read-only codebase discovery, `how`, `why`, and `recall` mining. |
| `worker` | `OSTACK_WORKER` | Fast parallel implementation, verification runs, and `swarm` slices. |
| `specialist` | `OSTACK_SPECIALIST` | Deep debugging, forensics, performance, security/data invariants, and escalation. |
| `general` | `OSTACK_GENERAL` | Cross-family multi-step work and competing `arena` arms. |
| `adversarial-review` | `OSTACK_ADVERSARIAL_REVIEW` | Cross-family read-only adversary (`interrogate`) and `arena` cross-judge. |
| `ui` | `OSTACK_UI` | UI, layout, visual design, modeling, motion, and visual parity. |
| `comment-sicko` | `OSTACK_COMMENT_SICKO` | Comment and suppression auditor (`no-comments`). |

## Steps

### 1. Check installed harnesses and Rex

Check whether `rex` is available (always run `rex whoami --json` outside the sandbox in sandboxed harnesses) and verify every configured role resolves to an installed harness CLI:

```sh
rex whoami --json
for role in explore worker specialist general adversarial-review ui comment-sicko; do
  node <ostack-dir>/scripts/run-role.mjs --check --role "$role"
done
```

If `rex` is on `PATH` and its skill/hooks are not yet installed, run `rex skill setup` (the `ostack` CLI runs this automatically when `rex` is detected).

### 2. Install orchestrator mode

Install the generated orchestrator mode files from the single source of truth (`plugins/ostack/orchestrator/instructions.md`) for all installed harnesses (or a comma-separated subset):

```sh
node <ostack-dir>/scripts/sync-orchestrator.mjs --install all
```

Show the user how to activate `orchestrator` in each harness from [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md).

### 3. Configure Rex layout and per-role env vars (optional)

Choose how Rex displays sub-agents by setting `OSTACK_REX_LAYOUT`:

- `tabs` (default): separate named tabs in the current Rex session.
- `floating` (experimental): minimized floating panes inside the orchestrator's starting tab.

Review the role defaults in [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md). To override the layout or any role in a shell profile or session, export `OSTACK_REX_LAYOUT`, `OSTACK_<ROLE>_HARNESS`, `OSTACK_<ROLE>_MODEL`, and/or `OSTACK_<ROLE>_EFFORT`:

```sh
export OSTACK_REX_LAYOUT=tabs       # or floating (experimental)
export OSTACK_WORKER_HARNESS=codex
export OSTACK_WORKER_MODEL=gpt-6.2-sol
export OSTACK_ADVERSARIAL_REVIEW_HARNESS=antigravity
export OSTACK_ADVERSARIAL_REVIEW_MODEL=gemini-4-carbon
export OSTACK_ADVERSARIAL_REVIEW_EFFORT=high
```

Keep `adversarial-review` (and ideally `general`) on a different model family from `worker` and `specialist` so `interrogate` and `arena` keep real cross-family diversity.

Verify every role resolves cleanly and its CLI is installed:

```sh
for role in explore worker specialist general adversarial-review ui comment-sicko; do
  node <ostack-dir>/scripts/run-role.mjs --check --role "$role"
done
```

### 4. Confirm

Report which orchestrator files were installed, whether Rex mode is active, each role's resolved harness and model, and whether cross-family review diversity is active.

### 5. Offer a verification skill (optional)

Check whether the current repository already has a project-local `verify-*` skill. If not, offer once to generate one with `create-verification-skill`.

### 6. Offer a formal verification skill (optional)

Check whether the repository already has a formal verification skill. If not, offer once to generate one with `create-formal-verification-skill`.
