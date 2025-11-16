import fs from "fs-extra";
import path from "path";
import fg from "fast-glob";
import { loadPolicy } from "../config/loader.js";
import { CheckFn } from "./types.js";

/**
 * Enforce repository hygiene: required/forbidden files, minimal structure, metadata keys.\n * Auto-create required templates when enabled and block to review.\n */
export const runRepoHygiene: CheckFn = async (ctx) => {
  const { policy } = loadPolicy(ctx.cwd);
  const cfg = policy.repo_hygiene;
  if (!cfg.enabled) return { name: "repo_hygiene", success: true };

  const errors: string[] = [];
  const warnings: string[] = [];

  // required files
  const req = cfg.required_files;
  const wantAuto = cfg.auto_templates.enabled;
  const created: string[] = [];
  const checkExists = async (p: string, label: string) => {
    const full = path.join(ctx.cwd, p);
    if (!(await fs.pathExists(full))) {
      // auto-create if enabled and allowed
      const canCreate =
        wantAuto &&
        ((label === "README" && cfg.auto_templates.create_on_missing.README) ||
          (label === "gitignore" && cfg.auto_templates.create_on_missing.gitignore) ||
          (label === "CONTRIBUTING" && cfg.auto_templates.create_on_missing.CONTRIBUTING));
      if (canCreate) {
        const content = defaultTemplateFor(label);
        await fs.ensureFile(full);
        await fs.writeFile(full, content, "utf8");
        created.push(p);
      } else {
        errors.push(`Missing required file: ${label} at ${p}`);
      }
      return;
    }
    if (label === "README") {
      const txt = await fs.readFile(full, "utf8").catch(() => "");
      if (txt.length < req.README.min_length_chars) {
        warnings.push(`README too short (<${req.README.min_length_chars} chars)`);
      }
      for (const must of req.README.must_contain) {
        if (!txt.includes(must)) warnings.push(`README missing section: ${must}`);
      }
    }
  };
  if (req.README.required) await checkExists(req.README.path, "README");
  if (req.gitignore.required) await checkExists(req.gitignore.path, "gitignore");
  if (req.license.required) await checkExists(req.license.path, "license");
  if (req.contributing.required) await checkExists(req.contributing.path, "contributing");

  // structure rules
  const hasAnyDir = (names: string[]) => names.some((n) => fs.existsSync(path.join(ctx.cwd, n)));
  if (!hasAnyDir(cfg.structure_rules.src_folders.required_any)) {
    warnings.push(`No source folder found in ${cfg.structure_rules.src_folders.required_any.join(", ")}`);
  }
  const testsFound = cfg.structure_rules.test_folders.required_any.some((n) =>
    fs.existsSync(path.join(ctx.cwd, n))
  );
  if (!testsFound) {
    warnings.push(`No test folder found in ${cfg.structure_rules.test_folders.required_any.join(", ")}`);
  } else {
    const patterns = cfg.structure_rules.test_folders.required_any.map((p) => `${p}/**/*`);
    const testFiles = await fg(patterns, { cwd: ctx.cwd, dot: false });
    if (testFiles.length < cfg.structure_rules.test_folders.min_test_files) {
      warnings.push("Insufficient test files");
    }
  }

  // metadata checks (basic presence)
  const meta = cfg.metadata_checks;
  if (meta.node.enabled) {
    const pkgPath = path.join(ctx.cwd, "package.json");
    if (await fs.pathExists(pkgPath)) {
      try {
        const pkg = JSON.parse(await fs.readFile(pkgPath, "utf8"));
        for (const key of meta.node.must_have) {
          // support nested scripts.test
          if (key === "scripts.test") {
            if (!pkg.scripts || !pkg.scripts.test) warnings.push("package.json missing scripts.test");
          } else if (!(key in pkg)) {
            warnings.push(`package.json missing ${key}`);
          }
        }
      } catch {
        warnings.push("package.json unreadable");
      }
    }
  }

  // forbidden files
  if (cfg.forbidden_files.enabled) {
    const forb = await fg(cfg.forbidden_files.patterns, {
      cwd: ctx.cwd,
      dot: true,
      ignore: ["**/.git/**"]
    });
    if (forb.length) {
      if (cfg.forbidden_files.severity === "error") {
        forb.forEach((f: string) => errors.push(`Forbidden file present: ${f}`));
      } else {
        forb.forEach((f: string) => warnings.push(`Forbidden file present: ${f}`));
      }
    }
  }

  // If we created files, abort so dev can review and stage
  if (created.length > 0) {
    errors.push(
      `Created required files from templates: ${created.join(", ")}. Review and stage, then commit again.`
    );
  }

  return { name: "repo_hygiene", success: errors.length === 0, errors, warnings };
};

function defaultTemplateFor(label: string): string {
  switch (label) {
    case "README":
      return "# Project\n\n## Installation\n\n## Usage\n\n## Tests\n";
    case "gitignore":
      return "node_modules/\n.env\n.DS_Store\n.build/\ndist/\n";
    case "CONTRIBUTING":
      return "# Contributing\n\nPlease follow the guidelines.\n";
    default:
      return "";
  }
}

