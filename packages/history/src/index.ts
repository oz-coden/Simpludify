/** Bounded ring. Supply an identity copier only for deeply immutable values. */
export class SnapshotHistory<T> {
  private readonly entries: T[] = [];
  private start = 0;
  private length = 0;
  private cursor = -1;
  constructor(
    readonly capacity: number,
    private readonly copy: (value: T) => T,
  ) {
    if (!Number.isSafeInteger(capacity) || capacity < 1)
      throw new RangeError("Invalid history capacity");
  }
  get size() {
    return this.length;
  }
  get canUndo() {
    return this.cursor > 0;
  }
  get canRedo() {
    return this.cursor + 1 < this.length;
  }
  get current() {
    return this.cursor < 0 ? undefined : this.read(this.cursor);
  }
  private read(i: number) {
    return this.copy(this.entries[(this.start + i) % this.capacity] as T);
  }
  record(value: T): void {
    const entry = this.copy(value);
    while (this.canRedo) {
      this.length--;
      delete this.entries[(this.start + this.length) % this.capacity];
    }
    if (this.length === this.capacity) {
      this.start = (this.start + 1) % this.capacity;
    } else this.length++;
    this.cursor = this.length - 1;
    this.entries[(this.start + this.cursor) % this.capacity] = entry;
  }
  undo(): T | undefined {
    if (!this.canUndo) return;
    const result = this.read(this.cursor - 1);
    this.cursor--;
    return result;
  }
  redo(): T | undefined {
    if (!this.canRedo) return;
    const result = this.read(this.cursor + 1);
    this.cursor++;
    return result;
  }
  clear(): void {
    this.entries.length = this.length = this.start = 0;
    this.cursor = -1;
  }
}
