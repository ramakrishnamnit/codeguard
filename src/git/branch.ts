import { execSync } from "node:child_process";

export function getCurrentBranch(): string | undefined {
  try {
    const out = execSync("git rev-parse --abbrev-ref HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    return out || undefined;
  } catch {
    return undefined;
  }
}

