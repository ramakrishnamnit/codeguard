import { loadPolicy } from "../config/loader.js";
import { CheckFn } from "./types.js";
import { runCommand } from "../utils/exec.js";

/**
 * Run linters per detected stacks with policy severity mapping to errors/warnings.
 */
export const runLint: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  if (!policy.checks.lint.enabled) {
    return { name: "lint", success: true };
  }
  const warnings: string[] = [];
  const errors: string[] = [];

  // JavaScript
  if (ctx.stacks.includes("javascript")) {
    const tool = policy.stacks.javascript.lint.tool; // eslint
    const { code, stderr } = await runCommand(`${tool} . --max-warnings=0`, {
      cwd: ctx.cwd,
      timeoutMs: 10000
    });
    if (code !== 0) {
      (policy.checks.lint.severity === "error" ? errors : warnings).push(`${tool} failed`);
      if (stderr) warnings.push(stderr.trim());
    }
  }

  // Python
  if (ctx.stacks.includes("python")) {
    const tool = policy.stacks.python.lint.tool; // ruff
    const { code, stderr } = await runCommand(`${tool} .`, { cwd: ctx.cwd, timeoutMs: 10000 });
    if (code !== 0) {
      (policy.checks.lint.severity === "error" ? errors : warnings).push(`${tool} failed`);
      if (stderr) warnings.push(stderr.trim());
    }
  }

  // Java (placeholder)
  if (ctx.stacks.includes("java")) {
    // Optional quick checks; in real setup we'd invoke mvn spotbugs:check etc.
  }

  return { name: "lint", success: errors.length === 0, errors, warnings };
};

