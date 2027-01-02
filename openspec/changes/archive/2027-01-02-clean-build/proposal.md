## Why

The build and tests pass, but the repository is not clean: the documentation site would lose its styling and menu links at its GitHub Pages project address, `npm audit` reports two high and two low warnings, and the workflows use old major versions of GitHub's actions.

## What Changes

- Remove the empty `baseurl` from `docs/_config.yml` so GitHub Pages fills it in.
- Use `overrides` in `package.json` to move `image-size` and `katex` to patched versions.
- Move `actions/checkout`, `actions/setup-node` and `actions/setup-python` to version 7 in both workflows.
- Add `tests/repo.check.mjs` to `npm test` to hold all three in place.

Out of scope: how the release workflow pushes to `main`, and plugin bugs found in hand testing.

## Capabilities

### New Capabilities
- `docs-site`: the documentation site works at any address it is served from.
- `dependency-health`: locked dependencies carry no known security warnings.
- `ci-workflows`: the workflows run on supported action versions.

### Modified Capabilities

None.

## Impact

`docs/_config.yml`, `package.json`, `package-lock.json`, `.github/workflows/`, `tests/repo.check.mjs`. No change to `src/` or to the released plugin.
