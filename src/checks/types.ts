export interface CheckContext {
  cwd: string;
  stacks: string[];
}

export interface CheckResult {
  name: string;
  success: boolean;
  warnings?: string[];
  errors?: string[];
  fixedFiles?: string[];
}

export type CheckFn = (ctx: CheckContext) => Promise<CheckResult>;


