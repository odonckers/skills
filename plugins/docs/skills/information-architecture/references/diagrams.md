# Diagrams

A diagram earns its place where the reader needs a shape that prose spreads over paragraphs: how parts relate, a lifecycle, the order of calls, layers. A list of facts stays a list or a table.

## Where they help

| Shape | Diagram | Good home |
|---|---|---|
| Parts and how they connect | Flowchart, top to bottom | Concepts page, architecture page |
| Order of messages between parties | Sequence diagram | Spec overview, builder tutorial |
| States and what moves between them | State diagram | Concepts page, how-to that drives the states |
| Layers or a stack | Block diagram | Architecture page |
| An object and what it owns | Class or entity diagram | Concepts page |

## Rules

- Write diagrams as text, in Mermaid fences, so they diff, review and render on GitHub. Never commit an image of a flow; a screenshot of the product is fine.
- One idea per diagram. Split rather than add a legend.
- Label boxes and arrows in the reader's words, the same words the glossary uses. No crate names unless the page is about crates.
- Prefer top to bottom. Wide left-to-right charts shrink to unreadable on a docs column and on phones.
- Put the prose first and the diagram after it. The diagram confirms the text; the page must still make sense without it, for screen readers and search.
- In a spec, mark the diagram non-normative.
- Generate a diagram from its source of truth when one exists (an architecture spec, a schema), and fail CI when it is stale, the same as generated reference.
- Check that the site renders the fence. Some generators render Mermaid only in MDX or need a plugin; build and look before you ship.
