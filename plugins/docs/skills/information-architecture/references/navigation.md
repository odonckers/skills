# Navigation

Readers follow the link that best predicts what they want, and leave when the trail goes cold. Labels carry that trail.

## Labels

- Use the words readers use, not internal names. A crate, module or code name alone is never a label.
- Make the label predict the page. Link text matches the target's title. Never "click here", "more", "overview" alone.
- A summary must add to the title, not repeat it.
- One word per idea across nav, titles and body. If two words exist, pick one and list the other as retired in the glossary.
- A nav section name must not collide with a product concept (a "Workflows" section beside a `workflow` config key).
- Keep one grammar per level. Section labels: one noun each. Task pages: verb and object, same verb form throughout ("Install botd", "Set up your bots", "Work with bots", not "Install", "Setting up", "Working with bots"). Other pages: noun phrases. Sibling specs share a prefix when they belong together ("Wire protocol", "Wire framing", "Wire frames").
- A section's label and its root page's title are the same words.

## Structure

- Pick one scheme per level. Sort the sidebar by page type or task. Route by audience on the landing page, not in the sidebar.
- Four to six top sections. At most three levels. Look again past seven to ten items in a group. These are rules of thumb.
- Inside a section, use an exact order where one exists: config file order, command tree, protocol name, date.
- Pick sections that can take the next ten pages without a rename.
- Each page lives in one place. Cross-link instead of listing it twice.

A common shape for a program with open protocols:

| Section | Holds |
|---|---|
| Basics | Install, a tutorial, a quickstart, how to work with it day to day |
| Guides | How-tos, by task |
| Architecture (or Concepts) | The concepts page, the why page, explanation |
| Reference | CLI, configuration, files, implementation limits |
| Protocols | Who builds what, a tutorial that builds a minimal client, how-tos, then each protocol's spec, versioned, listed flat |

Roadmap, status, plans, brand and contributing stay as files in the repository, linked from the landing page and the footer. See "Project material lives in the repository" in SKILL.md.

## Pages that route

- **Landing page**: one line on what this is, then entries by reader (evaluate, start, look up, implement, contribute), then status. It routes; it doesn't teach.
- **Section index**: every group with children has one, titled the same as the group. Give each child a one-line description so the reader can choose without opening it.
- **End of page**: a short "Next" list of two to five links. Keep it separate from "Related".
- **Breadcrumbs**: show the place in the hierarchy, not the reader's path. Link only to real pages.

## Reader types

Most open-source tools have these readers. Check each has a front door and a path.

| Reader | Asks | First stop |
|---|---|---|
| Evaluator | Is this for me? Why does it exist? | Why page, concepts page |
| New user | How do I start? | Tutorial |
| Operator | How do I run, upgrade, back up, fix it? | How-tos, troubleshooting, reference |
| Builder | How do I build a client, server or plugin on this? | The Protocols section, then its specs |
| Contributor | How is it built? Why this way? | Architecture page, then CONTRIBUTING.md and decision records in the repository |
