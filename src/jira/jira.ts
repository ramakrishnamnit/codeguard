import { loadPolicy } from "../config/loader.js";
import { getCurrentBranch } from "../git/branch.js";

const JIRA_RE = /([A-Z]{2,}-\d+)/g;

export interface JiraDetection {
  branch?: string;
  typed: boolean;
  jiraKey?: string;
  reason?: string;
}

/**
 * Determine JIRA key based on branch naming rules (typed vs untyped).
 */
export function detectJiraFromBranch(cwd?: string): JiraDetection {
  const { policy } = loadPolicy(cwd);
  const branch = getCurrentBranch();
  if (!branch) return { typed: false, reason: "Not a git repository or no branch." };

  const prefixes = policy.jira.typed_branch_prefixes;
  const isTyped = prefixes.some((p) => branch.startsWith(`${p}/`));

  if (isTyped) {
    const match = branch.match(JIRA_RE);
    if (policy.jira.typed_branch_requires_jira) {
      if (!match || match.length === 0) {
        return { branch, typed: true, reason: "Typed branch must contain a JIRA key." };
      }
    }
    return { branch, typed: true, jiraKey: match?.[0] };
  }

  // Untyped
  if (policy.jira.untyped_branch_requires_leading_jira) {
    const m = branch.match(/^([A-Z]{2,}-\d+)[-/].+$/);
    if (!m) {
      return { branch, typed: false, reason: "Untyped branch must start with a JIRA key." };
    }
    return { branch, typed: false, jiraKey: m[1] };
  }
  const any = branch.match(JIRA_RE)?.[0];
  return { branch, typed: false, jiraKey: any };
}

/**
 * Validate commit subject against policy regex and allowed projects.
 */
export function validateCommitSubjectLine(subject: string, cwd?: string): { ok: boolean; reason?: string } {
  const { policy } = loadPolicy(cwd);
  const re = new RegExp(policy.jira.commit_pattern);
  if (!re.test(subject)) {
    return { ok: false, reason: "Commit message does not match required pattern." };
  }
  if (policy.jira.allowed_projects && policy.jira.allowed_projects.length > 0) {
    const key = subject.match(/^([A-Z]{2,}-\d+)/)?.[1];
    if (key) {
      const proj = key.split("-")[0] as string;
      if (!((policy.jira.allowed_projects as string[]).includes(proj))) {
        return { ok: false, reason: `Project ${proj} not allowed.` };
      }
    }
  }
  return { ok: true };
}

/**
 * Build the prefix "<JIRA> " to pre-fill commit messages if detected.
 */
export function buildCommitSubjectPrefix(cwd?: string): string | undefined {
  const { policy } = loadPolicy();
  if (!policy.jira.enabled) return undefined;
  const det = detectJiraFromBranch(cwd);
  return det.jiraKey ? `${det.jiraKey} ` : undefined;
}

