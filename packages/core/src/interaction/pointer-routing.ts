import { EngineError } from "../foundation/diagnostics";
import { cleanupAll, Lifetime } from "../foundation/lifetime";
import type { CanvasNode } from "../ui/canvas-node";
import type { CanvasUI } from "../ui/canvas-ui";
import {
  CanvasPress,
  PointerGesture,
  type PointerScene,
  type Receiver,
  receiverNode,
} from "./pointer-gesture";
import { PointerHover } from "./pointer-hover";
import { PointerPresses } from "./pointer-presses";
import { ScrollDrag } from "./pointer-scroll";
import {
  PointerCancel,
  PointerClick,
  PointerDown,
  type PointerInfo,
  PointerMove,
  PointerUp,
  type ScenePointer,
} from "./scene-pointer";

const events = {
  down: PointerDown,
  move: PointerMove,
  up: PointerUp,
  cancel: PointerCancel,
  click: PointerClick,
};

/** @internal Device-independent dispatch and capture ownership. DOM is only an adapter. */
export class PointerRouting {
  private readonly suppressed = new Set<number>();
  private readonly gestures = new Map<number, PointerGesture>();
  private readonly hover = new PointerHover();
  private readonly presses = new PointerPresses();
  private scene: (PointerScene & { subscriptions: Lifetime }) | undefined;
  private deliveries = 0;
  private disposed = false;
  constructor(private readonly released: (id: number) => void = () => {}) {}
  get diagnostics() {
    let scrollDrags = 0,
      controlDrags = 0,
      virtualDrags = 0;
    for (const { owner } of this.gestures.values()) {
      if (owner.kind === "scroll") scrollDrags++;
      if (owner.kind === "virtual") virtualDrags++;
      if (owner.kind === "canvas" && owner.dragging) controlDrags++;
    }
    return {
      captures: this.gestures.size,
      suppressedPointers: this.suppressed.size,
      hoverPointers: this.hover.size,
      ...this.presses.diagnostics,
      deliveries: this.deliveries,
      scrollDrags,
      controlDrags,
      virtualDrags,
    };
  }
  setScene(channel: ScenePointer, ui?: CanvasUI): void {
    if (this.disposed)
      throw new EngineError(
        "OWNER_DISPOSED",
        "Pointer routing has been disposed",
      );
    const subscriptions = new Lifetime();
    const scene = { channel, ui, subscriptions };
    const reset = () => {
      if (this.scene === scene) this.reset();
      else subscriptions.dispose();
    };
    try {
      subscriptions.onDispose(channel.onDispose(reset));
      if (ui) {
        subscriptions.onDispose(ui.onDispose(reset));
        subscriptions.onDispose(
          ui.subscribe(() => {
            if (this.scene === scene) this.prune(ui);
          }),
        );
      }
      this.reset();
      // Reentrant switches and disposal during release take precedence.
      if (this.disposed || this.scene || subscriptions.disposed) {
        subscriptions.dispose();
        return;
      }
      this.scene = scene;
    } catch (error) {
      subscriptions.dispose();
      throw error;
    }
  }
  private validate(data: PointerInfo): void {
    if (
      !Number.isInteger(data.pointerId) ||
      !Number.isFinite(data.screen.x) ||
      !Number.isFinite(data.screen.y)
    ) {
      this.cancel(data.pointerId, false);
      throw new EngineError(
        "INVALID_UI",
        "Pointer identity and coordinates must be finite",
      );
    }
  }
  /** Host-local screen units, normalized by the UI scale. */
  scroll(x: number, y: number, dx: number, dy: number): boolean {
    const ui = this.scene?.ui;
    return (
      ui?.scrollAt(x / ui.scale, y / ui.scale, dx / ui.scale, dy / ui.scale) ??
      false
    );
  }
  hasHover(id: number): boolean {
    return this.hover.has(id);
  }
  has(id: number): boolean {
    return this.gestures.has(id);
  }
  owns(id: number): boolean {
    return this.has(id) || this.suppressed.has(id);
  }
  /** @internal Mouse bindings observe world ownership without claiming a second gesture. */
  worldOwns(id: number): boolean {
    return this.gestures.get(id)?.owner.kind === "world";
  }
  private emit(
    g: PointerGesture,
    owner: Receiver,
    phase: keyof typeof events,
    info: PointerInfo,
  ): void {
    if (owner.kind === "virtual") {
      if (phase !== "click") {
        this.deliveries++;
        owner.target.deliver(phase, info);
      }
      return;
    }
    const node = receiverNode(owner);
    if (g.scene.channel.disposed || node?.disposed) return;
    this.deliveries++;
    (node?.events ?? g.scene.channel.events).emit(events[phase], info);
  }
  private occupied(receiver: Receiver): boolean {
    // Only live captures hold a lock. No parallel indexes to repair after callbacks.
    for (const { owner } of this.gestures.values()) {
      if (
        owner.kind === "scroll" &&
        receiver.kind === "scroll" &&
        owner.node === receiver.node
      )
        return true;
      if (
        owner.kind === "canvas" &&
        owner.dragging &&
        receiver.kind === "canvas" &&
        owner.node === receiver.node
      )
        return true;
      if (
        owner.kind === "virtual" &&
        receiver.kind === "virtual" &&
        owner.target === receiver.target
      )
        return true;
    }
    return false;
  }
  private current(g: PointerGesture): boolean {
    return this.gestures.get(g.id) === g;
  }
  private cancelCurrent(g: PointerGesture): void {
    if (this.current(g)) this.cancel(g.id);
  }
  down(data: PointerInfo): CanvasNode | undefined {
    this.validate(data);
    const scene = this.scene,
      id = data.pointerId;
    if (!scene || scene.channel.disposed) return;
    if (this.has(id)) this.cancel(id);
    if (scene !== this.scene || this.has(id)) return;
    this.suppressed.delete(id);
    const { ui, channel } = scene;
    const pick = ui?.pick(data.screen.x / ui.scale, data.screen.y / ui.scale);
    const node = pick?.node,
      bar = pick?.bar,
      primary = data.button === 0;
    let owner: Receiver;
    if (node && ui) {
      owner =
        bar && primary
          ? new ScrollDrag(node, ui, { bar, start: data })
          : new CanvasPress(node, ui);
    } else {
      const target = primary ? channel.pickTarget(data) : undefined;
      if (!target && !data.inside) return;
      owner = target
        ? { kind: "virtual", target, revision: target.revision }
        : { kind: "world" };
    }
    if (primary && ((bar && !bar.enabled) || this.occupied(owner))) {
      this.suppressed.add(id);
      return node;
    }
    const g = new PointerGesture(scene, data, owner);
    this.gestures.set(id, g);
    try {
      g.observe(() => this.cancelCurrent(g));
    } catch (error) {
      this.cancelCurrent(g);
      throw error;
    }
    cleanupAll(
      [
        () => {
          if (owner.kind === "canvas" && primary) owner.begin(data);
          if (owner.kind === "scroll") owner.node.stopScroll();
        },
        () => {
          if (this.current(g) && node?.interactive && primary)
            this.presses.pointer(node, g, true);
        },
        () => {
          if (this.current(g) && (!node || node.available))
            this.emit(g, owner, "down", g.inside(data));
        },
        () => {
          if (this.current(g) && owner.kind === "scroll") owner.page();
        },
      ],
      "Pointer down handlers failed",
    );
    return node;
  }
  move(data: PointerInfo): void {
    this.validate(data);
    const id = data.pointerId;
    if (this.suppressed.has(id)) return;
    const g = this.gestures.get(id);
    if (g) {
      this.moveCaptured(g, data);
      return;
    }
    const scene = this.scene;
    if (!scene || scene.channel.disposed) return;
    const ui = scene.ui;
    const node = ui?.hitTest(
      data.screen.x / ui.scale,
      data.screen.y / ui.scale,
    );
    if (
      !this.hover.update(
        node,
        data,
        () => this.scene === scene && !this.owns(id),
      )
    )
      return;
    if (node?.available) {
      this.deliveries++;
      node.events.emit(PointerMove, Object.freeze({ ...data, inside: true }));
    } else if (!node && data.inside) {
      this.deliveries++;
      scene.channel.events.emit(PointerMove, data);
    }
  }
  private moveCaptured(g: PointerGesture, data: PointerInfo): void {
    if (g.primary && g.owner.kind === "canvas") {
      const scroll = g.owner.claim(g.start, data);
      if (scroll) {
        if (this.occupied(scroll)) {
          this.cancel(g.id);
          return;
        }
        const previous = g.owner;
        g.transfer(scroll, () => this.cancelCurrent(g));
        cleanupAll(
          [
            () => previous.end(true),
            () => this.presses.pointer(previous.node, g, false),
            () =>
              this.emit(
                g,
                previous,
                "cancel",
                Object.freeze({ ...data, inside: false }),
              ),
            () => {
              if (this.current(g)) this.emit(g, scroll, "down", g.inside(data));
            },
          ],
          "Scroll ownership transfer failed",
        );
      }
    }
    if (!this.current(g)) return;
    const owner = g.owner,
      last = g.last;
    g.last = data;
    if (owner.kind === "scroll" && !owner.move(last, data)) {
      this.cancelCurrent(g);
      return;
    }
    if (owner.kind === "canvas") owner.move(data);
    if (this.current(g)) this.emit(g, owner, "move", g.inside(data));
  }
  leave(data: PointerInfo): void {
    if (!this.has(data.pointerId)) this.hover.leave(data);
  }
  up(data: PointerInfo): void {
    this.validate(data);
    const id = data.pointerId;
    if (this.suppressed.delete(id)) return;
    const g = this.gestures.get(id);
    if (!g) return;
    try {
      if (
        data.screen.x !== g.last.screen.x ||
        data.screen.y !== g.last.screen.y
      )
        this.moveCaptured(g, data);
      if (this.current(g)) this.finish(g, g.inside(data));
    } catch (error) {
      if (this.current(g)) {
        try {
          this.finish(g);
        } catch (cleanup) {
          throw new AggregateError([error, cleanup], "Pointer release failed");
        }
      }
      throw error;
    } finally {
      if (!this.has(id)) this.suppressed.delete(id);
    }
  }
  cancel(id: number, retainOwnership = true): void {
    if (!retainOwnership) this.suppressed.delete(id);
    const g = this.gestures.get(id);
    if (!g) return;
    if (retainOwnership) this.suppressed.add(id);
    this.finish(g);
  }
  /** Remove ownership before callbacks. Every exit releases the exact same resources. */
  private finish(g: PointerGesture, up?: PointerInfo): void {
    this.gestures.delete(g.id);
    const owner = g.owner,
      node = receiverNode(owner);
    const live = () => this.scene === g.scene && !this.owns(g.id) && g.valid;
    const click = () =>
      up?.inside &&
      g.primary &&
      owner.kind !== "scroll" &&
      owner.kind !== "virtual" &&
      live();
    cleanupAll(
      [
        () => g.detach(),
        () => {
          if (owner.kind === "scroll") owner.finish(g.last, up);
        },
        () => this.released(g.id),
        () => {
          if (owner.kind === "canvas") owner.end(!up);
        },
        () => {
          if (node) this.presses.pointer(node, g, false);
        },
        () => {
          if (!up)
            this.emit(
              g,
              owner,
              "cancel",
              Object.freeze({ ...g.last, inside: false }),
            );
          else if (live()) this.emit(g, owner, "up", up);
        },
        () => {
          if (up && click()) this.emit(g, owner, "click", up);
        },
        () => {
          if (node && click()) node.activate("pointer");
        },
      ],
      up ? "Pointer up handlers failed" : "Pointer cancel handlers failed",
    );
  }
  private accepts(node: CanvasNode): boolean {
    const ui = this.scene?.ui;
    return (
      !!ui &&
      node.ui === ui &&
      node.interactive &&
      node.available &&
      node.style.pointerEvents === "auto"
    );
  }
  /** Control-specific keys take priority over ancestor scrolling. Hosts preserve Tab and native editor input. */
  controlKey(node: CanvasNode, code: string): boolean {
    const port = node.control;
    if (!this.accepts(node) || !port?.keys.includes(code)) return false;
    port.key(code);
    return true;
  }
  hasKey(node: CanvasNode, code: string): boolean {
    return this.presses.hasKey(node, code);
  }
  key(node: CanvasNode, code: string, down: boolean): void {
    const scene = this.scene;
    if (this.accepts(node))
      this.presses.key(node, code, down, () => this.scene === scene);
  }
  releaseKeys(node: CanvasNode): void {
    this.presses.releaseKeys(node);
  }
  private cancellations(
    matches: (g: PointerGesture) => boolean,
  ): Array<() => void> {
    return [...this.gestures.values()]
      .filter(matches)
      .map((g) => () => this.cancelCurrent(g));
  }
  private prune(ui: CanvasUI): void {
    cleanupAll(
      [
        ...this.cancellations((g) => !g.valid),
        ...this.hover.releases(true),
        ...this.presses.releases(ui),
      ],
      "Invalid pointer cleanup failed",
    );
  }
  private releaseAll(ui: CanvasUI | undefined): void {
    cleanupAll(
      [
        () => ui?.stopMotion(),
        ...this.cancellations(() => true),
        ...this.hover.releases(false),
        ...this.presses.releases(),
      ],
      "Pointer release failed",
    );
  }
  release(): void {
    this.releaseAll(this.scene?.ui);
  }
  /** @internal Host focus changes interrupt virtual devices without changing Canvas editing rules. */
  releaseVirtual(): void {
    cleanupAll(
      this.cancellations((g) => g.owner.kind === "virtual"),
      "Virtual pointer release failed",
    );
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.reset();
    } finally {
      this.suppressed.clear();
    }
  }
  reset(): void {
    const scene = this.scene;
    this.scene = undefined;
    cleanupAll(
      [() => scene?.subscriptions.dispose(), () => this.releaseAll(scene?.ui)],
      "Pointer routing cleanup failed",
    );
  }
}
