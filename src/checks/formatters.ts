import { loadPolicy } from "../config/loader.js";
import { CheckFn } from "./types.js";
import { runCommand } from "../utils/exec.js";

/**
 * Run code formatters per detected stacks.
 * When auto-fix is enabled, format in-place and block commit to re-stage if necessary.
 */
export const runFormatters: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  if (!policy.checks.formatters.enabled) {
    return { name: "formatters", success: true };
  }
  const auto = policy.checks.formatters.auto_fix;
  const warnings: string[] = [];
  const errors: string[] = [];

  // JavaScript
  if (ctx.stacks.includes("javascript")) {
    const tool = policy.stacks.javascript.format.tool; // prettier
    const cmd = auto ? `${tool} --write .` : `${tool} --check .`;
    const { code, stderr } = await runCommand(cmd, { cwd: ctx.cwd, timeoutMs: 10000 });
    if (code !== 0) {
      if (auto) {
        errors.push(`Formatter (${tool}) made changes or failed. Re-stage and commit again.`);
      } else {
        errors.push(`Formatter (${tool}) check failed.`);
      }
      if (stderr) warnings.push(stderr.trim());
    }
  }

  // Python
  if (ctx.stacks.includes("python")) {
    const tool = policy.stacks.python.format.tool; // black
    const cmd = auto ? `${tool} .` : `${tool} --check .`;
    const { code, stderr } = await runCommand(cmd, { cwd: ctx.cwd, timeoutMs: 10000 });
    if (code !== 0) {
      if (auto) {
        errors.push(`Formatter (${tool}) made changes or failed. Re-stage and commit again.`);
      } else {
        errors.push(`Formatter (${tool}) check failed.`);
      }
      if (stderr) warnings.push(stderr.trim());
    }
  }

  // Java (best-effort placeholder; requires tooling in PATH)
  if (ctx.stacks.includes("java")) {
    const tool = policy.stacks.java.format.tool; // google-java-format
    const cmd = auto ? `${tool} -r $(git ls-files '*.java')` : `${tool} --dry-run $(git ls-files '*.java')`;
    const { code, stderr } = await runCommand(cmd, { cwd: ctx.cwd, timeoutMs: 15000 });
    if (code !== 0) {
      errors.push(`Formatter (${tool}) failed or not installed.`);
      if (stderr) warnings.push(stderr.trim());
    }
  }

  return { name: "formatters", success: errors.length === 0, errors, warnings };
};

