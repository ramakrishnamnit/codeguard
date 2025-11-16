export async function bypassWithReason(reason: string): Promise<void> {
  console.log(JSON.stringify({ bypass: true, reason }, null, 2));
}

