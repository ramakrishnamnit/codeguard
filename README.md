## Overview

`commit-check` is a **local developer governance CLI** that runs via Git hooks to enforce:
- **Commit discipline**: JIRA-prefixed conventional commits.
- **Fast safety checks** on commit: format, lint, secrets, repo hygiene.
- **Heavier gates** on push: tests, SCA, optional Sonar.

Everything runs **on the developer machine** (no server) and is **configurable by policy**.

---

## How to set up locally

### 1. Install dependencies
- **Requirements**:
  - Node.js 20+
  - Git
- In this project:
  - `npm install`
  - `npm run build`

### 2. Choose how you want hooks installed

You can run `commit-check` either **globally for all your repos** or **per specific repo**.

#### Option A: Global hooks (recommended)

Use a single global policy for all repos:

- Copy the sample policy once:
  - `cp .commit-policy.sample.yml ~/.commit-policy.yml`
- Install global hooks (from this project or anywhere):
  - `npx commit-check install --global`

This writes Git hook shims into a global directory and sets:

- `git config --global core.hooksPath ~/.commit-check-hooks`

Now **every Git repository** on your machine will run `commit-check` on commit/push, loading the merged policy (repo > group > global > user).

To turn this off:

- `npx commit-check uninstall --global`

This restores your previous `core.hooksPath` (if any) or unsets it.

#### Option B: Per-repo hooks

If you prefer to opt specific repos in (instead of all repos):

- In the repo where you want policies enforced:
  - Optional: copy or create a repo-specific policy:
    - `cp /path/to/codeguard/.commit-policy.sample.yml .commit-policy.yml`
  - Install hooks in that repo:
    - `npx commit-check install`

This writes Git hook shims in that repo’s `.git/hooks`:

- `prepare-commit-msg`
- `commit-msg`
- `pre-commit`
- `pre-push`

To remove repo-local hooks:

- `npx commit-check uninstall`

### 3. Try it
- Create a branch:
  - `feature/ABC-123-login-screen`
- Commit:
  - Your subject will be auto-prefilled with `ABC-123 `.
  - A valid example: `ABC-123 feat(auth): add login endpoint`
- Push:
  - Pre-push will run tests/SCA/Sonar as configured.

---

## Flow & design (at a glance)

### Hook → Orchestrator → Checks

```mermaid
flowchart TD
  Dev[Developer] -->|git commit / push| GitHooks
  GitHooks --> HC[Hook Shim (bash)]
  HC --> CLI[commit-check CLI]
  CLI --> ORCH[Orchestrator]
  ORCH --> CFG[Policy Loader]
  ORCH --> CHK[Checks]
  CHK --> AUD[(Audit Log)]
  CFG --> ORCH
```

- **Hook shim**: tiny bash script that calls `commit-check run --hook <name>`.
- **Orchestrator**:
  - Loads merged policy (repo > group > global > user).
  - Detects stack (Java/JS/Python).
  - Runs appropriate checks for the hook.
  - Writes structured entries to the audit log.

### What each hook does
- **prepare-commit-msg**:
  - Reads branch name.
  - Extracts JIRA based on your rules.
  - Prefills commit subject with `<JIRA> ` if missing.
- **commit-msg**:
  - Validates: `<JIRA> <type>(optional-scope): <summary>`.
  - Blocks commit if it doesn’t match.
- **pre-commit**:
  - Runs formatters, linters, secret scan, repo hygiene.
  - May auto-create README/.gitignore from templates and then block so you review & stage.
- **pre-push**:
  - Runs unit tests, SCA quick, optional Sonar scan.
  - Blocks push on failures.

### What happens on commit in different stacks

Regardless of language, Git always calls the same hook names (`prepare-commit-msg`, `commit-msg`, `pre-commit`, `pre-push`).  
`commit-check` looks at the **repo contents** and **policy** to decide what to actually run.

- **Java repo (e.g. has `pom.xml` or `build.gradle`)**:
  - Stack detection sees Java files and build files.
  - `pre-commit` typically runs:
    - Formatters (e.g. `google-java-format`) on staged files.
    - Static analysis / style (e.g. `checkstyle`, `spotbugs`) if enabled in policy.
    - Repo hygiene and secret scan.
  - `pre-push` can run:
    - `mvn test` / Gradle test tasks.
    - SCA tools (e.g. `mvn -Pdependency-check` or similar, per policy).
    - Optional Sonar scanner if configured.

- **Python repo (e.g. has `pyproject.toml` / `requirements.txt`)**:
  - Stack detection sees Python files and config.
  - `pre-commit` typically runs:
    - `black` / `ruff` on staged Python files.
    - Secret scan and repo hygiene.
  - `pre-push` can run:
    - `pytest` (or your configured test command).
    - SCA (e.g. `pip-audit`) if enabled.

- **JavaScript/TypeScript repo (e.g. has `package.json`)**:
  - Stack detection sees JS/TS files and `package.json`.
  - `pre-commit` typically runs:
    - `prettier` and `eslint` on staged files.
    - Secret scan, basic repo hygiene (e.g. required files).
  - `pre-push` can run:
    - `npm test` / `pnpm test` / `yarn test` depending on policy.
    - Optional SCA or other commands configured in `.commit-policy.yml`.

In all cases:

- The **same global hooks** fire for every repo (via `core.hooksPath`), but
- The **effective behavior** is driven by:
  - The detected stack (Java / Python / JavaScript).
  - The merged policy (repo `.commit-policy.yml` > group > `~/.commit-policy.yml` > `~/.commit-policy-user.yml`).

---

## Notes & tips

- **External tools**: For full functionality you’ll want tools like:
  - JavaScript: `prettier`, `eslint`, `npm`, test runner (e.g. `jest`).
  - Python: `black`, `ruff`, `pytest`, `pip-audit`.
  - Java: `mvn`, `google-java-format`, `spotbugs`/`checkstyle`.
  - Optional: Sonar scanner CLI.

- **Policy file**:
  - Start from `.commit-policy.sample.yml`.
  - You can override at:
    - Repo: `.commit-policy.yml`
    - Global: `~/.commit-policy.yml`
    - User: `~/.commit-policy-user.yml`

- **Useful commands**:
  - Show effective config: `npx commit-check config --show`
  - See where config comes from: `npx commit-check config --source`
  - Verify behavior & JIRA detection: `npx commit-check verify`
  - Inspect audit: `npx commit-check audit --last 20`

- **Debugging**:
  - If a hook fails, rerun the command it shows with `--hook` manually.
  - Check `~/.local-commit-audit/audit.jsonl` (or use `commit-check audit`) for details.


