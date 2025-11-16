import fs from "fs-extra";
import os from "os";
import path from "path";
import { loadPolicy } from "../config/loader.js";

/**
 * Create a template file in the current repository using the configured templates path.\n * Searches stack-specific then global templates; does not overwrite existing files.\n */
export async function createTemplate(name: string, stack?: string): Promise<void> {
  const { policy } = loadPolicy();
  const base = policy.repo_hygiene.auto_templates.templates_path.replace(/^~\//, os.homedir() + "/");
  const stackDir = stack ? path.join(base, stack) : base;
  const candidates = [
    path.join(stackDir, `${name}.md`),
    path.join(stackDir, name),
    path.join(base, `${name}.md`),
    path.join(base, name)
  ];
  const src = candidates.find((p) => fs.existsSync(p));
  if (!src) {
    console.log(`No template found for ${name} in ${stackDir} or ${base}`);
    return;
  }
  const destName =
    name.toLowerCase() === "readme"
      ? "README.md"
      : name.toLowerCase() === "gitignore"
      ? ".gitignore"
      : name.toUpperCase() === "CONTRIBUTING"
      ? "CONTRIBUTING.md"
      : name;
  const dest = path.join(process.cwd(), destName);
  await fs.copy(src, dest, { overwrite: false, errorOnExist: false });
  console.log(`Created ${destName} from template ${src}`);
}

