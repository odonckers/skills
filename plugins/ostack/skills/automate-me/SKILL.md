---
name: automate-me
description: "Use for \"automate me\", \"create/update/refresh my -mode skill\", \"turn/capture my preferences or working style into a skill\", or wanting agents to follow how the user works. Drafts or revises a personal -mode skill using session history and unslop."
disable-model-invocation: true
---

# Automate me

A guided flow for turning the user's working conventions into a skill agents will follow. The output is one `-mode` skill tailored to them (e.g. `jay-mode`, `priya-mode`).

This skill orchestrates three steps: an inline mining pass (step 1), skill authoring (using `skill-creator` when installed, or writing directly to the harness's skills directory), and the **unslop** skill (prose discipline). It sequences them; it does not replace them.

## Flow

### 0. Check for an existing skill

Look recursively in the project and personal skills directories for `**/*-mode/SKILL.md` matching the user's handle. If one exists, confirm intent with the user (unless they already said "update my skill" or similar):

- Update the existing skill (default for repeat runs)
- Start fresh (rare; ask why before doing it)

Update mode changes the rest of the flow:
- Step 1 mines only history since the skill was last edited (`git log -1 --format=%cI <path>`).
- Step 2 asks what has changed or is missing, not what to capture from zero.
- Step 4 edits the existing file in place. Preserve sections the user has not contradicted. Revise ones with new evidence. Add new sections only for genuinely new rules.

### 1. Mine their history

Scope to the active workspace or worktree using your active harness's session history tool (see [`../ostack-mode/references/harnesses.md`](../ostack-mode/references/harnesses.md)), filtering entries strictly to this workspace's canonical root and excluding the current session. Never read sessions from unrelated projects.

Survey recent conversations within that scope for recurring patterns. Launch parallel `explore` sub-agents across slices of session IDs (e.g. last 2-4 weeks, split into 3 slices). Each sub-agent exports its slice's sessions to temporary files, looks for the signals below, deletes its temp files, and returns a short structured list of patterns with session ID pointers. Default signals worth hunting:

- Response preferences (length, tone, format, "dumb it down" corrections)
- Delegation habits (subagents, models, specialized workflows, parallelism)
- Verification posture (what "done" means, unit tests vs live repro, reviewers)
- Code and prose discipline (style, principles cited, lint/format tools)
- Process conventions (worktrees, commits, PRs, review/merge tooling)
- Meta preferences (fixing skills mid-task, proposing new ones)

Cross-check across slices before elevating a signal. Patterns seen in 2+ slices are high-confidence. Lone signals are weak and usually get dropped.

### 2. Ask the user directly

Mining misses intent that has not come up yet. Use `question` (structured multi-choice) rather than asking the user to type from scratch.

Shape: one or two questions with 4-6 options each, `multiple: true` for category questions. Start broad ("Which areas matter most?"), then follow up on selected areas with specific options. After the structured rounds, one free-form question catches anything the options missed.

Do not dump 20 questions.

### 3. Cluster findings

Group the combined signals into sections. Common ones (use only what applies):

- **Response style**: length, tone, format.
- **Autonomy**: how much to do without asking, MCP tool use.
- **Understand first**: which skills to reach for when scoping or investigating a change.
- **Subagents**: default, parallelism, role-to-task, specialized workflows.
- **Prose / code discipline**: principles, lint tools, style guides.
- **Review and verify**: repro posture, verification skills, live-testing tools.
- **Process**: git worktrees, commits, PRs, review/merge tooling.
- **Skills**: skill-authoring habits, fix-the-skill-first, proposing new skills.

The **ostack-mode** skill shows the shape. Read it for granularity. Do not copy its content; the user's rules are not the same as `ostack-mode`'s.

### 4. Draft the skill

Use `skill-creator` (when available) or write the `SKILL.md` directly. Placement:

- Path: preserve an existing mode skill's category. For a new mode, default to the project skills directory (`<project-skills>/<handle>-mode/SKILL.md`) or the user's personal skills directory if they prefer a global skill.
- Handle: the user's first name or chosen identifier.
- Frontmatter `description`: trigger on their name + `@<handle>-mode` + "work in their style", not on generic keywords like "write code" or "review PR".
- Frontmatter `disable-model-invocation: true` by default so it only loads when invoked. Opt out only if the user wants it advertised automatically (or register it as a primary agent/profile in their harness).

### 5. Iterate on prose

Apply the **unslop** skill to every line. Show the draft to the user and take feedback. Expect multiple iterations. Cut ruthlessly. A mode skill is not a manual.

### 6. Land it

Work in a git worktree off `main`. Commit and open a PR when adding to a repository. Do not push to `main` directly.

## Guardrails

- **Do not overfit to one conversation.** A preference stated once and contradicted another time is noise. Require multiple instances before codifying it.
- **Do not be clever.** Restating other skills' contents, inventing metaphors, or writing poetic prose for an agent reader is cost without benefit. Keep it operational.
- **Reference, do not inline.** Other skills the user relies on should appear as skill IDs or path references, not pasted excerpts.
- **Keep sections minimal.** Only add a section if the user has a specific, non-default rule there.
- **Name conventions generic.** Use "the user" or "the human" in imperatives, not the author's first name.
- **Do not force symmetry.** If a user has no process rules worth writing down, skip the Process section entirely.

## Evaluation

A `-mode` skill is subjective output. Check it with the user: does it read like them, and did it miss anything? Then ship.

## When not to use

- User wants a task-specific skill (not working conventions): author the skill directly with `skill-creator`, no mining required.
- User wants to capture one narrow workflow (e.g. "how I write commit messages"). That is a regular skill, not a mode skill.
