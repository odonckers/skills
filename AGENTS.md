# Notes for coding agents

Follow [odonckers/conventions](https://github.com/odonckers/conventions) for the rules every odonckers repository shares. This file adds only this repository's own.

This repository hosts `ostack` — a multi-harness agent plugin under `plugins/ostack/`, its generated marketplace manifests for supported harnesses, and the `ostack` interactive CLI under `cli/`.

- A skill is a folder with `SKILL.md`, and optional `references/` and `scripts/`. Keep `SKILL.md` short enough to read in one go; move detail to `references/` and link it.
- The `description` in a skill's front matter decides when an agent uses it. Say what it does and when to use it, in one or two sentences.
- Repository scripts under `scripts/` use Node.js 22 or later, standard library only. Every script has a test in `test/`, and `node --test test/*.test.mjs` must pass.
- The distributable `ostack` CLI lives in `cli/` with its own `package.json` (`@odonckers/ostack`) and builds a single-file ESM bundle (`cli/dist/ostack.mjs`) for npm and Homebrew.
- Commits and pull request titles: lowercase Conventional Commits. Don't edit CHANGELOG.md.

## Marketplace

Edit `catalog.json` and run `node scripts/catalog.mjs --write` to generate all harness marketplace and plugin manifests. Leave version bumps to the automatic release workflow. Work from `main` and treat `stable` as generated output.
