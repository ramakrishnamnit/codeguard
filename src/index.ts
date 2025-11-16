#!/usr/bin/env node
import { Command } from "commander";
import pc from "picocolors";
import { runHook } from "./orchestrator/runHook.js";
import { installHooks, uninstallHooks, installGlobalHooks, uninstallGlobalHooks } from "./shell/hooks.js";
import { showConfig, showConfigSources } from "./ui/configCommands.js";
import { verifyEnvironment } from "./ui/verify.js";
import { createTemplate } from "./ui/templates.js";
import { showAudit, exportAudit } from "./ui/audit.js";
import { bypassWithReason } from "./ui/bypass.js";

const program = new Command();
program
  .name("commit-check")
  .description("Local Developer Governance CLI")
  .version("0.1.0");

program
  .command("install")
  .description("Install Git hooks")
  .option("--global", "Install as global Git hooks (core.hooksPath)", false)
  .option("--repo", "Install hooks for current repository", true)
  .action(async (opts) => {
    if (opts.global) {
      await installGlobalHooks();
      console.log(pc.green("✓ Global hooks installed (core.hooksPath set)"));
    } else {
      await installHooks();
      console.log(pc.green("✓ Hooks installed in this repository"));
    }
  });

program
  .command("uninstall")
  .description("Remove Git hooks installed by commit-check")
  .option("--global", "Remove global Git hooks (core.hooksPath)", false)
  .action(async (opts) => {
    if (opts.global) {
      await uninstallGlobalHooks();
      console.log(pc.green("✓ Global hooks uninstalled (core.hooksPath restored)"));
    } else {
      await uninstallHooks();
      console.log(pc.green("✓ Hooks uninstalled from this repository"));
    }
  });

program
  .command("run")
  .description("Run checks")
  .option("--hook <name>", "Hook name: prepare-commit-msg|commit-msg|pre-commit|pre-push")
  .option("--commitMsgFile <path>", "Path to commit message file (for commit hooks)")
  .action(async (opts) => {
    const result = await runHook(opts.hook, { commitMsgFile: opts.commitMsgFile });
    process.exitCode = result.success ? 0 : 1;
    if (!result.success) {
      console.error(pc.red(result.message ?? "Checks failed."));
    }
  });

program
  .command("bypass")
  .description("Record a bypass reason")
  .option("--reason <text>", "Reason for bypass", "")
  .action(async (opts) => {
    await bypassWithReason(opts.reason);
  });

program
  .command("audit")
  .description("Show audit log")
  .option("--last <n>", "Show last N entries", "20")
  .option("--export <fmt>", "Export format: csv|json")
  .action(async (opts) => {
    if (opts.export) {
      await exportAudit(opts.export);
    } else {
      await showAudit(parseInt(opts.last, 10) || 20);
    }
  });

program
  .command("config")
  .description("Show merged config or sources")
  .option("--show", "Show merged policy", false)
  .option("--source", "Show config source paths", false)
  .action(async (opts) => {
    if (opts.source) return showConfigSources();
    return showConfig();
  });

program
  .command("verify")
  .description("Verify environment and show detected branch/JIRA")
  .action(async () => {
    await verifyEnvironment();
  });

program
  .command("create-template")
  .description("Create a template file for a given stack")
  .argument("<name>", "Template name (README|gitignore|CONTRIBUTING|LICENSE)")
  .option("--stack <stack>", "Stack name (java|javascript|python)")
  .action(async (name, opts) => {
    await createTemplate(name, opts.stack);
  });

program.parseAsync(process.argv);

