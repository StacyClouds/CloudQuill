## Context

Obsidian titles a note with its file name. A project is recognised by `kind: book`.

## Goals / Non-Goals

**Goals:** a talk reads as a talk.

**Non-Goals:** renaming existing talks automatically.

## Decisions

- **Recognise both names, keep `kind: book`**, so existing talks need no change.
- **Rename with `FileManager.renameFile`**, which updates links.
