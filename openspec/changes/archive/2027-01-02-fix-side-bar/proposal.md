## Why

In Obsidian the Cloudquill side bar is empty, so no book can be chosen or created. `BookView` has its own `open(file)` method, which replaces the `View.open` method Obsidian uses to put a view on screen. Creating a book is also only offered in the view while the vault has none.

## What Changes

- Rename the method that opens notes so it no longer replaces Obsidian's.
- Show a **New book or talk** button in the view when books exist.
- Keep a newly created book selected while Obsidian is still reading its properties.
- Make `tests/obsidian-mock.js` put views on screen through `view.open`, as Obsidian does.

## Capabilities

### New Capabilities
- `book-view`: the view appears, and books can be created and shown from it.

### Modified Capabilities

None.

## Impact

`src/view.ts`, `styles.css`, `tests/obsidian-mock.js`, `tests/ui.test.mjs`.
