export interface StepClockOptions {
  interval: number;
  speed?: number;
  maxSteps?: number;
  paused?: boolean;
}
function positive(n: number) {
  if (!Number.isFinite(n) || n <= 0)
    throw new RangeError("Expected a positive finite number");
  return n;
}
/** Seconds in, discrete callbacks out. Drops excess whole steps beyond maxSteps. */
export class StepClock {
  readonly interval: number;
  readonly maxSteps: number;
  paused: boolean;
  private rate: number;
  private remainder = 0;
  private correction = 0;
  constructor(options: StepClockOptions) {
    this.interval = positive(options.interval);
    this.maxSteps = positive(options.maxSteps ?? 8);
    if (!Number.isSafeInteger(this.maxSteps))
      throw new RangeError("Invalid maxSteps");
    this.rate = positive(options.speed ?? 1);
    this.paused = options.paused ?? false;
  }
  get speed() {
    return this.rate;
  }
  set speed(value: number) {
    this.rate = positive(value);
  }
  get fraction() {
    return this.remainder / this.interval;
  }
  reset() {
    this.remainder = 0;
    this.correction = 0;
  }
  step(tick: () => void) {
    this.paused = true;
    this.reset();
    tick();
  }
  advance(seconds: number, tick: () => void): number {
    if (!Number.isFinite(seconds) || seconds < 0)
      throw new RangeError("Invalid elapsed time");
    if (this.paused || seconds === 0) return 0;
    // Compensate for the low bits lost while adding many short frames.
    const increment = seconds * this.rate - this.correction;
    const elapsed = this.remainder + increment;
    const ratio = elapsed / this.interval;
    if (!Number.isFinite(ratio) || ratio > Number.MAX_SAFE_INTEGER)
      throw new RangeError("Step overflow");
    const nearest = Math.round(ratio);
    // Subtracting whole ticks can also accumulate drift. Bound snapping
    // in units of a tick, independent of the size of a catch-up batch.
    const whole = nearest - ratio <= 1e-12 ? nearest : Math.floor(ratio);
    const correction = elapsed - this.remainder - increment;
    this.remainder = Math.max(0, elapsed - whole * this.interval);
    this.correction = this.remainder === 0 ? 0 : correction;
    const count = Math.min(whole, this.maxSteps);
    let ran = 0;
    while (!this.paused && ran < count) {
      tick();
      ran++;
    }
    return ran;
  }
}
