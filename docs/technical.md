---
layout: page
title: Technical
permalink: /technical/
---

These features work in every book and talk. Numbered headings are switched on by default for **Technical** projects.

## Code

Fence code with three backticks and the language's name:

````
```python
def tick(self, minutes: int) -> bool:
    self.left -= minutes / 60
    return self.left > 0
```
````

The code keeps its spacing, uses a fixed-width font and is coloured by language in EPUB, PDF, PowerPoint and HTML slides. Recognised languages: bash and shell, C, C++, C#, CSS, diff, Dockerfile, Go, Java, JavaScript, JSON, Kotlin, Markdown, PHP, PowerShell, Python, Ruby, Rust, SQL, Swift, TypeScript, HTML and XML, and YAML, with their usual short names such as `js`, `ts`, `py`, `cs` and `yml`. Other code is shown in plain text.

Inline code, written `` `like this` ``, uses the fixed-width font too.

The PDF's fixed-width font is Courier, which covers Western European characters.

## Tables

```
| Part       | Turns per minute | Weight (kg) |
|:-----------|:----------------:|------------:|
| Small lens | 7.5              | 120         |
```

Colons in the second line set each column's alignment: left, centre or right. Tables keep their alignment and header row in every export. In a PDF, a table of up to 15 rows stays on one page, and longer ones repeat the header on each page. On a slide, a table goes below the slide's text.

## Numbered headings

In a technical book, main chapters are numbered (*1. Modelling the clockwork*), and headings inside them follow on (*1.1 The spring*, *1.1.1 Winding it*), three levels deep. Front and back matter aren't numbered.

Set `numbering: false` in `Book.md` to turn this off, or `numbering: true` to turn it on in another kind of book.
