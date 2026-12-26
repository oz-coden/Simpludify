/** Inclusive safe-integer range. Changes are synchronous and never schedule work. */
export class BoundedValue {
  #value: number;
  readonly min: number;
  readonly max: number;
  constructor(
    initial: number,
    { min = 0, max }: { min?: number; max: number },
  ) {
    if (
      ![initial, min, max].every(Number.isSafeInteger) ||
      initial < min ||
      initial > max
    )
      throw new RangeError("Expected safe integers with min <= initial <= max");
    this.min = min;
    this.max = max;
    this.#value = initial;
  }
  get value(): number {
    return this.#value;
  }
  increase(amount: number): void {
    this.#value = Math.min(this.max, this.#value + units(amount));
  }
  decrease(amount: number): void {
    this.#value = Math.max(this.min, this.#value - units(amount));
  }
  canConsume(amount: number): boolean {
    return this.#value - units(amount) >= this.min;
  }
  /** All or nothing. An insufficient balance is unchanged. */
  tryConsume(amount: number): boolean {
    if (!this.canConsume(amount)) return false;
    this.#value -= amount;
    return true;
  }
}

function units(amount: number): number {
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw new RangeError("Expected a positive integer amount");
  return amount;
}
