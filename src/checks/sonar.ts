import { CheckFn } from "./types.js";
import { loadPolicy } from "../config/loader.js";
import { runCommand } from "../utils/exec.js";

/**
 * Run Sonar scanner locally if enabled and path configured.\n * Blocks pre-push on failure or failing quality gate.\n */
export const runSonar: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  const cfg = policy.checks.sonar;
  if (!cfg.enabled) return { name: "sonar", success: true };
  if (!cfg.path_to_scanner) {
    return { name: "sonar", success: false, errors: ["Sonar scanner path not configured"] };
  }
  const { code, stderr } = await runCommand(`${cfg.path_to_scanner} -Dsonar.qualitygate.wait=true`, {
    cwd: ctx.cwd,
    timeoutMs: cfg.timeout_seconds * 1000
  });
  if (code !== 0) {
    return { name: "sonar", success: false, errors: ["Sonar scan failed"], warnings: [stderr] };
  }
  return { name: "sonar", success: true };
};


