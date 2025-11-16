import fs from "fs-extra";
import path from "path";
import { CheckFn } from "./types.js";
import { loadPolicy } from "../config/loader.js";
import { runCommand } from "../utils/exec.js";

/**
 * Enforce a code coverage gate via a project-provided command.
 * The command itself is responsible for failing (non‑zero exit) when coverage
 * is below the configured threshold.
 */
export const runCoverage: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  const cfg = policy.checks.unit_tests.coverage;

  if (!cfg.enabled) {
    return { name: "coverage", success: true };
  }

  const resolvedCommand = resolveCoverageCommand(cfg.command, ctx.cwd, ctx.stacks);
  if (!resolvedCommand) {
    return {
      name: "coverage",
      success: false,
      errors: [
        "Coverage command not configured and no default could be inferred from the tech stack. " +
          "Please set checks.unit_tests.coverage.command in your commit policy."
      ]
    };
  }

  const { code, stderr } = await runCommand(resolvedCommand, {
    cwd: ctx.cwd,
    timeoutMs: policy.checks.unit_tests.timeout_seconds * 1000
  });

  if (code !== 0) {
    const msg = `Coverage check failed (expected >= ${cfg.min_percent}%).`;
    return {
      name: "coverage",
      success: false,
      errors: [msg],
      warnings: stderr ? [stderr] : []
    };
  }

  return { name: "coverage", success: true };
};

function resolveCoverageCommand(
  configured: string,
  cwd: string,
  stacks: string[]
): string | undefined {
  const trimmed = configured?.trim();
  if (trimmed) {
    return trimmed;
  }

  // JavaScript / TypeScript defaults
  if (stacks.includes("javascript")) {
    // Jest-style default; projects can override as needed
    return "npm test --silent -- --coverage --watch=false";
  }

  // Python defaults (pytest + coverage.py)
  if (stacks.includes("python")) {
    return "pytest --maxfail=1 --disable-warnings --cov=. --cov-fail-under=80";
  }

  // Java defaults (Jacoco via Maven/Gradle, inferred from build files)
  if (stacks.includes("java")) {
    const hasPom = fs.existsSync(path.join(cwd, "pom.xml"));
    const hasGradle = fs.existsSync(path.join(cwd, "build.gradle"));
    const hasGradleKts = fs.existsSync(path.join(cwd, "build.gradle.kts"));

    if (hasPom) {
      return "mvn -q test jacoco:report jacoco:check";
    }
    if (hasGradle || hasGradleKts) {
      return "./gradlew test jacocoTestReport jacocoTestCoverageVerification";
    }
  }

  // No suitable default inferred
  return undefined;
}




