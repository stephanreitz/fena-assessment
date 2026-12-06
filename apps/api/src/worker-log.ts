/** Structured JSON lines for the worker process (D-22). Same shape idea as API Pino logs. */
export function workerLog(
  level: 'info' | 'error',
  msg: string,
  fields: Record<string, unknown> = {},
): void {
  const line = JSON.stringify({
    level,
    time: Date.now(),
    msg,
    ...fields,
  });
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}
