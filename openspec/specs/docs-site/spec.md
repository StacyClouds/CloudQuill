# docs-site Specification

## Purpose
The documentation site in `docs/` displays correctly wherever GitHub Pages serves it.

## Requirements

### Requirement: Site address is not hard coded
The site configuration SHALL NOT set `baseurl`.

#### Scenario: Served from a project address
- **WHEN** GitHub Pages serves the site under a repository path
- **THEN** styling and menu links resolve under that path
