# Docs audit

Use this when someone says the docs feel scattered, before a restructure, or before adding a section.

## 1. Inventory

Run the inventory script on the docs folder:

```sh
node <skill-dir>/scripts/inventory.mjs docs --format md --status "Not yet available" > /tmp/inventory.md
```

Pass each badge phrase the project uses for unbuilt features with `--status`; the built-in list only knows common ones. A page in a `spec/` or `specs/` folder counts as a spec. The output has one row per page: path, title, type (from front matter, if set), words, links out, links in, flags. Then read each page and add:

- **Reader**: evaluator, new user, operator, builder, contributor.
- **Object**: the domain object the page is about (provider, bot, config file), if any.
- **Actual type**: from the two questions. Name the mix if it's mixed ("how-to + reference + status").
- **Verdict**: keep, split, merge into X, move to Y, cut.

## 2. Look for these

Each finding gets a path and a short quote.

- **Mixed pages**: sections that answer the two questions differently.
- **Status drift**: "not built yet", "coming soon", "milestone N" notes that disagree with each other or the code. Check claims against the CLI or source.
- **Duplicates**: the same model, steps or table in more than one page. Note which wording differs.
- **Split objects**: one object with pages in more than one place, or a variant of an object with a page of its own (one page per provider plan, a keys page beside the config reference).
- **Undefined terms**: terms used before any page defines them. Terms with more than one meaning. Two words for one idea.
- **Missing pages**: tutorial, concepts page, glossary, CLI reference, troubleshooting, operations (upgrade, backup, run as a service), security overview, status table.
- **Scattered why**: rationale outside the why page, explanation pages and decision records.
- **Spec hygiene**: lowercase "must" in specs, missing keyword declaration, UI advice in wire rules, specs with no version or changelog, a protocol nested under another protocol.
- **Wrong reader**: owner notes, open questions, contributor material or plans in user pages. Roadmap, status, plans and brand pages on the docs site belong in the repository.
- **No builder path**: open protocols, but no page that helps someone build a client or server before they reach the specs.
- **Nav**: orphans, groups without index pages, labels that are internal names, mixed schemes at one level, explanation before action in the first section, section labels and page titles in more than one grammar.

## 3. Reader questions and paper tree test

Collect real questions from issues, discussions and support. If you have to infer them from the docs, say so. For each, write the click path from the landing page. Flag no path, two paths, or more than three clicks.

## 4. Plan

Write moves, not a rewrite. Order them by trust restored:

1. Fix wrong or contradictory status.
2. One concepts page and a glossary; settle terms.
3. Reading order: action first in the first section; route evaluators to the why page.
4. Specs on their own track with one keyword convention.
5. Move owner and contributor material out of user docs: small choices to issues, project material to repository files.
6. Add missing pages, smallest gap first.

Each move is its own commit and leaves the docs better than before. Never leave empty placeholder pages. Move pages with `scripts/move.mjs`, which rewrites links and prints redirects.
