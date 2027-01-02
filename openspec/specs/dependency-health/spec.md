# dependency-health Specification

## Purpose
The locked dependency tree is free of versions with known security warnings.

## Requirements

### Requirement: Patched versions are locked
`package-lock.json` SHALL lock `image-size` at 2.0.3 or later and `katex` at 0.18.2 or later, in every place they appear.

#### Scenario: Clean install
- **WHEN** `npm ci` is followed by `npm audit`
- **THEN** no warnings are reported for `image-size` or `katex`
