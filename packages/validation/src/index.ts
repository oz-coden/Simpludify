export class ValidationError extends Error {
  constructor(
    readonly path: string,
    readonly expected: string,
  ) {
    super(`${path}: expected ${expected}`);
    this.name = "ValidationError";
  }
}
export type Decoder<T> = (input: unknown, path?: string) => T;
type Decoded<S> = { [K in keyof S]: S[K] extends Decoder<infer T> ? T : never };
export function recordValue(
  input: unknown,
  path = "$",
): Record<string, unknown> {
  if (
    input === null ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    (Object.getPrototypeOf(input) !== Object.prototype &&
      Object.getPrototypeOf(input) !== null)
  )
    throw new ValidationError(path, "plain object");
  return input as Record<string, unknown>;
}
/** Decode exactly the specified own fields from JSON. */
export function fields<S extends Record<string, Decoder<unknown>>>(
  shape: S,
): Decoder<Decoded<S>> {
  const entries = Object.entries(shape);
  return (input, path = "$") => {
    const object = recordValue(input, path);
    for (const key of Object.keys(object))
      if (!Object.hasOwn(shape, key))
        throw new ValidationError(`${path}.${key}`, "no extra field");
    return Object.fromEntries(
      entries.map(([key, decode]) => {
        const at = `${path}.${key}`;
        if (!Object.hasOwn(object, key))
          throw new ValidationError(at, "required field");
        return [key, decode(object[key], at)];
      }),
    ) as Decoded<S>;
  };
}
export function listOf<T>(decode: Decoder<T>, maxLength: number): Decoder<T[]> {
  if (!Number.isSafeInteger(maxLength) || maxLength < 0)
    throw new RangeError("Invalid list bound");
  return (input, path = "$") => {
    if (!Array.isArray(input) || input.length > maxLength)
      throw new ValidationError(path, `array of length <= ${maxLength}`);
    return Array.from(input, (item, index) =>
      decode(item, `${path}[${index}]`),
    );
  };
}
export function integerIn(min: number, max: number): Decoder<number> {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max)
    throw new RangeError("Invalid integer range");
  return (input, path = "$") => {
    if (
      typeof input !== "number" ||
      !Number.isSafeInteger(input) ||
      input < min ||
      input > max
    )
      throw new ValidationError(path, `integer in [${min}, ${max}]`);
    return input;
  };
}
export function oneOf<const T extends string | number | boolean>(
  ...options: T[]
): Decoder<T> {
  return (input, path = "$") => {
    if (!options.includes(input as T))
      throw new ValidationError(path, `one of ${options.join(", ")}`);
    return input as T;
  };
}
