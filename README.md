# Owen's Skills

`odonckers/skills` provides the `odonckers-skills` marketplace for Claude Code and Codex. Both clients use the same skill files. [Owen's conventions](https://github.com/odonckers/conventions) cover repository rules and the separate `owen-mode` skill.

## Skills

| Plugin | Skill | Use it to |
| --- | --- | --- |
| `docs` | [`information-architecture`](plugins/docs/skills/information-architecture/SKILL.md) | Decide where docs go and what kind of page each one is: plan, audit or restructure docs, write concept pages, protocol specs and design rationale. |
| `rex-workflow` | [`rex-orchestrator`](plugins/rex-workflow/skills/rex-orchestrator/SKILL.md) | Coordinate Codex threads in project sessions from the Rex session named `orchestrators`. |

## Install or update

For the latest tested release, clone the `stable` branch. Use Node.js 22 or later.

```sh
git clone --branch stable https://github.com/odonckers/skills.git
cd skills
```

Run the installer from the repository root.

```sh
node scripts/install.mjs
```

The installer detects `codex` and `claude` on your PATH, registers this checkout and installs both plugins for your user. To select one plugin, run `node scripts/install.mjs rex-workflow` or `node scripts/install.mjs docs`. Restart your client and review any new hooks.

Keep the checkout in place. To update from a clean copy of `stable`, run `git pull --ff-only && node scripts/install.mjs`. Restart each client after updates. Use a fresh test profile to verify unpublished edits to the same version.

### Install directly from GitHub

Choose either the checkout above or a GitHub marketplace for each client. The installer stops before making changes if another source already owns the marketplace name.

```sh
claude plugin marketplace add odonckers/skills#stable
claude plugin install rex-workflow@odonckers-skills

codex plugin marketplace add odonckers/skills --ref stable
codex plugin add rex-workflow@odonckers-skills
```

Substitute `docs` for `rex-workflow` to install the documentation skill. Other agents can copy a skill directory from `plugins/<plugin>/skills/`. Copying a skill alone omits the startup hook.

## Use the Rex workflow

Run `rex skill setup` if the Rex skill is missing. Keep pstack enabled if you use it. Start a fresh client and review the plugin hook when prompted.

Create the hub once with `rex new orchestrators --window skills -c "$PWD" -- codex`. If it exists, open a tab there with `rex window new -s orchestrators skills -c "$PWD" -- codex`. Substitute `claude` to coordinate from Claude Code.

Give the agent a project task. It names its tab for the project, checks for a matching thread, and runs Codex in the project's own session. Worker tabs follow plan priority within Active, Blocked and Done groups. For example, `Active · 156 · Resume stream` keeps its task number as its status changes. Queued tasks stay in the plan. Related scripts stay with their thread. The hook supplies context only. The agent performs the Rex actions.

The hook checks the live session on startup and resume. It stays quiet outside `orchestrators`, when Rex is unavailable, or when Rex cannot identify the pane, including shared background servers. Launch the CLI directly in a Rex pane. Start a fresh thread after moving a tab between sessions.

## Maintain the marketplace

Work on a branch from `main`. Edit [catalog.json](catalog.json) for the marketplace identity and plugin descriptions. Leave the version alone. The release workflow sets it on `stable`. Keep each skill in `plugins/<plugin>/skills/<skill>/SKILL.md`. Run `node scripts/catalog.mjs --write` and include both generated marketplaces and plugin manifests in the same pull request.

```sh
node scripts/catalog.mjs
node --test test/*.test.mjs
```

CI also runs `ael check`, validates the Claude marketplace and runs the tests with `TEST_SKILLS_CLIENTS=1`. That mode needs both CLIs. It exercises installation, repeat installation and upgrades in temporary client profiles.

## Automatic releases

Every push to `main` starts [Release](https://github.com/odonckers/skills/actions/workflows/release.yml). Both CI and conventions must pass. Only the publish job has write access. It skips superseded revisions.

The first release is `v1.0.0`. git-cliff reads Conventional Commits since the previous release. Breaking changes bump the major version, features bump the minor version and other changes bump the patch version.

The workflow generates versioned manifests for both clients, validates them and pushes the `stable` branch and version tag together. Each release commit keeps the tested `main` commit as its first parent and the previous release as its second parent when one exists. The workflow publishes the notes on GitHub. It never writes to `main`.

If publication fails, rerun **Release** on `main`. It checks the existing tag and completes a missing GitHub Release without bumping the same revision twice.

To exercise the release process locally, install git-cliff 2.14.2 and run `TEST_RELEASE=1 node --test test/release.test.mjs`. The test uses a temporary Git remote and a stand-in for the GitHub CLI.
