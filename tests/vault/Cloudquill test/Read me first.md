# Cloudquill test books

This folder has three books for testing:

- **Tides of Varra**, a series of two books that share one wiki:
  - *The Lighthouse Keeper* (book 1)
  - *The Drowned Bell* (book 2)
- **The Winter Orchard**, a standalone book with its own wiki.
- **Non-fiction/The Keeper's Handbook**, a non-fiction book with footnotes, parts, front and back matter, a figure and a bibliography.
- **Technical/Building a Clockwork Light**, a technical book with code in several languages, tables and numbered headings.
- **Talks/Keeping the light**, a 20-minute talk with six slides in three sections.

## Things to try
1. Open Cloudquill from the book icon in the ribbon. Switch between the three books with the picker at the top.
2. **Overview:** word counts, progress, status, cover.
3. **Chapters:** reorder with the arrows, change a status, add a chapter.
4. **Wiki** in *The Lighthouse Keeper*: entries marked *series* are shared with *The Drowned Bell*. Harbour master Pell is in this book only.
5. Tap the link button on **Mira Vos** to see every chapter, in both books, that mentions her.
6. Open *The Winter Orchard*'s wiki: none of the Varra entries show up there.
7. **Export EPUB** and **Export PDF** for each book. Files appear in each book's Exports folder.
   - *The Lighthouse Keeper* has a picture in chapter 2, a scene break, a comment and a callout. The comment and callout should not appear in the export.
   - In *The Winter Orchard*, the chapter "Cut scene" has status **cut**, so it should be left out.

8. Open **Keeping the light**: the Slides tab groups slides by section with their minutes. Export **PowerPoint** and **HTML slides**.
   - In the PowerPoint, check the speaker notes under each slide. The comment on the first slide's notes should not appear.
   - Open the HTML file in a browser: arrow keys move, N shows notes, F goes full screen.
9. Open **The Keeper's Handbook**: the Chapters tab groups chapters under Front matter, the two parts and Back matter. Export the EPUB and PDF and check:
   - the dedication and preface come before Part One, and the glossary comes last
   - each part has its own title page, and the contents nests chapters under it
   - footnotes are numbered in each chapter, and in the EPUB tapping one shows the note
   - the map is captioned *Figure 1*
   - the bibliography lists two sources, but not "Unused source", which no chapter links to
10. Open **Building a Clockwork Light** and export both formats. Check that:
    - the code is coloured, keeps its indentation and uses a fixed-width font
    - the tables keep their column alignment (the weights are right-aligned)
    - chapters are numbered 1 to 3 and headings 1.1, 1.1.1 and so on, but the appendix isn't
11. In **Keeping the light**, the fourth slide has a table. Check it in PowerPoint and in the HTML slides.
12. In **Building a Clockwork Light**, chapter 3 has two diagrams and some maths. Check that:
    - the first diagram is captioned *Figure 1. The winding cycle* and both are drawn, not shown as code
    - the formulas look like maths in the EPUB and PDF, and "$5 and $10" is left as text
    - the last code block still shows `==not a highlight==`, `%%not a comment%%` and `[[not a link]]`
13. In **Keeping the light**, slides 7 and 8 have a formula and a diagram. Check them in PowerPoint and in the HTML slides.
14. On your phone, run **Cloudquill: Check maths and diagrams on this device** from the command palette, and tell me what it says.

## Linking
15. In *The Lighthouse Keeper*, open any chapter, type `@` at the start of a word and pick an entry. Try an alias, such as `@the isl`, and **Create new wiki entry** at the bottom of the list.
16. Select a few words, then run **Cloudquill: Link selection to wiki entry** (also in the right-click or long-press menu). The words stay as you wrote them.
17. In the **Wiki** tab, tap the magnifying glass on **Varra**. It lists the places that mention it without a link, including "the island". Tick some and choose **Link selected**, then try **Link all in this book**.
18. Open Varra's backlinks or the graph: every place you linked shows up.

Delete this whole folder when you're done.
