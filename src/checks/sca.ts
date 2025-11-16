import { CheckFn } from "./types.js";
import { loadPolicy } from "../config/loader.js";
import { runCommand } from "../utils/exec.js";

/**
 * Run quick Software Composition Analysis (SCA) per stack.\n * Blocks pre-push on reported critical issues.\n */
export const runSCA: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  if (!policy.checks.sca_quick.enabled) return { name: "sca_quick", success: true };
  const warnings: string[] = [];
  const errors: string[] = [];

  // JavaScript
  if (ctx.stacks.includes("javascript")) {
    const { code, stderr } = await runCommand("npm audit --audit-level=critical --json", {
      cwd: ctx.cwd,
      timeoutMs: 10000
    });
    if (code !== 0) {
      errors.push("npm audit reported issues");
      if (stderr) warnings.push(stderr.trim());
    }
  }

  // Python
  if (ctx.stacks.includes("python")) {
    const { code, stderr } = await runCommand("pip-audit -q", {
      cwd: ctx.cwd,
      timeoutMs: 10000
    });
    if (code !== 0) {
      errors.push("pip-audit reported issues");
      if (stderr) warnings.push(stderr.trim());
    }
  }

  // Java (placeholder: OWASP dependency-check quick)
  if (ctx.stacks.includes("java")) {
    // In real setup, run: dependency-check.sh --format JSON --project . --scan .
  }

  return { name: "sca_quick", success: errors.length === 0, errors, warnings };
};


