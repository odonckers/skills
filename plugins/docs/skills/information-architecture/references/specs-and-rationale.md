# Specs and rationale

## Spec page skeleton

Adapted from RFC 7322 and the MCP, LSP and Syncthing specs.

1. **Title**: protocol name and version ("Wire protocol v1").
2. **Status**: draft, stable or deprecated; version; date; changelog link.
3. **Abstract**: what the protocol does, in a paragraph that stands alone.
4. **Requirements language**: the BCP 14 sentence.
5. **Terminology**: each term once. Link to the glossary for user words.
6. **Overview** (non-normative): one diagram and one worked example.
7. **The rules**: one section per message or operation, each with the same template: purpose, sender, fields (from the schema), sender requirements, receiver requirements, errors, example.
8. **Versioning and extension**: how versions are negotiated, what an implementation does with unknown fields or messages.
9. **Security considerations**: what attacks are in and out of scope and why, the remaining risk. "The transport handles it" is not enough.
10. **Conformance**: the test cases or fixtures an implementation can run.
11. **References**: normative and informative, separately.

## Is this sentence normative?

Would a third-party implementation fail to work with others, or be insecure, if it ignored it?

- **Yes**: spec, with an uppercase keyword.
- **No, but it explains a rule**: a short non-normative design note beside the rule.
- **No, it's advice for a UI or a user**: a guide or the implementation's own docs.
- **No, it's about this program only** (CLI flags, config keys, file paths, limits): implementation reference.

## Protocol reference vs implementation reference

| | Protocol reference | Implementation reference |
|---|---|---|
| Says | What any implementation must do | What this program does |
| Reader | Someone building a second client or server | Someone running this one |
| Voice | Normative, uppercase keywords | Descriptive |
| Version | The protocol's own | The program's release |
| Source of truth | A schema | The code |

## Where the why goes

| The why is about | Write |
|---|---|
| One protocol change | A proposal: summary, motivation, guide-level and reference-level design, drawbacks, alternatives, prior art, open questions. Once accepted, a banner points to the spec section it became. |
| One costly or contested implementation choice | A decision record (Nygard / MADR) in `docs/decisions/`. |
| Why one spec rule looks odd | A non-normative design note beside it, a few sentences. |
| The current big picture across many choices | An explanation page that links to every record and spec anchor it rests on. |
| An open question for the maintainer | An issue or a proposed decision record. Never a user page. |

Write a record only for choices that are important, costly, risky or contested. Small choices live in commit messages.

## Avoiding drift

- Generate field tables from the schema. Test that docs match.
- Link to spec anchors; never restate a rule.
- Version the spec apart from the program, with its own changelog.
- Give every accepted proposal a "this is history; see the spec" banner.
