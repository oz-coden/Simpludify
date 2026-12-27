import {
  cleanupAll,
  EngineError,
  type LifetimeOwner,
} from "@simpludify/foundation";
import type { ActionFrame } from "./action-frame";
import { OwnedInputSource, validateInputTime } from "./input-source";
import { type KeyCode, parseKeyCode } from "./key-code";
import { type MouseButton, parseMouseButton } from "./physical-input";
/** Host device adapter. Sampled before all Action frames; reset flushes held device state. */
export interface InputAdapter {
  sample(): void;
  reset(): void;
  dispose(): void;
}
/** @internal Engine boundary participant, implemented by ActionController. */
export interface ActionInputPort {
  readonly active: boolean;
  readonly sourceCount: number;
  accepts(code: KeyCode): boolean;
  acceptsMouse(button: MouseButton): boolean;
  keyChanged(time?: number): void;
  capture(frame?: ActionFrame): void;
  dispatch(): void;
  reset(): void;
  resetPhysical(): void;
  dispose(): void;
}
/** A keyboard device contribution, not a game-facing state reader.
 * Use ActionSource for touch, automation and game logic. */
export class KeyboardSource extends OwnedInputSource {
  /** @internal */ constructor(private readonly input: InputSystem) {
    super();
  }
  /** Optional source timestamp in seconds. */
  set(code: KeyCode, pressed: boolean, time?: number): void {
    validateInputTime(time);
    parseKeyCode(code);
    if (typeof pressed !== "boolean")
      throw new EngineError("INVALID_VALUE", "Keyboard state must be boolean");
    if (this.writable(!pressed)) this.input.writeKey(this, code, pressed, time);
  }
  protected release(remove: boolean): void {
    this.input.releaseKeyboard(this, remove);
  }
}
/** Physical mouse contribution; game state is read through ActionController. */
export class MouseSource extends OwnedInputSource {
  /** @internal */ constructor(private readonly input: InputSystem) {
    super();
  }
  /** Optional source timestamp in seconds. */
  set(button: MouseButton, pressed: boolean, time?: number): void {
    validateInputTime(time);
    parseMouseButton(button);
    if (typeof pressed !== "boolean")
      throw new EngineError("INVALID_VALUE", "Mouse state must be boolean");
    if (this.writable(!pressed))
      this.input.writeMouse(this, button, pressed, time);
  }
  protected release(remove: boolean): void {
    this.input.releaseMouse(this, remove);
  }
}
/** Engine-owned routing and update boundary. No raw game-state/alternate movement API. */
export class InputSystem {
  private readonly actions = new Set<ActionInputPort>();
  private readonly adapters = new Set<InputAdapter>();
  private readonly keyboards = new Map<KeyboardSource, Set<KeyCode>>();
  private readonly mice = new Map<MouseSource, Set<MouseButton>>();
  private captureCancel: (() => void) | undefined;
  private dead = false;
  private playback = false;
  private frames: ReadonlyMap<object, ActionFrame> | undefined;
  /** @internal Device hosts may reject live gestures during Replay playback. */
  get liveInput(): boolean {
    return !this.dead && !this.playback && !this.captureCancel;
  }
  get sourceCount(): number {
    let count = this.keyboards.size + this.mice.size;
    for (const actions of this.actions) count += actions.sourceCount;
    return count;
  }
  /** @internal */ registerActions(actions: ActionInputPort): () => void {
    if (this.dead)
      throw new EngineError("OWNER_DISPOSED", "Input has been disposed");
    this.actions.add(actions);
    return () => {
      this.actions.delete(actions);
    };
  }
  /** Host integration boundary; ordinary game input uses ActionSource instead. */
  addAdapter(adapter: InputAdapter): () => void {
    if (this.dead)
      throw new EngineError("OWNER_DISPOSED", "Input has been disposed");
    this.adapters.add(adapter);
    return () => {
      this.adapters.delete(adapter);
    };
  }
  acceptsKey(code: KeyCode): boolean {
    if (!this.liveInput) return false;
    for (const actions of this.actions) if (actions.accepts(code)) return true;
    return false;
  }
  acceptsMouse(button: MouseButton): boolean {
    if (!this.liveInput) return false;
    for (const actions of this.actions)
      if (actions.acceptsMouse(button)) return true;
    return false;
  }
  /** @internal */ mouseDown(button: MouseButton): boolean {
    for (const buttons of this.mice.values())
      if (buttons.has(button)) return true;
    return false;
  }
  private notify(time?: number): void {
    for (const actions of this.actions) actions.keyChanged(time);
  }
  /** @internal Device state is resolved only through Action bindings. */
  keyDown(code: KeyCode): boolean {
    for (const keys of this.keyboards.values()) if (keys.has(code)) return true;
    return false;
  }
  /** @internal Freeze every controller before invoking any callbacks. */
  beginStep(captured?: () => void): void {
    if (!this.playback && this.adapters.size) {
      for (const adapter of [...this.adapters])
        if (this.adapters.has(adapter)) adapter.sample();
    }
    if (!this.actions.size) {
      captured?.();
      return;
    }
    const plan = [...this.actions].filter((actions) => actions.active);
    for (const actions of plan) actions.capture(this.frames?.get(actions));
    captured?.();
    const errors: unknown[] = [];
    for (const actions of plan) {
      if (!this.actions.has(actions) || !actions.active) continue;
      try {
        actions.dispatch();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length)
      throw new AggregateError(errors, "Input callbacks failed");
  }
  createKeyboardSource(owner?: LifetimeOwner): KeyboardSource {
    if (this.dead || owner?.disposed)
      throw new EngineError("OWNER_DISPOSED", "Input owner has been disposed");
    const source = new KeyboardSource(this);
    this.keyboards.set(source, new Set());
    try {
      if (owner) source.own(owner);
    } catch (error) {
      source.dispose();
      throw error;
    }
    return source;
  }
  createMouseSource(owner?: LifetimeOwner): MouseSource {
    if (this.dead || owner?.disposed)
      throw new EngineError("OWNER_DISPOSED", "Input owner has been disposed");
    const source = new MouseSource(this);
    this.mice.set(source, new Set());
    try {
      if (owner) source.own(owner);
    } catch (error) {
      source.dispose();
      throw error;
    }
    return source;
  }
  /** @internal */ writeMouse(
    source: MouseSource,
    button: MouseButton,
    pressed: boolean,
    time?: number,
  ): void {
    this.assertWrite(!pressed);
    const buttons = this.mice.get(source);
    if (!buttons || this.dead)
      throw new EngineError("OWNER_DISPOSED", "Input has been disposed");
    if (this.captureCancel && pressed) return;
    if (buttons.has(button) === pressed) return;
    const before = this.mouseDown(button);
    if (pressed) buttons.add(button);
    else buttons.delete(button);
    if (before !== this.mouseDown(button)) this.notify(time);
  }
  /** @internal */ releaseMouse(source: MouseSource, remove: boolean): void {
    const buttons = this.mice.get(source);
    if (!buttons) return;
    const changed = buttons.size > 0;
    buttons.clear();
    if (remove) this.mice.delete(source);
    if (changed && !this.dead) this.notify();
  }
  /** @internal */ writeKey(
    source: KeyboardSource,
    code: KeyCode,
    pressed: boolean,
    time?: number,
  ): void {
    this.assertWrite(!pressed);
    const keys = this.keyboards.get(source);
    if (!keys || this.dead)
      throw new EngineError("OWNER_DISPOSED", "Input has been disposed");
    if (this.captureCancel && pressed) return;
    if (keys.has(code) === pressed) return;
    const before = this.keyDown(code);
    if (pressed) keys.add(code);
    else keys.delete(code);
    if (before !== this.keyDown(code)) this.notify(time);
  }
  /** @internal */ releaseKeyboard(
    source: KeyboardSource,
    remove: boolean,
  ): void {
    const keys = this.keyboards.get(source);
    if (!keys) return;
    const changed = keys.size > 0;
    keys.clear();
    if (remove) this.keyboards.delete(source);
    if (changed && !this.dead) this.notify();
  }
  /** @internal */ hasController(controller: object): boolean {
    return this.actions.has(controller as ActionInputPort);
  }
  /** @internal */ verifyControllers(controllers: readonly object[]): void {
    const active = [...this.actions].filter((a) => a.active);
    if (
      active.length !== controllers.length ||
      active.some((a) => !controllers.includes(a))
    )
      throw new EngineError(
        "REPLAY_CONTROLLERS",
        "Replay must bind exactly the active Scene controllers",
      );
  }
  /** @internal */ assertWrite(neutral: boolean): void {
    if (this.playback && !neutral)
      throw new EngineError(
        "REPLAY_INPUT_LOCKED",
        "Live Action/device writes are disabled during Replay playback",
      );
  }
  /** @internal */ lockPlayback(): void {
    if (this.playback)
      throw new EngineError(
        "REPLAY_STATE",
        "Input already has a playback driver",
      );
    this.clear();
    this.playback = true;
  }
  /** @internal */ playbackFrames(
    frames: ReadonlyMap<object, ActionFrame>,
  ): void {
    if (!this.playback)
      throw new EngineError("REPLAY_STATE", "Playback is not active");
    this.frames = frames;
  }
  /** @internal */ unlockPlayback(): void {
    this.frames = undefined;
    this.playback = false;
    this.clear();
  }
  /** @internal Host capture gate. Program ActionSource values remain explicit. */
  suspendLiveInput(cancel: () => void): () => void {
    if (!this.liveInput)
      throw new EngineError(
        "INPUT_CAPTURE_UNAVAILABLE",
        "Live input is unavailable or another capture is active",
      );
    this.captureCancel = cancel;
    try {
      this.resetPhysical();
    } catch (error) {
      this.captureCancel = undefined;
      throw error;
    }
    return () => {
      if (this.captureCancel !== cancel) return;
      this.captureCancel = undefined;
      this.resetPhysical();
    };
  }
  private resetPhysical(): void {
    for (const keys of this.keyboards.values()) keys.clear();
    for (const buttons of this.mice.values()) buttons.clear();
    cleanupAll(
      [
        ...[...this.adapters].map((adapter) => () => {
          if (this.adapters.has(adapter)) adapter.reset();
        }),
        ...[...this.actions].map((actions) => () => actions.resetPhysical()),
      ],
      "Physical input reset failed",
    );
  }
  clear(): void {
    const cancel = this.captureCancel;
    this.captureCancel = undefined;
    for (const keys of this.keyboards.values()) keys.clear();
    for (const buttons of this.mice.values()) buttons.clear();
    cleanupAll(
      [
        () => cancel?.(),
        ...[...this.actions].map((actions) => () => actions.reset()),
        ...[...this.adapters].map((adapter) => () => {
          if (this.adapters.has(adapter)) adapter.reset();
        }),
      ],
      "Input reset failed",
    );
  }
  /** Device diagnostics only; game state is ActionController.snapshot(). */
  snapshot(): readonly KeyCode[] {
    const keys = new Set<KeyCode>();
    for (const contribution of this.keyboards.values())
      for (const key of contribution) keys.add(key);
    return [...keys].sort();
  }
  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    const cancel = this.captureCancel;
    this.captureCancel = undefined;
    try {
      cleanupAll(
        [
          () => cancel?.(),
          ...[...this.adapters].map((a) => () => a.dispose()),
          ...[...this.actions].map((a) => () => a.dispose()),
          ...[...this.keyboards.keys()].map((s) => () => s.dispose()),
          ...[...this.mice.keys()].map((s) => () => s.dispose()),
        ],
        "Input cleanup failed",
      );
    } finally {
      this.adapters.clear();
      this.actions.clear();
      this.keyboards.clear();
      this.mice.clear();
    }
  }
}
