import fs from "fs-extra";
import path from "path";
import os from "os";
import yaml from "js-yaml";
import { LoadedConfig, RootConfig, defaultConfig } from "./schema.js";
import process from "process";

const REPO_FILE = ".commit-policy.yml";
const HOME = os.homedir();

function safeLoadYaml(filePath: string): any | undefined {
  try {
    if (!fs.existsSync(filePath)) return undefined;
    const raw = fs.readFileSync(filePath, "utf8");
    return yaml.load(raw) ?? undefined;
  } catch {
    return undefined;
  }
}

function mergeDeep<T>(base: T, override: Partial<T>): T {
  const result: any = Array.isArray(base) ? [...(base as any)] : { ...(base as any) };
  for (const [k, v] of Object.entries(override)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      result[k] = v;
    } else if (v && typeof v === "object" && typeof (result as any)[k] === "object") {
      (result as any)[k] = mergeDeep((result as any)[k], v as any);
    } else {
      (result as any)[k] = v;
    }
  }
  return result;
}

/**
 * Load and merge policy from repo > group > global > user > defaults.
 * Returns merged policy and the source paths used.
 */
export function loadPolicy(cwd?: string): LoadedConfig {
  const baseCwd = cwd ?? process.cwd();
  const sources: string[] = [];

  // Repo level
  const repoPath = path.join(baseCwd, REPO_FILE);
  const repoCfg = safeLoadYaml(repoPath);
  if (repoCfg) sources.push(repoPath);

  // Group level
  const groupsDir = path.join(HOME, ".commit-policy-groups");
  let groupCfg = {};
  if (fs.existsSync(groupsDir)) {
    const files = fs.readdirSync(groupsDir).filter((f: string) => f.endsWith(".yml") || f.endsWith(".yaml"));
    for (const f of files) {
      const loaded = safeLoadYaml(path.join(groupsDir, f));
      if (loaded) groupCfg = mergeDeep(groupCfg, loaded);
    }
    if (files.length) sources.push(groupsDir);
  }

  // Global level
  const globalPath = path.join(HOME, ".commit-policy.yml");
  const globalCfg = safeLoadYaml(globalPath) ?? {};
  if (fs.existsSync(globalPath)) sources.push(globalPath);

  // User overrides
  const userPath = path.join(HOME, ".commit-policy-user.yml");
  const userCfg = safeLoadYaml(userPath) ?? {};
  if (fs.existsSync(userPath)) sources.push(userPath);

  const merged = [defaultConfig, userCfg, globalCfg, groupCfg, repoCfg].reduce(
    (acc, cur) => mergeDeep(acc, cur || {}),
    {} as RootConfig
  );

  return { policy: merged, sources };
}

