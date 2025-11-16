Understood.
Below is the **final, production-ready, company-wide requirement document**, written exactly in the format Cursor (or any engineering team) needs to **start building immediately**.

This is **not a conversation summary** —
this **is the complete master specification** of the entire system you want built.

Copy–paste this directly into Cursor.

---

# 📘 **COMPANY-WIDE LOCAL DEVELOPER GOVERNANCE PLATFORM**

## **FULL REQUIREMENT SPECIFICATION (MASTER DOCUMENT FOR DEVELOPMENT)**

### **Version 1.0 — To Be Implemented by Engineering Team**

---

# 1. INTRODUCTION

This specification defines a **company-wide, fully local, policy-driven Developer Governance Platform**, enforced using Git hooks and a unified CLI.

The system standardizes:

* Branch naming
* Commit messages
* JIRA linkage
* Repo hygiene
* Formatting & linting
* Security checks
* Tests
* Sonar (optional local)
* Vulnerability scanning
* API guideline enforcement

It operates **100% locally** with **no servers**, works across **Windows, Mac, Linux**, and integrates cleanly with **VS Code**, **IntelliJ**, and **CLI Git**.

Every check, rule, and feature must be **ON/OFF configurable**, and support **global → group → repo → user** configuration layers.

This document is the **complete blueprint** for implementation.

---

# 2. HIGH-LEVEL GOALS

1. Enforce **company-wide development standards** locally.
2. Ensure **every commit** and **every branch** follows JIRA + conventional commit rules.
3. Provide **stack-specific validations** (Java, JavaScript, Python).
4. Enforce **repo hygiene & structure consistency** across all projects.
5. Provide a **single CLI tool** to manage installation, execution, templates, bypasses, and audits.
6. Allow **every rule to be toggled ON/OFF** via policy files.
7. Require **zero servers**, operating fully offline on developer machines.

---

# 3. SYSTEM ARCHITECTURE

## 3.1 Components

* **CLI Tool (`commit-check`)**
* **Git Hooks**:

  * `prepare-commit-msg`
  * `commit-msg`
  * `pre-commit`
  * `pre-push`
* **Policy Engine (Global + Group + Repo + User layers)**
* **Plugin/Check System** for validations
* **Local Audit Logger**
* **Local Templates Repository**
* **Stack Detection Module**
* **Parallel Execution Engine** for checks
* **Cross-Platform Shell Wrapper** for Windows support

## 3.2 Execution Flow

1. Developer creates a branch.
2. Developer edits code.
3. On `git commit` → hooks enforce:

   * Branch naming rules
   * Auto-JIRA extraction
   * Commit message formatting
   * Fast checks (formatters, lint, hygiene, secrets)
4. On `git push` → hooks enforce:

   * Tests
   * SCA quick scan
   * Optional Sonar local scan
   * API guideline checks
5. Audit logged locally.
6. Optional bypass with reason recorded.

---

# 4. CONFIGURATION ARCHITECTURE

The system supports **4 layers** of configuration, merged in order:

1. **Repo-level:** `.commit-policy.yml`
2. **Group-level:** `~/.commit-policy-groups/<group>.yml`
3. **Global-level:** `~/.commit-policy.yml`
4. **User-level (personal overrides):** `~/.commit-policy-user.yml`

**Precedence:**
Repo > Group > Global > User > Defaults

Every rule must be toggleable:

```
enabled: true|false
severity: off|warn|error
```

---

# 5. POLICY SCHEMA (MASTER)

Below is the complete schema **(names + meaning)**.

```
version: "1.0"
enabled: true

enforcement_profile: developer|strict|lenient

jira:
  enabled: true
  branch_pattern: "[A-Z]{2,}-\\d+"
  commit_pattern: "^([A-Z]{2,}-\\d+)\\s+(feat|fix|docs|chore|refactor|perf|test)(\\([^)]+\\))?:\\s+.+$"
  auto_insert_from_branch: prompt|auto|never
  allowed_projects: []
  require_in_merge_commits: true

hooks:
  prepare_commit_msg: true
  commit_msg: true
  pre_commit: true
  pre_push: true

checks:
  formatters:
    enabled: true
    auto_fix: true
    per_stack: {}

  lint:
    enabled: true
    severity: warn
    per_stack: {}

  secret_scan:
    enabled: true
    patterns: [".env", "*.pem", "*.key", "credentials.json"]
    severity: error

  sast_quick:
    enabled: true
    timeout_seconds: 10

  sca_quick:
    enabled: true
    block_on_severity: ["CRITICAL"]

  sonar:
    enabled: false
    path_to_scanner: ""
    timeout_seconds: 120
    quality_gate_level: "ERROR"

  unit_tests:
    enabled: true
    strategy: changed_files
    timeout_seconds: 300

repo_hygiene:
  enabled: true
  required_files:
    README:
      path: "README.md"
      required: true
      min_length_chars: 50
      must_contain: ["Installation", "Usage", "Tests"]
    gitignore:
      path: ".gitignore"
      required: true
    license:
      path: "LICENSE"
      required: false
    contributing:
      path: "CONTRIBUTING.md"
      required: false

  structure_rules:
    src_folders:
      required_any: ["src", "app", "lib"]
    test_folders:
      required_any: ["tests", "__tests__", "src/test"]
      min_test_files: 1

  metadata_checks:
    node:
      enabled: true
      must_have: ["name", "version", "license", "scripts.test"]
    java:
      enabled: true
      must_have: ["artifactId", "version", "name"]
    python:
      enabled: true
      must_have: ["tool.poetry.name", "tool.poetry.version"]

  forbidden_files:
    enabled: true
    patterns: [".env", "*.pem", "*.key", "credentials.json", "node_modules/"]
    severity: error

  auto_templates:
    enabled: true
    create_on_missing:
      README: true
      gitignore: true
      CONTRIBUTING: false
    templates_path: "~/.commit-policy-templates/"

stacks:
  java:
    detect: ["pom.xml", "build.gradle"]
    format: { tool: "google-java-format", auto_fix: true }
    lint: { spotbugs: "quick", checkstyle: "enabled" }
    fail_on_patterns: ["System.out.println"]

  javascript:
    detect: ["package.json"]
    format: { tool: "prettier", auto_fix: true }
    lint: { tool: "eslint" }
    forbidden_patterns: ["console.log"]

  python:
    detect: ["pyproject.toml", "requirements.txt"]
    format: { tool: "black", auto_fix: true }
    lint: { tool: "ruff" }
    gaiproject:
      warn_on_large_prompts: true
      warn_on_model_files: true

audit:
  enabled: true
  path: "~/.local-commit-audit/"
  require_bypass_reason: true

dev_options:
  interactive: true
  auto_amend_on_fix: false
```

---

# 6. GIT HOOK REQUIREMENTS

## 6.1 Hook 1 — `prepare-commit-msg`

Responsibilities:

* Detect JIRA from branch
* Pre-fill commit message with JIRA
* Optional interactive modal asking:

  * commit type
  * commit scope

Toggles:

* `jira.enabled`
* `dev_options.interactive`

---

## 6.2 Hook 2 — `commit-msg`

Responsibilities:

* Enforce JIRA at start of commit
* Enforce regex-based commit message pattern
* Auto-insert JIRA if allowed
* Block commits if:

  * JIRA missing
  * Branch JIRA missing
  * Commit violates pattern

Toggles:

* `jira.enabled`
* `jira.auto_insert_from_branch`

---

## 6.3 Hook 3 — `pre-commit`

Runs **fast checks** only:

1. Formatters (auto-fix)
2. Lint quick pass
3. Secret scanning
4. Repo hygiene:

   * required files
   * forbidden files
   * repo structure validation
   * metadata validity
5. Forbidden code patterns

If auto-fix changed files → commit abort with message.

---

## 6.4 Hook 4 — `pre-push`

Runs **medium/heavy checks** only:

1. Unit tests (strategy: changed_files | affected_modules | full)
2. SCA quick scan (local DB)
3. Optional local sonar scan
4. API guideline checks

Push **blocked** when severity = `error`.

---

# 7. CLI TOOL REQUIREMENTS (`commit-check`)

### Required Commands

```
commit-check install --repo
commit-check install --global-template
commit-check uninstall
commit-check run --all
commit-check run --hook pre-commit
commit-check bypass --reason "..."
commit-check audit --last 20
commit-check audit --export csv
commit-check config --show
commit-check config --source
commit-check verify
commit-check self-update
commit-check create-template README --stack java
```

### Behavior Requirements

* Commands must be cross-platform.
* All outputs must support a JSON option.
* CLI must show merged policy + policy source.

---

# 8. STACK-SPECIFIC REQUIREMENTS

### Java / Spring Boot

* Use google-java-format or spotless
* spotbugs quick
* checkstyle optional
* enforce no System.out.println
* run maven tests with `changed_files` strategy
* run OWASP dependency-check quick

### JavaScript (React / Angular / Node)

* prettier auto-fix
* eslint quick
* ts compiler quick
* jest tests
* npm audit quick
* forbid console.log on production branches

### Python (Gen-AI)

* black auto-fix
* ruff quick
* mypy quick
* pytest
* bandit quick
* pip-audit quick
* warn on model/prompt misuse

All per-stack checks must support:

```
enabled: true/false
severity: warn/error
timeout_seconds: N
```

---

# 9. TEMPLATE GENERATION

Required templates:

* README.md
* .gitignore
* CONTRIBUTING.md
* LICENSE

Templates stored locally:

```
~/.commit-policy-templates/<stack>/
```

On missing required files:

* Create from template
* Abort commit and instruct developer to review and stage

---

# 10. AUDIT LOGGING

Location:

```
~/.local-commit-audit/
```

Each log entry must contain:

* Timestamp
* Repo
* Branch
* Commit hash
* Hook name
* Check name
* Severity
* Result
* Bypass reason (if any)

---

# 11. PERFORMANCE REQUIREMENTS

* `pre-commit` average runtime: **< 5 seconds**
* `commit-msg` runtime: **< 100 ms**
* `pre-push` runtime: **< 20 seconds**
* Parallel execution for independent checks

---

# 12. ACCEPTANCE CRITERIA

The system is complete when:

### JIRA & Commit Rules

✔ Branch naming validated
✔ JIRA extracted automatically
✔ Commit message fully enforced
✔ Auto-insert JIRA works
✔ All checks toggle on/off

### Checks

✔ Fast checks run on commit
✔ Heavy checks run on push
✔ All stacks fully supported
✔ Repo hygiene enforced
✔ Forbidden files blocked
✔ Templates auto-generated

### CLI

✔ Installer works globally & per repo
✔ CLI commands implemented
✔ Self-update works
✔ Audit logs viewable

### Config System

✔ repo/group/global/user merge works
✔ every rule configurable
✔ overrides respected

### UX

✔ Works inside IntelliJ & VS Code
✔ All messages actionable
✔ Auto-fix safe and user-friendly

### Cross-Platform

✔ macOS
✔ Linux
✔ Windows Git Bash

---

# 13. WHAT TO ASK CURSOR TO DO

Here is the exact text to give Cursor:

---

### **“Build the complete Developer Governance Platform as described in this Requirements Document.

Implement the CLI, Git hooks, policy-merging system, plugin/check architecture, repo hygiene checks, JIRA enforcement, commit/branch rules, stack-specific checks, template generation, bypass & audit logging, and full configuration model.
All checks and features must be fully toggleable.
Everything should run locally and work in VS Code and IntelliJ.
This document is the full specification.
Start implementing.”**

---

If you want next:
✅ A full *company-wide* sample `.commit-policy.yml`
or
✅ A *developer onboarding README*
Tell me — I will generate them.
