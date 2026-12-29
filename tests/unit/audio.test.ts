import { Lifetime, Logger } from "@simpludify/runtime";
import { expect, it, vi } from "vitest";
import {
  type AssetAdapter,
  AssetScope,
  AssetStore,
} from "../../packages/web/src/assets";
import { GameAudio } from "../../packages/web/src/audio";

class Gain {
  gain = {
    value: 0,
    cancelScheduledValues: vi.fn(),
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
  output: Gain | object | undefined;
  connect(output: Gain | object) {
    this.output = output;
  }
  disconnect() {
    this.output = undefined;
  }
}

class Source {
  constructor(readonly context: Device) {}
  readonly playbackRate = { value: 1 };
  buffer: { duration: number } | null = null;
  loop = false;
  onended: (() => void) | null = null;
  readonly start = vi.fn();
  readonly stop = vi.fn();
  readonly disconnect = vi.fn();
  output: Gain | undefined;
  connect(output: Gain) {
    this.output = output;
  }
}

class Device extends EventTarget {
  static last: Device | undefined;
  state: "running" | "suspended" | "closed" = "suspended";
  currentTime = 0;
  readonly destination = {};
  readonly sampleRate = 44100;
  readonly sources: Source[] = [];
  constructor() {
    super();
    Device.last = this;
  }
  createGain() {
    return new Gain();
  }
  createBufferSource() {
    const source = new Source(this);
    this.sources.push(source);
    return source;
  }
  async resume() {
    this.state = "running";
    this.dispatchEvent(new Event("statechange"));
  }
  async close() {
    this.state = "closed";
  }
}

it("unlocks queued voices, routes hierarchical gain and resumes with a new source at the saved offset", async () => {
  vi.stubGlobal("AudioContext", Device);
  vi.stubGlobal("navigator", { userActivation: { isActive: false } });
  const logger = new Logger();
  let generation = { duration: 4 };
  const adapter: AssetAdapter = {
    load: async () => ({ value: generation, release() {} }),
    fallback: async () => undefined,
  };
  const store = new AssetStore(adapter, logger, "https://game.example/");
  const assets = new AssetScope(store, undefined, true);
  const audio = new GameAudio(new EventTarget() as HTMLElement, store, logger);
  try {
    const asset = await assets.load({ kind: "audio", url: "/music" }).ready;
    const owner = new Lifetime();
    const group = audio.group("stage", { parent: "music", volume: 0.5 });
    audio.group("music").volume = 0.6;
    audio.master.volume = 0.75;
    const voice = audio.play(asset, { owner, group: "stage", volume: 0.4 });
    await vi.waitFor(() => expect(audio.state).toBe("suspended"));
    expect(await audio.unlock()).toBe(false);
    expect(voice.state).toBe("pending");
    const device = Device.last;
    if (!device) throw new Error("Missing device");
    expect(device.sources).toHaveLength(0);
    generation = { duration: 5 };
    await asset.reload();
    const unlockedGeneration = generation;
    vi.stubGlobal("navigator", { userActivation: { isActive: true } });
    expect(await audio.unlock()).toBe(true);
    expect(voice.state).toBe("playing");
    const first = device.sources[0];
    if (!first) throw new Error("Missing playback source");
    expect(first.buffer).toBe(unlockedGeneration);
    const gains: number[] = [];
    let route = first.output;
    while (route) {
      gains.push(route.gain.value);
      route = route.output instanceof Gain ? route.output : undefined;
    }
    expect(gains).toEqual([0.4, 0.5, 0.6, 0.75]);
    group.volume = 0.2;
    const groupGain = first.output?.output;
    expect(groupGain instanceof Gain && groupGain.gain.value).toBe(0.2);
    device.currentTime = 1.25;
    voice.pause();
    expect(voice.state).toBe("paused");
    expect(first.stop).toHaveBeenCalledTimes(1);
    generation = { duration: 6 };
    await asset.reload();
    voice.resume();
    expect(device.sources[1]?.buffer).toBe(unlockedGeneration);
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 1.25);
    owner.dispose();
    expect(await voice.finished).toBe("stopped");
    expect(device.sources[1]?.stop).toHaveBeenCalledTimes(1);
    audio.dispose();
    expect(device.state).toBe("closed");
  } finally {
    audio.dispose();
    store.dispose();
    vi.unstubAllGlobals();
  }
});

it("handles zero-duration audio buffers and non-running context pauses without NaN offsets or leaked nodes", async () => {
  vi.stubGlobal("AudioContext", Device);
  vi.stubGlobal("navigator", { userActivation: { isActive: true } });
  const logger = new Logger();
  let duration = 0;
  const adapter: AssetAdapter = {
    load: async () => ({ value: { duration }, release() {} }),
    fallback: async () => undefined,
  };
  const store = new AssetStore(adapter, logger, "https://game.example/");
  const assets = new AssetScope(store, undefined, true);
  const audio = new GameAudio(new EventTarget() as HTMLElement, store, logger);
  try {
    const empty = await assets.load({ kind: "audio", url: "/empty" }).ready;
    expect(await audio.unlock()).toBe(true);
    const loopEmpty = audio.play(empty, { loop: true });
    expect(await loopEmpty.finished).toBe("ended");
    expect(Device.last?.sources).toHaveLength(0);

    duration = 4;
    await empty.reload();
    const voice = audio.play(empty);
    await vi.waitFor(() => expect(voice.state).toBe("playing"));
    const device = Device.last;
    if (!device) throw new Error("Missing device");
    const first = device.sources[0];
    device.state = "suspended";
    device.currentTime = 1;
    voice.pause();
    expect(voice.state).toBe("paused");
    voice.resume();
    expect(voice.state).toBe("pending");
    voice.pause();
    expect(voice.state).toBe("paused");
    await device.resume();
    expect(voice.state).toBe("paused");
    expect(device.sources).toHaveLength(1);
    expect(first?.stop).toHaveBeenCalledTimes(1);
    voice.resume();
    expect(voice.state).toBe("playing");
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 1);
  } finally {
    audio.dispose();
    store.dispose();
    vi.unstubAllGlobals();
  }
});

class SampleBuffer {
  readonly data: Float32Array[];
  readonly duration: number;
  constructor({ length, numberOfChannels, sampleRate }: AudioBufferOptions) {
    this.data = Array.from(
      { length: numberOfChannels ?? 1 },
      () => new Float32Array(length),
    );
    this.duration = length / sampleRate;
  }
  getChannelData(index: number) {
    return this.data[index];
  }
}

it("copies planar PCM into a scoped handle without decoding or opening a device", async () => {
  Device.last = undefined;
  vi.stubGlobal("AudioBuffer", SampleBuffer);
  vi.stubGlobal("AudioContext", Device);
  vi.stubGlobal("navigator", { userActivation: { isActive: true } });
  const logger = new Logger();
  const load = vi.fn(async () => {
    throw new Error("unexpected load");
  });
  const adapter: AssetAdapter = { load, fallback: async () => undefined };
  const store = new AssetStore(adapter, logger, "https://game.example/");
  const assets = new AssetScope(store, undefined, true);
  const child = assets.scope();
  const audio = new GameAudio(new EventTarget() as HTMLElement, store, logger);
  try {
    const a = new Float32Array([1, 0, -1]);
    const b = new Float32Array([0, 0.5, -0.5]);
    const source = { channels: [a, b], sampleRate: 32000 };
    const handle = child.createPcm(source);
    expect(handle.status).toBe("ready");
    expect(handle.url).toBe(handle.id);
    expect(handle.value?.duration).toBe(3 / 32000);
    const second = child.createPcm(source);
    expect(second.id).not.toBe(handle.id);
    second.release();
    expect(child.progress).toMatchObject({
      total: 1,
      completed: 1,
      loading: 0,
    });
    a.fill(0);
    b.fill(0);
    expect(handle.value?.getChannelData(0)).toEqual(
      new Float32Array([1, 0, -1]),
    );
    expect(handle.value?.getChannelData(1)).toEqual(
      new Float32Array([0, 0.5, -0.5]),
    );
    expect(await handle.ready).toBe(handle);
    await expect(handle.reload()).rejects.toMatchObject({
      code: "INVALID_VALUE",
    });
    expect(load).not.toHaveBeenCalled();
    expect(Device.last).toBeUndefined();
    await audio.unlock();
    const owner = new Lifetime();
    const voice = audio.play(handle, { owner, loop: true, group: "effects" });
    await vi.waitFor(() => expect(voice.state).toBe("playing"));
    child.dispose();
    expect(handle.status).toBe("released");
    expect(voice.state).toBe("playing");
    expect(assets.progress.total).toBe(1);
    owner.dispose();
    expect(await voice.finished).toBe("stopped");
    expect(assets.progress.total).toBe(0);
    expect(() => child.createPcm(source)).toThrow();
  } finally {
    audio.dispose();
    store.dispose();
    vi.unstubAllGlobals();
  }
});

it("rejects malformed PCM atomically", () => {
  vi.stubGlobal("AudioBuffer", SampleBuffer);
  const store = new AssetStore(
    {
      load: async () => {
        throw new Error("unexpected load");
      },
      fallback: async () => undefined,
    },
    new Logger(),
    "https://game.example/",
  );
  const assets = new AssetScope(store, undefined, true);
  try {
    const channel = new Float32Array(1);
    for (const sampleRate of [7999, 96001, 32000.5, Number.NaN]) {
      expect(() =>
        assets.createPcm({ channels: [channel], sampleRate }),
      ).toThrow("sample rate");
    }
    for (const channels of [
      [],
      [new Float32Array(0)],
      [channel, new Float32Array(2)],
      Array<Float32Array>(33).fill(channel),
      Array<Float32Array>(2),
      [new Uint8Array(1) as unknown as Float32Array],
      ...[Number.NaN, Number.POSITIVE_INFINITY, 1.001, -1.001].map((x) => [
        channel,
        new Float32Array([x]),
      ]),
    ]) {
      expect(() => assets.createPcm({ channels, sampleRate: 8000 })).toThrow(
        "PCM",
      );
      expect(assets.progress.total).toBe(0);
    }
  } finally {
    store.dispose();
    vi.unstubAllGlobals();
  }
});

async function withClock(
  test: (
    audio: GameAudio,
    asset: import("../../packages/web/src/assets").AssetHandle<"audio">,
    device: Device,
  ) => Promise<void>,
) {
  vi.stubGlobal("AudioContext", Device);
  vi.stubGlobal("navigator", { userActivation: { isActive: true } });
  const logger = new Logger();
  const store = new AssetStore(
    {
      load: async () => ({ value: { duration: 4 }, release() {} }),
      fallback: async () => undefined,
    },
    logger,
    "https://game.example/",
  );
  const assets = new AssetScope(store, undefined, true);
  const audio = new GameAudio(new EventTarget() as HTMLElement, store, logger);
  try {
    const asset = await assets.load({ kind: "audio", url: "/sample" }).ready;
    const device = audio.device() as unknown as Device;
    await test(audio, asset, device);
  } finally {
    audio.dispose();
    assets.dispose();
    store.dispose();
    vi.unstubAllGlobals();
  }
}
it("anchors delayed clips on unlock, preserving remaining delay and duration over pauses", () =>
  withClock(async (audio, asset, device) => {
    const voice = audio.play(asset, { delay: 2, offset: 0.5, duration: 1.5 });
    expect(voice.timeline).toBeUndefined();
    device.currentTime = 10;
    await audio.unlock();
    expect(device.sources[0]?.start).toHaveBeenCalledWith(12, 0.5, 1.5);
    const timeline = await voice.scheduled;
    expect(timeline?.localTime).toBe(-1.5);
    device.currentTime = 10.5;
    voice.pause();
    expect(voice.timeline).toBeUndefined();
    device.currentTime = 40;
    voice.resume();
    expect(device.sources[1]?.start).toHaveBeenCalledWith(41.5, 0.5, 1.5);
    device.currentTime = 42;
    voice.pause();
    device.currentTime = 55;
    voice.resume();
    expect(device.sources[2]?.start).toHaveBeenCalledWith(0, 1, 1);
    expect(voice.timeline?.localTime).toBe(1);
    expect(await voice.scheduled).toBe(timeline);
    device.currentTime = 56;
    voice.pause();
    voice.resume();
    expect(await voice.finished).toBe("ended");
    expect(device.sources).toHaveLength(3);
    expect(voice.timeline).toBeUndefined();
  }));
it("keeps unwrapped time across loop boundaries and prefers output timestamps", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset, { loop: true, offset: 3, duration: 9 });
    await vi.waitFor(() => expect(voice.state).toBe("playing"));
    device.currentTime = 5.5;
    voice.pause();
    voice.resume();
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 0.5, 3.5);
    const now = vi.spyOn(performance, "now").mockReturnValue(12000);
    try {
      const stamp = { contextTime: 5.375, performanceTime: 11900 };
      Object.assign(device, { getOutputTimestamp: () => stamp });
      expect(voice.timeline?.at(11.9)).toBe(8.375);
      stamp.performanceTime = 11000;
      expect(voice.timeline?.at(12)).toBe(8.5);
      device.state = "suspended";
      expect(voice.timeline).toBeUndefined();
    } finally {
      now.mockRestore();
    }
    voice.stop();
    expect(await voice.finished).toBe("stopped");
  }));
it("rejects invalid timing before voice replacement and never starts a disposed pending sound", () =>
  withClock(async (audio, asset, device) => {
    const owner = new Lifetime();
    const pending = audio.play(asset, { owner, maxVoices: 1, delay: 1 });
    for (const options of [
      { delay: -1 },
      { duration: 0 },
      { duration: NaN },
      { endAt: Infinity },
      { endAt: NaN },
      { endAt: 0 },
      { offset: 2, endAt: 2 },
      { offset: 2, endAt: 1 },
      { duration: 1, endAt: 2 },
      { loop: true, endAt: 2 },
      ...[0, -1, Infinity, NaN, Number.MIN_VALUE, Number.MAX_VALUE].map(
        (playbackRate) => ({ playbackRate }),
      ),
      { fadeIn: -0.1 },
      { fadeOut: Infinity },
      { offset: Infinity },
      { offset: -0.1 },
    ]) {
      expect(() => audio.play(asset, { maxVoices: 1, ...options })).toThrow();
      expect(pending.state).toBe("pending");
    }
    owner.dispose();
    await audio.unlock();
    expect(await pending.finished).toBe("stopped");
    expect(await pending.scheduled).toBeUndefined();
    expect(device.sources).toHaveLength(0);
    const past = audio.play(asset, { offset: 4 });
    expect(await past.finished).toBe("ended");
    expect(await past.scheduled).toBeUndefined();
    expect(device.sources).toHaveLength(0);
  }));

it("falls back to the clock pair when the optional output timestamp throws", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    Object.assign(device, {
      getOutputTimestamp() {
        throw new Error("unavailable");
      },
    });
    const voice = audio.play(asset, { offset: 1.25, delay: 0.5 });
    expect((await voice.scheduled)?.localTime).toBe(0.75);
    device.currentTime = 1;
    expect(voice.timeline?.localTime).toBe(1.75);
    expect(voice.state).toBe("playing");
  }));

it("retains the wrapped position if looping is switched off before pausing", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset, { loop: true, offset: 3, duration: 9 });
    await voice.scheduled;
    device.currentTime = 5.5;
    voice.loop = false;
    device.currentTime = 6;
    voice.pause();
    voice.resume();
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 1, 3);
    expect(voice.timeline?.localTime).toBe(9);
  }));

it("resumes fades in playing time without overriding live volume", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset, {
      offset: 2,
      duration: 3,
      delay: 1,
      fadeIn: 0.5,
      fadeOut: 0.5,
    });
    await voice.scheduled;
    const envelope = device.sources[0]?.output;
    if (!envelope) throw Error("missing fade gain");
    const volume = envelope.output as Gain;
    voice.volume = 0.3;
    expect(volume.gain.value).toBe(0.3);
    expect(envelope.gain.setValueAtTime.mock.calls).toEqual([
      [0, 1],
      [1, 2.5],
    ]);
    expect(envelope.gain.linearRampToValueAtTime.mock.calls).toEqual([
      [1, 1.5],
      [0, 3],
    ]);
    device.currentTime = 1.25;
    voice.pause();
    device.currentTime = 10;
    voice.resume();
    expect(envelope.gain.setValueAtTime).toHaveBeenCalledWith(0.5, 10);
    expect(envelope.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      1,
      10.25,
    );
    device.currentTime = 11.5;
    voice.pause();
    device.currentTime = 20;
    voice.resume();
    expect(envelope.gain.setValueAtTime).toHaveBeenLastCalledWith(0.5, 20);
    expect(envelope.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0,
      20.25,
    );
    voice.stop();
    expect(envelope.output).toBeUndefined();
    expect(volume.output).toBeUndefined();
  }));

it("shortens overlapping fades and waits for a known loop end", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const clip = audio.play(asset, { duration: 1, fadeIn: 1, fadeOut: 3 });
    await clip.scheduled;
    expect(
      device.sources[0]?.output?.gain.linearRampToValueAtTime.mock.calls,
    ).toEqual([
      [1, 0.25],
      [0, 1],
    ]);
    const loop = audio.play(asset, { loop: true, fadeOut: 1 });
    await loop.scheduled;
    const param = device.sources[1]?.output?.gain;
    expect(param?.linearRampToValueAtTime).not.toHaveBeenCalled();
    device.currentTime = 4.5;
    loop.loop = false;
    expect(param?.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 8);
  }));

it("keeps clip budgets in buffer seconds and ramps in playing seconds across pauses", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset, {
      playbackRate: 0.5,
      offset: 1,
      delay: 2,
      duration: 2,
      fadeOut: 1,
    });
    const map = await voice.scheduled;
    expect(map?.rate).toBe(0.5);
    expect(map?.localTime).toBe(0);
    expect(device.sources[0]?.playbackRate.value).toBe(0.5);
    expect(device.sources[0]?.start).toHaveBeenCalledWith(2, 1, 2);
    expect(
      device.sources[0]?.output?.gain.linearRampToValueAtTime,
    ).toHaveBeenCalledWith(0, 6);
    device.currentTime = 1;
    voice.pause();
    device.currentTime = 10;
    voice.resume();
    expect(device.sources[1]?.start).toHaveBeenCalledWith(11, 1, 2);
    device.currentTime = 14.5;
    voice.pause();
    device.currentTime = 20;
    voice.resume();
    const source = device.sources[2];
    expect(source?.playbackRate.value).toBe(0.5);
    expect(source?.start).toHaveBeenCalledWith(0, 2.75, 0.25);
    expect(source?.output?.gain.setValueAtTime).toHaveBeenCalledWith(0.5, 20);
    expect(source?.output?.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      0,
      20.5,
    );
    expect(voice.timeline?.localTime).toBe(2.75);
    source?.onended?.();
    expect(await voice.finished).toBe("ended");
  }));

it("projects unwrapped fast playback and fades at the natural end after leaving a loop", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset, {
      playbackRate: 1.5,
      offset: 1,
      loop: true,
      fadeOut: 1,
    });
    await voice.scheduled;
    device.currentTime = 3;
    voice.loop = false;
    expect(voice.timeline?.localTime).toBe(5.5);
    voice.pause();
    device.currentTime = 6;
    voice.resume();
    const source = device.sources[1];
    expect(source?.start).toHaveBeenCalledWith(0, 1.5);
    expect(source?.output?.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      0,
      6 + 2.5 / 1.5,
    );
    expect(voice.timeline?.rate).toBe(1.5);
    voice.stop();
    expect(await voice.finished).toBe("stopped");
  }));

it("seeks queued and delayed playback without consuming delay or replacing the first mapping", () =>
  withClock(async (audio, asset, device) => {
    const voice = audio.play(asset, {
      offset: 1,
      delay: 2,
      playbackRate: 0.5,
      duration: 2,
    });
    expect(voice.position).toBe(1);
    voice.seek(0.5);
    expect(device.sources).toHaveLength(0);
    expect(voice.state).toBe("pending");
    device.currentTime = 10;
    await audio.unlock();
    const first = await voice.scheduled;
    expect(device.sources[0]?.start).toHaveBeenCalledWith(12, 0.5, 2);
    const stale = device.sources[0]?.onended;
    device.currentTime = 11;
    expect(voice.position).toBe(0.5);
    voice.seek(1.25);
    expect(voice.position).toBe(1.25);
    expect(device.sources[1]?.start).toHaveBeenCalledWith(12, 1.25, 2);
    expect(device.sources[0]?.stop).toHaveBeenCalledTimes(1);
    expect(device.sources[0]?.disconnect).toHaveBeenCalledTimes(1);
    stale?.();
    expect(voice.state).toBe("playing");
    expect(await voice.scheduled).toBe(first);
    expect(voice.timeline?.localTime).toBe(0.75);
    device.currentTime = 13;
    expect(voice.position).toBe(1.75);
    voice.pause();
    voice.seek(0.25);
    device.currentTime = 25;
    expect(voice.position).toBe(0.25);
    expect(voice.state).toBe("paused");
    expect(voice.timeline).toBeUndefined();
    expect(device.sources).toHaveLength(2);
    voice.resume();
    expect(device.sources[2]?.start).toHaveBeenCalledWith(0, 0.25, 1.5);
    expect(voice.timeline?.localTime).toBe(0.25);
    device.currentTime = 29;
    expect(voice.position).toBe(1.75);
    device.sources[2]?.onended?.();
    expect(await voice.finished).toBe("ended");
    expect(voice.position).toBe(1.75);
    voice.seek(0);
    expect(voice.position).toBe(1.75);
  }));

it("preserves the voice, volume, budget and fade progress across live seeks", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const owner = new Lifetime();
    const voice = audio.play(asset, {
      owner,
      duration: 3,
      playbackRate: 2,
      fadeIn: 1,
      maxVoices: 1,
    });
    await voice.scheduled;
    const original = device.sources[0];
    device.currentTime = 0.25;
    for (const invalid of [NaN, -1, Infinity])
      expect(() => voice.seek(invalid)).toThrow();
    expect(original?.stop).not.toHaveBeenCalled();
    expect(voice.position).toBe(0.5);
    voice.volume = 0.25;
    voice.seek(1);
    const source = device.sources[1];
    expect(source?.output).toBe(original?.output);
    expect(source?.output?.gain.setValueAtTime).toHaveBeenLastCalledWith(
      0.25,
      0.25,
    );
    expect(voice.volume).toBe(0.25);
    expect(source?.start).toHaveBeenCalledWith(0, 1, 2.5);
    expect(source?.playbackRate.value).toBe(2);
    device.currentTime = 0.5;
    expect(voice.position).toBe(1.5);
    owner.dispose();
    expect(await voice.finished).toBe("stopped");
    device.currentTime = 20;
    expect(voice.position).toBe(1.5);
    expect(source?.stop).toHaveBeenCalledTimes(1);
    voice.seek(3);
    expect(device.sources).toHaveLength(2);
  }));

it("wraps the cursor independently of the timeline and clamps non-looping seeks", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset, { offset: 3, loop: true });
    await voice.scheduled;
    device.currentTime = 1.5;
    expect(voice.position).toBe(0.5);
    expect(voice.timeline?.localTime).toBe(4.5);
    voice.seek(9);
    expect(voice.position).toBe(1);
    expect(voice.timeline?.localTime).toBe(9);
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 1);
    device.currentTime = 5.5;
    voice.loop = false;
    expect(voice.position).toBe(1);
    voice.seek(8);
    expect(await voice.finished).toBe("ended");
    expect(voice.position).toBe(4);
    expect(voice.timeline).toBeUndefined();
    expect(device.sources).toHaveLength(2);
  }));

it("keeps a seek pending through suspension and freezes the final position on disposal", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset);
    await voice.scheduled;
    device.state = "suspended";
    voice.seek(2);
    expect(voice.state).toBe("pending");
    expect(voice.position).toBe(2);
    await device.resume();
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 2);
    device.currentTime = 0.5;
    audio.dispose();
    expect(await voice.finished).toBe("stopped");
    expect(voice.position).toBe(2.5);
  }));

it("applies the final loop mode to a paused seek, keeping the requested timeline", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const voice = audio.play(asset);
    await voice.scheduled;
    voice.pause();
    voice.seek(9);
    expect(voice.position).toBe(4);
    voice.loop = true;
    expect(voice.position).toBe(1);
    voice.resume();
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 1);
    expect(voice.timeline?.localTime).toBe(9);
    voice.pause();
    voice.seek(6);
    voice.loop = false;
    voice.resume();
    expect(voice.state).toBe("ended");
    expect(voice.position).toBe(4);
    expect(device.sources).toHaveLength(2);
  }));

it("does not restart or move a finished clip while the end callback is queued", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const plain = audio.play(asset, { offset: 3 });
    const limited = audio.play(asset, {
      loop: true,
      duration: 1,
      playbackRate: 2,
    });
    await Promise.all([plain.scheduled, limited.scheduled]);
    device.currentTime = 1.25;
    plain.seek(0);
    limited.seek(2);
    expect(plain.state).toBe("ended");
    expect(plain.position).toBe(4);
    expect(limited.state).toBe("ended");
    expect(limited.position).toBe(1);
    expect(device.sources).toHaveLength(2);
  }));

it("freezes a paused seek at the wrapped position when stopped", () =>
  withClock(async (audio, asset) => {
    await audio.unlock();
    const voice = audio.play(asset, { loop: true });
    await voice.scheduled;
    voice.pause();
    voice.seek(10.5);
    expect(voice.position).toBe(2.5);
    voice.stop();
    voice.loop = false;
    expect(voice.position).toBe(2.5);
  }));

it("keeps the same buffer endpoint on repeated forward and backward seeks", () =>
  withClock(async (audio, asset, device) => {
    await audio.unlock();
    const clip = audio.play(asset, {
      offset: 1,
      endAt: 3,
      playbackRate: 0.5,
      fadeOut: 0.25,
      maxVoices: 1,
    });
    const first = await clip.scheduled;
    const source = device.sources[0];
    const stale = source?.onended;
    expect(source?.start).toHaveBeenCalledWith(0, 1, 2);
    device.currentTime = 3;
    expect(clip.position).toBe(2.5);
    clip.seek(0.5);
    stale?.();
    expect(clip.state).toBe("playing");
    expect(clip.timeline?.localTime).toBe(0.5);
    expect(device.sources[1]?.start).toHaveBeenCalledWith(0, 0.5, 2.5);
    expect(
      source?.output?.gain.linearRampToValueAtTime,
    ).toHaveBeenLastCalledWith(0, 8);
    device.currentTime = 6;
    expect(clip.position).toBe(2);
    clip.pause();
    clip.seek(2.75);
    expect(clip.position).toBe(2.75);
    device.currentTime = 9;
    clip.resume();
    expect(device.sources[2]?.start).toHaveBeenCalledWith(0, 2.75, 0.25);
    expect(
      source?.output?.gain.linearRampToValueAtTime,
    ).toHaveBeenLastCalledWith(0, 9.5);
    expect(await clip.scheduled).toBe(first);
    device.currentTime = 10;
    expect(clip.position).toBe(3);
    clip.seek(0);
    expect(await clip.finished).toBe("ended");
    expect(clip.position).toBe(3);
    expect(device.sources).toHaveLength(3);
  }));

it("honors pending seeks, delay and the natural buffer limit without allowing loop changes", () =>
  withClock(async (audio, asset, device) => {
    const clip = audio.play(asset, {
      offset: 1,
      endAt: 6,
      delay: 2,
      playbackRate: 2,
    });
    clip.seek(2);
    await audio.unlock();
    await clip.scheduled;
    expect(device.sources[0]?.start).toHaveBeenCalledWith(2, 2, 2);
    device.currentTime = 1;
    expect(() => {
      clip.loop = true;
    }).toThrow();
    expect(clip.loop).toBe(false);
    expect(device.sources[0]?.stop).not.toHaveBeenCalled();
    clip.seek(3);
    expect(device.sources[1]?.start).toHaveBeenCalledWith(2, 3, 1);
    expect(clip.position).toBe(3);
    device.currentTime = 2.25;
    expect(clip.position).toBe(3.5);
    device.sources[1]?.onended?.();
    expect(await clip.finished).toBe("ended");
    expect(clip.position).toBe(4);
  }));

it("finishes at endAt without starting another node on or beyond the boundary", () =>
  withClock(async (audio, asset, device) => {
    const pending = audio.play(asset, { endAt: 2 });
    pending.seek(8);
    await audio.unlock();
    expect(await pending.finished).toBe("ended");
    expect(await pending.scheduled).toBeUndefined();
    expect(pending.position).toBe(2);
    expect(device.sources).toHaveLength(0);
    const paused = audio.play(asset, { endAt: 1.5 });
    await paused.scheduled;
    paused.pause();
    paused.seek(1.5);
    expect(paused.state).toBe("paused");
    paused.resume();
    expect(await paused.finished).toBe("ended");
    expect(paused.position).toBe(1.5);
    const playing = audio.play(asset, { endAt: 2.5 });
    await playing.scheduled;
    playing.seek(3);
    expect(await playing.finished).toBe("ended");
    expect(playing.position).toBe(2.5);
    expect(device.sources).toHaveLength(2);
  }));
