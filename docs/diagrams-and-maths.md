---
layout: page
title: Diagrams and maths
permalink: /diagrams-and-maths/
---

These work in every book and talk, and look the same in Obsidian as in your exports.

## Diagrams

Write a [Mermaid](https://mermaid.js.org) diagram in a fenced block, just as Obsidian expects. Anything after `mermaid` on the first line becomes the diagram's caption:

````
```mermaid The winding cycle
flowchart LR
  A[Wind the spring] --> B[Lens turns]
  B --> C{Four hours?}
  C -->|yes| A
  C -->|no| B
```
````

Diagrams are drawn with Obsidian's own Mermaid when you export, and saved into the EPUB, PDF, PowerPoint and HTML slides as pictures on a white background, so they print well and read in a dark theme. A captioned diagram is numbered with the book's other figures.

If a diagram has a mistake in it, the export still finishes: the diagram is shown as its source code, and Cloudquill tells you how many diagrams it couldn't draw.

## Maths

Use the same `$` signs as Obsidian:

```
The lens turns at $\omega = \frac{2\pi}{T}$ radians per second.

$$
E_k = \frac{1}{2} I \omega^2
$$
```

- **EPUB and HTML slides:** formulas are written as MathML, which reading apps and browsers show as real maths and screen readers can read aloud.
- **PDF and PowerPoint:** formulas on their own line are drawn as sharp vector pictures. Formulas inside a sentence are written as plain text, such as *ω = (2π)/T*, so the line spacing stays even.

Prices are left alone: `$5 and $10` stays as text. Dollar signs inside code are never treated as maths.

## Checking your device

To check that diagrams and maths work on a phone or tablet, run **Cloudquill: Check maths and diagrams on this device** from the command palette.
