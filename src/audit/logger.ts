import fs from "fs-extra";
import os from "os";
import path from "path";
import { loadPolicy } from "../config/loader.js";

export interface AuditEntry {
  timestamp: string;
  repo: string;
  branch?: string;
  commit?: string;
  hook: string;
  check?: string;
  severity?: "warn" | "error" | "info";
  result: "pass" | "fail";
  message?: string;
  bypass_reason?: string;
}

/**
 * Append an audit entry to the JSONL audit log in the configured path.
 */
export async function writeAudit(entry: AuditEntry, cwd: string = process.cwd()): Promise<void> {
  const { policy } = loadPolicy(cwd);
  if (!policy.audit.enabled) return;
  const dir = policy.audit.path.replace(/^~\//, os.homedir() + "/");
  await fs.ensureDir(dir);
  const file = path.join(dir, "audit.jsonl");
  await fs.appendFile(file, JSON.stringify(entry) + "\n", "utf8");
}


