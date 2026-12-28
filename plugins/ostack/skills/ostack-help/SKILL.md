---
name: ostack-help
description: Guides users through ostack setup, the orchestrator agent, ostack-mode, and picking the right skill, playbook, or principle for a task. Use for @ostack-help with a question.
disable-model-invocation: true
---

# Ostack help

Help the user get oriented in `ostack`, set it up, or pick the right agent, skill, playbook, or principle for what they want to do. Answer the question they asked. Do not dump the whole catalog.

A message that asks for work, such as "use ostack to fix this bug", is not a help question. Load `ostack-mode` and do the work under it.

Read the linked skill or playbook before quoting it, and trust that file when it disagrees with this map.

## Start here

If the user asks what `ostack` is, how to start, or how to get the most out of it:

- Install `orchestrator` mode for your harness and configure optional per-role env vars with `setup-ostack`
- Use `orchestrator` for rigorous multi-step work; use your harness's default mode for quick direct actions
- Describe the goal and how to tell it is done; let the playbook pick the skills
- Read [`references/prompting.md`](references/prompting.md) and [`references/recipes.md`](references/recipes.md) for concrete prompt examples

Check [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md) for orchestrator activation commands, Rex mode vs native fallback mode, and role env vars. If `orchestrator` is not installed yet, offer `setup-ostack`.

## How `orchestrator` and sub-agents work together

- **`orchestrator`**: Starts all `ostack` work. Scales rigor to task size, delegates to `explore`, `worker`, `specialist`, `general`, `adversarial-review`, `ui`, and `comment-sicko`, tracks playbook steps, and verifies against the real artifact.
- **Rex mode**: When `rex` is on `PATH` with a live session, each role runs in its own named tab (`OSTACK_REX_LAYOUT=tabs`, default) or in an experimental minimized floating pane inside the orchestrator's tab (`OSTACK_REX_LAYOUT=floating`, experimental), using its configured harness and model (`OSTACK_<ROLE>_HARNESS`, `OSTACK_<ROLE>_MODEL`).
- **Native fallback mode**: Without Rex, each role runs as a native sub-agent inside the active harness.

If cost or latency is a concern, switch out of `orchestrator` for trivial edits, or set `OSTACK_EXPLORE_*` and `OSTACK_WORKER_*` to faster, cheaper models.

## Pick a skill

The default entry point for non-trivial work is the `orchestrator` agent (or loading `ostack-mode` inside another agent). Name a specific skill when you want one focused workflow:

| When the user wants to | Skill |
| --- | --- |
| Do any non-trivial task with rigor | [`ostack-mode`](../ostack-mode/SKILL.md) |
| Understand how a subsystem works | [`how`](../how/SKILL.md) |
| Learn why something was built this way | [`why`](../why/SKILL.md) |
| Rebuild recent context from session history and the shared record | [`recall`](../recall/SKILL.md) |
| Build a real mental model of a topic or design choice | [`teach`](../teach/SKILL.md) |
| Check what else a change could break and prove safety | [`blast-radius`](../blast-radius/SKILL.md) |
| Settle types, signatures, and module boundaries before code | [`architect`](../architect/SKILL.md) |
| Run N parallel competing attempts across models and graft the best parts | [`arena`](../arena/SKILL.md) |
| Run N parallel workers across slices or races and aggregate | [`swarm`](../swarm/SKILL.md) |
| Attack a diff or design with cross-family adversaries | [`interrogate`](../interrogate/SKILL.md) |
| Reproduce a bug with a failing test first | [`tdd`](../tdd/SKILL.md) |
| Audit and delete unnecessary comments and workaround suppressions | [`no-comments`](../no-comments/SKILL.md) |
| Strip AI tells from prose | [`unslop`](../unslop/SKILL.md) |
| Restate a technical answer in plain English | [`bro`](../bro/SKILL.md) |
| Catch up on what changed and what waits on you | [`ketchup`](../ketchup/SKILL.md) |
| Catch up via a short subtitled slide video | [`ketchup-video`](../ketchup-video/SKILL.md) |
| Write a crisp doc, README, PR body, or commit message | [`technical-writing`](../technical-writing/SKILL.md) |
| Keep an auditable decision trail during long work | [`show-me-your-work`](../show-me-your-work/SKILL.md) |
| Design a playbook for an unusual or cross-cutting task | [`figure-it-out`](../figure-it-out/SKILL.md) |
| Check a benchmark or perf measurement before trusting it | [`benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| Generate a repo-local verification skill (`verify-<app>`) | [`create-verification-skill`](../create-verification-skill/SKILL.md) |
| Maintain an existing verification skill | [`maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| Generate or maintain a formal verification skill (TLA+, Lean, etc.) | [`create-formal-verification-skill`](../create-formal-verification-skill/SKILL.md) |
| Render a statechart from a formal spec or proof | [`statechart`](../statechart/SKILL.md) |
| Mine this session's transcript for durable skill improvements | [`reflect`](../reflect/SKILL.md) |
| Draft a personal mode skill from your session history | [`automate-me`](../automate-me/SKILL.md) |
| Configure orchestrator mode and per-role harness/model env vars | [`setup-ostack`](../setup-ostack/SKILL.md) |
| Find your way around `ostack` | `ostack-help` |

## Pick a playbook

Playbooks live inside `ostack-mode/playbooks/`. Describing the task in `orchestrator` picks the right playbook automatically:

| Playbook | Trigger phrase |
| --- | --- |
| Investigation, Bug fix, Perf issue, Hillclimb, Runtime forensics, Trace forensics | Describe the symptom, question, or metric |
| Feature, Refactoring, Prototype, Visual parity | Describe the change, sketch, or parity target |
| Multi-phase plan | "plan this across phases" or "break this into stacked PRs" |
| Opening a PR, Babysit, Shipping | "open a PR", "babysit this PR", "land this stack" |
| Autonomous run, Autopilot-full, Autopilot-stack | "run until done", "autopilot this queue" |
| Session pickup, Pause safely, Worktree cleanup | "pick up where X left off", "pause cleanly", "clean up worktrees" |
| Authoring a skill, Eval | "write a skill for X", "eval this skill change" |

## Principles

All 24 `principle-*` skills are registered in `ostack` and indexed in `ostack-mode`. You rarely need to invoke them directly; steer by name (for example, "apply prove it works") or load one directly with `@principle-<name>`.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Sub-agents ran on the wrong harness or model | Check `OSTACK_<ROLE>_HARNESS` and `OSTACK_<ROLE>_MODEL`, then run `node <ostack-dir>/scripts/run-role.mjs --check --role <role>`. |
| Rex mode failed with unknown harness or missing CLI | Install the missing CLI or set `OSTACK_<ROLE>_HARNESS` to a supported harness from [`references/harnesses.md`](../ostack-mode/references/harnesses.md). Rex mode fails fast by design. |
| Parallel sub-agents edited the same files | Split work into disjoint paths or isolate each writer in its own `git worktree`. |
| Want a fast edit without full playbook rigor | Run your harness without `orchestrator` mode for that session. |
