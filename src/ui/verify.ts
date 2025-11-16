import pc from "picocolors";
import { detectJiraFromBranch } from "../jira/jira.js";

export async function verifyEnvironment(): Promise<void> {
  const det = detectJiraFromBranch();
  console.log(pc.cyan(`Branch: ${det.branch ?? "unknown"}`));
  console.log(pc.cyan(`Branch type: ${det.typed ? "typed" : "untyped"}`));
  if (det.jiraKey) {
    console.log(pc.green(`Detected JIRA: ${det.jiraKey}`));
  } else {
    console.log(pc.red(det.reason ?? "No JIRA detected"));
  }
}

