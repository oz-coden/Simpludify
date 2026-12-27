import { EngineError } from "@simpludify/foundation";

export interface TimeMappingOptions {
  /** A reading on the source clock, in seconds. */
  readonly sourceTime: number;
  /** Local seconds at that same instant. */
  readonly localTime: number;
  /** Local seconds per source second. One by default. Zero freezes time. */
  readonly rate?: number;
}

function finite(value: number, field: string): number {
  if (!Number.isFinite(value))
    throw new EngineError("INVALID_VALUE", "Clock values must be finite", {
      field,
    });
  return value;
}

/** An immutable correspondence between two clocks. No implicit clock or rounding. */
export class TimeMapping {
  readonly sourceTime: number;
  readonly localTime: number;
  readonly rate: number;

  constructor({ sourceTime, localTime, rate = 1 }: TimeMappingOptions) {
    this.sourceTime = finite(sourceTime, "sourceTime");
    this.localTime = finite(localTime, "localTime");
    this.rate = finite(rate, "rate");
    Object.freeze(this);
  }

  /** Project a source instant into local seconds, including times before the anchor. */
  at(sourceTime: number): number {
    finite(sourceTime, "sourceTime");
    if (this.rate === 0) return this.localTime;
    return finite(
      this.localTime + (sourceTime - this.sourceTime) * this.rate,
      "mappedTime",
    );
  }

  /** Start a new segment without a jump. Retain the old segment for earlier events. */
  withRate(sourceTime: number, rate: number): TimeMapping {
    return new TimeMapping({
      sourceTime,
      localTime: this.at(sourceTime),
      rate,
    });
  }
}
