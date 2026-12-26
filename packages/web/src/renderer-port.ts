import type { VirtualInput } from "@simpludify/input";
import type { PointerRouting } from "@simpludify/pointer";
import type { RendererPort } from "@simpludify/runtime";
import type { Scene } from "@simpludify/scene";
import type { CanvasNode, CanvasUI } from "@simpludify/ui";
import type { WorldMaskRegion } from "./world-mask";

/** Host-local CSS pixels. A retained UI can acquire a new presentation. */
export interface CanvasPresentation {
  update(width: number, height: number): void;
  focus(node: CanvasNode): void;
  dispose(): void;
}

export interface VirtualInputPresentation {
  update(): void;
  dispose(): void;
}

/** Optional capabilities belong to the Web host. Core renderers can implement just RendererPort. */
export interface WebRendererPort extends RendererPort {
  /** Optional completion after synchronous owner disposal. */
  whenReleased?(): Promise<void>;
  prepareCanvasUI?(ui: CanvasUI, routing: PointerRouting): CanvasPresentation;
  prepareVirtualInput?(input: VirtualInput): VirtualInputPresentation;
  /** Receives a validated copy. Preserve the mask across reactivation of this Scene. */
  setWorldMask?(scene: Scene, regions?: readonly WorldMaskRegion[]): void;
}
