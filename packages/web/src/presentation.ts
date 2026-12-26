import { EngineError } from "@simpludify/foundation";
import type { ViewTransform } from "@simpludify/graphics";
import type { PointerRouting } from "@simpludify/pointer";
import type { PreparedScene } from "@simpludify/runtime";
import { HostLifetime, waitFor } from "./host-lifetime";
import type {
  CanvasPresentation,
  VirtualInputPresentation,
  WebRendererPort,
} from "./renderer-port";
import type { SceneSession } from "./scene-session";
import { type MountedUI, mountUI } from "./ui";

/** One mount, including the detached preparation phase. Each release has one owner. */
export class ScenePresentation {
  private readonly lifetime: HostLifetime;
  private readonly ended = new AbortController();
  private overlay: MountedUI | undefined;
  private canvas: CanvasPresentation | undefined;
  private virtual: VirtualInputPresentation | undefined;
  private world: PreparedScene | undefined;
  constructor(
    readonly session: SceneSession,
    private readonly renderer: WebRendererPort,
    private readonly routing: PointerRouting,
    private readonly report: (error: unknown) => void,
  ) {
    this.lifetime = new HostLifetime(report);
    this.lifetime.add(session.scene.onDispose(() => this.dispose()));
  }
  async prepare(): Promise<void> {
    const { scene, nodes, canvas, signal } = this.session;
    const preparing = this.renderer.prepare(scene).then((world) => {
      // A late result is released immediately if rollback already ran.
      this.world = world;
      this.lifetime.add(() => {
        this.world = undefined;
        world.dispose();
      });
    });
    await waitFor(preparing, signal);
    signal.throwIfAborted();
    const overlay = mountUI(nodes, this.report);
    this.overlay = overlay;
    this.lifetime.add(() => {
      this.overlay = undefined;
      overlay.dispose();
    });
    if (canvas) {
      canvas.setErrorHandler(this.report);
      if (!this.renderer.prepareCanvasUI)
        throw new EngineError(
          "RENDERER_CAPABILITY",
          "Renderer does not support Canvas UI",
        );
      const visual = this.renderer.prepareCanvasUI(canvas, this.routing);
      this.canvas = visual;
      this.lifetime.add(() => {
        this.canvas = undefined;
        visual.dispose();
      });
    }
    this.lifetime.add(() => this.virtual?.dispose());
    this.ensureVirtual();
    signal.throwIfAborted();
  }
  private ensureVirtual(): void {
    const input = this.session.currentVirtual;
    if (this.virtual || !input?.controls.length || this.ended.signal.aborted)
      return;
    if (!this.renderer.prepareVirtualInput)
      throw new EngineError(
        "RENDERER_CAPABILITY",
        "Renderer does not support virtual input presentation",
      );
    const visual = this.renderer.prepareVirtualInput(input);
    if (input.disposed || this.ended.signal.aborted) {
      visual.dispose();
      return;
    }
    const dispose = () => {
      if (this.virtual !== owned) return;
      this.virtual = undefined;
      off();
      visual.dispose();
    };
    const off = input.onDispose(dispose);
    const owned = { update: () => visual.update(), dispose };
    this.virtual = owned;
  }
  mount(host: HTMLElement): void {
    if (!this.overlay)
      throw new EngineError("GAME_NOT_READY", "Missing prepared overlay");
    this.routing.setScene(this.session.pointer, this.session.canvas);
    host.append(this.overlay.element);
  }
  layout(width: number, height: number): void {
    this.canvas?.update(width, height);
  }
  render(view: ViewTransform): void {
    this.ensureVirtual();
    this.virtual?.update();
    this.world?.render(view);
  }
  async ready(): Promise<void> {
    const signal = this.ended.signal;
    signal.throwIfAborted();
    await waitFor(this.world?.ready?.() ?? Promise.resolve(), signal);
    signal.throwIfAborted();
  }
  dispose(): void {
    if (this.ended.signal.aborted) return;
    this.ended.abort(
      new EngineError("GAME_DISPOSED", "Scene presentation has been disposed"),
    );
    this.lifetime.dispose();
  }
}
