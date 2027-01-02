## Purpose

The Cloudquill view in Obsidian, from which books and talks are chosen and worked on.

## ADDED Requirements

### Requirement: The main note is named for what it is
A talk's main note SHALL be `Talk.md`, and a book's `Book.md`.

#### Scenario: New talk
- **WHEN** the user creates a talk
- **THEN** its main note is `Talk.md`

#### Scenario: Talk made earlier
- **WHEN** a talk's main note is `Book.md`
- **THEN** it is still listed and opened
