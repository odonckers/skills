# Owen's Skills

`odonckers/skills` provides the `odonckers-skills` marketplace for Claude Code and Codex. Both clients use the same skill files. [Owen's conventions](https://github.com/odonckers/conventions) cover repository rules and the separate `owen-mode` skill.

## Skills

| Plugin | Skill | Use it to |
| --- | --- | --- |
| `docs` | [`information-architecture`](plugins/docs/skills/information-architecture/SKILL.md) | Decide where docs go and what kind of page each one is: plan, audit or restructure docs, write concept pages, protocol specs and design rationale. |
| `rex-workflow` | [`rex-orchestrator`](plugins/rex-workflow/skills/rex-orchestrator/SKILL.md) | Coordinate Codex threads in project sessions from the Rex session named `orchestrators`. |

## Install or update

With Node.js 22 or later, run this from the repository root.

```sh
node scripts/install.mjs
```

The installer detects `codex` and `claude` on your PATH, registers this checkout and installs both plugins for your user. To select one plugin, run `node scripts/install.mjs rex-workflow` or `node scripts/install.mjs docs`. Restart your client and review any new hooks.

Keep the checkout in place. To update from a clean copy of `main`, run `git pull --ff-only && node scripts/install.mjs`. Restart each client after updates. Use a fresh test profile to verify unpublished edits to the same version.

### Install directly from GitHub

Choose either the checkout above or a GitHub marketplace for each client. The installer stops before making changes if another source already owns the marketplace name.

```sh
claude plugin marketplace add odonckers/skills
claude plugin install rex-workflow@odonckers-skills

codex plugin marketplace add odonckers/skills
codex plugin add rex-workflow@odonckers-skills
```

Substitute `docs` for `rex-workflow` to install the documentation skill. Other agents can copy a skill directory from `plugins/<plugin>/skills/`. Copying a skill alone omits the startup hook.

## Use the Rex workflow

Run `rex skill setup` if the Rex skill is missing. Keep pstack enabled if you use it. Start a fresh client and review the plugin hook when prompted.

Create the hub once with `rex new orchestrators --window skills -c "$PWD" -- codex`. If it exists, open a tab there with `rex window new -s orchestrators skills -c "$PWD" -- codex`. Substitute `claude` to coordinate from Claude Code.

Give the agent a project task. It names its tab for the project, checks for a matching thread, and runs Codex in the project's own session. Worker tabs follow plan priority within Active, Blocked and Done groups. For example, `Active · 156 · Resume stream` keeps its task number as its status changes. Queued tasks stay in the plan. Related scripts stay with their thread. The hook supplies context only. The agent performs the Rex actions.

The hook checks the live session on startup and resume. It stays quiet outside `orchestrators`, when Rex is unavailable, or when Rex cannot identify the pane, including shared background servers. Launch the CLI directly in a Rex pane. Start a fresh thread after moving a tab between sessions.

## Maintain the marketplace

Edit [catalog.json](catalog.json) for the marketplace identity, shared version and plugin descriptions. Keep each skill in `plugins/<plugin>/skills/<skill>/SKILL.md`. Run `node scripts/catalog.mjs --write` and include both generated marketplaces and plugin manifests in the same pull request.

```sh
node scripts/catalog.mjs
node --test test/*.test.mjs
```

CI also runs `ael check`, validates the Claude marketplace and runs the tests with `TEST_SKILLS_CLIENTS=1`. That mode needs both CLIs. It exercises installation, repeat installation and upgrades in temporary client profiles.

## Prepare a release

Both clients and all plugins share one version. Start a release branch from current `main` with full Git history. After the feature pull requests merge, calculate the next version from Conventional Commits and regenerate the manifests.

```sh
git fetch origin --tags
tag=$(npx --yes git-cliff@2.14.2 --bumped-version) && node scripts/catalog.mjs --write "$tag"
git diff
```

The first release is `v1.0.0`. After that, breaking changes bump the major version, features bump the minor version and fixes bump the patch version. Submit the generated changes in a pull request titled `chore: prepare vX.Y.Z`. Skip that pull request if the files already carry the calculated version.

After approval and merge, run **Actions → Release** on `main` and enter the exact tag. The workflow reruns CI, checks the version against Git history, generates release notes with git-cliff and publishes a GitHub Release at the verified commit. If `main` changes or the tag exists, it stops. The release workflow never pushes to `main`.
