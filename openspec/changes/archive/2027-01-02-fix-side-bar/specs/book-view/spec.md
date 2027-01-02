## Purpose

The Cloudquill view in Obsidian, from which books and talks are chosen and created.

## ADDED Requirements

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
