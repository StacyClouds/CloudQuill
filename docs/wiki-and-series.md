---
layout: page
title: Wiki and series
permalink: /wiki-and-series/
---

## The wiki

Each entry is a note with a `type`: person, place, event, technology or source. You can add your own types, such as faction or spell, in Cloudquill's settings. Each type starts with useful headings.

Link anything to anything with `[[Name]]`:

- chapters to entries, in the text or in properties like `pov`
- entries to each other, in the text or in `related`
- notes to chapters and entries

Cloudquill can write these links for you as you type, and find the ones you missed: see [Linking](linking.md).

`aliases` let one entry answer to several names, so `[[Captain Vos]]` can reach **Mira Vos**.

Each entry shows the chapters it appears in and how many other entries and notes mention it. Tap the link button to see all of them and open any one. Search covers names, aliases and types, and the buttons above the list filter by type.

## Series

Give books the same **Series** name when you create them, and they share one wiki:

```
Tides of Varra/
  Series.md
  Wiki/                    shared by every book
  The Lighthouse Keeper/   book 1
    Wiki/                  this book only
  The Drowned Bell/        book 2
```

When you add an entry, choose **Every book in the series** or **This book only**. A shared entry shows where it appears across all the books, such as *Chapters 1, 2 · The Drowned Bell: 1*.

To share an entry that started in one book, move its note into the series' `Wiki` folder.

A standalone book in the same vault never sees a series' wiki.
