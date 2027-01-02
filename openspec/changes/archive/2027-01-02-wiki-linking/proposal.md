## Why

Linking a sentence to a wiki entry means typing `[[`, knowing the entry's name and writing the alias by hand. Writers skip it, so backlinks, "linked from" and the graph miss most mentions.

## What Changes

- Type a trigger (`@`, configurable) to link a wiki entry, or to create one.
- "Link selection to wiki entry" command and editor menu item.
- "Find unlinked mentions" command and buttons, with confirmation before any change.
- Tests that links export as their shown text; `[[Entry\|text]]` in tables exports correctly.
- Version 0.8.0.

## Capabilities

### New Capabilities
- `wiki-linking`: linking text to wiki entries while writing and afterwards.

### Modified Capabilities

None.

## Impact

`src/` (new `mentions.ts`, `linking.ts`; `main.ts`, `view.ts`, `export/markdown.ts`), `styles.css`, `tests/`, test vault and zip, `docs/`, README, version files.
