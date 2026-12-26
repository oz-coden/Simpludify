function micros(seconds: number): number {
  const ticks = Math.round(seconds * 1_000_000);
  if (seconds < 0 || !Number.isSafeInteger(ticks))
    throw new RangeError(
      "Expected nonnegative seconds within the safe microsecond range",
    );
  return ticks;
}

/** A passive deadline on a caller-owned, monotonic simulation clock in seconds.
 * Round absolute samples once. No per-frame countdown or wall-clock fallback. */
export class Cooldown {
  #deadline = 0;
  private readonly duration: number;
  constructor(
    seconds: number,
    private readonly now: () => number,
  ) {
    this.duration = micros(seconds);
    if (seconds > 0 && this.duration === 0)
      throw new RangeError("Duration rounds to zero microseconds");
  }
  get ready(): boolean {
    return micros(this.now()) >= this.#deadline;
  }
  get remaining(): number {
    return Math.max(0, this.#deadline - micros(this.now())) / 1_000_000;
  }
  tryStart(): boolean {
    const time = micros(this.now());
    if (time < this.#deadline) return false;
    const end = time + this.duration;
    if (!Number.isSafeInteger(end))
      throw new RangeError(
        "Cooldown deadline exceeds the safe microsecond range",
      );
    this.#deadline = end;
    return true;
  }
  reset(): void {
    this.#deadline = 0;
  }
}
