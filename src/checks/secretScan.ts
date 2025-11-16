import fs from "fs-extra";
import path from "path";
import fg from "fast-glob";
import { loadPolicy } from "../config/loader.js";
import { CheckFn } from "./types.js";

/**
 * Scan for secret-like files using glob patterns and block/warn per severity.
 */
export const runSecretScan: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  const cfg = policy.checks.secret_scan;
  if (!cfg.enabled) return { name: "secret_scan", success: true };

  const matches: string[] = [];
  const patterns = cfg.patterns;
  const files = await fg(["**/*"], {
    cwd: ctx.cwd,
    dot: true,
    ignore: ["**/.git/**", "**/node_modules/**"]
  });
  for (const patt of patterns) {
    const subset = await fg([patt], { cwd: ctx.cwd, dot: true, ignore: ["**/.git/**"] });
    for (const f of subset) {
      const full = path.join(ctx.cwd, f);
      if (await fs.pathExists(full)) matches.push(f);
    }
  }
  if (matches.length > 0 && cfg.severity === "error") {
    return { name: "secret_scan", success: false, errors: matches.map((m) => `Forbidden file: ${m}`) };
  }
  return { name: "secret_scan", success: true, warnings: matches.map((m) => `Suspicious file: ${m}`) };
};

