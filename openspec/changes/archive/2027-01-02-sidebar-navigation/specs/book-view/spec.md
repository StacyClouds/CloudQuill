## Purpose

The Cloudquill view in Obsidian, from which books and talks are chosen and worked on.

## ADDED Requirements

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
