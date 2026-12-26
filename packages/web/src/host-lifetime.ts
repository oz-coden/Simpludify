/** Consume even late rejections from work that outlives its caller. */
export function waitFor<T>(
  promise: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  if (signal.aborted) {
    void promise.catch(() => {});
    return Promise.reject(signal.reason);
  }
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    void promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}

/** Register each acquired host resource immediately. Rollback follows the same path as shutdown. */
export class HostLifetime {
  private readonly stack: (() => void)[] = [];
  private closed = false;
  constructor(private readonly report: (error: unknown) => void) {}
  add(release: () => void): void {
    if (this.closed) this.release(release);
    else this.stack.push(release);
  }
  private release(action: () => void): void {
    try {
      action();
    } catch (error) {
      this.report(error);
    }
  }
  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    for (const release of this.stack.reverse()) this.release(release);
    this.stack.length = 0;
  }
}
