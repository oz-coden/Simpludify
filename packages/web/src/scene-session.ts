import { EngineError } from "@simpludify/foundation";
import {
  type ActionBindings,
  ActionController,
  type ActionSet,
  type InputSystem,
  ScenePointer,
  VirtualInput,
} from "@simpludify/input";
import type { Actor, Scene, SceneRetention } from "@simpludify/scene";
import type { ViewTransform } from "@simpludify/spatial";
import type { TweenScheduler } from "@simpludify/time";
import {
  type CanvasNode,
  CanvasUI,
  type CanvasUIOptions,
} from "@simpludify/ui";
import type { AssetScope } from "./assets";
import { RenderHooks } from "./render-hooks";
import type { UINode } from "./ui";

export interface SceneContext {
  readonly scene: Scene;
  readonly assets: AssetScope;
  readonly signal: AbortSignal;
  readonly tweens: TweenScheduler;
  readonly presentationTweens: TweenScheduler;
  /** Keep this scene stepping until the returned release function is called. */
  requestContinuousFrames(): () => void;
  add<T extends Actor>(actor: T): T;
  ui(...nodes: UINode[]): void;
  canvasUI(root: CanvasNode, options?: CanvasUIOptions): CanvasUI;
  readonly pointer: ScenePointer;
  readonly virtualInput: VirtualInput;
  actions<A extends ActionSet>(
    actions: A,
    bindings?: ActionBindings<A>,
  ): ActionController<A>;
  onBeforeRender(callback: () => void): () => void;
  onAfterRender(callback: (view: ViewTransform) => void): () => void;
  onUpdate(callback: (seconds: number) => void): () => void;
  onActivate(callback: () => void): () => void;
  onDeactivate(callback: () => void): () => void;
  onDispose(callback: () => void): () => void;
}
export type SceneSetup = (context: SceneContext) => void | Promise<void>;

/** Models survive retention. DOM and renderer resources belong to a presentation. */
export class SceneSession {
  readonly hooks = new RenderHooks();
  readonly signal: AbortSignal;
  readonly nodes: UINode[] = [];
  readonly pointer: ScenePointer;
  canvas: CanvasUI | undefined;
  private virtual: VirtualInput | undefined;
  private requests = 0;
  constructor(
    readonly scene: Scene,
    readonly retention: SceneRetention,
    private readonly input: InputSystem,
    shutdown: AbortSignal,
    private readonly ownedCanvas: WeakSet<CanvasUI>,
    private activityChanged?: (session: SceneSession) => void,
  ) {
    this.pointer = new ScenePointer(scene);
    const controller = new AbortController();
    this.signal = AbortSignal.any([shutdown, controller.signal]);
    if (activityChanged) {
      const changed = () => this.activityChanged?.(this);
      scene.tweens.onActivityChange(changed);
      scene.presentationTweens.onActivityChange(changed);
    }
    scene.onDispose(() => {
      // An application may still hold a release function after the scene is gone.
      this.hooks.clear();
      this.activityChanged = undefined;
      this.requests = 0;
      controller.abort(
        new EngineError("SCENE_DISPOSED", "Scene has been disposed", {
          sceneId: scene.id,
        }),
      );
      this.nodes.length = 0;
      this.canvas = undefined;
      this.virtual = undefined;
    });
  }
  get needsSimulation(): boolean {
    return this.requests > 0 || this.scene.tweens.running;
  }
  requestContinuousFrames(): () => void {
    this.signal.throwIfAborted();
    if (!this.activityChanged) return () => {};
    if (++this.requests === 1) this.activityChanged(this);
    let released = false;
    return () => {
      if (released || this.signal.aborted) return;
      released = true;
      if (--this.requests === 0) this.activityChanged?.(this);
    };
  }
  get currentVirtual(): VirtualInput | undefined {
    return this.virtual?.disposed ? undefined : this.virtual;
  }
  get virtualInput(): VirtualInput {
    if (!this.virtual || this.virtual.disposed)
      this.virtual = new VirtualInput(this.pointer, this.input);
    return this.virtual;
  }
  actions<A extends ActionSet>(
    actions: A,
    bindings?: ActionBindings<A>,
  ): ActionController<A> {
    return new ActionController(actions, {
      scene: this.scene,
      input: this.input,
      ...(bindings === undefined ? {} : { bindings }),
    });
  }
  canvasUI(root: CanvasNode, options?: CanvasUIOptions): CanvasUI {
    if (this.canvas)
      throw new EngineError("UI_OWNERSHIP", "A Scene has one Canvas UI root");
    this.canvas = new CanvasUI(this.scene, root, options);
    this.ownedCanvas.add(this.canvas);
    return this.canvas;
  }
  context(assets: AssetScope): SceneContext {
    const session = this,
      scene = this.scene;
    return {
      scene,
      assets,
      signal: this.signal,
      requestContinuousFrames: () => session.requestContinuousFrames(),
      pointer: this.pointer,
      get tweens() {
        return scene.tweens;
      },
      get presentationTweens() {
        return scene.presentationTweens;
      },
      get virtualInput() {
        return session.virtualInput;
      },
      add: (actor) => scene.add(actor),
      ui: (...nodes) => {
        session.signal.throwIfAborted();
        session.nodes.push(...nodes);
      },
      canvasUI: (root, options) => session.canvasUI(root, options),
      actions: (actions, bindings) => session.actions(actions, bindings),
      onBeforeRender: (callback) => {
        session.signal.throwIfAborted();
        return session.hooks.before.subscribe(callback);
      },
      onAfterRender: (callback) => {
        session.signal.throwIfAborted();
        return session.hooks.after.subscribe(callback);
      },
      onUpdate: (callback) => scene.onUpdate(callback),
      onActivate: (callback) => scene.onActivate(callback),
      onDeactivate: (callback) => scene.onDeactivate(callback),
      onDispose: (callback) => scene.onDispose(callback),
    };
  }
}
