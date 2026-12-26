import { EngineError } from "@simpludify/foundation";
import { waitFor } from "./host-lifetime";

export interface AssetRetry {
  /** One retry for a non-network failure. A promise can represent a caller-owned event. */
  readonly once?:
    | "immediate"
    | { readonly delayMs: number }
    | { readonly until: PromiseLike<unknown> };
  /** Additional attempts after network failures, from zero to five. */
  readonly network?: number;
  readonly networkDelayMs?: number;
}
export interface AssetLoadOptions {
  readonly retry?: AssetRetry;
  /** Deadline for the load and its retries, including any wait for a signal. */
  readonly timeoutMs?: number;
}
export const invalidAsset = (field: string) =>
  new EngineError("INVALID_VALUE", `Invalid asset ${field}`);

export function timeoutFault(cause: unknown): EngineError {
  if (cause instanceof EngineError && cause.code === "ASSET_TIMEOUT")
    return cause;
  return new EngineError(
    "ASSET_TIMEOUT",
    "Asset load deadline expired",
    {},
    { cause },
  );
}

export function assetInteger(
  value: number,
  min: number,
  max: number,
  field: string,
): number {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw invalidAsset(field);
  return value;
}

function retryEvent(once: AssetRetry["once"]) {
  if (once === undefined || once === "immediate") return once;
  if (!once || typeof once !== "object") throw invalidAsset("retry");
  if ("delayMs" in once)
    return { delayMs: assetInteger(once.delayMs, 0, 300000, "retry delay") };
  if (!("until" in once) || typeof once.until?.then !== "function")
    throw invalidAsset("retry event");
  // Observe the rejection now, even if the original load succeeds or is shared.
  // Waiting on the original promise still propagates the fault when a retry needs it.
  const until = Promise.resolve(once.until);
  void until.catch(() => {});
  return { until };
}

/** Snapshot caller-owned options once, before any asynchronous work or progress callbacks. */
export function assetPolicy(options: AssetLoadOptions) {
  const retry = options.retry;
  return {
    once: retryEvent(retry?.once),
    timeoutMs: assetInteger(options.timeoutMs ?? 30000, 1, 300000, "timeout"),
    network: assetInteger(retry?.network ?? 0, 0, 5, "network retries"),
    networkDelayMs: assetInteger(
      retry?.networkDelayMs ?? 250,
      0,
      300000,
      "network retry delay",
    ),
  };
}
export type AssetPolicy = ReturnType<typeof assetPolicy>;

function pause(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason);
  if (!ms) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

/** One deadline covers all attempts, network backoff and the optional event wait. */
export class AssetAttempts {
  readonly deadline: AbortSignal;
  readonly signal: AbortSignal;
  private network: number;
  private once: AssetPolicy["once"];
  constructor(
    private readonly policy: AssetPolicy,
    owner: AbortSignal,
  ) {
    this.deadline = AbortSignal.timeout(policy.timeoutMs);
    this.signal = AbortSignal.any([owner, this.deadline]);
    this.network = policy.network;
    this.once = policy.once;
  }
  /** Undefined means no further attempt is permitted. */
  retry(fault: unknown): Promise<void> | undefined {
    if (this.signal.aborted) return;
    if (fault instanceof EngineError && fault.code === "ASSET_NETWORK") {
      if (!this.network) return;
      this.network--;
      return pause(this.policy.networkDelayMs, this.signal);
    }
    const once = this.once;
    this.once = undefined;
    if (!once) return;
    if (once === "immediate") return Promise.resolve();
    if ("delayMs" in once) return pause(once.delayMs, this.signal);
    return waitFor(once.until, this.signal).then(() => {});
  }
}
