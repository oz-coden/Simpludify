import { EngineError, positive } from "@simpludify/foundation";
import {
  type Engine,
  type FixedStepOptions,
  FixedStepRunner,
  type FrameDriver,
  type JsonValue,
  type ReplayControllers,
  ReplayPlayer,
} from "@simpludify/runtime";
import type { Scene } from "@simpludify/scene";

export interface ClockOptions {
  frames?: FrameDriver;
  fixedStep?: FixedStepOptions;
  maxDelta?: number;
  speed?: number;
}
export interface PlaybackOptions {
  scene: Scene;
  controllers: ReplayControllers;
  expectedMetadata?: Readonly<Record<string, JsonValue>>;
}

/** Own a single frame request, timestamp and simulation pacing mode. */
export class GameClock {
  private readonly frames: FrameDriver;
  private frame: number | undefined;
  private pending: { step: boolean } | undefined;
  private previousTime: number | undefined;
  private simulating = false;
  private rate = 1;
  get speed() {
    return this.rate;
  }
  set speed(value: number) {
    this.rate = positive(value, "speed");
  }
  private readonly maxDelta: number;
  private readonly fixed: FixedStepRunner | undefined;
  private playback: ReplayPlayer | undefined;
  private playbackScene: Scene | undefined;
  private removeReplayOwner: (() => void) | undefined;

  constructor(
    private readonly engine: Engine,
    options: ClockOptions,
  ) {
    this.frames = options.frames ?? {
      request: (callback) => requestAnimationFrame(callback),
      cancel: (id) => cancelAnimationFrame(id),
    };
    this.speed = options.speed ?? 1;
    this.maxDelta = positive(options.maxDelta ?? 0.05, "maxDelta");
    if (options.fixedStep)
      this.fixed = new FixedStepRunner(engine, options.fixedStep);
  }
  request(tick: (time: number) => void): void {
    this.frame = this.frames.request(tick);
  }
  /** Merge a burst into one frame. Input upgrades a pending presentation. */
  requestOnce(
    tick: (time: number, step: boolean) => void,
    step: boolean,
  ): void {
    if (this.pending) {
      this.pending.step ||= step;
      return;
    }
    const pending = { step };
    this.pending = pending;
    try {
      this.request((time) => {
        // A cancelled driver callback must not consume a later request.
        if (this.pending !== pending) return;
        this.pending = undefined;
        this.frame = undefined;
        tick(time, pending.step);
      });
    } catch (error) {
      this.pending = undefined;
      throw error;
    }
  }
  cancel(): void {
    const handle = this.frame;
    this.pending = undefined;
    this.frame = undefined;
    if (handle !== undefined) this.frames.cancel(handle);
  }
  reset(): void {
    this.previousTime = undefined;
    this.simulating = false;
    this.fixed?.reset();
  }
  /** A presentation can keep ticking across a simulation stop and restart. */
  stopSimulation(): void {
    this.simulating = false;
  }
  enter(scene: Scene): void {
    if (this.playback && this.playbackScene !== scene) this.stopReplay();
  }
  playReplay(data: unknown, options: PlaybackOptions): ReplayPlayer {
    if (this.playback?.disposed) this.stopReplay();
    if (this.playback)
      throw new EngineError("REPLAY_STATE", "Game already has a Replay player");
    const player = new ReplayPlayer(this.engine, data, options);
    this.playback = player;
    this.playbackScene = options.scene;
    try {
      this.removeReplayOwner = options.scene.onDispose(() => this.stopReplay());
    } catch (error) {
      this.stopReplay();
      throw error;
    }
    return player;
  }
  stopReplay(): void {
    const player = this.playback,
      off = this.removeReplayOwner;
    this.playback = undefined;
    this.playbackScene = undefined;
    this.removeReplayOwner = undefined;
    off?.();
    player?.dispose();
    this.reset();
  }

  step(
    time: number,
    simulate = true,
    input = true,
  ): { elapsed: number; delta: number } {
    if (this.playback?.disposed) this.stopReplay();
    const elapsed =
      this.previousTime === undefined
        ? 0
        : Math.max(0, (time - this.previousTime) / 1000);
    this.previousTime = time;
    const delta = Math.min(this.maxDelta, elapsed);
    const simulationDelta = simulate && this.simulating ? delta : 0;
    this.simulating = simulate;
    if (this.playback)
      this.playback.advance(elapsed, this.fixed?.maxSteps ?? 8);
    else if (this.fixed) this.fixed.advance(elapsed * this.speed);
    else if (simulate || input) this.engine.step(simulationDelta * this.speed);
    if (!this.engine.disposed && !this.engine.scene.disposed)
      this.engine.scene.advancePresentation(delta);
    // Inertial scrolling detects long interruptions from real time.
    return { elapsed, delta };
  }
}
