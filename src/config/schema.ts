export type Severity = "off" | "warn" | "error";

export interface JiraConfig {
  enabled: boolean;
  require_at_start: boolean;
  typed_branch_prefixes: string[];
  typed_branch_requires_jira: boolean;
  untyped_branch_requires_leading_jira: boolean;
  branch_patterns: {
    typed: string;
    untyped: string;
  };
  commit_pattern: string;
  auto_insert_from_branch: "prompt" | "auto" | "never";
  allowed_projects?: string[];
  require_in_merge_commits?: boolean;
}

export interface HooksConfig {
  prepare_commit_msg: boolean;
  commit_msg: boolean;
  pre_commit: boolean;
  pre_push: boolean;
}

export interface ChecksConfig {
  formatters: {
    enabled: boolean;
    auto_fix: boolean;
    per_stack: Record<string, unknown>;
  };
  lint: {
    enabled: boolean;
    severity: Severity;
    per_stack: Record<string, unknown>;
  };
  /**
   * API standards validation (e.g. OpenAPI linting).
   * Typically runs a project-provided command that encodes your org's API rules.
   */
  api_standards: {
    enabled: boolean;
    /**
     * Shell command to execute for API standards validation.
     * It should exit with code 0 on success and non‑zero when standards are violated.
     */
    command: string;
  };
  secret_scan: {
    enabled: boolean;
    patterns: string[];
    severity: Severity;
  };
  sast_quick: {
    enabled: boolean;
    timeout_seconds: number;
  };
  sca_quick: {
    enabled: boolean;
    block_on_severity: string[];
  };
  sonar: {
    enabled: boolean;
    path_to_scanner: string;
    timeout_seconds: number;
    quality_gate_level: string;
  };
  unit_tests: {
    enabled: boolean;
    strategy: "changed_files" | "affected_modules" | "full";
    timeout_seconds: number;
    /**
     * Optional coverage gate executed as a separate command.
     * This is intentionally tool-agnostic: projects should configure the command to
     * fail (non‑zero exit) when coverage is below the desired threshold.
     */
    coverage: {
      enabled: boolean;
      /**
       * Documentation hint for teams; the enforcement itself is delegated to the
       * coverage_command below.
       */
      min_percent: number;
      /**
       * Shell command that enforces the coverage threshold (e.g. `npm test -- --coverage`).
       * Must exit 0 when coverage is acceptable, non‑zero otherwise.
       */
      command: string;
    };
  };
}

export interface RepoHygieneConfig {
  enabled: boolean;
  required_files: {
    README: {
      path: string;
      required: boolean;
      min_length_chars: number;
      must_contain: string[];
    };
    gitignore: {
      path: string;
      required: boolean;
    };
    license: {
      path: string;
      required: boolean;
    };
    contributing: {
      path: string;
      required: boolean;
    };
  };
  structure_rules: {
    src_folders: { required_any: string[] };
    test_folders: { required_any: string[]; min_test_files: number };
  };
  metadata_checks: {
    node: { enabled: boolean; must_have: string[] };
    java: { enabled: boolean; must_have: string[] };
    python: { enabled: boolean; must_have: string[] };
  };
  forbidden_files: {
    enabled: boolean;
    patterns: string[];
    severity: Severity;
  };
  auto_templates: {
    enabled: boolean;
    create_on_missing: {
      README: boolean;
      gitignore: boolean;
      CONTRIBUTING: boolean;
    };
    templates_path: string;
  };
}

export interface StacksConfig {
  java: {
    detect: string[];
    format: { tool: string; auto_fix: boolean };
    lint: { spotbugs: string; checkstyle: string };
    fail_on_patterns: string[];
  };
  javascript: {
    detect: string[];
    format: { tool: string; auto_fix: boolean };
    lint: { tool: string };
    forbidden_patterns: string[];
  };
  python: {
    detect: string[];
    format: { tool: string; auto_fix: boolean };
    lint: { tool: string };
    gaiproject: {
      warn_on_large_prompts: boolean;
      warn_on_model_files: boolean;
    };
  };
}

export interface AuditConfig {
  enabled: boolean;
  path: string;
  require_bypass_reason: boolean;
}

export interface DevOptionsConfig {
  interactive: boolean;
  auto_amend_on_fix: boolean;
}

export interface RootConfig {
  version: "1.0";
  enabled: boolean;
  enforcement_profile: "developer" | "strict" | "lenient";
  jira: JiraConfig;
  hooks: HooksConfig;
  checks: ChecksConfig;
  repo_hygiene: RepoHygieneConfig;
  stacks: StacksConfig;
  audit: AuditConfig;
  dev_options: DevOptionsConfig;
}

export interface LoadedConfig {
  policy: RootConfig;
  sources: string[];
}

export const defaultConfig: RootConfig = {
  version: "1.0",
  enabled: true,
  enforcement_profile: "developer",
  jira: {
    enabled: true,
    require_at_start: true,
    typed_branch_prefixes: ["feature", "bugfix", "hotfix", "chore", "release"],
    typed_branch_requires_jira: true,
    untyped_branch_requires_leading_jira: true,
    branch_patterns: {
      typed: "^(feature|bugfix|hotfix|chore|release)/(?=.*[A-Z]{2,}-\\d+).+$",
      untyped: "^([A-Z]{2,}-\\d+)[-/].+$"
    },
    commit_pattern:
      "^([A-Z]{2,}-\\d+)\\s+(feat|fix|docs|style|refactor|perf|test|chore|ci)(\\([^)]+\\))?:\\s+[^\\s].*$",
    auto_insert_from_branch: "auto",
    allowed_projects: [],
    require_in_merge_commits: true
  },
  hooks: {
    prepare_commit_msg: true,
    commit_msg: true,
    pre_commit: true,
    pre_push: true
  },
  checks: {
    formatters: { enabled: true, auto_fix: true, per_stack: {} },
    lint: { enabled: true, severity: "warn", per_stack: {} },
    api_standards: {
      enabled: false,
      // When enabled and command is empty, we auto-pick a default for some stacks
      // (e.g. JS/TS with an openapi.yaml file). Repos can always override this.
      command: ""
    },
    secret_scan: {
      enabled: true,
      patterns: [".env", "*.pem", "*.key", "credentials.json"],
      severity: "error"
    },
    sast_quick: { enabled: true, timeout_seconds: 10 },
    sca_quick: { enabled: true, block_on_severity: ["CRITICAL"] },
    sonar: {
      enabled: false,
      path_to_scanner: "",
      timeout_seconds: 120,
      quality_gate_level: "ERROR"
    },
    unit_tests: {
      enabled: true,
      strategy: "changed_files",
      timeout_seconds: 300,
      coverage: {
        enabled: true,
        min_percent: 80,
        // When empty, we auto-pick a default per stack (JS/Java/Python) using
        // reasonable coverage commands. Repos can override this per-policy.
        command: ""
      }
    }
  },
  repo_hygiene: {
    enabled: true,
    required_files: {
      README: {
        path: "README.md",
        required: true,
        min_length_chars: 50,
        must_contain: ["Installation", "Usage", "Tests"]
      },
      gitignore: { path: ".gitignore", required: true },
      license: { path: "LICENSE", required: false },
      contributing: { path: "CONTRIBUTING.md", required: false }
    },
    structure_rules: {
      src_folders: { required_any: ["src", "app", "lib"] },
      test_folders: { required_any: ["tests", "__tests__", "src/test"], min_test_files: 1 }
    },
    metadata_checks: {
      node: { enabled: true, must_have: ["name", "version", "license", "scripts.test"] },
      java: { enabled: true, must_have: ["artifactId", "version", "name"] },
      python: { enabled: true, must_have: ["tool.poetry.name", "tool.poetry.version"] }
    },
    forbidden_files: {
      enabled: true,
      patterns: [".env", "*.pem", "*.key", "credentials.json", "node_modules/"],
      severity: "error"
    },
    auto_templates: {
      enabled: true,
      create_on_missing: { README: true, gitignore: true, CONTRIBUTING: false },
      templates_path: "~/.commit-policy-templates/"
    }
  },
  stacks: {
    java: {
      detect: ["pom.xml", "build.gradle"],
      format: { tool: "google-java-format", auto_fix: true },
      lint: { spotbugs: "quick", checkstyle: "enabled" },
      fail_on_patterns: ["System.out.println"]
    },
    javascript: {
      detect: ["package.json"],
      format: { tool: "prettier", auto_fix: true },
      lint: { tool: "eslint" },
      forbidden_patterns: ["console.log"]
    },
    python: {
      detect: ["pyproject.toml", "requirements.txt"],
      format: { tool: "black", auto_fix: true },
      lint: { tool: "ruff" },
      gaiproject: { warn_on_large_prompts: true, warn_on_model_files: true }
    }
  },
  audit: { enabled: true, path: "~/.local-commit-audit/", require_bypass_reason: true },
  dev_options: { interactive: true, auto_amend_on_fix: false }
};

