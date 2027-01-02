---
layout: page
title: Guide
permalink: /guide/
---

Open Cloudquill from the book icon in the ribbon, or run **Cloudquill: Open** from the command palette. On a phone it opens in its own tab; on a computer it opens in the sidebar. If you have several books, pick one at the top.

## Start a project

Choose **New book or talk** and pick a **Type**:

- **Fiction**: chapters and a story arc of acts.
- **Non-fiction** and **Technical**: chapters and an outline of parts.
- **Talk**: slides instead of chapters. See [Talks](talks.md).

Give it a name and an author. Leave **Series** empty for a standalone book. Cloudquill makes a folder for it (a talk's main note is `Talk.md`):

```
My Book/
  Book.md       title, author, target, cover, premise and synopsis
  Chapters/
  Arc/
  Wiki/
  Notes/
  Artwork/
  Exports/
```

These are ordinary notes and folders. You can edit, move and link them like any other.

Picked the wrong type? On the **Overview**, choose **Change type**. Your files stay where they are.

To get rid of a project, choose **Remove**. Cloudquill asks first, then moves its folder to the trash.

## Overview

Shows the cover, the total word count, progress to your word target, how many chapters are at each status, and the export buttons. **Edit premise and synopsis** opens `Book.md`. To change the target, edit `target` in its properties.

## Chapters

- **New chapter** adds one at the end.
- The arrows move a chapter up or down. The order is kept in each chapter's `order` property.
- The menu sets the status: idea, draft, revised, done or cut.
- Set `pov` to the point-of-view character, such as `"[[Mira Vos]]"`.

## Arc or Outline

For fiction this is the story arc: beats, each with an `act` and the `chapter` it happens in. For non-fiction and technical books it's called **Outline**, and `act` is shown as a part. Either way the items are grouped and kept in order like chapters.

Books made before version 0.4 count as fiction. To change one, set `type` in `Book.md` to `non-fiction` or `technical`.

## Wiki and linking

The **Wiki** holds your people, places and other entries: see [Wiki and series](wiki-and-series.md). To link words in your chapters, notes and slides to them, see [Linking](linking.md).

## Notes and artwork

**Notes** is for research and ideas. In **Artwork**, **Add images** takes pictures from your device. **Use as cover** sets the book's cover. Put an image in a chapter with `![[name.jpg]]`.
