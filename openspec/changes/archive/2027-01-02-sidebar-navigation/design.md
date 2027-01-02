## Context

The tab row scrolls sideways with its scrollbar hidden. The picker is a `select` with Obsidian's `dropdown` style.

## Goals / Non-Goals

**Goals:** both work at any side bar width.

**Non-Goals:** redesigning the view.

## Decisions

- **Wrap the tabs rather than switch to a drop down.** Every option stays visible and one tap away, with no width to measure.
- **Keep a native `select`**, which gives the system picker on phones, and draw the arrow with Obsidian's `chevron-down` icon.

## Risks / Trade-offs

- A very narrow bar gives the tabs two or three lines → acceptable for six short labels.
