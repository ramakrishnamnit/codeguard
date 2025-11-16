import fs from "fs-extra";
import { loadPolicy } from "../config/loader.js";
import { buildCommitSubjectPrefix, validateCommitSubjectLine } from "../jira/jira.js";
import { detectStacks } from "../stacks/detect.js";
import { runFormatters } from "../checks/formatters.js";
import { runLint } from "../checks/lint.js";
import { runSecretScan } from "../checks/secretScan.js";
import { runRepoHygiene } from "../checks/hygiene.js";
import { writeAudit } from "../audit/logger.js";
import { getCurrentBranch } from "../git/branch.js";
import { runUnitTests } from "../checks/unitTests.js";
import { runSCA } from "../checks/sca.js";
import { runSonar } from "../checks/sonar.js";
import { runCoverage } from "../checks/coverage.js";
import { runApiStandards } from "../checks/apiStandards.js";

export interface RunResult {
  success: boolean;
  message?: string;
}

/**
 * Run the CLI orchestration for a specific Git hook.
 * - prepare-commit-msg: prefill JIRA prefix
 * - commit-msg: validate commit subject
 * - pre-commit: fast checks (format/lint/secrets/hygiene)
 * - pre-push: heavier checks (tests/SCA/Sonar)
 */
export async function runHook(hook: string, opts: { commitMsgFile?: string }): Promise<RunResult> {
  const { policy } = loadPolicy();
  switch (hook) {
    case "prepare-commit-msg":
      if (!policy.hooks.prepare_commit_msg) return { success: true };
      return await handlePrepareCommitMsg(opts.commitMsgFile);
    case "commit-msg":
      if (!policy.hooks.commit_msg) return { success: true };
      return await handleCommitMsg(opts.commitMsgFile);
    case "pre-commit":
      if (!policy.hooks.pre_commit) return { success: true };
      return await handlePreCommit();
    case "pre-push":
      if (!policy.hooks.pre_push) return { success: true };
      return await handlePrePush();
    default:
      return { success: false, message: `Unknown hook: ${hook}` };
  }
}

/**
 * Prefill commit subject with detected JIRA key according to branch rules.
 */
async function handlePrepareCommitMsg(commitMsgFile?: string): Promise<RunResult> {
  if (!commitMsgFile || !fs.existsSync(commitMsgFile)) {
    return { success: true };
  }
  try {
    const content = await fs.readFile(commitMsgFile, "utf8");
    const lines = content.split(/\r?\n/);
    const firstLine = lines[0] ?? "";

    // If already has a JIRA key at start, leave it.
    if (/^([A-Z]{2,}-\d+)\s+/.test(firstLine)) {
      return { success: true };
    }

    const prefix = buildCommitSubjectPrefix();
    if (prefix) {
      lines[0] = `${prefix}${firstLine}`.trim();
      await fs.writeFile(commitMsgFile, lines.join("\n"), "utf8");
    }
    await writeAudit({
      timestamp: new Date().toISOString(),
      repo: process.cwd(),
      branch: getCurrentBranch(),
      hook: "prepare-commit-msg",
      result: "pass",
      message: "Prepared commit message"
    });
    return { success: true };
  } catch (e: any) {
    await writeAudit({
      timestamp: new Date().toISOString(),
      repo: process.cwd(),
      branch: getCurrentBranch(),
      hook: "prepare-commit-msg",
      result: "fail",
      message: e?.message || "prepare-commit-msg failed"
    });
    return { success: false, message: e?.message || "prepare-commit-msg failed" };
  }
}

/**
 * Validate commit subject line matches policy regex and allowed projects.
 */
async function handleCommitMsg(commitMsgFile?: string): Promise<RunResult> {
  if (!commitMsgFile || !fs.existsSync(commitMsgFile)) {
    return { success: false, message: "commit message file missing" };
  }
  const content = await fs.readFile(commitMsgFile, "utf8");
  const subject = (content.split(/\r?\n/)[0] ?? "").trim();
  const valid = validateCommitSubjectLine(subject);
  if (!valid.ok) {
    await writeAudit({
      timestamp: new Date().toISOString(),
      repo: process.cwd(),
      branch: getCurrentBranch(),
      hook: "commit-msg",
      result: "fail",
      check: "commit_pattern",
      message: valid.reason ?? "invalid commit message"
    });
    return {
      success: false,
      message:
        valid.reason ??
        "Commit message invalid. Expected: <JIRA> <type>(optional-scope): <summary>"
    };
  }
  await writeAudit({
    timestamp: new Date().toISOString(),
    repo: process.cwd(),
    branch: getCurrentBranch(),
    hook: "commit-msg",
    result: "pass",
    check: "commit_pattern"
  });
  return { success: true };
}

/**
 * Run pre-commit checks: formatters, lint, secret scanning, repo hygiene.
 * Blocks commit on failures or when auto-templates create files.
 */
async function handlePreCommit(): Promise<RunResult> {
  const cwd = process.cwd();
  const stacks = detectStacks(cwd);
  const ctx = { cwd, stacks };
  const results = await Promise.all([
    runFormatters(ctx),
    runLint(ctx),
    runSecretScan(ctx),
    runRepoHygiene(ctx)
  ]);
  for (const r of results) {
    await writeAudit({
      timestamp: new Date().toISOString(),
      repo: cwd,
      branch: getCurrentBranch(),
      hook: "pre-commit",
      check: r.name,
      result: r.success ? "pass" : "fail",
      message: [...(r.errors ?? []), ...(r.warnings ?? [])].join("; ")
    });
  }
  const failed = results.find((r) => !r.success);
  if (failed) {
    const details = results
      .map((r) => {
        const errs = (r.errors ?? []).join("; ");
        const warns = (r.warnings ?? []).join("; ");
        return `${r.name}: ${r.success ? "OK" : "FAIL"}${errs ? " | " + errs : ""}${
          warns ? " | " + warns : ""
        }`;
      })
      .join("\n");
    await writeAudit({
      timestamp: new Date().toISOString(),
      repo: cwd,
      branch: getCurrentBranch(),
      hook: "pre-commit",
      result: "fail",
      message: "pre-commit checks failed"
    });
    return { success: false, message: `pre-commit checks failed:\n${details}` };
  }
  await writeAudit({
    timestamp: new Date().toISOString(),
    repo: cwd,
    branch: getCurrentBranch(),
    hook: "pre-commit",
    result: "pass",
    message: "all checks passed"
  });
  return { success: true };
}

/**
 * Run pre-push checks: unit tests, SCA quick scan, optional Sonar scan.
 * Blocks push on failures according to policy.
 */
async function handlePrePush(): Promise<RunResult> {
  const cwd = process.cwd();
  const stacks = detectStacks(cwd);
  const ctx = { cwd, stacks };
  const unit = await runUnitTests(ctx);
  await writeAudit({
    timestamp: new Date().toISOString(),
    repo: cwd,
    branch: getCurrentBranch(),
    hook: "pre-push",
    check: "unit_tests",
    result: unit.success ? "pass" : "fail",
    message: [...(unit.errors ?? []), ...(unit.warnings ?? [])].join("; ")
  });
  if (!unit.success) return { success: false, message: "Unit tests failed" };

  const coverage = await runCoverage(ctx);
  await writeAudit({
    timestamp: new Date().toISOString(),
    repo: cwd,
    branch: getCurrentBranch(),
    hook: "pre-push",
    check: "coverage",
    result: coverage.success ? "pass" : "fail",
    message: [...(coverage.errors ?? []), ...(coverage.warnings ?? [])].join("; ")
  });
  if (!coverage.success) {
    return { success: false, message: "Coverage threshold not met" };
  }

  const sca = await runSCA(ctx);
  await writeAudit({
    timestamp: new Date().toISOString(),
    repo: cwd,
    branch: getCurrentBranch(),
    hook: "pre-push",
    check: "sca_quick",
    result: sca.success ? "pass" : "fail",
    message: [...(sca.errors ?? []), ...(sca.warnings ?? [])].join("; ")
  });
  if (!sca.success) return { success: false, message: "SCA quick check failed" };

  const sonar = await runSonar(ctx);
  await writeAudit({
    timestamp: new Date().toISOString(),
    repo: cwd,
    branch: getCurrentBranch(),
    hook: "pre-push",
    check: "sonar",
    result: sonar.success ? "pass" : "fail",
    message: [...(sonar.errors ?? []), ...(sonar.warnings ?? [])].join("; ")
  });
  if (!sonar.success) return { success: false, message: "Sonar scan failed" };

  const api = await runApiStandards(ctx);
  await writeAudit({
    timestamp: new Date().toISOString(),
    repo: cwd,
    branch: getCurrentBranch(),
    hook: "pre-push",
    check: "api_standards",
    result: api.success ? "pass" : "fail",
    message: [...(api.errors ?? []), ...(api.warnings ?? [])].join("; ")
  });
  if (!api.success) {
    return { success: false, message: "API standards validation failed" };
  }

  return { success: true };
}

