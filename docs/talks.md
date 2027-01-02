---
layout: page
title: Talks
permalink: /talks/
---

A talk is a project with slides instead of chapters. Choose **New book or talk**, set **Type** to **Talk**, and give it a name.

## Slides

Each slide is one note in the `Slides` folder:

```
---
order: 3
section: The machine
layout: image-left
image: "[[lighthouse.jpg]]"
minutes: 4
---
# The engine as a clock

- The lens turns every eight seconds
- The spring must be wound by hand
  - miss it, and the light stands still

## Notes
Point at the shipping lane on the map.
```

- The first `# Heading` is the slide's title.
- Everything after it, up to `## Notes`, goes on the slide: text, **bold**, *italic*, bullets, numbered lists, quotes and code.
- Everything under `## Notes` (or `## Speaker notes`) becomes the speaker notes.
- `image` picks a picture from your vault. Without it, the first picture in the slide's text is used.
- Comments (`%% … %%`) and callouts are left out, so you can leave notes to yourself.
- `hidden: true` leaves a slide out of the export.

## Layouts

| Layout | What it does |
|---|---|
| `title` | Big title and subtitle, with the image behind them. The first slide uses this unless you choose another. |
| `section` | A coloured divider with a big heading. |
| `text` | Title and text. Used when a slide has no image. |
| `image` | The image fills the slide, with the title as a caption. |
| `image-left` | Image on the left, title and text on the right. |
| `image-right` | Image on the right, title and text on the left. Used when a slide has an image and no layout is set. |

## Sections and timing

Slides are grouped by `section` in the **Slides** tab. Give each slide its `minutes`, and the overview adds them up against the slot length you set as `target` in `Talk.md`.

## Export

On the **Overview**:

- **Export PowerPoint** makes a `.pptx` file with your titles, text, images and speaker notes. Keynote, Google Slides and LibreOffice open it too.
- **Export HTML slides** makes one `.html` file you can present from any browser, even offline. Use the arrow keys or swipe to move, **N** to show your notes and **F** for full screen. Printing it gives one slide per page.

Both files are saved in the talk's `Exports` folder.
