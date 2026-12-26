import { EngineError } from "../foundation/diagnostics";
import { EventBus } from "../foundation/events";
import {
  cleanupAll,
  Lifetime,
  type LifetimeOwner,
} from "../foundation/lifetime";
import { SimulationTimers } from "../foundation/timers";
import { TweenScheduler } from "../foundation/tween";
import type { InputSystem } from "../interaction/input";
import type { Actor } from "./actor";
import type { ComponentType, UpdateContext } from "./component";
import { ComponentIndex, OrderedActors } from "./component-index";
import { UpdateRoster } from "./update-roster";

/** Identity and input ownership only; Scene does not depend on the Engine implementation. */
interface SceneEngineOwner {
  readonly input: InputSystem;
}

export const SceneState = {
  Preparing: "preparing",
  Ready: "ready",
  Active: "active",
  Inactive: "inactive",
  Disposed: "disposed",
} as const;
export type SceneState = (typeof SceneState)[keyof typeof SceneState];
export type SceneRetention = "dispose" | "retain";
export class Scene {
  private phase: SceneState = SceneState.Preparing;
  private retained = false;
  private engineOwner: SceneEngineOwner | undefined;
  private inputScope: InputSystem | undefined;
  private readonly members = new Map<string, Actor>();
  private roster: readonly Actor[] | undefined;
  private readonly components = new ComponentIndex();
  private nextId = 0;
  private nextOrder = 0;
  private updating = new OrderedActors();
  private updatesDirty = false;
  private scheduled: UpdateRoster | undefined;
  private readonly pendingCaptures = new Set<Actor>();
  private readonly postUpdates = new Set<(seconds: number) => void>();
  private postPlan: readonly ((seconds: number) => void)[] = [];
  private version = 0;
  private readonly lifetime = new Lifetime();
  private bus: EventBus | undefined;
  private timers: SimulationTimers | undefined;
  private simulationAnimation: TweenScheduler | undefined;
  private displayAnimation: TweenScheduler | undefined;
  private readonly updates = new Set<(seconds: number) => void>();
  private updatePlan: readonly ((seconds: number) => void)[] = [];
  private readonly activations = new Set<() => void>();
  private readonly deactivations = new Set<() => void>();
  constructor(readonly id: string) {
    if (!id.trim())
      throw new EngineError("INVALID_ID", "Scene id cannot be empty");
  }
  get state(): SceneState {
    return this.phase;
  }
  get disposed(): boolean {
    return this.phase === SceneState.Disposed;
  }
  get revision(): number {
    return this.version;
  }
  get actors(): readonly Actor[] {
    this.roster ??= [...this.members.values()];
    return this.roster;
  }
  /** @internal Ordered structural candidates, including disabled Actors. Geometry and
   * eligibility remain live. Component insertion order cannot change Scene order. */
  actorsWith(type: ComponentType): readonly Actor[] {
    return this.components.candidates(type);
  }
  /** @internal Compare successive reads for the same fixed set of types. */
  componentRevision(types: readonly ComponentType[]): number {
    return this.components.revision(types);
  }
  /** @internal Change membership before attachment or destruction callbacks can query it. */
  componentChanged(actor: Actor, type: ComponentType, present: boolean): void {
    if (!this.disposed) this.components.set(actor, type.id, present);
  }
  private membershipChanged(actor: Actor, present: boolean): void {
    this.roster = undefined;
    for (const id of actor.componentIds())
      this.components.set(actor, id, present);
    this.touch(actor.hasUpdates ? actor : undefined, present);
  }
  get events(): EventBus {
    this.assertAlive();
    this.bus ??= new EventBus();
    return this.bus;
  }
  /** Simulation clock, advanced after contacts and before timers. */
  get tweens(): TweenScheduler {
    this.assertAlive();
    this.simulationAnimation ??= new TweenScheduler({
      owner: this,
      scope: this,
    });
    return this.simulationAnimation;
  }
  /** Display clock: the Host supplies visible frame time, including during Engine pause. */
  get presentationTweens(): TweenScheduler {
    this.assertAlive();
    this.displayAnimation ??= new TweenScheduler({ owner: this, scope: this });
    return this.displayAnimation;
  }
  advancePresentation(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds < 0)
      throw new EngineError(
        "INVALID_DELTA",
        "Presentation delta must be finite and nonnegative",
      );
    if (this.phase !== SceneState.Active)
      throw new EngineError(
        "SCENE_STATE",
        "Only active scenes advance presentation",
      );
    this.displayAnimation?.advance(seconds);
  }
  private assertAlive(): void {
    if (this.disposed || (this.phase === SceneState.Inactive && !this.retained))
      throw new EngineError(
        "SCENE_DISPOSED",
        "Scene can no longer acquire resources",
        { sceneId: this.id },
      );
  }
  add<T extends Actor>(actor: T): T {
    this.assertAlive();
    if (actor.disposed || actor.scene)
      throw new EngineError(
        "ACTOR_OWNERSHIP",
        "Actor must be new and unowned",
        { sceneId: this.id, actorId: actor.id },
      );
    let id = actor.id;
    if (id === undefined)
      do {
        id = `actor-${++this.nextId}`;
      } while (this.members.has(id));
    if (this.members.has(id))
      throw new EngineError("DUPLICATE_ACTOR", "Actor id already exists", {
        sceneId: this.id,
        actorId: id,
      });
    actor.attachTo(this, id, this.nextOrder++);
    this.members.set(id, actor);
    if (actor.hasUpdates) this.queueCapture(actor);
    this.membershipChanged(actor, true);
    return actor;
  }
  find(id: string): Actor | undefined {
    return this.members.get(id);
  }
  remove(actorOrId: Actor | string): boolean {
    const actor =
      typeof actorOrId === "string" ? this.members.get(actorOrId) : actorOrId;
    if (
      !actor ||
      actor.scene !== this ||
      actor.id === undefined ||
      this.members.get(actor.id) !== actor
    )
      return false;
    this.members.delete(actor.id);
    this.pendingCaptures.delete(actor);
    this.membershipChanged(actor, false);
    actor.destroyOwned();
    return true;
  }
  /** @internal Queue immutable plan references and step-start eligibility together.
   * Changes during dispatch never overwrite the current step's captured state. */
  queueCapture(actor: Actor): void {
    this.pendingCaptures.add(actor);
  }
  /** @internal The public structural revision includes passive components. */
  touch(changed?: Actor, present = true): void {
    this.version++;
    if (changed && !this.disposed) {
      this.updating.set(changed, present && changed.hasUpdates);
      this.updatesDirty = true;
    }
  }
  onUpdate(callback: (seconds: number) => void): () => void {
    this.assertAlive();
    this.updates.add(callback);
    this.updatePlan = [...this.updates];
    return () => {
      this.updates.delete(callback);
      this.updatePlan = [...this.updates];
    };
  }
  /** Runs after every captured Actor component update and before timers/onUpdate. */
  onPostUpdate(callback: (seconds: number) => void): () => void {
    this.assertAlive();
    this.postUpdates.add(callback);
    this.postPlan = [...this.postUpdates];
    return () => {
      this.postUpdates.delete(callback);
      this.postPlan = [...this.postUpdates];
    };
  }
  onActivate(callback: () => void): () => void {
    this.assertAlive();
    if (this.phase !== SceneState.Preparing && this.phase !== SceneState.Ready)
      throw new EngineError(
        "SCENE_STATE",
        "Register activation callbacks before activation",
        { sceneId: this.id },
      );
    this.activations.add(callback);
    return () => {
      this.activations.delete(callback);
    };
  }
  onDeactivate(callback: () => void): () => void {
    this.assertAlive();
    this.deactivations.add(callback);
    return () => {
      this.deactivations.delete(callback);
    };
  }
  onDispose(callback: () => void): () => void {
    this.assertAlive();
    return this.lifetime.onDispose(callback);
  }
  after(
    seconds: number,
    callback: () => void,
    owner?: LifetimeOwner,
  ): () => void {
    this.assertAlive();
    this.timers ??= new SimulationTimers();
    return this.timers.schedule(seconds, callback, false, owner);
  }
  every(
    seconds: number,
    callback: () => void,
    owner?: LifetimeOwner,
  ): () => void {
    this.assertAlive();
    this.timers ??= new SimulationTimers();
    return this.timers.schedule(seconds, callback, true, owner);
  }
  markReady(): void {
    this.assertAlive();
    if (this.phase !== SceneState.Preparing)
      throw new EngineError(
        "SCENE_STATE",
        "Only a preparing scene can become ready",
        { sceneId: this.id },
      );
    this.phase = SceneState.Ready;
  }
  /** @internal */ get inputOwner(): InputSystem | undefined {
    return this.engineOwner?.input;
  }
  /** @internal */ claimInput(input: InputSystem): void {
    this.assertAlive();
    if (
      (this.inputScope && this.inputScope !== input) ||
      (this.engineOwner && this.engineOwner.input !== input)
    )
      throw new EngineError(
        "SCENE_OWNERSHIP",
        "Action input must belong to the Scene's Engine",
        { sceneId: this.id },
      );
    this.inputScope = input;
  }
  /** @internal */ validateOwner(engine: SceneEngineOwner): void {
    this.assertAlive();
    if (
      (this.engineOwner && this.engineOwner !== engine) ||
      (this.inputScope && this.inputScope !== engine.input)
    )
      throw new EngineError(
        "SCENE_OWNERSHIP",
        "Scene belongs to another engine",
        { sceneId: this.id },
      );
  }
  /** @internal */ claim(engine: SceneEngineOwner): void {
    this.validateOwner(engine);
    this.engineOwner = engine;
  }
  /** @internal */ activateOwned(): void {
    this.retained = false;
    this.phase = SceneState.Active;
  }
  /** @internal */ notifyActivated(): void {
    if (!this.disposed)
      cleanupAll(this.activations, "Scene activation callbacks failed");
  }
  /** @internal */ deactivateOwned(retain = false): void {
    if (this.phase !== SceneState.Active) return;
    this.retained = retain;
    this.phase = SceneState.Inactive;
    cleanupAll(this.deactivations, "Scene deactivation callbacks failed");
  }
  /** @internal */ beginStep(): void {
    if (this.phase !== SceneState.Active)
      throw new EngineError("SCENE_STATE", "Only active scenes can update", {
        sceneId: this.id,
      });
    this.timers?.beginStep();
    this.simulationAnimation?.beginStep();
    if (this.updatesDirty) {
      this.scheduled = new UpdateRoster(this.updating.read());
      this.updatesDirty = false;
    }
    if (this.pendingCaptures.size) {
      for (const actor of this.pendingCaptures) actor.beginStep();
      this.pendingCaptures.clear();
    }
  }
  /** @internal */ step(context: UpdateContext): void {
    this.scheduled?.run(context);
    if (this.disposed) return;
    for (const callback of this.postPlan) {
      if (this.disposed) return;
      if (this.postUpdates.has(callback)) callback(context.delta);
    }
    if (this.disposed) return;
    this.simulationAnimation?.advanceCaptured(context.delta);
    if (this.disposed) return;
    this.timers?.step(context.delta);
    // Callback plans change only on subscription changes; iteration stays stable.
    if (this.updates.size)
      for (const callback of this.updatePlan) {
        if (this.disposed) break;
        if (this.updates.has(callback)) callback(context.delta);
      }
  }
  dispose(): void {
    if (this.disposed) return;
    const wasActive = this.phase === SceneState.Active;
    this.phase = SceneState.Disposed;
    const actors = this.actors;
    this.engineOwner = undefined;
    this.inputScope = undefined;
    this.members.clear();
    this.components.clear();
    this.pendingCaptures.clear();
    this.roster = [];
    this.updating = new OrderedActors();
    this.touch();
    try {
      cleanupAll(
        [
          ...(wasActive
            ? [
                () =>
                  cleanupAll(
                    this.deactivations,
                    "Scene deactivation callbacks failed",
                  ),
              ]
            : []),
          () => this.simulationAnimation?.dispose(),
          () => this.displayAnimation?.dispose(),
          () => this.timers?.dispose(),
          () => this.bus?.dispose(),
          ...[...actors].reverse().map((actor) => () => actor.destroyOwned()),
          () => this.lifetime.dispose(),
        ],
        "Scene cleanup failed",
      );
    } finally {
      this.scheduled = undefined;
      this.postUpdates.clear();
      this.postPlan = [];
      this.updates.clear();
      this.updatePlan = [];
      this.activations.clear();
      this.deactivations.clear();
      this.bus = undefined;
      this.timers = undefined;
      this.simulationAnimation = undefined;
      this.displayAnimation = undefined;
    }
  }
}
