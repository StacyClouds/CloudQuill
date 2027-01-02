# ci-workflows Specification

## Purpose
The test and release workflows run on GitHub without action version warnings.

## Requirements

### Requirement: Current action versions
Every use of `actions/checkout`, `actions/setup-node` and `actions/setup-python` SHALL be version 7 or later.

#### Scenario: Test workflow on push
- **WHEN** a commit is pushed to `main`
- **THEN** the run passes with no warning about outdated action versions
