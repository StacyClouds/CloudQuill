## 1. Documentation site

- [x] 1.1 Add `tests/repo.check.mjs` asserting `docs/_config.yml` sets no `baseurl`, add it to `npm test`, see it fail
- [x] 1.2 Delete the `baseurl` line and see it pass

## 2. Dependencies

- [x] 2.1 Assert the locked `image-size` and `katex` versions in `tests/repo.check.mjs`, see it fail
- [x] 2.2 Add `overrides` to `package.json`, run `npm install`, see it pass

## 3. Workflows

- [x] 3.1 Assert the action versions in `tests/repo.check.mjs`, see it fail
- [x] 3.2 Read the release notes for the three actions, then update both workflows and see it pass

## 4. Verify

- [x] 4.1 `npm test`, `scripts/check-epub.py` and `npm audit` are clean
- [ ] 4.2 After the push, the test workflow run on GitHub has no warnings
