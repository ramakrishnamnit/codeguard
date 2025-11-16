import { CheckFn } from "./types.js";
import { loadPolicy } from "../config/loader.js";
import { runCommand } from "../utils/exec.js";

/**
 * Run unit tests according to detected stacks and policy timeout.
 * Blocks pre-push on failure.
 */
export const runUnitTests: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  if (!policy.checks.unit_tests.enabled) return { name: "unit_tests", success: true };

  // Strategy selection placeholder; run common commands
  const candidates: string[] = [];
  if (ctx.stacks.includes("javascript")) candidates.push("npm test --silent -- --watch=false");
  if (ctx.stacks.includes("python")) candidates.push("pytest -q");
  if (ctx.stacks.includes("java")) candidates.push("mvn -q -DskipITs test");

  for (const cmd of candidates) {
    const { code, stderr } = await runCommand(cmd, {
      cwd: ctx.cwd,
      timeoutMs: policy.checks.unit_tests.timeout_seconds * 1000
    });
    if (code !== 0) {
      return { name: "unit_tests", success: false, errors: [`Tests failed: ${cmd}`], warnings: [stderr] };
    }
  }
  return { name: "unit_tests", success: true };
};


