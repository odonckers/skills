# skills

Owen's agent skills: know-how written so an agent can make the calls he would make.

[odonckers/conventions](https://github.com/odonckers/conventions) says how Owen works: his rules, checks and the `owen-mode` skill. This repository holds skills for a kind of work, which any project can install whether or not it follows the conventions.

## Skills

| Plugin | Skill | Use it to |
| --- | --- | --- |
| `docs` | [`information-architecture`](plugins/docs/skills/information-architecture/SKILL.md) | Decide where docs go and what kind of page each one is: plan, audit or restructure docs, write concept pages, protocol specs and design rationale. |

## Install

In Claude Code:

```
/plugin marketplace add odonckers/skills
/plugin install docs@odonckers-skills
```

To offer it to everyone who opens a repository, add this to its `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "odonckers-skills": { "source": { "source": "github", "repo": "odonckers/skills" } }
  },
  "enabledPlugins": { "docs@odonckers-skills": true }
}
```

Each skill is a plain `SKILL.md` folder, so other agents can use it too: copy `plugins/<plugin>/skills/<skill>/` into the project's `.agents/skills/`.

## Layout

| Path | What it holds |
| --- | --- |
| `.claude-plugin/marketplace.json` | The plugin list |
| `plugins/<plugin>/skills/<skill>/` | One skill: `SKILL.md`, `references/` it loads when needed, `scripts/` it runs |
| `test/` | Tests for the scripts. `node --test test/*.test.mjs` |
