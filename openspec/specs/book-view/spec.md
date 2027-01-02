# book-view Specification

## Purpose
The Cloudquill view in Obsidian, from which books and talks are created, chosen and worked on.

## Requirements

### Requirement: The view appears
The view SHALL NOT replace any method Obsidian uses to display it.

#### Scenario: Opening Cloudquill
- **WHEN** the user opens Cloudquill
- **THEN** the view shows its contents

### Requirement: A project can always be created
The view SHALL offer **New book or talk** whether or not the vault has books.

#### Scenario: Vault with books
- **WHEN** the view shows an existing book
- **THEN** a **New book or talk** button opens the new project form

### Requirement: A new book is shown
The view SHALL show the book it was asked to show once Obsidian has read it.

#### Scenario: Properties not yet read
- **WHEN** the view is asked for a new book whose properties are not yet read
- **THEN** it shows that book after they are read

### Requirement: The book picker reads as a list
When there is more than one book, the picker SHALL have a visible label and a down arrow.

#### Scenario: Two books
- **WHEN** the vault has two books
- **THEN** the view shows **Book or talk** above a field with a down arrow

### Requirement: Every tab is visible
The tabs SHALL wrap within the width of the view.

#### Scenario: Narrow side bar
- **WHEN** the view is too narrow for one row of tabs
- **THEN** the remaining tabs appear on further rows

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

### Requirement: The main note is named for what it is
A talk's main note SHALL be `Talk.md`, and a book's `Book.md`.

#### Scenario: New talk
- **WHEN** the user creates a talk
- **THEN** its main note is `Talk.md`

#### Scenario: Talk made earlier
- **WHEN** a talk's main note is `Book.md`
- **THEN** it is still listed and opened
