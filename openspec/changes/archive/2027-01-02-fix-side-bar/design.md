## Context

`View.open(parent)` is not in Obsidian's published types, so type checking cannot catch a clash with it. The mock attached views itself and never called it.

## Goals / Non-Goals

**Goals:** the view works in Obsidian; a project can always be created from it.

**Non-Goals:** redesigning the view.

## Decisions

- **Name the method `openNote`.** It says what it opens.
- **The mock calls `view.open`**, so every UI test covers a clash with it.
- **The view keeps the requested book while its file exists**, because Obsidian reads a new file's properties after it is created. The refresh on `resolved` then shows it.

## Risks / Trade-offs

- Other unpublished Obsidian members could clash in the same way → only testing in Obsidian finds these.
