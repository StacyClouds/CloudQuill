## Context

The type is the `type` property in `Book.md`. A project is a folder holding `Book.md`.

## Goals / Non-Goals

**Goals:** correct or remove a project from the view without losing work by accident.

**Non-Goals:** converting chapters into slides or the reverse.

## Decisions

- **Changing type moves and deletes nothing.** It sets `type`, makes any missing folders, and resets `target` when changing to or from a talk, which is measured in minutes.
- **Remove uses the system trash** (`Vault.trash`), which falls back to the vault's `.trash`.
- **Remove is refused** when the folder is the vault itself, or holds `Series.md` or another book.

## Risks / Trade-offs

- Files kept in a folder the new type does not show (chapters in a talk) look missing → the dialog says they stay.
- Unrelated notes in the project folder go to the trash with it → the dialog names the folder and counts its files.
