# Docs audit

Use this when someone says the docs feel scattered, before a restructure, or before adding a section.

## 1. Inventory

Run the inventory script on the docs folder:

```sh
node <skill-dir>/scripts/inventory.mjs docs --format md > /tmp/inventory.md
```

It gives one row per page: path, title, type (from front matter, if set), words, links out, links in, flags. Then read each page and add:

- **Reader**: evaluator, new user, operator, implementer, contributor.
- **Actual type**: from the two questions. Name the mix if it's mixed ("how-to + reference + status").
- **Verdict**: keep, split, merge into X, move to Y, cut.

## 2. Look for these

Each finding gets a path and a short quote.

- **Mixed pages**: sections that answer the two questions differently.
- **Status drift**: "not built yet", "coming soon", "milestone N" notes that disagree with each other or the code. Check claims against the CLI or source.
- **Duplicates**: the same model, steps or table in more than one page. Note which wording differs.
- **Undefined terms**: terms used before any page defines them. Terms with more than one meaning. Two words for one idea.
- **Missing pages**: tutorial, concepts page, glossary, CLI reference, troubleshooting, operations (upgrade, backup, run as a service), security overview, status table.
- **Scattered why**: rationale outside the why page, explanation pages and decision records.
- **Spec hygiene**: lowercase "must" in specs, missing keyword declaration, UI advice in wire rules, specs with no version or changelog, a protocol nested under another protocol.
- **Wrong reader**: owner notes, open questions, contributor material or plans in user pages.
- **Nav**: orphans, groups without index pages, labels that are internal names, mixed schemes at one level, explanation before action in Get started.

## 3. Reader questions and paper tree test

Collect real questions from issues, discussions and support. If you have to infer them from the docs, say so. For each, write the click path from the landing page. Flag no path, two paths, or more than three clicks.

## 4. Plan

Write moves, not a rewrite. Order them by trust restored:

1. Fix wrong or contradictory status.
2. One concepts page and a glossary; settle terms.
3. Reading order: action first in Get started; route evaluators to the why page.
4. Specs on their own track with one keyword convention.
5. Move owner and contributor material out of user docs.
6. Add missing pages, smallest gap first.

Each move ships alone and leaves the docs better than before. Never leave empty placeholder pages.
