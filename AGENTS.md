# Notes for coding agents

Follow [odonckers/conventions](https://github.com/odonckers/conventions) for the rules every odonckers repository shares. This file adds only this repository's own.

This repository holds agent skills, grouped into Claude Code plugins under `plugins/`, and listed in `.claude-plugin/marketplace.json`.

- A skill is a folder with `SKILL.md`, and optional `references/` and `scripts/`. Keep `SKILL.md` short enough to read in one go; move detail to `references/` and link it.
- The `description` in a skill's front matter decides when an agent uses it. Say what it does and when to use it, in one or two sentences.
- Each rule in a skill should trace to a source. Keep the list in the skill's `references/sources.md`, and say when a rule is a rule of thumb.
- Scripts use Node.js 22 or later, standard library only. No `package.json`, no dependencies. Every script has a test in `test/`, and `node --test test/*.test.mjs` must pass.
- A new plugin gets an entry in `.claude-plugin/marketplace.json` and a row in the README table.
- Commits and pull request titles: lowercase Conventional Commits. Don't edit CHANGELOG.md.

## Marketplace

Edit `catalog.json` and run `node scripts/catalog.mjs --write` to generate both clients' manifests. Keep the Claude Code and Codex plugin lists and versions in sync. Leave version bumps to the automatic release workflow. Work from `main` and treat `stable` as generated output.
