import { EngineError } from "../foundation/diagnostics";
import { defineEvent, EventBus } from "../foundation/events";
import {
  cleanupAll,
  Lifetime,
  type LifetimeOwner,
} from "../foundation/lifetime";
import type { ScreenPoint, WorldPoint } from "../graphics/coordinates";
import type { Scene } from "../scene/scene";
import type { PointerTarget, PointerTargetProvider } from "./pointer-target";
/** Snapshot coordinates at DOM delivery. Screen is host CSS units; world includes the current Camera. */
export interface PointerInfo {
  readonly pointerId: number;
  readonly pointerType: string;
  readonly button: number;
  readonly buttons: number;
  readonly screen: ScreenPoint;
  readonly world: WorldPoint;
  /** Inside the original UI target's current clipped hit area, or the world viewport clip. */
  readonly inside: boolean;
  /** Monotonic Host seconds; omit when unavailable (momentum then stays off). */
  readonly time?: number;
}
export const PointerDown = defineEvent<PointerInfo>("PointerDown");
export const PointerMove = defineEvent<PointerInfo>("PointerMove");
export const PointerUp = defineEvent<PointerInfo>("PointerUp");
export const PointerCancel = defineEvent<PointerInfo>("PointerCancel");
export const PointerEnter = defineEvent<PointerInfo>("PointerEnter");
export const PointerLeave = defineEvent<PointerInfo>("PointerLeave");
export const PointerClick = defineEvent<PointerInfo>("PointerClick");
/** Scene-scoped world input. UI gestures are never delivered here. */
export class ScenePointer implements LifetimeOwner {
  private readonly lifetime = new Lifetime();
  readonly events = new EventBus();
  private readonly removeScene: () => void;
  private targets: PointerTargetProvider | undefined;
  /** @internal Exactly one Scene virtual-input provider shares the existing router. */
  attachTargets(provider: PointerTargetProvider): () => void {
    if (this.disposed || this.targets)
      throw new EngineError(
        "INVALID_VIRTUAL_INPUT",
        "Scene already has virtual input or is disposed",
      );
    this.targets = provider;
    return () => {
      if (this.targets === provider) this.targets = undefined;
    };
  }
  /** @internal */ pickTarget(data: PointerInfo): PointerTarget | undefined {
    return this.targets?.disposed ? undefined : this.targets?.pick(data);
  }
  constructor(readonly scene: Scene) {
    this.removeScene = scene.onDispose(() => this.dispose());
  }
  get disposed(): boolean {
    return this.lifetime.disposed;
  }
  onDispose(callback: () => void): () => void {
    return this.lifetime.onDispose(callback);
  }
  dispose(): void {
    if (this.disposed) return;
    cleanupAll(
      [
        () => this.lifetime.dispose(),
        () => this.events.dispose(),
        this.removeScene,
      ],
      "Scene pointer cleanup failed",
    );
  }
}
