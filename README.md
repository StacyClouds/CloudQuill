# Cloudquill

Plan and write books and talks in Obsidian, on your phone, tablet or computer: fiction, non-fiction, technical writing and presentations.

Cloudquill keeps everything as ordinary Markdown notes in your vault, so your book stays yours. It works on Windows, Mac, Linux, iPhone, iPad and Android.

- **Overview**: word count, progress to your target, chapter status and cover.
- **Chapters**: put them in order, give each a status, and see the word count.
- **Arc**: story beats grouped by act and linked to chapters.
- **Wiki**: people, places, events, technology, sources and any type you add, all linked to each other and to your chapters.
- **Linking**: type `@` to link an entry as you write, link words you have already written, and find mentions you missed. See [Linking](docs/linking.md).
- **Series**: books in a series share one wiki, and each entry shows where it appears across every book.
- **Notes and artwork**: research notes, images and a cover.
- **Export**: EPUB and PDF, made on the device itself, so it works on a phone too.
- **Technical writing**: highlighted code in two dozen languages, tables and numbered headings.
- **Diagrams and maths**: Mermaid diagrams and LaTeX formulas, in every export.
- **Non-fiction**: footnotes, a bibliography from your sources, parts, front and back matter and numbered figures.
- **Talks**: slides with images and speaker notes in timed sections, exported to PowerPoint or a self-contained HTML presentation.

Documentation: see the [docs](docs/index.md).

## Getting started

1. Install Cloudquill and turn it on in **Settings → Community plugins**.
2. Tap the book icon in the ribbon, or run **Cloudquill: Open** from the command palette.
3. Choose **New book or talk** and pick the type. Give a book a series name if it belongs to a series.

## How a book is stored

```
My Series/                  only for a series
  Series.md
  Wiki/                     entries shared by every book in the series
  My Book/
    Book.md                 title, author, target, cover, premise and synopsis
    Chapters/
    Arc/
    Wiki/                   entries for this book only
    Notes/
    Artwork/
    Exports/                EPUB and PDF files land here
```

Link anything to anything with `[[Name]]`, in the text or in a note's properties. Comments (`%% … %%`) and callouts (`> [!note]`) are treated as notes to yourself and left out of exports. A chapter with status `cut` is left out too.

## Working with others

Cloudquill has no server. Share the vault with any sync service, such as Obsidian Sync shared vaults, iCloud, Dropbox, OneDrive, Syncthing or Git.

## Privacy

Cloudquill makes no network requests and collects nothing.

## Development

```
npm ci
npm run build          # main.js
npm test               # typecheck, build and browser tests (set CHROME to a Chrome path if needed)
python3 -m pip install epubcheck && python3 scripts/check-epub.py
```

The browser tests drive the plugin against a small stand-in for Obsidian's API in `tests/obsidian-mock.js`. Types are checked against the real `obsidian` package. `tests/vault` holds the test books, which you can also copy into a vault to try by hand.

### Releasing

Run the **Release** workflow from the Actions tab and choose `patch`, `minor` or `major`, or give an exact version. It bumps the version in `manifest.json`, `package.json` and `versions.json`, runs the tests, commits, tags the release with the bare version number (as Obsidian requires) and publishes `main.js`, `manifest.json` and `styles.css`.

To bump locally without releasing: `npm run version:bump -- minor`.

## Licence

MIT © Stacy Cashmore · [stacy-clouds.net](https://stacy-clouds.net)
