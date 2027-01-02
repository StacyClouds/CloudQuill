## Purpose

The Cloudquill view in Obsidian, from which books and talks are chosen and worked on.

## ADDED Requirements

### Requirement: The type of a project can be changed
The view SHALL change a project's type without moving or deleting its files.

#### Scenario: Book to talk
- **WHEN** the user changes a book to a talk
- **THEN** the view shows slides, and the chapter files remain

### Requirement: A project can be removed
The view SHALL move a project's folder to the trash only after the user confirms.

#### Scenario: Cancelled
- **WHEN** the user cancels the confirmation
- **THEN** nothing changes

#### Scenario: Folder holds more than the project
- **WHEN** the folder is the vault itself, or holds a series or another book
- **THEN** nothing is removed and the user is told why
