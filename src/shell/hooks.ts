import fs from "fs-extra";
import path from "path";
import os from "os";
import { runCommand } from "../utils/exec.js";

const HOOKS = ["prepare-commit-msg", "commit-msg", "pre-commit", "pre-push"] as const;
type HookName = (typeof HOOKS)[number];

const GLOBAL_HOOKS_DIR = path.join(os.homedir(), ".commit-check-hooks");
const PREV_HOOKS_META = path.join(GLOBAL_HOOKS_DIR, ".previous-core-hooks-path");

function repoGitDir(): string {
  return path.join(process.cwd(), ".git");
}

function hookFilePath(name: HookName): string {
  return path.join(repoGitDir(), "hooks", name);
}

function shimScript(name: HookName): string {
  return `#!/usr/bin/env bash
set -euo pipefail
commit_check_bin="commit-check"
if ! command -v "$commit_check_bin" >/dev/null 2>&1; then
  echo "commit-check not found in PATH. Please install (npm i -g commit-check) or add project bin." >&2
  exit 1
fi
if [ "$name" = "commit-msg" ] || [ "$name" = "prepare-commit-msg" ]; then
  exec "$commit_check_bin" run --hook ${name} --commitMsgFile "$1"
else
  exec "$commit_check_bin" run --hook ${name}
fi
`;
}

async function writeHooksToDir(dir: string): Promise<void> {
  await fs.ensureDir(dir);
  for (const h of HOOKS) {
    const p = path.join(dir, h);
    const script = shimScript(h);
    await fs.writeFile(p, script.replace("$name", h), { mode: 0o755 });
  }
}

export async function installHooks(): Promise<void> {
  const git = repoGitDir();
  if (!fs.existsSync(git)) throw new Error("Not a git repository (.git missing).");
  const hooksDir = path.join(git, "hooks");
  await fs.ensureDir(hooksDir);
  await writeHooksToDir(hooksDir);
}

export async function uninstallHooks(): Promise<void> {
  const git = repoGitDir();
  if (!fs.existsSync(git)) return;
  for (const h of HOOKS) {
    const p = hookFilePath(h);
    if (fs.existsSync(p)) {
      const content = await fs.readFile(p, "utf8").catch(() => "");
      if (content.includes("commit-check run")) {
        await fs.remove(p);
      }
    }
  }
}

export async function installGlobalHooks(): Promise<void> {
  await writeHooksToDir(GLOBAL_HOOKS_DIR);

  const current = await runCommand("git config --global --get core.hooksPath");
  const prevValue = current.code === 0 ? current.stdout.trim() : "";

  if (prevValue) {
    await fs.ensureDir(GLOBAL_HOOKS_DIR);
    await fs.writeFile(PREV_HOOKS_META, prevValue, "utf8");
  } else if (await fs.pathExists(PREV_HOOKS_META)) {
    await fs.remove(PREV_HOOKS_META);
  }

  await runCommand(`git config --global core.hooksPath "${GLOBAL_HOOKS_DIR}"`);
}

export async function uninstallGlobalHooks(): Promise<void> {
  const hasMeta = await fs.pathExists(PREV_HOOKS_META);
  if (hasMeta) {
    const prev = (await fs.readFile(PREV_HOOKS_META, "utf8")).trim();
    if (prev) {
      await runCommand(`git config --global core.hooksPath "${prev}"`);
    } else {
      await runCommand("git config --global --unset core.hooksPath");
    }
    await fs.remove(PREV_HOOKS_META);
  } else {
    await runCommand("git config --global --unset core.hooksPath");
  }
}


