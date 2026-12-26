import { EngineError } from "@simpludify/foundation";
import { Scene, type SceneRetention, SceneState } from "@simpludify/scene";
import type { AssetScope } from "./assets";
import { waitFor } from "./host-lifetime";
import type { SceneSession, SceneSetup } from "./scene-session";

export interface SceneOptions {
  readonly retention?: SceneRetention;
}
interface SceneRegistration {
  readonly setup: SceneSetup;
  readonly retention: SceneRetention;
}

function retentionPolicy(value: SceneRetention): SceneRetention {
  if (value !== "retain" && value !== "dispose")
    throw new EngineError("INVALID_VALUE", "Unknown scene retention policy");
  return value;
}

interface NavigationHost {
  readonly shutdown: AbortSignal;
  readonly assets: AssetScope;
  create(scene: Scene, retention: SceneRetention): SceneSession;
  present(session: SceneSession, beforeActivate: () => void): Promise<void>;
  failed(error: unknown): void;
  cleanupError(error: unknown): void;
}

/** Own the request queue and factory cache. The Engine owns committed Scenes. */
export class Navigation<Id extends string> {
  private readonly registrations = new Map<Id, SceneRegistration>();
  private readonly retained = new Map<Id, SceneSession>();
  private tail = Promise.resolve();
  private pending: { id: Id; task: Promise<void> } | undefined;
  private candidate: SceneSession | undefined;
  private readonly retention: SceneRetention;
  constructor(
    private readonly host: NavigationHost,
    retention: SceneRetention = "dispose",
  ) {
    this.retention = retentionPolicy(retention);
  }
  get staging(): SceneSession | undefined {
    return this.candidate;
  }
  register(id: Id, setup: SceneSetup, options: SceneOptions): void {
    if (typeof id !== "string" || !id.trim())
      throw new EngineError("INVALID_VALUE", "Scene id must not be empty");
    if (typeof setup !== "function")
      throw new EngineError("INVALID_VALUE", "Scene setup must be a function");
    if (this.registrations.has(id))
      throw new EngineError(
        "DUPLICATE_SCENE",
        "Scene id is already registered",
        { sceneId: id },
      );
    this.registrations.set(id, {
      setup,
      retention: retentionPolicy(options.retention ?? this.retention),
    });
  }
  navigate(id: Id): Promise<void> {
    const registration = this.registrations.get(id);
    if (!registration)
      return Promise.reject(
        new EngineError("SCENE_NOT_FOUND", "Unknown scene", { sceneId: id }),
      );
    if (this.pending?.id === id) return this.pending.task;
    // Hooks may enqueue a new request for the same ID as soon as commit begins.
    const release = () => {
      if (this.pending?.task === task) this.pending = undefined;
    };
    const task = this.tail
      .then(() => this.visit(id, registration, release))
      .finally(release);
    this.pending = { id, task };
    this.tail = task.catch(() => {});
    return task;
  }
  private async visit(
    id: Id,
    registration: SceneRegistration,
    beforeActivate: () => void,
  ): Promise<void> {
    this.host.shutdown.throwIfAborted();
    const previous = this.retained.get(id);
    if (previous?.scene.state === SceneState.Active) return;
    const session =
      previous ?? this.host.create(new Scene(id), registration.retention);
    this.candidate = session;
    const { scene, signal } = session;
    try {
      if (!previous) {
        const context = session.context(this.host.assets.scope(scene));
        await waitFor(Promise.resolve(registration.setup(context)), signal);
        signal.throwIfAborted();
      }
      await this.host.present(session, beforeActivate);
      signal.throwIfAborted();
      if (!previous && session.retention === "retain") {
        scene.onDispose(() => {
          this.retained.delete(id);
        });
        this.retained.set(id, session);
      }
    } catch (error) {
      this.host.failed(error);
      if (!previous) {
        try {
          scene.dispose();
        } catch (cleanup) {
          this.host.cleanupError(cleanup);
        }
      }
      throw error;
    } finally {
      this.candidate = undefined;
    }
  }
  dispose(): void {
    this.registrations.clear();
    this.retained.clear();
    this.pending = undefined;
    const staged = this.candidate;
    this.candidate = undefined;
    staged?.scene.dispose();
  }
}
