# Contributing to commit-check

## Prerequisites
- Node.js 20+
- npm
- Tools as needed for tests and checks (prettier, eslint, black, ruff, pytest, mvn, pip-audit, sonar scanner).

## Setup
```bash
npm install
npm run build
```

## Development Workflow
- Implement changes in `src/` with TypeScript.
- Run `npm run build` before testing hooks.
- Use `npx commit-check install` in a test repo to validate hook behavior.

### Coding Standards
- Keep functions small and focused.
- Prefer pure functions where possible.
- Use existing utilities for config loading and command execution.
- Add JSDoc comments to new exported functions.

### Testing Changes
1. Link or use `npx` from this repo.
2. In a sample git repo:
   - Configure `.commit-policy.yml` (you can start from `.commit-policy.sample.yml`).
   - Run `npx commit-check install`.
   - Exercise:
     - Branch naming + commit message formats.
     - pre-commit checks (format/lint/secrets/hygiene).
     - pre-push checks (tests/SCA/Sonar as available).

### Submitting Changes
- Ensure TypeScript builds without errors.
- Keep commits following the required convention:
  - `ABC-123 feat(scope): short summary`
  - `ABC-123 fix: short summary`
- Include brief rationale in commit bodies for non-trivial changes.


