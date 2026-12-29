import {
  cleanupAll,
  EngineError,
  type LifetimeOwner,
  type Logger,
} from "@simpludify/foundation";
import { TimeMapping } from "@simpludify/time";
import type { AssetHandle, AssetStore } from "./assets";

export interface AudioGroupOptions {
  readonly parent?: string;
  readonly volume?: number;
  readonly maxVoices?: number;
}

export interface AudioPlayOptions {
  readonly group?: string;
  readonly owner?: LifetimeOwner;
  readonly volume?: number;
  readonly loop?: boolean;
  /** Seconds from the start of the buffer. Defaults to zero. */
  readonly offset?: number;
  /** Seconds to wait once both the device and the asset are ready. */
  readonly delay?: number;
  /** Fixed buffer seconds per playing second. Positive, defaults to 1. Changes pitch. */
  readonly playbackRate?: number;
  /** Optional positive budget in buffer seconds, including loop wraps. */
  readonly duration?: number;
  /** Exclusive buffer position in seconds, fixed across seeks. Incompatible with duration and looping. */
  readonly endAt?: number;
  /** Optional linear fade lengths in playing seconds. Both default to zero. */
  readonly fadeIn?: number;
  readonly fadeOut?: number;
  /** Optional cap for simultaneous instances of this asset. */
  readonly maxVoices?: number;
}

export type AudioEndReason = "ended" | "stopped" | "replaced" | "failed";
export type AudioPlaybackState =
  | "pending"
  | "playing"
  | "paused"
  | AudioEndReason;

function checkTiming(options: AudioPlayOptions): void {
  if (
    options.endAt !== undefined &&
    (!Number.isFinite(options.endAt) ||
      options.endAt <= (options.offset ?? 0) ||
      options.duration !== undefined ||
      options.loop)
  )
    throw new EngineError(
      "INVALID_VALUE",
      "Expected a finite endAt after offset, without duration or looping",
      { field: "endAt" },
    );
  const rate = options.playbackRate;
  if (
    rate !== undefined &&
    (!Number.isFinite(rate) ||
      Math.fround(rate) <= 0 ||
      !Number.isFinite(Math.fround(rate)))
  )
    throw new EngineError(
      "INVALID_VALUE",
      "Expected a positive finite audio playback rate",
      { field: "playbackRate" },
    );
  for (const field of [
    "offset",
    "delay",
    "duration",
    "fadeIn",
    "fadeOut",
  ] as const) {
    const value = options[field];
    if (
      value !== undefined &&
      (!Number.isFinite(value) ||
        value < 0 ||
        (field === "duration" && value === 0))
    )
      throw new EngineError(
        "INVALID_VALUE",
        "Expected a finite audio time in seconds",
        { field },
      );
  }
}

function sampleOutput(device: AudioContext): AudioTimestamp | undefined {
  // Missing output telemetry must never prevent a source from playing.
  try {
    return device.getOutputTimestamp?.();
  } catch {
    return undefined;
  }
}

function volume(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 1)
    throw new EngineError(
      "INVALID_VALUE",
      "Audio volume must be between zero and one",
    );
  return value;
}
function voiceLimit(value: number | undefined): number | undefined {
  if (value !== undefined && (!Number.isSafeInteger(value) || value <= 0))
    throw new EngineError(
      "INVALID_VALUE",
      "Audio voice limit must be a positive integer",
    );
  return value;
}

export class AudioGroup {
  private gain: GainNode | undefined;
  private level: number;
  readonly maxVoices: number | undefined;

  /** @internal */
  constructor(
    readonly name: string,
    readonly parent: AudioGroup | undefined,
    options: AudioGroupOptions = {},
  ) {
    this.level = volume(options.volume ?? 1);
    this.maxVoices = voiceLimit(options.maxVoices);
  }

  get volume(): number {
    return this.level;
  }
  set volume(value: number) {
    this.level = volume(value);
    if (this.gain) this.gain.gain.value = this.level;
  }

  /** @internal */
  node(context: AudioContext): GainNode {
    if (this.gain) return this.gain;
    const output = this.parent?.node(context) ?? context.destination;
    const gain = context.createGain();
    gain.gain.value = this.level;
    gain.connect(output);
    this.gain = gain;
    return gain;
  }

  /** @internal */
  disconnect(): void {
    this.gain?.disconnect();
    this.gain = undefined;
  }
}

export class AudioPlayback {
  /** First scheduled segment, or undefined if the voice terminates before scheduling. */
  readonly scheduled: Promise<TimeMapping | undefined>;
  readonly finished: Promise<AudioEndReason>;
  private resolveSchedule:
    | ((mapping: TimeMapping | undefined) => void)
    | undefined;
  readonly assetId: string;
  private resolve: (reason: AudioEndReason) => void = () => {};
  private phase: AudioPlaybackState = "pending";
  private done = false;
  private source: AudioBufferSourceNode | undefined;
  private gain: GainNode | undefined;
  private buffer: AudioBuffer | null | undefined;
  private envelope: GainNode | undefined;
  private readonly fadeIn: number;
  private readonly fadeOut: number;
  private cursor: number;
  private readonly rate: number;
  private timelineStart: number;
  private readonly duration: number | undefined;
  private readonly endAt: number | undefined;
  private delay: number;
  private played = 0;
  private startedAt = 0;
  private level: number;
  private looping: boolean;
  private offOwner: (() => void) | undefined;

  /** @internal */
  constructor(
    private readonly audio: GameAudio,
    private readonly use: AssetHandle<"audio">,
    readonly group: AudioGroup,
    options: AudioPlayOptions,
  ) {
    this.assetId = use.id;
    this.cursor = this.timelineStart = options.offset ?? 0;
    // AudioParam stores float32. Keep the projected clock on that same rate.
    this.rate = Math.fround(options.playbackRate ?? 1);
    this.duration = options.duration;
    this.endAt = options.endAt;
    this.fadeIn = options.fadeIn ?? 0;
    this.fadeOut = options.fadeOut ?? 0;
    this.delay = options.delay ?? 0;
    this.level = volume(options.volume ?? 1);
    this.looping = options.loop ?? false;
    this.scheduled = new Promise((resolve) => {
      this.resolveSchedule = resolve;
    });
    this.finished = new Promise((resolve) => {
      this.resolve = resolve;
    });
    this.offOwner = options.owner?.onDispose(() => this.stop());
    void use.ready
      .then(() => this.startIfReady())
      .catch((cause) => this.fail(cause));
  }

  /**
   * Snapshot from monotonic host seconds to unwrapped buffer seconds.
   * Available only for a scheduled or playing source on a running device.
   * Resample after seek, pause, resume or device interruption.
   */
  get timeline(): TimeMapping | undefined {
    if (this.phase !== "playing" || !this.source) return undefined;
    const device = this.audio.device();
    if (device.state !== "running") return undefined;
    const now = performance.now() / 1000;
    const output = sampleOutput(device);
    const stamp = output?.performanceTime,
      context = output?.contextTime;
    const usable =
      typeof stamp === "number" &&
      Number.isFinite(stamp) &&
      stamp > 0 &&
      typeof context === "number" &&
      Number.isFinite(context) &&
      context > 0 &&
      Math.abs(stamp / 1000 - now) < 0.35;
    return new TimeMapping({
      rate: this.rate,
      sourceTime: usable ? stamp / 1000 : now,
      localTime:
        this.timelineStart +
        ((usable ? context : device.currentTime) - this.startedAt) * this.rate,
    });
  }

  get state(): AudioPlaybackState {
    return this.phase;
  }
  get volume(): number {
    return this.level;
  }
  set volume(value: number) {
    this.level = volume(value);
    if (this.gain) this.gain.gain.value = this.level;
  }
  get loop(): boolean {
    return this.looping;
  }
  set loop(value: boolean) {
    if (typeof value !== "boolean")
      throw new EngineError("INVALID_VALUE", "Audio loop must be boolean");
    if (value && this.endAt !== undefined)
      throw new EngineError("INVALID_VALUE", "Cannot loop playback with endAt");
    if (this.looping === value) return;
    // Capture wraps using the old mode before changing how position advances.
    if (this.source) {
      if (!this.captureProgress()) return;
      this.source.loop = value;
    }
    this.looping = value;
    if (this.source) this.scheduleEnvelope();
  }

  /** Buffer seconds on the device clock. Holds during delays and pauses and wraps on loops. */
  get position(): number {
    if (!this.source) return this.bufferPosition(this.cursor);
    return this.bufferPosition(
      this.cursor + this.advance(this.source.context.currentTime),
    );
  }

  /** Move within the selected buffer without resetting the delay, fades or duration budget. */
  seek(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds < 0)
      throw new EngineError(
        "INVALID_VALUE",
        "Expected a nonnegative finite seek position",
      );
    if (this.done) return;
    // BufferSource nodes are single-use. Pause preserves the voice and its selected buffer.
    const playing = this.phase === "playing";
    if (playing) this.pause();
    if (this.done) return;
    // The loop mode can still change before a paused or pending seek is scheduled.
    this.timelineStart = this.cursor = seconds;
    if (playing) this.resume();
  }

  private bufferPosition(seconds: number): number {
    const length = this.bufferEnd();
    if (length === Infinity) return seconds;
    return this.looping && length > 0
      ? seconds % length
      : Math.min(length, seconds);
  }

  private bufferEnd(
    length = this.source?.buffer?.duration ?? this.buffer?.duration ?? Infinity,
  ): number {
    return Math.min(this.endAt ?? Infinity, length);
  }

  // A time budget follows total playback. A fixed endpoint follows the cursor.
  private remaining(length?: number): number {
    return this.endAt === undefined
      ? (this.duration ?? Infinity) - this.played
      : Math.max(0, this.bufferEnd(length) - this.cursor);
  }

  private advance(now: number): number {
    const elapsed = Math.max(0, now - this.startedAt) * this.rate;
    return Math.min(elapsed, this.remaining());
  }

  /** Return false when the device reached the end before onended ran. */
  private captureProgress(): boolean {
    const now = this.audio.device().currentTime;
    this.delay = Math.max(0, this.startedAt - now);
    const advanced = this.advance(now);
    if (
      advanced >= this.remaining() ||
      (!this.looping && this.cursor + advanced >= this.bufferEnd())
    ) {
      this.finish("ended");
      return false;
    }
    this.played += advanced;
    this.timelineStart += advanced;
    this.cursor = this.bufferPosition(this.cursor + advanced);
    this.startedAt = Math.max(now, this.startedAt);
    return true;
  }

  private scheduleEnvelope(): void {
    const param = this.envelope?.gain;
    if (!param) return;
    const start = this.startedAt;
    // Fade lengths use device seconds. Position and budget use buffer seconds.
    const elapsed = this.played / this.rate;
    const span = Math.min(
      (this.duration ?? Infinity) / this.rate,
      this.looping
        ? Infinity
        : elapsed + Math.max(0, this.bufferEnd() - this.cursor) / this.rate,
    );
    const remaining = span - elapsed;
    if (remaining <= 0) return;
    // Shorten overlapping ramps proportionally. A pause keeps the original slope.
    const scale = Number.isFinite(span)
      ? Math.min(1, span / (this.fadeIn + this.fadeOut))
      : 1;
    const attack = this.fadeIn * scale;
    const release = Number.isFinite(span) ? this.fadeOut * scale : 0;
    const level = Math.min(
      1,
      attack ? elapsed / attack : 1,
      release ? remaining / release : 1,
    );
    param.cancelScheduledValues(0);
    param.setValueAtTime(level, start);
    if (elapsed < attack)
      param.linearRampToValueAtTime(1, start + (attack - elapsed));
    if (release > 0) {
      if (remaining > release && span - release > attack)
        param.setValueAtTime(1, start + (remaining - release));
      param.linearRampToValueAtTime(0, start + remaining);
    }
  }

  pause(): void {
    if (this.phase !== "playing" && this.phase !== "pending") return;
    try {
      if (this.phase === "playing") {
        if (!this.captureProgress()) return;
        this.clearSource(true);
      }
      this.phase = "paused";
    } catch (cause) {
      this.fail(cause);
    }
  }

  resume(): void {
    if (this.phase !== "paused") return;
    this.phase = "pending";
    this.startIfReady();
  }

  stop(): void {
    this.finish("stopped");
  }

  /** @internal */
  replace(): void {
    this.finish("replaced");
  }

  /** @internal */
  startIfReady(): void {
    if (this.phase !== "pending") return;
    const current = this.buffer === undefined ? this.use.value : this.buffer;
    if (current === undefined) return;
    try {
      const context = this.audio.device();
      if (context.state !== "running") return;
      this.buffer = current;
      const buffer = current ?? context.createBuffer(1, 1, context.sampleRate);
      const remaining = this.remaining(buffer.duration);
      if (buffer.duration <= 0 || remaining <= 0) {
        this.cursor = Math.min(this.cursor, this.bufferEnd(buffer.duration));
        this.finish("ended");
        return;
      }
      if (this.cursor >= buffer.duration) {
        if (!this.looping) {
          this.cursor = buffer.duration;
          this.finish("ended");
          return;
        }
        this.cursor %= buffer.duration;
      }
      if (!this.gain) {
        this.gain = context.createGain();
        this.gain.gain.value = this.level;
        this.gain.connect(this.group.node(context));
      }
      const source = context.createBufferSource();
      this.source = source;
      source.buffer = buffer;
      if (this.rate !== 1) source.playbackRate.value = this.rate;
      source.loop = this.looping;
      if ((this.fadeIn || this.fadeOut) && !this.envelope) {
        this.envelope = context.createGain();
        this.envelope.connect(this.gain);
      }
      source.connect(this.envelope ?? this.gain);
      source.onended = () => {
        if (this.source === source) this.finish("ended");
      };
      this.startedAt = context.currentTime + this.delay;
      this.scheduleEnvelope();
      const when = this.delay === 0 ? 0 : this.startedAt;
      if (remaining === Infinity) source.start(when, this.cursor);
      else source.start(when, this.cursor, remaining);
      this.phase = "playing";
      this.resolveSchedule?.(this.timeline);
      this.resolveSchedule = undefined;
    } catch (cause) {
      this.fail(cause);
    }
  }

  private clearSource(stop: boolean): void {
    const source = this.source;
    this.source = undefined;
    if (!source) return;
    source.onended = null;
    try {
      if (stop) source.stop();
    } finally {
      source.disconnect();
    }
  }

  private fail(cause: unknown): void {
    if (this.done) return;
    this.audio.report(cause, "Audio playback failed");
    this.finish("failed");
  }

  private finish(reason: AudioEndReason): void {
    if (this.done) return;
    // Freeze the cursor before releasing the buffer, even for an unscheduled seek.
    // onended can arrive later than the last frame, so use the exact clip boundary.
    if (reason === "ended" && this.source && this.duration !== undefined)
      this.cursor = this.bufferPosition(this.cursor + this.remaining());
    else if (reason === "ended" && this.source && !this.looping)
      this.cursor = this.bufferEnd();
    else this.cursor = this.position;
    this.done = true;
    this.resolveSchedule?.(undefined);
    this.resolveSchedule = undefined;
    this.phase = reason;
    this.buffer = undefined;
    this.audio.remove(this);
    try {
      cleanupAll(
        [
          () => this.clearSource(reason !== "ended"),
          () => this.envelope?.disconnect(),
          () => this.gain?.disconnect(),
          () => this.offOwner?.(),
          () => this.use.release(),
        ],
        "Audio playback cleanup failed",
      );
    } catch (cause) {
      this.audio.report(cause, "Audio playback cleanup failed");
    } finally {
      this.offOwner = undefined;
      this.envelope = undefined;
      this.gain = undefined;
      this.resolve(reason);
    }
  }
}

/** One Web Audio context per Game, created only when audio is requested. */
export class GameAudio {
  private readonly shutdown = new AbortController();
  private readonly groups = new Map<string, AudioGroup>();
  private readonly voices = new Set<AudioPlayback>();
  private context: AudioContext | undefined;
  readonly master = new AudioGroup("master", undefined);

  /** @internal */
  constructor(
    host: HTMLElement,
    private readonly assets: AssetStore,
    private readonly logger: Logger,
  ) {
    this.groups.set("master", this.master);
    this.group("music");
    this.group("effects");
    const gesture = (event: Event) => {
      if (event.isTrusted && (this.context || this.voices.size))
        void this.unlock();
    };
    const options = { capture: true, signal: this.shutdown.signal };
    host.addEventListener("pointerup", gesture, options);
    host.addEventListener("keydown", gesture, options);
  }

  get state(): AudioContextState | "idle" {
    return (
      this.context?.state ?? (this.shutdown.signal.aborted ? "closed" : "idle")
    );
  }

  group(name: string, options?: AudioGroupOptions): AudioGroup {
    this.assertAlive();
    if (typeof name !== "string" || !name.trim())
      throw new EngineError(
        "INVALID_VALUE",
        "Audio group name cannot be empty",
      );
    const existing = this.groups.get(name);
    if (existing) {
      if (options)
        throw new EngineError(
          "AUDIO_GROUP_EXISTS",
          "Audio group is already configured",
        );
      return existing;
    }
    const parent = this.groups.get(options?.parent ?? "master");
    if (!parent)
      throw new EngineError(
        "AUDIO_GROUP_UNKNOWN",
        "Unknown parent audio group",
      );
    const group = new AudioGroup(name, parent, options);
    this.groups.set(name, group);
    return group;
  }

  play(
    asset: AssetHandle<"audio">,
    options: AudioPlayOptions = {},
  ): AudioPlayback {
    this.assertAlive();
    if (asset?.kind !== "audio")
      throw new EngineError("INVALID_VALUE", "An audio asset is required");
    if (options.owner?.disposed)
      throw new EngineError(
        "OWNER_DISPOSED",
        "Audio playback owner is disposed",
      );
    volume(options.volume ?? 1);
    checkTiming(options);
    if (options.loop !== undefined && typeof options.loop !== "boolean")
      throw new EngineError("INVALID_VALUE", "Audio loop must be boolean");
    const limit = voiceLimit(options.maxVoices);
    const group = this.groups.get(options.group ?? "effects");
    if (!group)
      throw new EngineError("AUDIO_GROUP_UNKNOWN", "Unknown playback group");
    const use = asset.retain(this.assets);
    let voice: AudioPlayback;
    try {
      voice = new AudioPlayback(this, use, group, options);
    } catch (error) {
      use.release();
      throw error;
    }
    this.voices.add(voice);
    if (limit !== undefined)
      this.enforceLimit(limit, (item) => item.assetId === voice.assetId);
    for (let node: AudioGroup | undefined = group; node; node = node.parent) {
      const limit = node.maxVoices;
      const ancestor = node;
      if (limit !== undefined)
        this.enforceLimit(limit, (item) => {
          for (
            let parent: AudioGroup | undefined = item.group;
            parent;
            parent = parent.parent
          )
            if (parent === ancestor) return true;
          return false;
        });
    }
    return voice;
  }

  private enforceLimit(
    limit: number,
    applies: (voice: AudioPlayback) => boolean,
  ): void {
    const voices = [...this.voices].filter(applies);
    for (const voice of voices.slice(0, Math.max(0, voices.length - limit)))
      voice.replace();
  }

  private assertAlive(): void {
    if (this.shutdown.signal.aborted)
      throw new EngineError("GAME_DISPOSED", "Audio is disposed");
  }

  /** @internal */
  device(): AudioContext {
    this.assertAlive();
    if (!this.context) {
      this.context = new AudioContext();
      this.context.addEventListener("statechange", this.drain, {
        signal: this.shutdown.signal,
      });
    }
    return this.context;
  }

  /** @internal */
  decode(bytes: ArrayBuffer): Promise<AudioBuffer> {
    return this.device().decodeAudioData(bytes);
  }

  /** Call from a trusted user gesture to start pending playback. */
  async unlock(): Promise<boolean> {
    if (this.shutdown.signal.aborted) return false;
    try {
      const context = this.device();
      if (context.state !== "running") {
        if (navigator.userActivation?.isActive === false) return false;
        const signal = this.shutdown.signal;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let abort: () => void = () => {};
        try {
          await Promise.race([
            context.resume(),
            new Promise<void>((resolve) => {
              abort = resolve;
              signal.addEventListener("abort", abort, { once: true });
              timer = setTimeout(resolve, 1500);
            }),
          ]);
        } finally {
          clearTimeout(timer);
          signal.removeEventListener("abort", abort);
        }
      }
      if (this.shutdown.signal.aborted || context.state !== "running")
        return false;
      this.drain();
      return true;
    } catch (cause) {
      if (!this.shutdown.signal.aborted)
        this.report(cause, "Audio context could not resume");
      return false;
    }
  }

  private readonly drain = () => {
    for (const voice of [...this.voices]) voice.startIfReady();
  };

  /** @internal */
  remove(voice: AudioPlayback): void {
    this.voices.delete(voice);
  }

  /** @internal */
  report(cause: unknown, message: string): void {
    this.logger.report(cause, {
      source: "engine.audio",
      message,
      fatal: false,
    });
  }

  /** @internal */
  dispose(): void {
    if (this.shutdown.signal.aborted) return;
    this.shutdown.abort();
    const context = this.context;
    this.context = undefined;
    try {
      cleanupAll(
        [
          ...[...this.voices].map((voice) => () => voice.stop()),
          ...[...this.groups.values()]
            .reverse()
            .map((group) => () => group.disconnect()),
        ],
        "Audio cleanup failed",
      );
    } finally {
      this.groups.clear();
      if (context && context.state !== "closed")
        void context
          .close()
          .catch((cause) =>
            this.report(cause, "Audio context could not close"),
          );
    }
  }
}
