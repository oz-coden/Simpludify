import type { ViewTransform } from "@simpludify/spatial";

/** Snapshot each phase independently. Removing a pending callback takes effect immediately. */
class Phase<T> {
  private entries = new Set<(value: T) => void>();
  subscribe(callback: (value: T) => void) {
    const entry = (value: T) => callback(value);
    this.entries.add(entry);
    return () => {
      this.entries.delete(entry);
    };
  }
  run(value: T) {
    if (!this.entries.size) return;
    for (const entry of [...this.entries])
      if (this.entries.has(entry)) entry(value);
  }
  clear() {
    this.entries.clear();
  }
}

export class RenderHooks {
  readonly before = new Phase<void>();
  readonly after = new Phase<ViewTransform>();
  clear() {
    this.before.clear();
    this.after.clear();
  }
}
