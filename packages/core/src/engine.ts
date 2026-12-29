import { cleanupAll, EngineError, Lifetime } from "@simpludify/foundation";
import { Scene, type SceneRetention, SceneState } from "@simpludify/scene";
import type { ExecutionPort } from "./execution";
/** A host can provide logical input without importing a particular device backend. */
export interface EngineInput {
  beginStep(captured?: () => void): void;
  clear(): void;
  dispose(): void;
}

/** Synchronous setup. Return a teardown callback to bind a resource to the engine. */
export type EnginePlugin<T extends Engine = Engine> = (engine: T) => () => void;

export class Engine {
  readonly input: EngineInput;
  private readonly plugins = new Lifetime();
  private active = new Scene("default");
  private dead = false;
  private readonly retained = new Map<Scene, () => void>();
  private installing = false;
  private stepping = false;
  private transitioning = false;
  private suspended = false;
  private elapsed = 0;
  private count = 0;
  private execution: ExecutionPort | undefined;
  get stepCount(): number {
    return this.count;
  }
  /** @internal Replay owns this single optional execution boundary. */
  attachExecution(port: ExecutionPort): () => void {
    this.assertAlive();
    if (this.execution || this.stepping || this.transitioning)
      throw new EngineError(
        "REPLAY_STATE",
        "An execution driver is already attached or Engine is stepping",
      );
    this.execution = port;
    return () => {
      if (this.execution === port) this.execution = undefined;
    };
  }
  private readonly context: {
    delta: number;
    scene: Scene;
  };
  constructor(options: { input?: EngineInput } = {}) {
    // Input identity belongs to one engine even in a headless simulation.
    this.input = options.input ?? {
      beginStep(captured) {
        captured?.();
      },
      clear() {},
      dispose() {},
    };
    this.active.claim(this);
    this.context = {
      delta: 0,
      scene: this.active,
    };
  }
  use(install: EnginePlugin<this>): this {
    this.assertAlive();
    if (this.stepping || this.transitioning || this.count !== 0)
      throw new EngineError(
        "INVALID_VALUE",
        "Install plugins before the first step",
      );
    const outer = this.installing;
    this.installing = true;
    let uninstall: () => void;
    try {
      uninstall = install(this);
    } finally {
      this.installing = outer;
    }
    if (typeof uninstall !== "function")
      throw new EngineError(
        "INVALID_VALUE",
        "Plugin must return a cleanup function",
      );
    if (this.dead) uninstall();
    else this.plugins.onDispose(() => uninstall());
    return this;
  }
  get scene(): Scene {
    return this.active;
  }
  get disposed(): boolean {
    return this.dead;
  }
  private assertAlive(): void {
    if (this.dead)
      throw new EngineError("GAME_DISPOSED", "Game has been disposed");
  }
  get paused(): boolean {
    return this.suspended;
  }
  pause(): void {
    this.assertAlive();
    if (!this.suspended) {
      this.suspended = true;
      this.input.clear();
    }
  }
  resume(): void {
    this.assertAlive();
    if (this.suspended) {
      this.suspended = false;
      this.input.clear();
    }
  }
  activate(scene: Scene, options: { previous?: SceneRetention } = {}): void {
    this.assertAlive();
    if (this.stepping || this.transitioning)
      throw new EngineError(
        "TRANSITION_REENTRANT",
        "Cannot activate during a synchronous update or transition",
      );
    if (
      options.previous !== undefined &&
      options.previous !== "dispose" &&
      options.previous !== "retain"
    )
      throw new EngineError("INVALID_VALUE", "Unknown scene retention policy");
    scene.validateOwner(this);
    this.execution?.validateScene(scene);
    if (scene === this.active && scene.state === SceneState.Active) return;
    if (scene.state === SceneState.Preparing) scene.markReady();
    if (scene.state !== SceneState.Ready && !this.retained.has(scene))
      throw new EngineError("SCENE_STATE", "Only ready scenes can activate", {
        sceneId: scene.id,
      });
    scene.claim(this);
    const previous = this.active;
    const retain =
      previous !== scene &&
      previous.state === SceneState.Active &&
      options.previous === "retain";
    if (retain)
      this.retained.set(
        previous,
        previous.onDispose(() => {
          this.retained.delete(previous);
        }),
      );
    this.retained.get(scene)?.();
    this.retained.delete(scene);
    this.transitioning = true;
    this.active = scene;
    this.context.scene = scene;
    scene.activateOwned();
    try {
      const callbacks: (() => void)[] = [];
      if (previous !== scene) {
        callbacks.push(
          () => this.input.clear(),
          () => previous.deactivateOwned(retain),
        );
        if (!retain) callbacks.push(() => previous.dispose());
      }
      callbacks.push(() => scene.notifyActivated());
      cleanupAll(callbacks, "Scene transition callbacks failed");
    } finally {
      this.transitioning = false;
    }
  }
  step(seconds: number): void {
    this.assertAlive();
    if (!Number.isFinite(seconds) || seconds < 0)
      throw new EngineError(
        "INVALID_DELTA",
        "Delta seconds must be finite and nonnegative",
      );
    if (this.stepping || this.transitioning || this.installing)
      throw new EngineError(
        "STEP_REENTRANT",
        "Cannot step during plugin setup, an update or a transition",
      );
    if (this.active.disposed)
      throw new EngineError("SCENE_STATE", "Only active scenes can update", {
        sceneId: this.active.id,
      });
    if (
      this.active.state === SceneState.Preparing ||
      this.active.state === SceneState.Ready
    ) {
      try {
        this.activate(this.active);
      } catch (error) {
        this.execution?.failed(error);
        throw error;
      }
      // Activation hooks may synchronously terminate this first step.
      if (this.dead || this.active.disposed) return;
    }
    this.stepping = true;
    const execution = this.execution;
    try {
      execution?.beforeStep(seconds);
      this.count++;
      // A paused input pump may resume simulation in this same step.
      this.active.beginStep();
      this.context.delta = seconds;
      this.input.beginStep(execution?.captured);
      this.context.scene = this.active;
      // Logical input callbacks remain available for pause/resume controls.
      if (!this.dead && !this.suspended && !this.active.disposed) {
        this.elapsed += seconds;
        this.active.step(this.context);
      }
      execution?.afterStep();
    } catch (error) {
      execution?.failed(error);
      throw error;
    } finally {
      this.stepping = false;
    }
  }
  protected snapshotState() {
    return {
      stepCount: this.count,
      sceneId: this.active.id,
      sceneState: this.active.state,
      elapsed: this.elapsed,
      paused: this.suspended,
    };
  }
  snapshot() {
    return {
      ...this.snapshotState(),
      actors: this.scene.actors.map(({ id, enabled }) => ({ id, enabled })),
    };
  }
  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    const inactive = [...this.retained.keys()];
    this.retained.clear();
    cleanupAll(
      [
        () => this.execution?.dispose(),
        () => this.input.dispose(),
        () => this.active.dispose(),
        ...inactive.map((scene) => () => scene.dispose()),
        () => this.plugins.dispose(),
      ],
      "Engine cleanup failed",
    );
  }
}
