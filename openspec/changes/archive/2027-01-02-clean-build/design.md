## Context

- `image-size` 1.2.1 comes from `pptxgenjs` 4.0.1 (latest). The `pptxgenjs` files in `dist/` do not reference it, so it is not part of `main.js`.
- `katex` 0.16 comes from `mermaid` 11.17.2, a development dependency. The plugin uses Obsidian's own Mermaid.

## Goals / Non-Goals

**Goals:** `npm audit` reports nothing; the site works on the project address and a custom domain; no action version warnings.

**Non-Goals:** release push and branch protection; MathJax bundle size.

## Decisions

- **Overrides for `image-size` (`^2.0.3`) and `katex` (`^0.18.2`).** `npm audit fix --force` would downgrade `pptxgenjs` to 4.0.0, and `mermaid` 13 is a major upgrade of what the tests draw with.
- **Delete `baseurl` rather than set `/CloudQuill`.** A fixed value breaks when the site moves to a custom domain.
- **The check reads files only.** `npm audit` needs the network and changes as advisories are published, so it is a manual verification step, not part of `npm test`.

## Risks / Trade-offs

- An override goes outside the range the parent package asks for → the PowerPoint and diagram tests cover both paths.
- Overrides can outlive their need → remove them when the parent packages move on.
- The patched versions ask for a newer Node (22.12 or later) → the workflows use Node 22.
