import { exec } from "child_process";

/**
 * Run a shell command with optional cwd and timeout.
 * Returns exit code, stdout and stderr without throwing.
 */
export function runCommand(cmd: string, opts?: { cwd?: string; timeoutMs?: number }): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = exec(cmd, { cwd: opts?.cwd, timeout: opts?.timeoutMs ?? 0 }, (error: any, stdout: any, stderr: any) => {
      if (error && (error as any).killed) {
        resolve({ code: 124, stdout: stdout?.toString() ?? "", stderr: "timeout" });
        return;
      }
      const code = (error as any)?.code ?? 0;
      resolve({ code, stdout: stdout?.toString() ?? "", stderr: stderr?.toString() ?? "" });
    });
  });
}


