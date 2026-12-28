# ostack (Owen's Stack)

Multi-harness engineering workflow plugin and native installer for **Claude Code**, **Codex**, **Antigravity**, **OpenCode**, **Gemini CLI**, **Cursor**, **GitHub Copilot CLI**, **Amp**, **Pi**, and **OMP (Oh My Pi)**.

Includes [`ostack-mode`](plugins/ostack/skills/ostack-mode/SKILL.md), 60 bundled skills (22 playbooks, 24 principles, and workflow skills), single-source-of-truth `orchestrator` mode, and 7 delegated sub-agent roles. See [`plugins/ostack/README.md`](plugins/ostack/README.md) for orchestrator and role details.

> **Attribution:** `ostack` started from Lauren Tan's Cursor plugin [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT License). While `ostack` builds on that foundation with its own additions and multi-harness architecture, `pstack` was the starting point and basis. Upstream copyright notices and MIT license terms are preserved in [`plugins/ostack/LICENSE`](plugins/ostack/LICENSE) and [`plugins/ostack/NOTICE.md`](plugins/ostack/NOTICE.md).

## Quick install (`ostack` CLI)

Run the interactive picker via Node.js (22+) or Homebrew. It detects installed harnesses on your `PATH`, lets you pick which ones to configure, and runs each harness's native marketplace/plugin install command.

### Node.js

```sh
npx @odonckers/ostack
```

### Homebrew

```sh
brew install odonckers/tap/ostack
ostack
```

### Non-interactive flags

```sh
ostack --list                             # show all 10 harnesses and detection status
ostack --all                              # install into all detected harnesses
ostack --harness claude,codex,antigravity # install into specific harnesses
ostack --local .                          # install from a local checkout
ostack --dry-run                          # print native commands without running them
```

## Native install per harness

Every harness has native marketplace/plugin manifests generated from [`catalog.json`](catalog.json):

| Harness | Manifest(s) | Native command |
| --- | --- | --- |
| **Claude Code** | `.claude-plugin/marketplace.json`, `plugins/ostack/.claude-plugin/plugin.json` | `claude plugin marketplace add odonckers/skills#stable && claude plugin install ostack@odonckers-skills --scope user` |
| **Codex** | `.agents/plugins/marketplace.json`, `plugins/ostack/.codex-plugin/plugin.json` | `codex plugin marketplace add odonckers/skills --ref stable && codex plugin add ostack@odonckers-skills` |
| **Antigravity** | `plugins/ostack/plugin.json` | `agy plugin install https://github.com/odonckers/skills/tree/stable/plugins/ostack` |
| **OpenCode** | `plugins/ostack/package.json`, `plugins/ostack/index.js` | `opencode plugin add github:odonckers/skills#stable::path:plugins/ostack` |
| **Gemini CLI** | `gemini-extension.json`, `plugins/ostack/gemini-extension.json` | `gemini extensions install https://github.com/odonckers/skills.git --ref stable` |
| **Cursor** | `.cursor-plugin/marketplace.json`, `plugins/ostack/.cursor-plugin/plugin.json` | `ostack --harness cursor` (syncs `~/.cursor/skills/` + provides `.cursor-plugin/marketplace.json`) |
| **GitHub Copilot CLI** | `.github/plugin/marketplace.json`, `plugins/ostack/.github/plugin/plugin.json` | `copilot plugin marketplace add odonckers/skills && copilot plugin install ostack@odonckers-skills` |
| **Amp** | `plugins/ostack/skills/` | `amp skill add https://github.com/odonckers/skills/tree/stable/plugins/ostack/skills --global` |
| **Pi** | `plugins/ostack/package.json` (`pi.skills`) | `ostack --harness pi` (or `pi install ./plugins/ostack`) |
| **OMP (Oh My Pi)** | `.claude-plugin/marketplace.json`, `plugins/ostack/package.json` | `omp plugin marketplace add odonckers/skills && omp plugin install ostack@odonckers-skills --scope user` |

### Orchestrator mode

Install `orchestrator` mode across Claude, Codex, Antigravity, and OpenCode from its single source of truth:

```sh
node plugins/ostack/scripts/sync-orchestrator.mjs --install all
```

## Maintain the marketplace

Work on a branch from `main`. Edit [`catalog.json`](catalog.json) for marketplace metadata and leave the version alone—the release workflow sets it on `stable`. Regenerate all manifests and verify tests:

```sh
node scripts/catalog.mjs --write
node scripts/catalog.mjs
npm --prefix cli run build
node --test test/*.test.mjs
```

## Automatic releases

Every push to `main` runs [Release](.github/workflows/release.yml) after CI and conventions pass:

1. `git-cliff` computes the next SemVer version from Conventional Commits.
2. `scripts/release.mjs` generates versioned manifests on `stable`, tags `vX.Y.Z`, and creates the GitHub Release.
3. The workflow builds and uploads `ostack-vX.Y.Z.tar.gz`, publishes `@odonckers/ostack` to npm via OIDC trusted publishing, and updates `Formula/ostack.rb` in `odonckers/homebrew-tap` (configured via `odonckers/infra`).
