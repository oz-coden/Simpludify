import { Lifetime } from "../foundation/lifetime";
import type { CanvasNode } from "../ui/canvas-node";
import type { CanvasUI } from "../ui/canvas-ui";
import { ScrollDrag, ScrollPath } from "./pointer-scroll";
import type { PointerTarget } from "./pointer-target";
import type { PointerInfo, ScenePointer } from "./scene-pointer";

export interface PointerScene {
  readonly channel: ScenePointer;
  readonly ui: CanvasUI | undefined;
}

export class CanvasPress {
  readonly kind = "canvas";
  readonly revision: number | undefined;
  private readonly path: ScrollPath;
  private locked = false;
  dragging = false;
  constructor(
    readonly node: CanvasNode,
    readonly ui: CanvasUI,
  ) {
    this.revision = node.control?.revision;
    this.path = new ScrollPath(node, ui);
  }
  get valid(): boolean {
    return (
      this.node.available &&
      this.node.ui === this.ui &&
      this.revision === this.node.control?.revision &&
      this.path.valid
    );
  }
  begin(data: PointerInfo): void {
    const port = this.node.control;
    if (!port?.pointerAxis) return;
    // Publish the lock before invoking a synchronous value listener.
    this.dragging = true;
    if (
      !port.beginPointer(
        data.screen.x / this.ui.scale,
        data.screen.y / this.ui.scale,
      )
    )
      this.dragging = false;
  }
  claim(start: PointerInfo, data: PointerInfo): ScrollDrag | undefined {
    if (this.dragging && !this.locked) {
      const dx = Math.abs(data.screen.x - start.screen.x),
        dy = Math.abs(data.screen.y - start.screen.y);
      if (dx >= this.node.style.dragThreshold && dx > dy) this.locked = true;
    }
    if (this.locked) return;
    const node = this.path.claim(start, data);
    if (node) return new ScrollDrag(node, this.ui);
  }
  move(data: PointerInfo): void {
    if (this.dragging)
      this.node.control?.movePointer(
        data.screen.x / this.ui.scale,
        data.screen.y / this.ui.scale,
      );
  }
  end(cancelled: boolean): void {
    if (this.dragging) this.node.control?.endPointer(cancelled);
  }
}

export type Receiver =
  | { readonly kind: "world" }
  | {
      readonly kind: "virtual";
      readonly target: PointerTarget;
      readonly revision: number;
    }
  | CanvasPress
  | ScrollDrag;

export function receiverNode(owner: Receiver): CanvasNode | undefined {
  return owner.kind === "canvas" || owner.kind === "scroll"
    ? owner.node
    : undefined;
}

/** Capture identity survives the one allowed handoff (Canvas press to scroll). */
export class PointerGesture {
  private readonly scale: number;
  private watch = new Lifetime();
  last: PointerInfo;
  constructor(
    readonly scene: PointerScene,
    readonly start: PointerInfo,
    private receiver: Receiver,
  ) {
    this.scale = scene.ui?.scale ?? 1;
    this.last = start;
  }
  get owner(): Receiver {
    return this.receiver;
  }
  get id(): number {
    return this.start.pointerId;
  }
  get primary(): boolean {
    return this.start.button === 0;
  }
  get valid(): boolean {
    const owner = this.owner;
    switch (owner.kind) {
      case "world":
        return true;
      case "virtual":
        return (
          owner.target.available && owner.target.revision === owner.revision
        );
      default:
        return owner.ui.scale === this.scale && owner.valid;
    }
  }
  observe(cancel: () => void): void {
    const owner = this.owner;
    if (owner.kind === "world") return;
    if (owner.kind === "virtual") {
      this.watch.onDispose(owner.target.onDispose(cancel));
      this.watch.onDispose(
        owner.target.subscribe(() => {
          if (!this.valid) cancel();
        }),
      );
    } else this.watch.onDispose(owner.node.onDispose(cancel));
  }
  transfer(scroll: ScrollDrag, cancel: () => void): void {
    this.watch.dispose();
    this.receiver = scroll;
    this.watch = new Lifetime();
    this.observe(cancel);
  }
  detach(): void {
    this.watch.dispose();
  }
  inside(data: PointerInfo): PointerInfo {
    const owner = this.owner;
    let inside = data.inside;
    if (owner.kind === "virtual") inside = owner.target.contains(data);
    if (owner.kind === "canvas" || owner.kind === "scroll") {
      const { node, ui } = owner;
      const x = data.screen.x / ui.scale,
        y = data.screen.y / ui.scale;
      inside =
        owner.kind === "scroll"
          ? ui.containsNode(node, x, y)
          : ui.hitTest(x, y) === node;
    }
    return Object.freeze({ ...data, inside });
  }
}
