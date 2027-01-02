## Why

The book picker looks like a button, and in a narrow side bar some tabs are out of sight with nothing to show they exist.

## What Changes

- Give the book picker a **Book or talk** label, a field border and a down arrow.
- Wrap the tabs onto more lines when the view is narrow.

## Capabilities

### New Capabilities
- `book-view`: the book picker reads as a list to choose from, and every tab is visible.

### Modified Capabilities

None.

## Impact

`src/view.ts`, `styles.css`, `tests/ui.test.mjs`.
