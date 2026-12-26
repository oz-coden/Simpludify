export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export interface SaveFormat<T> {
  id: string;
  version: number;
  decode: (value: unknown) => T;
  /** Indexed by source version. Each migration advances one version. */
  migrations?: Readonly<Record<number, (previous: unknown) => unknown>>;
  maxChars?: number;
}
/** Synchronous JSON envelope. Reads and migrations never write to storage. */
export class SaveCodec<T> {
  private readonly limit: number;
  constructor(private readonly format: SaveFormat<T>) {
    this.limit = format.maxChars ?? 1_048_576;
    if (
      !format.id ||
      !Number.isSafeInteger(format.version) ||
      format.version < 1 ||
      !Number.isSafeInteger(this.limit) ||
      this.limit < 1
    )
      throw new RangeError("Invalid save format");
  }
  encode(value: T): string {
    const { id, version, decode } = this.format;
    const text = JSON.stringify({ id, version, data: decode(value) });
    this.decode(text);
    return text;
  }
  decode(text: string): T {
    if (text.length > this.limit)
      throw new RangeError("Save exceeds size limit");
    const raw: unknown = JSON.parse(text);
    if (
      !raw ||
      typeof raw !== "object" ||
      !("id" in raw) ||
      raw.id !== this.format.id ||
      !("version" in raw) ||
      typeof raw.version !== "number" ||
      !Number.isSafeInteger(raw.version) ||
      raw.version < 1 ||
      raw.version > this.format.version ||
      !("data" in raw)
    )
      throw new Error("Unsupported save format or version");
    let value = raw.data;
    for (let v = raw.version; v < this.format.version; v++) {
      const migrate = this.format.migrations?.[v];
      if (!migrate) throw new Error(`Missing migration from version ${v}`);
      value = migrate(value);
    }
    return this.format.decode(value);
  }
  load(storage: SaveStorage, key: string): T | null {
    const text = storage.getItem(key);
    return text === null ? null : this.decode(text);
  }
  save(storage: SaveStorage, key: string, value: T): void {
    storage.setItem(key, this.encode(value));
  }
}
