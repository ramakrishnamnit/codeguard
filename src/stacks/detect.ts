import fs from "fs-extra";
import path from "path";
import { loadPolicy } from "../config/loader.js";

export type DetectedStack = "java" | "javascript" | "python";

/**
 * Detect technology stacks in the repository based on configured markers.
 */
export function detectStacks(cwd?: string): DetectedStack[] {
  const actualCwd =
    cwd ||
    (typeof (globalThis as any).process?.cwd === "function"
      ? (globalThis as any).process.cwd()
      : ".");
  const { policy } = loadPolicy(actualCwd);
  const found: DetectedStack[] = [];
  const checkAny = (markers: string[]) =>
    markers.some((m) => fs.existsSync(path.join(actualCwd, m)));

  if (checkAny(policy.stacks.java.detect)) found.push("java");
  if (checkAny(policy.stacks.javascript.detect)) found.push("javascript");
  if (checkAny(policy.stacks.python.detect)) found.push("python");
  return found;
}

