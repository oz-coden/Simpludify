import { cleanupAll } from "@simpludify/foundation";
import {
  PointerEnter,
  type PointerInfo,
  PointerLeave,
} from "@simpludify/input";
import type { CanvasNode } from "@simpludify/ui";

interface Hover {
  readonly node: CanvasNode;
  info: PointerInfo;
}

/** Uncaptured pointers share the highlighted state but enter and leave independently. */
export class PointerHover {
  private readonly active = new Map<number, Hover>();
  get size(): number {
    return this.active.size;
  }
  has(id: number): boolean {
    return this.active.has(id);
  }

  update(
    node: CanvasNode | undefined,
    info: PointerInfo,
    current: () => boolean,
  ): boolean {
    const id = info.pointerId;
    const previous = this.active.get(id);
    if (previous?.node === node) {
      if (previous) previous.info = info;
      return true;
    }
    this.active.delete(id);
    const next = node ? { node, info } : undefined;
    cleanupAll(
      [
        () => {
          if (!previous) return;
          const old = previous.node;
          old.hovered = [...this.active.values()].some((h) => h.node === old);
          old.changed();
          if (!old.disposed)
            old.events.emit(
              PointerLeave,
              Object.freeze({ ...info, inside: false }),
            );
        },
        () => {
          if (!next?.node.available || this.active.has(id) || !current())
            return;
          this.active.set(id, next);
          next.node.hovered = true;
          next.node.changed();
          if (this.active.get(id) === next && next.node.available)
            next.node.events.emit(
              PointerEnter,
              Object.freeze({ ...info, inside: true }),
            );
        },
      ],
      "Pointer hover handlers failed",
    );
    return current() && this.active.get(id) === next;
  }
  leave(info: PointerInfo): void {
    this.update(undefined, info, () => true);
  }
  releases(invalidOnly: boolean): Array<() => void> {
    const actions: Array<() => void> = [];
    for (const [id, hover] of this.active) {
      if (invalidOnly && hover.node.available) continue;
      actions.push(() => {
        if (this.active.get(id) === hover) this.leave(hover.info);
      });
    }
    return actions;
  }
}
