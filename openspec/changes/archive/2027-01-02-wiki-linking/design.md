## Context

`items(app, book, 'wiki')` already returns a book's entries plus its series' entries. `prepare()` turns wikilinks into their shown text for every export.

## Goals / Non-Goals

**Goals:** linking on phone, tablet and desktop; no change to a note without an action by the writer.

**Non-Goals:** linking automatically as you write; adding aliases automatically; editing exports; searching other books of a series.

## Decisions

- **Pure matching in `mentions.ts`, Obsidian UI in `linking.ts`**, so matching rules are tested in Node.
- **Skipped text is blanked in place** (same length), so match positions stay valid.
- **Longest match wins** across all entries, so a short alias never links part of a longer name. Entries sharing a name are each offered.
- **Obsidian's `prepareFuzzySearch`** for fuzzy matching, **`generateMarkdownLink`** for every link.
- **The popup closes** after sentence punctuation, and after 5 words, so writing on past an `@` is not interrupted. It does not open in code or frontmatter.
- **A note's book** is the one whose folder holds it. A note in a series folder but in no book gets the series wiki. Other notes get no suggestions.
- **Writing uses `vault.process`.** A note whose text changed since the scan is skipped and listed again.
- **In a table row** the `|` of a wikilink is escaped.

## Risks / Trade-offs

- [Short names match ordinary words, such as "Will"] → every mention starts unticked and "Link all" asks again.
- [Another plugin also uses `@`] → the trigger is a setting.
- [The stand-in for Obsidian differs from the real app] → types are checked against the real package; try on a device.
