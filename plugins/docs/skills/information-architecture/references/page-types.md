# Page types

Templates for each type. Front matter can name the type, so a check can find pages that drift from it:

```yaml
---
title: Rotate node keys
description: Replace a node's keys without dropping its sessions.
type: how-to   # tutorial | how-to | reference | explanation | spec | decision | troubleshooting | glossary
---
```

Strict site generators reject unknown front matter keys and fail the build. Register `type` in the generator's schema first (Blume: `frontmatter.extend`; Starlight: the docs collection schema), or leave it out and keep the type in the audit table instead.

## Tutorial

For a learner. The writer owns the result.

- Title: what they'll have at the end ("Run your first bot").
- What you need, then numbered steps on one path. No choices, no options, no "alternatively".
- Show the expected output after steps that produce some.
- End with what they built and two or three next pages.
- Explain only as much as the next step needs; link to explanation for the rest.

## How-to guide

For someone at work with a goal.

- Title: imperative verb and object ("Connect a remote server").
- One line on when you'd do this. Prerequisites as links.
- Steps. Branch for real cases ("If the server uses TLS…").
- No teaching, no history, no full option lists: link to reference.

## Reference

For a lookup mid-task.

- Title: the exact name of the thing ("Configuration", "`bot run`").
- Structure mirrors the thing: config file order, command tree, message list.
- Same fields for every entry: name, type, default, description, example.
- Generate from code or schema when you can, and test that it stays current.
- No why, no steps. At most a one-line usage example per entry.

## Explanation

For understanding, away from the keyboard.

- Title: the reader's noun or "About X" ("How memory works", "Why a daemon").
- Open with the problem or question.
- Build the model in layers; a diagram helps (see [diagrams.md](diagrams.md)). Show what breaks without each piece.
- Name alternatives and why they lost. Link to the decision records.
- No steps, no tables of options, no uppercase MUST.

A concepts page that defines the core objects and how they relate is the most useful explanation page for most projects. Put it early in the Concepts section and link to it from the landing page.

## Spec

See [specs-and-rationale.md](specs-and-rationale.md).

## Decision record

Title, Status (proposed, accepted, superseded by N), Date, Context, Decision ("We will…"), Consequences. One or two pages. Numbered; numbers are never reused.

## Troubleshooting

- Title: the symptom in the reader's words ("bot can't reach the daemon").
- Then pairs of cause and fix, most likely first, as fall-backs.
- Link to the relevant how-to or reference.

## Glossary

One entry per term: the term, a one-sentence definition, a link to the page that explains it. List retired synonyms and point them at the current term ("thread: see task"). Every other page links its first use of a term here or to its concept page.

## Splitting a mixed page

1. Run the two questions on each section.
2. Keep the type that holds most of the page.
3. Move each off-type section to the page where that type lives, or a new page if none exists.
4. Leave one line and a link where the content was.
5. Give every resulting page its own context opening.
6. Update nav, links and redirects in the same change.
