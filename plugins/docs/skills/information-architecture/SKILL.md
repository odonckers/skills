---
name: information-architecture
description: Decide where docs go and what kind of page each one is. Use when planning, auditing, restructuring or adding to a project's docs, when a page mixes how-to, reference and explanation, when docs feel scattered, or when writing protocol specs, concept pages or design rationale.
---

# Information architecture for docs

Good docs explain what a thing is, why it works that way, how to use it, the ideas under it and the protocols it speaks. This skill decides where each of those lives and what shape each page takes. It does not cover sentence style; follow the project's own style guide for that.

A restructure is mostly sorting and removing duplicates, not writing. Work one page at a time and ship each fix. Never scaffold empty sections.

## The three tracks

Keep three kinds of docs apart, and link them both ways.

1. **User docs**: tutorials, how-to guides, reference and explanation. They help people use the thing.
2. **Specs**: the normative protocol rules that a second implementation must follow. Versioned on their own clock.
3. **Rationale**: dated decision records, and the "why" pages that sum them up.

A project with no open protocols has only tracks 1 and 3.

## Classify every page

Ask two questions of a page, or of one section of it:

| | Reader is studying | Reader is working |
|---|---|---|
| **About doing** | Tutorial | How-to guide |
| **About knowing** | Explanation | Reference |

If sections of one page give different answers, the page mixes types. Split it. Difficulty never decides the type: a tutorial is a safe path for a learner, a how-to is a recipe for someone already at work.

Quick tests:

- **Tutorial**: one path, no choices, the reader ends with something working. Offers a choice? The choice belongs in a how-to.
- **How-to**: a goal in the title as a verb ("Rotate keys"). Steps, branches for real cases, no teaching.
- **Reference**: would someone open it mid-task to look something up? Describes and only describes. Its structure mirrors the thing (config file order, CLI command tree, message list). Generate it from code or schema when you can.
- **Explanation**: would someone read it away from the keyboard? Answers why, weighs alternatives, may hold an opinion. Title reads as "About X" even if it doesn't say so.

Other page kinds are fine where they earn their place: quickstart, troubleshooting (symptom, then cause and fix pairs), glossary, release notes, FAQ. See [references/page-types.md](references/page-types.md) for each type's template.

## Rules every page follows

Each page may be someone's first page. Most readers land from search or a link.

- **One subject, one type, one level of detail.** A second concept gets its own page.
- **Set context at the top.** The title and first paragraph say what this is and who it's for, without the page before it.
- **Name pages by the reader's words.** How-to: imperative verb. Concept: the reader's noun. Reference: the exact name of the thing. Spec: protocol name and version. Never a bare "Overview", "Misc", "Advanced", "More", or an internal crate or module name.
- **Link richly.** Link the first use of every defined term. End with what to read next. Link text matches the target's title.
- **Each fact has one home.** Requirements live in the spec. Dated choices live in decision records. The mental model lives in explanation. Steps live in how-tos. Elsewhere, at most two sentences and a link. Never copy steps, tables, defaults or normative text.
- **Status has one source.** If parts aren't built, keep one status table and one badge style. Unbuilt features go in a marked Planned area, not among working how-tos.

## Specs

Use specs only for rules that bind other implementations. The test for every sentence: **would a third-party implementation fail to work with others, or be insecure, if it ignored this?** Yes means spec. No means informative: label it or move it.

- Declare the keywords: "The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are to be read as in BCP 14 (RFC 2119, RFC 8174) when, and only when, they appear in all capitals." Uppercase only in specs; nowhere else.
- One machine-readable schema is the source of truth. Prose explains it.
- Each message or operation uses the same template.
- Include terminology, versioning and a changelog, security considerations (what is in and out of scope, and why), and examples that can run as conformance tests.
- Keep requirements on senders apart from requirements on receivers, and UI advice out of wire rules.
- Short design notes are allowed inline only where a rule would look arbitrary. Mark them non-normative.

Keep **protocol reference** (what any implementation must do) apart from **implementation reference** (what this program does: its CLI, config, limits, extensions). See [references/specs-and-rationale.md](references/specs-and-rationale.md).

## Rationale

The "why" has three homes:

1. **Decision record** (ADR) for one costly, contested or hard-to-reverse choice: context, decision, status, consequences. Numbered, dated, never edited after acceptance; a reversal supersedes it. Use a proposal (RFC-style: motivation, alternatives, drawbacks, prior art) for protocol changes. Once accepted it is history, and it links to the living spec.
2. **Inline design note** in a spec, a few sentences, marked non-normative.
3. **Explanation page** that sums up the current why across many decisions and links to the records and spec sections behind each claim. A project's "why" or manifesto page is this type.

Owner notes, open questions and "decisions for the maintainer" are not user docs. Move them to decision records or contributor docs.

## Navigation

- **Four to six top-level sections, sorted by page type**, is the norm for a single product: for example Get started, Guides, Concepts, Reference, Specifications, Project. Don't mix audience, topic and task at one level.
- **Action first.** Get started opens with a tutorial or quickstart, not an essay. Route evaluators to the why page from the landing page instead.
- **The landing page routes.** One line on what this is, then a few entries by reader: evaluate, get started, look something up, implement the protocol, contribute.
- **Every group with children has a real index page** that gives each child a one-line description.
- **At most three levels deep.** Look again when a group passes seven to ten items. These are rules of thumb, not research findings.

See [references/navigation.md](references/navigation.md).

## How to run it

1. **Inventory.** Run `node scripts/inventory.mjs <docs-dir>` from this skill's folder. It lists every page with title, words, links in and out, orphans, keyword use and status notes. Add a column for each page's type and reader by reading it.
2. **Reader questions.** List the questions real readers ask, from issues, discussions and chats. Ten good ones beat fifty guesses. Say when you had to infer them.
3. **Paper tree test.** For each question, write the click path through the sidebar. Flag questions with no path, two plausible paths, or more than three clicks.
4. **Plan moves, ordered by trust restored.** Stale or contradictory status first, then terms and the concept model, then reading order, then specs, then missing pages. Each move ships alone.
5. **Make one move.** Split, move or merge; leave a one-line link where content left; give each resulting page a context opening. Update the nav and redirects in the same change.
6. **Check.** Run the inventory again: no new orphans, no uppercase keywords outside specs, no section without an index page.

When the maintainer has to choose (a top-level section name, moving a page people link to, cutting a page), propose and give the reason. Moving or splitting is cheap to undo; deleting is not.

## Anti-patterns

- The sidebar mirrors the source tree or crate names.
- A concept essay is the first thing a new user must read.
- Pages that only make sense read in order.
- The same model or term defined in several places, drifting.
- A term used before it's defined, or one word with three meanings.
- Normative rules mixed with UI advice or rationale; lowercase "must" in a spec.
- An accepted proposal that reads like the current spec.
- Plans and unbuilt features sitting among working how-tos.
- A section label with no page behind it.
- A big-bang restructure into empty folders.

Detailed audit checklist: [references/audit.md](references/audit.md). Sources for every rule: [references/sources.md](references/sources.md).
