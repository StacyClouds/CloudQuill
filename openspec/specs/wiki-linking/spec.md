# wiki-linking Specification

## Purpose
Linking words in chapters, notes and slides to wiki entries, while writing and afterwards, so that every mention is a real link.

## Requirements

### Requirement: Type to link
Typing the trigger (`@` unless changed in settings) at the start of a word SHALL suggest the wiki entries in scope, matched fuzzily on name and aliases and shown with their type.

#### Scenario: Chosen by name
- **WHEN** the writer types `@disused` and picks the entry by its name
- **THEN** the typed text becomes a link to "Disused train yard"

#### Scenario: Chosen by alias
- **WHEN** the writer picks an entry by an alias
- **THEN** the link shows the alias

#### Scenario: Email address
- **WHEN** the trigger follows a letter or digit
- **THEN** nothing is suggested

#### Scenario: Series
- **WHEN** the book is in a series
- **THEN** the series' entries are suggested

#### Scenario: Create new
- **WHEN** the writer picks the last item, "Create new wiki entry", and chooses a type
- **THEN** the entry is made from that type's template and linked

### Requirement: Link selected text
A "Link selection to wiki entry" command, also in the editor menu, SHALL link the selection, or the word under the cursor, to a chosen or new entry, keeping the shown text.

#### Scenario: Selection
- **WHEN** "the place" is selected and "Disused train yard" picked
- **THEN** it becomes `[[Disused train yard|the place]]`

### Requirement: Find unlinked mentions
Cloudquill SHALL list whole-word, case-insensitive mentions of entry names and aliases in the book's chapters, notes and slides, outside frontmatter, code, links and comments, for one entry or all of them grouped by entry.

#### Scenario: Nothing without confirming
- **WHEN** the list is opened and closed
- **THEN** no note has changed

#### Scenario: Link selected
- **WHEN** the writer ticks mentions and presses "Link selected"
- **THEN** only those become links, and their wording is unchanged

#### Scenario: Link all
- **WHEN** the writer presses "Link all in this book" and confirms
- **THEN** every listed mention is linked

### Requirement: Links export as their text
EPUB, PDF, PowerPoint and HTML slides SHALL show a link as its shown text, or the entry name when it has none.

#### Scenario: Link in a table
- **WHEN** a table cell holds `[[Entry\|shown]]`
- **THEN** the export shows "shown"
