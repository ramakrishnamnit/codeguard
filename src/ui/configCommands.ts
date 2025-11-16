import { loadPolicy } from "../config/loader.js";

export async function showConfig(): Promise<void> {
  const { policy } = loadPolicy();
  // print minimal important subset for now
  console.log(JSON.stringify(policy, null, 2));
}

export async function showConfigSources(): Promise<void> {
  const { sources } = loadPolicy();
  console.log(JSON.stringify({ sources }, null, 2));
}

