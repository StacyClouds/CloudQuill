---
layout: page
title: Export
permalink: /export/
---

On the **Overview**, choose **Export EPUB** or **Export PDF**. The file is saved in the book's `Exports` folder and replaced each time you export again.

- Chapters are taken in order. A chapter with status `cut`, or with `exclude: true` in its properties, is left out.
- Comments (`%% … %%`) and callouts (`> [!note]`) are left out, so you can leave notes to yourself in a chapter.
- Links become plain text.
- `***` or `---` on a line of its own becomes a scene break.
- The cover from `Book.md` goes first.

## PDF settings

In Cloudquill's settings you can choose the page size (A5, 6 × 9 in, A4 or Letter) and whether to include a contents page. The PDF uses the Roboto font, and takes PNG and JPEG images.
