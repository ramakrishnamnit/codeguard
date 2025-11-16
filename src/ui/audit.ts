import fs from "fs-extra";
import os from "os";
import path from "path";
import { loadPolicy } from "../config/loader.js";

/**
 * Print last N audit entries as JSON.
 */
export async function showAudit(last: number): Promise<void> {
  const entries = await readAuditEntries();
  const slice = entries.slice(-last);
  console.log(JSON.stringify(slice, null, 2));
}

/**
 * Export audit entries as JSON or CSV to stdout.
 */
export async function exportAudit(fmt: "csv" | "json"): Promise<void> {
  const entries = await readAuditEntries();
  if (fmt === "json") {
    console.log(JSON.stringify(entries, null, 2));
    return;
  }
  const header = Object.keys(entries[0] ?? {}).join(",");
  const rows = entries.map((e) =>
    Object.values(e)
      .map((v) => JSON.stringify(v ?? ""))
      .join(",")
  );
  console.log([header, ...rows].join("\n"));
}

/**
 * Read audit.jsonl and parse into entries.
 */
async function readAuditEntries(cwd: string = process.cwd()): Promise<any[]> {
  const { policy } = loadPolicy(cwd);
  const dir = policy.audit.path.replace(/^~\//, os.homedir() + "/");
  const file = path.join(dir, "audit.jsonl");
  if (!(await fs.pathExists(file))) return [];
  const raw = await fs.readFile(file, "utf8");
  return raw
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l: string) => {
      try {
        return JSON.parse(l);
      } catch {
        return undefined;
      }
    })
    .filter(Boolean) as any[];
}

