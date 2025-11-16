import fs from "fs-extra";
import path from "path";
import { CheckFn } from "./types.js";
import { loadPolicy } from "../config/loader.js";
import { runCommand } from "../utils/exec.js";

/**
 * Run API standards validation as defined by the project.
 * This is intentionally generic: teams configure the command to encode their
 * REST/OpenAPI rules and conventions.
 */
export const runApiStandards: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  const cfg = policy.checks.api_standards;
  if (!cfg.enabled) {
    return { name: "api_standards", success: true };
  }

  const resolvedCommand = resolveApiCommand(cfg.command, ctx.cwd, ctx.stacks);
  if (!resolvedCommand) {
    return {
      name: "api_standards",
      success: false,
      errors: [
        "API standards command not configured and no default could be inferred from the tech stack. " +
          "Please set checks.api_standards.command in your commit policy."
      ]
    };
  }

  const { code, stderr } = await runCommand(resolvedCommand, {
    cwd: ctx.cwd,
    timeoutMs: policy.checks.unit_tests.timeout_seconds * 1000
  });

  if (code !== 0) {
    return {
      name: "api_standards",
      success: false,
      errors: ["API standards validation failed"],
      warnings: stderr ? [stderr] : []
    };
  }

  return { name: "api_standards", success: true };
};

function resolveApiCommand(configured: string, cwd: string, stacks: string[]): string | undefined {
  const trimmed = configured?.trim();
  if (trimmed) {
    return trimmed;
  }

  // If this is a JavaScript/TypeScript service with Node tooling, assume OpenAPI + Redocly by default.
  if (stacks.includes("javascript") && fs.existsSync(path.join(cwd, "openapi.yaml"))) {
    return "npx @redocly/cli lint openapi.yaml";
  }

  // No reliable default for other stacks yet; require explicit configuration.
  return undefined;
}




