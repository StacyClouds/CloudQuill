---
layout: page
title: Non-fiction
permalink: /non-fiction/
---

These features work in any book. They're switched on by default for **Non-fiction** and **Technical** projects.

## Footnotes

Use Markdown footnotes in any chapter:

```
The lens bends the light into a beam.[^lens]

[^lens]: Larger lights use several lenses.
```

Obsidian's inline form works too: `a falling weight.^[Some lights used a weight instead.]`

Notes are numbered from 1 in each chapter. In the EPUB they're linked both ways, and most readers show them as pop-ups. In the PDF they're listed at the end of the chapter.

## Bibliography

Make a wiki entry of type **source** for each book, paper or website, with these properties:

| Property | Example |
|---|---|
| `author` | A. Keeper |
| `year` | 1888 |
| `title` | Notes on Clockwork Lights (the note's name is used if this is empty) |
| `publisher` | Varra Harbour Press |
| `url` | https://example.org/notes |

Link to the source from a chapter, such as `[[Notes on Clockwork Lights]]`, and it's added to a **Bibliography** at the end of the book, sorted by author. Sources that no chapter links to are left out.

To change this, set `bibliography` in `Book.md`:

- `bibliography: all` lists every source in the wiki.
- `bibliography: false` leaves the bibliography out.

## Parts

Give chapters a `part`, such as `part: "Part One: The Light"`. Each new part gets its own title page, and the contents nests chapters under their part. The Chapters tab groups them too.

## Front and back matter

Set `matter: front` on a dedication, foreword or preface, and `matter: back` on appendices, a glossary or acknowledgements. Front matter comes before the first part and back matter after the last chapter, whatever their order number.

## Figures

A picture with a description becomes a numbered figure:

```
![[coast-map.png|The northern point of Varra]]
```

This exports as *Figure 1. The northern point of Varra*. Pictures without a description stay unnumbered. Set `figures: false` in `Book.md` to turn numbering off, or `figures: true` to turn it on in a novel.
