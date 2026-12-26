import {
  type ActionBindings,
  type ActionController,
  type ActionSet,
  type Actor,
  type Camera,
  type CanvasNode,
  type CanvasUI,
  type CanvasUIOptions,
  Engine,
  EngineError,
  type InputCapture,
  type InputCaptureOptions,
  Logger,
  type LoggerOptions,
  type ReplayPlayer,
  type Scene,
  type ScenePointer,
  type SceneRetention,
  SceneState,
  type ScreenPoint,
  screenToWorld,
  type TweenScheduler,
  type Viewport,
  type ViewTransform,
  type VirtualInput,
  type WorldPoint,
  worldToScreen,
} from "@simpludify/core";
import { browserAssetAdapter, createImagePool } from "./asset-loaders";
import {
  type AssetHandle,
  type AssetOptions,
  AssetScope,
  AssetStore,
} from "./assets";
import { GameAudio } from "./audio";
import {
  type ClockOptions,
  GameClock,
  type PlaybackOptions,
} from "./game-clock";
import { resolveTheme } from "./game-theme";
import { GameView, type ViewOptions } from "./game-view";
import { GamepadInput } from "./gamepads";
import { HostLifetime, waitFor } from "./host-lifetime";
import { BrowserInput } from "./input";
import { InputCaptureManager } from "./input-capture";
import { Navigation, type SceneOptions } from "./navigation";
import { BrowserPointer } from "./pointer";
import { ScenePresentation } from "./presentation";
import { PixiRenderer } from "./renderer";
import type { WebRendererPort } from "./renderer-port";
import { SceneSession, type SceneSetup } from "./scene-session";
import type { Theme, ThemeTokens, UINode } from "./ui";
import { blocksGameKeyboard } from "./ui-keyboard";
import { copyWorldMask, type WorldMaskRegion } from "./world-mask";

export type { PlaybackOptions } from "./game-clock";
export type { SceneOptions } from "./navigation";
export type { SceneContext, SceneSetup } from "./scene-session";
export type ActiveInputDevice = "keyboard" | "mouse" | "touch" | "gamepad";

export interface GameLoggingOptions extends Omit<LoggerOptions, "sink"> {
  /** Controls Console output only. Diagnostic subscribers remain active. */
  readonly console?: boolean;
}
export interface GameOptions extends ViewOptions, ClockOptions {
  parent?: HTMLElement;
  theme?: Theme;
  tokens?: Partial<ThemeTokens>;
  seed?: number;
  renderer?: (host: HTMLElement) => WebRendererPort;
  logging?: GameLoggingOptions;
  assets?: AssetOptions;
  sceneRetention?: SceneRetention;
}
export class Game<SceneId extends string = string> {
  readonly engine: Engine;
  readonly element: HTMLDivElement;
  readonly camera: Camera;
  readonly gamepads: GamepadInput;
  readonly logger: Logger;
  readonly assets: AssetScope;
  readonly audio: GameAudio;
  private inputDevice: ActiveInputDevice | undefined;
  /** Most recent accepted physical input on this Game. */
  get lastInputDevice(): ActiveInputDevice | undefined {
    return this.dead ? undefined : this.inputDevice;
  }
  private readonly defaultFont: string;
  private fontUse: AssetHandle<"font"> | undefined;
  private readonly imagePool = createImagePool();
  private readonly assetStore: AssetStore;

  private readonly renderer: WebRendererPort;
  private readonly captures: InputCaptureManager;
  private readonly pointers: BrowserPointer;
  private readonly clock: GameClock;
  private readonly surface: GameView;
  private readonly navigation: Navigation<SceneId>;
  private active: SceneSession;
  private presentation: ScenePresentation | undefined;
  private readonly shutdown = new AbortController();
  private readonly resources: HostLifetime;
  private readonly errorBox: HTMLParagraphElement;
  private startPromise: Promise<void> | undefined;
  private ready = false;
  private rendererReady = false;
  private rendering = false;
  private committing = false;
  private get dead(): boolean {
    return this.shutdown.signal.aborted;
  }
  private get current(): SceneSession {
    const candidate = this.navigation.staging;
    return candidate?.scene === this.engine.scene ? candidate : this.active;
  }
  constructor(options: GameOptions = {}) {
    const tokens = resolveTheme(options);
    this.defaultFont = tokens.font;
    this.surface = new GameView(options);
    this.camera = this.surface.camera;
    const { console: consoleEnabled = true, ...logging } =
      options.logging ?? {};
    this.logger = new Logger({
      ...logging,
      ...(consoleEnabled
        ? { sink: (entry) => console[entry.level](entry.message) }
        : {}),
    });
    this.engine = new Engine(
      options.seed === undefined ? {} : { seed: options.seed },
    );

    this.clock = new GameClock(this.engine, options);
    const create = (scene: Scene, retention: SceneRetention) =>
      new SceneSession(
        scene,
        retention,
        this.engine.input,
        this.shutdown.signal,
        this.surface.ownedCanvas,
      );
    this.active = create(this.engine.scene, "dispose");
    this.assetStore = new AssetStore(
      browserAssetAdapter(this.imagePool, (data) => this.audio.decode(data)),
      this.logger,
      document.baseURI,
      options.assets,
    );
    this.assets = new AssetScope(this.assetStore, undefined, true);
    this.element = document.createElement("div");
    this.element.className = "simpludify";
    this.element.tabIndex = 0;
    this.element.setAttribute(
      "aria-label",
      "Game. Focus this area to use movement keys.",
    );
    for (const [name, value] of Object.entries(tokens))
      this.element.style.setProperty(`--s-${name}`, value);
    this.errorBox = document.createElement("p");
    this.errorBox.className = "s-error";
    this.errorBox.setAttribute("role", "alert");
    this.errorBox.hidden = true;
    this.element.append(this.errorBox);

    this.navigation = new Navigation(
      {
        shutdown: this.shutdown.signal,
        assets: this.assets,
        create,
        present: (session, commit) => this.present(session, commit),
        failed: (error) => this.reportPreparation(error),
        cleanupError: this.report,
      },
      options.sceneRetention,
    );
    const resources = new HostLifetime(this.report);
    this.resources = resources;
    resources.add(() => this.imagePool.dispose());
    resources.add(() => this.assetStore.dispose());
    resources.add(() => this.fontUse?.release());
    resources.add(() => this.engine.dispose());
    resources.add(() => this.element.remove());
    try {
      (options.parent ?? document.body).append(this.element);
      this.audio = new GameAudio(this.element, this.assetStore, this.logger);
      resources.add(() => this.audio.dispose());
      this.renderer =
        options.renderer?.(this.element) ??
        new PixiRenderer(
          this.element,
          tokens.background,
          (error) => this.report(error, "engine.renderer"),
          { store: this.assetStore, images: this.imagePool },
        );

      resources.add(() => this.renderer.dispose());
      resources.add(() => this.presentation?.dispose());
      this.captures = new InputCaptureManager(
        this.element,
        this.engine.input,
        () => this.engine.scene,
        () => this.pointers.release(),
        (error) => this.report(error, "engine.input"),
      );
      resources.add(() => this.captures.dispose());
      const keyboard = new BrowserInput(this.element, this.engine.input, () => {
        this.inputDevice = "keyboard";
      });
      resources.add(() => keyboard.dispose());
      this.gamepads = new GamepadInput(this.engine.input, {
        observe: (pads) => this.captures.sample(pads),
        onActivity: () => {
          this.inputDevice = "gamepad";
        },
        active: () =>
          !document.hidden &&
          document.hasFocus() &&
          this.element.contains(document.activeElement) &&
          !blocksGameKeyboard(document.activeElement),
      });

      resources.add(() => this.gamepads.dispose());
      this.pointers = new BrowserPointer(
        this.element,
        (event) => {
          const screen = this.surface.screen(this.element, event);
          if (!screen) return;
          const view = this.view;
          return { screen, view, world: screenToWorld(view, screen) };
        },
        (error) => this.report(error, "engine.input"),
        () => this.updateProjection(),
        this.engine.input,
        (device) => {
          this.inputDevice = device;
        },
      );
      resources.add(() => this.pointers.dispose());
      resources.add(() => this.navigation.dispose());
      resources.add(() => this.clock.stopReplay());
      resources.add(() => this.clock.cancel());
      document.addEventListener("visibilitychange", () => this.interrupt(), {
        signal: this.shutdown.signal,
      });
      const observer = new ResizeObserver(() => {
        try {
          this.resize();
        } catch (error) {
          this.report(error, "engine.resize", true);
          this.dispose();
        }
      });
      resources.add(() => observer.disconnect());
      observer.observe(this.element);
    } catch (error) {
      this.dispose();
      throw error;
    }
  }
  captureInput(options: InputCaptureOptions = {}): InputCapture {
    this.assertAlive();
    return this.captures.start(options);
  }
  get virtualInput(): VirtualInput {
    this.assertAlive();
    return this.current.virtualInput;
  }
  get pointer(): ScenePointer {
    this.assertAlive();
    return this.current.pointer;
  }
  get pointerDiagnostics() {
    return this.pointers.routing.diagnostics;
  }
  /** Clip this Scene's world visuals to the union of these regions. */
  setWorldMask(
    regions?: readonly WorldMaskRegion[],
    scene = this.engine.scene,
  ): void {
    this.assertAlive();
    if (
      scene.disposed ||
      (scene !== this.engine.scene && scene !== this.navigation.staging?.scene)
    )
      throw new EngineError(
        "SCENE_STATE",
        "World mask Scene must be current or staged by this Game",
      );
    if (!this.renderer.setWorldMask)
      throw new EngineError(
        "RENDERER_CAPABILITY",
        "Renderer does not support world masks",
      );
    this.renderer.setWorldMask(
      scene,
      regions === undefined ? undefined : copyWorldMask(regions),
    );
    if (this.ready && scene === this.engine.scene) this.render();
  }
  /** Choose the Game default font for DOM and Canvas UI. */
  setFont(asset?: AssetHandle<"font">): void {
    this.assertAlive();
    if (asset && asset.kind !== "font")
      throw new EngineError("INVALID_VALUE", "A font asset is required");
    const next = asset?.retain(this.assetStore);
    const old = this.fontUse;
    this.fontUse = next;
    const update = () => {
      if (this.dead) return;
      this.element.style.setProperty(
        "--s-font",
        next?.value ?? this.defaultFont,
      );
      if (this.ready) this.render();
    };
    try {
      next?.onChange(update);
      update();
    } finally {
      old?.release();
    }
  }

  private assertAlive(): void {
    if (this.dead)
      throw new EngineError("GAME_DISPOSED", "Game has been disposed");
  }
  get tweens(): TweenScheduler {
    return this.engine.scene.tweens;
  }
  get presentationTweens(): TweenScheduler {
    return this.engine.scene.presentationTweens;
  }
  get paused(): boolean {
    return this.engine.paused;
  }
  pause(): void {
    this.assertAlive();
    this.pointers.release();
    this.engine.pause();
    this.clock.reset();
  }
  resume(): void {
    this.assertAlive();
    this.pointers.release();
    this.engine.resume();
    this.clock.reset();
  }

  playReplay(data: unknown, options: PlaybackOptions): ReplayPlayer {
    this.assertAlive();
    if (
      options.scene !== this.engine.scene &&
      options.scene !== this.navigation.staging?.scene
    )
      throw new EngineError(
        "REPLAY_STATE",
        "Replay Scene must be current or staged by this Game",
      );
    return this.clock.playReplay(data, options);
  }
  stopReplay(): void {
    this.clock.stopReplay();
  }
  add<T extends Actor>(actor: T): T {
    this.assertAlive();
    return this.engine.scene.add(actor);
  }
  /** Scene-owned Actions for the current Scene. In a staged factory use context.actions. */
  actions<A extends ActionSet>(
    actions: A,
    bindings?: ActionBindings<A>,
  ): ActionController<A> {
    this.assertAlive();
    return this.current.actions(actions, bindings);
  }
  remove(actor: Actor | string): boolean {
    this.assertAlive();
    return this.engine.scene.remove(actor);
  }
  canvasUI(root: CanvasNode, options: CanvasUIOptions = {}): CanvasUI {
    this.assertAlive();
    if (this.startPromise || this.active.canvas)
      throw new EngineError(
        "UI_ALREADY_STARTED",
        "Define one default Canvas UI before run",
      );

    return this.active.canvasUI(root, options);
  }
  uiOverlay(...nodes: UINode[]): void {
    this.assertAlive();
    if (this.startPromise)
      throw new EngineError(
        "UI_ALREADY_STARTED",
        "Define default UI before run",
      );
    this.active.nodes.push(...nodes);
  }
  scene(id: SceneId, setup: SceneSetup, options: SceneOptions = {}): this {
    this.assertAlive();
    this.navigation.register(id, setup, options);
    return this;
  }
  run(initialScene?: SceneId): Promise<void> {
    if (this.dead)
      return Promise.reject(
        new EngineError("GAME_DISPOSED", "Game has been disposed"),
      );
    if (this.startPromise) return this.startPromise;
    this.startPromise = (async () => {
      try {
        await waitFor(this.renderer.init(), this.shutdown.signal);
        this.assertAlive();
        this.rendererReady = true;

        if (initialScene !== undefined)
          await this.navigation.navigate(initialScene);
        else await this.present(this.active);
        this.assertAlive();
        this.ready = true;
        this.clock.request(this.tick);
      } catch (error) {
        if (!this.dead)
          this.logger.report(error, {
            source: "engine.startup",
            message: "Simpludify could not start",
            fatal: true,
            standardOutput: false,
          });
        this.dispose();
        throw error;
      }
    })();
    return this.startPromise;
  }
  changeScene(id: SceneId): Promise<void> {
    if (this.dead)
      return Promise.reject(
        new EngineError("GAME_DISPOSED", "Game has been disposed"),
      );
    if (!this.ready)
      return Promise.reject(
        new EngineError("GAME_NOT_READY", "Await run before navigating"),
      );
    return this.navigation.navigate(id);
  }
  private reportPreparation(error: unknown): void {
    if (this.ready && !this.dead)
      this.logger.report(error, {
        source: "engine.scene",
        message: "Simpludify could not prepare the requested scene",
        fatal: false,
        standardOutput: false,
      });
  }

  private async present(
    session: SceneSession,
    beforeActivate?: () => void,
  ): Promise<void> {
    const { scene } = session;
    const next = new ScenePresentation(
      session,
      this.renderer,
      this.pointers.routing,
      this.report,
    );
    let activated = false;
    try {
      await next.prepare();
      this.assertAlive();
      if (scene.state === SceneState.Preparing) scene.markReady();
      beforeActivate?.();
      this.committing = true;
      this.errorBox.hidden = true;
      try {
        this.clock.enter(scene);
        try {
          this.engine.activate(scene, { previous: this.active.retention });
        } catch (error) {
          if (this.engine.scene !== scene) throw error;
          activated = scene.disposed;
          if (scene.state !== SceneState.Active) throw error;
          this.report(error, "engine.scene");
        }
        activated = true;
        this.assertAlive();
        if (scene.disposed)
          throw new EngineError(
            "SCENE_DISPOSED",
            "Scene was disposed during activation",
          );
        const old = this.presentation,
          ui = this.active.canvas;
        this.active = session;
        this.presentation = next;
        try {
          next.mount(this.element);
        } finally {
          try {
            if (ui && !ui.disposed && old) {
              ui.focus();
              ui.stopMotion();
            }
          } catch (error) {
            this.report(error);
          }
          old?.dispose();
        }
      } finally {
        this.committing = false;
      }
      this.assertAlive();
      this.clock.reset();
      this.surface.resize(this.element, this.renderer);
      this.render();
      this.assertAlive();
    } catch (error) {
      if (this.presentation !== next) next.dispose();
      if (activated && !this.dead) {
        this.logger.report(error, {
          source: "engine.presentation",
          message: "Simpludify could not present the active scene",
          fatal: true,
          standardOutput: false,
        });
        this.dispose();
      }
      throw error;
    }
  }
  get viewport(): Viewport {
    return this.view.viewport;
  }
  get view(): ViewTransform {
    return this.updateProjection();
  }
  bindViewport(ui: CanvasUI, node: CanvasNode): () => void {
    this.assertAlive();
    return this.surface.bindViewport(ui, node);
  }
  setViewport(viewport?: Viewport): void {
    this.assertAlive();
    this.surface.setViewport(viewport);
    if (this.ready) this.render();
  }
  worldToScreen(point: WorldPoint): ScreenPoint {
    return worldToScreen(this.view, point);
  }
  screenToWorld(point: ScreenPoint): WorldPoint {
    return screenToWorld(this.view, point);
  }
  pointerToWorld(pointer: {
    readonly clientX: number;
    readonly clientY: number;
  }): WorldPoint {
    const screen = this.surface.screen(this.element, pointer);
    if (!screen)
      throw new EngineError(
        "VIEWPORT_UNAVAILABLE",
        "Game has no visible bounds",
      );
    return this.screenToWorld(screen);
  }
  async whenReady(): Promise<void> {
    if (!this.startPromise)
      throw new EngineError(
        "GAME_NOT_READY",
        "Call run before waiting for resources",
      );
    await this.startPromise;
    this.assertAlive();
    const prepared = this.presentation;
    this.render();
    await prepared?.ready();
    this.assertAlive();
    if (prepared !== this.presentation)
      throw new EngineError(
        "GAME_DISPOSED",
        "Scene presentation changed while waiting for resources",
      );
    this.render();
  }

  private updateProjection(): ViewTransform {
    this.surface.layout(this.presentation);
    const view = this.surface.resolve(this.active.canvas);
    this.active.currentVirtual?.refresh(view.viewport);
    return view;
  }
  private resize(): void {
    if (this.dead || !this.rendererReady) return;
    if (this.surface.resize(this.element, this.renderer) && this.ready)
      this.render();
  }
  private render(): void {
    if (this.dead || this.rendering || this.committing) return;
    this.rendering = true;
    try {
      this.presentation?.render(this.updateProjection());
    } finally {
      this.rendering = false;
    }
  }
  private interrupt(): void {
    this.active.canvas?.stopMotion();
    this.clock.reset();
    this.engine.input.clear();
  }
  private readonly tick = (time: number): void => {
    if (this.dead) return;
    try {
      if (document.hidden) this.interrupt();
      else {
        if (this.active.currentVirtual) this.updateProjection();
        const delta = this.clock.step(time);
        if (this.dead) return;
        if (this.engine.paused) this.active.canvas?.stopMotion();
        else this.active.canvas?.advance(delta);
        this.active.currentVirtual?.advance(delta);
        if (this.surface.densityChanged)
          this.surface.resize(this.element, this.renderer);
        this.render();
      }
      if (!this.dead) this.clock.request(this.tick);
    } catch (error) {
      this.report(error, "engine.frame", true);
      this.dispose();
    }
  };
  private readonly report = (
    error: unknown,
    source = "engine.runtime",
    fatal = false,
  ): void => {
    const message = fatal
      ? "Simpludify stopped after a runtime error"
      : "Simpludify encountered a runtime error";
    this.logger.report(error, { source, fatal, message });
    this.errorBox.textContent = message;
    this.errorBox.hidden = false;
  };
  dispose(): void {
    if (this.dead) return;
    this.shutdown.abort(
      new EngineError("GAME_DISPOSED", "Game has been disposed"),
    );
    this.resources.dispose();
    this.presentation = undefined;
    this.fontUse = undefined;
  }
}
