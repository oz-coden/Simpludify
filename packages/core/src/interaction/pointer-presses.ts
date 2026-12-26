import { cleanupAll } from "../foundation/lifetime";
import type { CanvasNode } from "../ui/canvas-node";
import type { CanvasUI } from "../ui/canvas-ui";

interface Press {
  readonly pointers: Set<object>;
  readonly keys: Set<string>;
  readonly revision: number | undefined;
}

/** One held edge per node, regardless of how many touches and keys overlap. */
export class PointerPresses {
  private readonly active = new Map<CanvasNode, Press>();
  get diagnostics() {
    let keyboardNodes = 0;
    for (const press of this.active.values())
      if (press.keys.size) keyboardNodes++;
    return { heldNodes: this.active.size, keyboardNodes };
  }
  private acquire(node: CanvasNode): Press {
    let press = this.active.get(node);
    if (!press) {
      press = {
        pointers: new Set(),
        keys: new Set(),
        revision: node.control?.revision,
      };
      this.active.set(node, press);
    }
    return press;
  }
  private sync(node: CanvasNode, press: Press): void {
    const held = press.pointers.size > 0 || press.keys.size > 0;
    if (!held) this.active.delete(node);
    if (node.kind === "hold-button") node.setHeld(held);
    else if (node.held !== held) {
      node.held = held;
      node.changed();
    }
  }
  // Use the capture itself as a token. IDs can be reused inside a release callback.
  pointer(node: CanvasNode, token: object, down: boolean): void {
    const press = down ? this.acquire(node) : this.active.get(node);
    if (!press) return;
    if (down) press.pointers.add(token);
    else if (!press.pointers.delete(token)) return;
    this.sync(node, press);
  }
  hasKey(node: CanvasNode, code: string): boolean {
    return this.active.get(node)?.keys.has(code) ?? false;
  }
  key(
    node: CanvasNode,
    code: string,
    down: boolean,
    current: () => boolean,
  ): void {
    if (code !== "Space" && code !== "Enter") return;
    if (down) {
      const press = this.acquire(node);
      press.keys.add(code);
      this.sync(node, press);
      return;
    }
    const press = this.active.get(node);
    if (!press?.keys.delete(code)) return;
    cleanupAll(
      [
        () => this.sync(node, press),
        () => {
          if (
            current() &&
            node.kind !== "hold-button" &&
            node.available &&
            node.control?.revision === press.revision
          )
            node.activate("keyboard");
        },
      ],
      "UI keyboard handlers failed",
    );
  }
  releaseKeys(node: CanvasNode): void {
    const press = this.active.get(node);
    if (!press?.keys.size) return;
    press.keys.clear();
    this.sync(node, press);
  }
  /** Snapshot before callbacks so a new press is never swept by an old release. */
  releases(ui?: CanvasUI): Array<() => void> {
    const actions: Array<() => void> = [];
    for (const [node, press] of this.active) {
      if (!press.keys.size) continue;
      if (
        ui &&
        node.ui === ui &&
        node.available &&
        node.style.pointerEvents === "auto" &&
        node.control?.revision === press.revision
      )
        continue;
      actions.push(() => {
        if (this.active.get(node) === press) this.releaseKeys(node);
      });
    }
    return actions;
  }
}
