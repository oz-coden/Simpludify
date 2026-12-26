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
  }
  step(tick: () => void) {
    this.paused = true;
    this.reset();
    tick();
  }
  advance(seconds: number, tick: () => void): number {
    if (!Number.isFinite(seconds) || seconds < 0)
      throw new RangeError("Invalid elapsed time");
    if (this.paused) return 0;
    const elapsed = this.remainder + seconds * this.rate;
    const ratio = elapsed / this.interval;
    if (!Number.isFinite(ratio) || ratio > Number.MAX_SAFE_INTEGER)
      throw new RangeError("Step overflow");
    const whole = Math.floor(ratio + Number.EPSILON * Math.max(1, ratio));
    this.remainder = Math.max(0, elapsed - whole * this.interval);
    const count = Math.min(whole, this.maxSteps);
    let ran = 0;
    while (!this.paused && ran < count) {
      tick();
      ran++;
    }
    return ran;
  }
}
