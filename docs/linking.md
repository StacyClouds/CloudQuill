---
layout: page
title: Linking
permalink: /linking/
---

Link the words in your sentence to a wiki entry, and the sentence reads the way you wrote it. Every link is a real Obsidian link, so the entry's backlinks, its **Mentioned in** list in Cloudquill and the graph show each place it comes up.

Suggestions come from the book's wiki, and from the series' wiki if the book is in a series.

## Link while you type

Type `@` at the start of a word, then a few letters of an entry's name or one of its `aliases`. The letters don't need to be next to each other: `@dsyrd` finds **Disused train yard**. Each suggestion shows the entry's type.

- Picked by name: `[[Disused train yard]]`
- Picked by an alias: `[[Disused train yard|the yard]]`

The last suggestion, **Create new wiki entry**, asks for a type, makes the entry and links it.

An `@` inside a word, as in an email address, does nothing, and nor does one in code or properties. To use something other than `@`, change **Wiki link trigger** in Cloudquill's settings, or empty it to turn this off.

## Link words you've already written

Select the words and run **Cloudquill: Link selection to wiki entry**, or choose it from the right-click menu (long press on a phone or tablet). With nothing selected, the word under the cursor is used. Select *the place*, pick **Disused train yard**, and you get `[[Disused train yard|the place]]`.

## Change the words of a link

Edit the part after the `|`: in `[[Disused train yard|the place]]`, change *the place* and the link still points to the same entry. If there's no `|`, add one, followed by your words. In a Markdown link, change the part in square brackets. In a table, keep the backslash in `\|`.

In Live Preview, move the cursor into the link to see its brackets. On a phone or tablet, tapping a link may open it, so tap beside it and move the cursor in.

## Find unlinked mentions

Run **Cloudquill: Find unlinked mentions**, or use the buttons on the **Wiki** tab: one above the list for every entry, and a magnifying glass on each entry.

Cloudquill searches the book's chapters, notes and slides for each entry's name and aliases. It matches whole words whatever their case, and skips code, properties, comments and anything already linked.

Tick the ones you want and choose **Link selected**. **Link all in this book** links everything listed, after you confirm. Nothing changes until you do. Check short names that are also ordinary words before linking them all.

## In exports

EPUB, PDF, PowerPoint and HTML slides show the words, not the link: `[[Disused train yard|the place]]` reads *the place*, and `[[Disused train yard]]` reads *Disused train yard*.

## Link settings

Links follow **Settings → Files and links** in Obsidian: wikilinks or Markdown links, and the path style you chose.
