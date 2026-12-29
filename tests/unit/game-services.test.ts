import {
  CommandSession,
  Engine,
  fields,
  findRoute,
  integerIn,
  listOf,
  localPair,
  oneOf,
  ReplayRecorder,
  SaveCodec,
  SnapshotHistory,
  StepClock,
  textConnection,
} from "@simpludify/runtime";
import { expect, it, vi } from "vitest";
import {
  fullscreenControl,
  observeLayout,
} from "../../packages/web/src/display";
import { GameClock } from "../../packages/web/src/game-clock";

it("preserves BFS tie order and distinguishes failure from exhausted budgets", () => {
  const neighbors = (n: number) =>
    [n + 1, n - 1].filter((x) => x >= 0 && x < 6);
  expect(findRoute(0, 3, { neighbors })?.steps).toEqual([1, 2, 3]);
  expect(findRoute(0, 0, { neighbors })?.steps).toEqual([]);
  expect(findRoute(0, 6, { neighbors })).toBeNull();
  expect(() => findRoute(0, 3, { neighbors, maxVisits: 2 })).toThrow(/limit/);
  const options = {
    key: (p: { x: number }) => p.x,
    neighbors: () => [{ x: 1 }, { x: 2 }],
  };
  expect(findRoute({ x: 0 }, { x: 1 }, options)?.steps).toEqual([{ x: 1 }]);
});
it("finds cheaper later paths, reopens A* nodes and rejects negative costs", () => {
  const edges: Record<string, Record<string, number>> = {
    a: { b: 3, c: 1 },
    b: { d: 3 },
    c: { b: 1 },
    d: {},
  };
  const neighbors = (x: string) => Object.keys(edges[x] ?? {});
  const cost = (x: string, y: string) => edges[x]?.[y] ?? Infinity;
  for (const options of [
    { algorithm: "dijkstra", cost, neighbors },
    {
      algorithm: "astar",
      cost,
      neighbors,
      heuristic: (x: string) => (x === "c" ? 4 : 0),
    },
  ] as const) {
    expect(findRoute<string>("a", "d", options)).toMatchObject({
      cost: 5,
      steps: ["c", "b", "d"],
    });
    expect(() =>
      findRoute<string>("a", "d", { ...options, cost: () => -1 }),
    ).toThrow(RangeError);
  }
});
it("drops old snapshots, isolates edits and cuts the future on a branch", () => {
  const history = new SnapshotHistory<{ i: number }>(3, structuredClone);
  const state = { i: 0 };
  for (; state.i < 5; state.i++) history.record(state);
  expect(history.size).toBe(3);
  const prev = history.undo();
  if (prev) prev.i = -1;
  expect(history.current?.i).toBe(3);
  expect(history.undo()?.i).toBe(2);
  expect(history.undo()).toBeUndefined();
  expect(history.redo()?.i).toBe(3);
  history.record(state);
  expect(history.redo()).toBeUndefined();
  history.clear();
  expect(history.current).toBeUndefined();
});
it("bounds catch-up and pauses before a manual tick", () => {
  const clock = new StepClock({ interval: 0.1, maxSteps: 3 });
  const tick = vi.fn();
  expect(clock.advance(0.3, tick)).toBe(3);
  clock.speed = 2;
  expect(clock.advance(1.025, tick)).toBe(3);
  expect(clock.fraction).toBeCloseTo(0.5);
  expect(
    clock.advance(0.2, () => {
      clock.paused = true;
    }),
  ).toBe(1);
  clock.step(tick);
  expect(clock.advance(100, tick)).toBe(0);
  expect(tick).toHaveBeenCalledTimes(7);
  expect(() => {
    clock.speed = 0;
  }).toThrow();
});
it("scales simulation independently from presentation for variable and fixed steps", () => {
  for (const fixedStep of [undefined, { step: 0.02 }]) {
    const engine = new Engine();
    engine.step(0);
    const step = vi.spyOn(engine, "step"),
      presentation = vi.spyOn(engine.scene, "advancePresentation");
    const clock = new GameClock(engine, {
      speed: 2,
      ...(fixedStep ? { fixedStep } : {}),
    });
    clock.step(0);
    step.mockClear();
    clock.step(40);
    expect(step.mock.calls.map((c) => c[0])).toEqual(
      fixedStep ? [0.02, 0.02, 0.02, 0.02] : [0.08],
    );
    expect(presentation).toHaveBeenLastCalledWith(0.04);
    expect(() => {
      clock.speed = Infinity;
    }).toThrow();
    engine.dispose();
  }
});
it("validates exact shapes, bounds and nested error paths", () => {
  const decode = fields({
    moves: listOf(fields({ dir: oneOf("up", "down"), n: integerIn(1, 9) }), 1),
  });
  expect(() => decode({ moves: [{ dir: "up", n: 0 }] })).toThrow(
    "$.moves[0].n",
  );
  expect(() => decode({ moves: [1, 2] })).toThrow("$.moves");
  expect(() => decode({ moves: [], extra: true })).toThrow("$.extra");
  expect(() => decode(JSON.parse('{"__proto__":1}'))).toThrow("$.__proto__");
  expect(() => decode({})).toThrow("$.moves");
  expect(() => decode(null)).toThrow("$");
});
it("migrates through each version without writing on read or failure", () => {
  let data: string | null = null;
  const store = {
    getItem: () => data,
    setItem: (_key: string, text: string) => {
      data = text;
    },
  };
  const codec = new SaveCodec({
    id: "p",
    version: 3,
    decode: fields({ n: integerIn(0, 8) }),
    migrations: { 1: (n) => Number(n) + 1, 2: (n) => ({ n }) },
  });
  expect(codec.load(store, "x")).toBeNull();
  data = '{"id":"p","version":1,"data":3}';
  expect(codec.load(store, "x")).toEqual({ n: 4 });
  expect(() => codec.save(store, "x", { n: 9 })).toThrow();
  expect(data).toContain('"version":1');
  codec.save(store, "x", { n: 5 });
  expect(codec.load(store, "x")).toEqual({ n: 5 });
  for (const bad of [
    "{",
    '{"id":"p","version":4,"data":1}',
    '{"id":"q","version":1,"data":1}',
  ])
    expect(() => codec.decode(bad)).toThrow();
});
it("closes both ends and removes subscriptions", () => {
  const [left, right] = localPair<{ x: number }>(structuredClone);
  const data = { x: 1 },
    close = vi.fn();
  const off = left.subscribe((v) => {
    v.x++;
  });
  right.send(data);
  expect(data.x).toBe(1);
  off();
  right.onClose(close);
  left.close();
  left.close();
  expect(close).toHaveBeenCalledTimes(1);
  expect(() => right.send(data)).toThrow();
});
it("detaches a socket on remote close and rejects binary messages", () => {
  class Socket extends EventTarget {
    readyState = 1;
    send = vi.fn();
    close = vi.fn();
  }
  for (const remote of [true, false]) {
    const socket = new Socket();
    const link = textConnection(socket as unknown as WebSocket);
    const receive = vi.fn();
    link.subscribe(receive);
    link.send("x");
    expect(socket.send).toHaveBeenCalledWith("x");
    socket.dispatchEvent(new MessageEvent("message", { data: "ok" }));
    socket.dispatchEvent(
      remote ? new Event("close") : new MessageEvent("message", { data: 42 }),
    );
    expect(link.closed).toBe(true);
    expect(socket.close).toHaveBeenCalledTimes(remote ? 0 : 1);
    expect(receive).toHaveBeenCalledTimes(1);
  }
});
it("refuses stale writes, unauthorized participants and failed mutations", () => {
  const s = new CommandSession<{ n: number }, number>(
    { n: 0 },
    {
      copy: structuredClone,
      allow: (id) => id === "a",
      apply: (_, n, state) => {
        state.n += n;
        if (n < 0) throw new Error("invalid");
        return state;
      },
    },
  );
  s.join("a");
  s.join("b");
  expect(s.dispatch("b", 2, 1)).toMatchObject({ reason: "forbidden" });
  expect(() => s.dispatch("a", 2, -1)).toThrow();
  expect(s.dispatch("a", 2, 1)).toMatchObject({
    accepted: true,
    revision: 3,
    state: { n: 1 },
  });
  expect(s.dispatch("a", 2, 1)).toMatchObject({
    reason: "stale",
    state: { n: 1 },
  });
  s.leave("a");
  expect(s.dispatch("a", 4, 1)).toEqual({ accepted: false, reason: "unknown" });
});
it("releases a delayed orientation lock after disposal", async () => {
  const doc = Object.assign(new EventTarget(), {
    fullscreenEnabled: true,
    fullscreenElement: null as HTMLElement | null,
    exitFullscreen: vi.fn(),
    defaultView: {
      screen: { orientation: { lock: vi.fn(async () => {}), unlock: vi.fn() } },
    },
  });
  const surface = {
    ownerDocument: doc,
    requestFullscreen: async () => {
      doc.fullscreenElement = surface;
    },
  } as unknown as HTMLElement;
  const render = vi.fn();
  const control = fullscreenControl(surface, render, {
    orientation: "landscape",
  });
  const task = control.toggle();
  await Promise.resolve();
  control.dispose();
  await task;
  expect(doc.defaultView.screen.orientation.unlock).toHaveBeenCalledTimes(1);
  expect(render).toHaveBeenCalledTimes(3);
  expect(render).toHaveBeenLastCalledWith("fullscreen", false, false);
});
it("reports layout only on mode changes and ignores queued work after disposal", () => {
  let notify: ResizeObserverCallback = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: ResizeObserverCallback) {
        notify = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  try {
    const apply = vi.fn();
    const off = observeLayout({} as Element, (w, h) => w > h, apply);
    function send(width: number) {
      notify(
        [{ contentRect: { width, height: 30 } } as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    }
    send(0);
    send(20);
    send(25);
    send(31);
    off();
    send(25);
    expect(apply.mock.calls).toEqual([[false], [true]]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("delivers synchronous replies in FIFO order without growing the stack", () => {
  const [a, b] = localPair<number>((x) => x);
  const first: number[] = [],
    second: number[] = [];
  b.subscribe((n) => {
    first.push(n);
    if (n < 10000) b.send(n);
  });
  b.subscribe((n) => second.push(n));
  a.subscribe((n) => a.send(n + 1));
  a.send(1);
  expect(first).toHaveLength(10000);
  expect(second).toEqual(first);
});
it("isolates queued sends and skips removed listeners and pending messages on close", () => {
  const [a, b] = localPair<{ n: number }>(structuredClone);
  const seen: number[] = [];
  b.subscribe(({ n }) => {
    seen.push(n);
    if (n === 1) {
      const value = { n: 2 };
      a.send(value);
      value.n = 5;
      off();
    } else {
      a.send({ n: 3 });
      b.close();
    }
  });
  const off = b.subscribe(() => seen.push(-1));
  a.send({ n: 1 });
  expect(seen).toEqual([1, 2]);
});
it("notifies both ends completely even if close listeners fail", () => {
  const [a, b] = localPair<string>((x) => x);
  const seen: string[] = [];
  for (const [name, end] of [
    ["a", a],
    ["b", b],
  ] as const) {
    end.onClose(() => {
      throw new Error(name);
    });
    end.onClose(() => seen.push(name));
  }
  expect(() => a.close()).toThrow(AggregateError);
  b.close();
  a.close();
  expect(seen).toEqual(["a", "b"]);
});
it.each([60, 90, 120, 144, 240])(
  "keeps ticks on fractional frame boundaries at %i Hz",
  (hz) => {
    for (const [interval, count] of [
      [1, 13],
      [0.65, 20],
      [0.1, 130],
      [1 / 60, 780],
    ] as const) {
      const clock = new StepClock({ interval });
      let ticks = 0;
      for (let i = 1; i <= hz * 13; i++) {
        clock.advance(1 / hz, () => ticks++);
        if ((i * count) % (hz * 13) === 0)
          expect(ticks).toBe((i * count) / (hz * 13));
      }
      expect(clock.fraction).toBeLessThan(1e-10);
    }
  },
);
it("does not advance early or carry rounding through reset", () => {
  const clock = new StepClock({ interval: 1 });
  const tick = vi.fn();
  expect(clock.advance(1 - 1e-10, tick)).toBe(0);
  clock.reset();
  expect(clock.advance(1e-10, tick)).toBe(0);
  expect(clock.advance(1 - 1e-10, tick)).toBe(1);
});
it("isolates committed state with two copies per accepted command", () => {
  const copy = vi.fn((s: { n: number }) => structuredClone(s));
  const session = new CommandSession<{ n: number }, { n: number }>(
    { n: 0 },
    {
      copy,
      allow: (_, c) => c.n > 0,
      apply: (_, c) => c,
    },
  );
  session.join("a");
  copy.mockClear();
  const external = { n: 1 };
  const result = session.dispatch("a", 1, external);
  expect(copy).toHaveBeenCalledTimes(2);
  if (!result.accepted) throw new Error();
  external.n = 3;
  result.state.n = 4;
  expect(session.snapshot().state.n).toBe(1);
});
it("allows exit and re-entry while orientation is unresolved, ignoring superseded locks", async () => {
  const finish: (() => void)[] = [];
  const orientation = {
    lock: () => new Promise<void>((resolve) => finish.push(resolve)),
    unlock: vi.fn(),
  };
  const doc = Object.assign(new EventTarget(), {
    fullscreenEnabled: true,
    fullscreenElement: null as HTMLElement | null,
    defaultView: { screen: { orientation } },
    exitFullscreen: async () => {
      doc.fullscreenElement = null;
      doc.dispatchEvent(new Event("fullscreenchange"));
    },
  });
  const surface = {
    ownerDocument: doc,
    requestFullscreen: async () => {
      doc.fullscreenElement = surface;
    },
  } as unknown as HTMLElement;
  const render = vi.fn();
  const control = fullscreenControl(surface, render, {
    orientation: "landscape",
  });
  const first = control.toggle();
  await Promise.resolve();
  expect(render).toHaveBeenLastCalledWith("fullscreen", false, false);
  await first;
  await control.toggle();
  expect(render).toHaveBeenLastCalledWith("windowed", false, false);
  await control.toggle();
  expect(finish).toHaveLength(2);
  for (const resolve of finish.reverse()) resolve();
  await Promise.resolve();
  expect(orientation.unlock).not.toHaveBeenCalled();
  control.dispose();
  expect(orientation.unlock).toHaveBeenCalledTimes(1);
});

it("keeps non-integral groups of frames aligned across multiple ticks", () => {
  const clock = new StepClock({ interval: 0.333 });
  const tick = vi.fn();
  for (let i = 0; i < 999; i++) clock.advance(1 / 120, tick);
  expect(tick).toHaveBeenCalledTimes(25);
});
it("keeps a single close error and still releases the transport", () => {
  const error = new Error("cleanup");
  const socket = Object.assign(new EventTarget(), {
    readyState: 1,
    close: vi.fn(),
    send: vi.fn(),
  });
  const channel = textConnection(socket as unknown as WebSocket);
  const last = vi.fn();
  channel.onClose(() => {
    throw error;
  });
  channel.onClose(last);
  expect(() => channel.close()).toThrow(error);
  expect(last).toHaveBeenCalledOnce();
  expect(socket.close).toHaveBeenCalledOnce();
});
it("keeps the same order for every listener when a synchronous reply triggers a send", () => {
  const [a, b] = localPair<number>((n) => n);
  const order: number[] = [];
  b.subscribe((n) => {
    order.push(n);
    if (n === 1) b.send(2);
  });
  b.subscribe((n) => order.push(10 * n));
  a.subscribe((n) => a.send(n));
  a.send(1);
  expect(order).toEqual([1, 10, 2, 20]);
});

it("finishes the frame and synchronous replies before reporting subscriber errors", () => {
  const [a, b] = localPair<number>((n) => n);
  const seen: number[] = [];
  const errors = [new Error("first"), new Error("second")];
  a.subscribe((n) => a.send(n + 1));
  b.subscribe((n) => {
    if (n === 1) b.send(n);
    if (n <= 2) throw errors[n - 1];
  });
  b.subscribe((n) => seen.push(n));
  let caught: unknown;
  try {
    a.send(1);
  } catch (error) {
    caught = error;
  }
  a.send(3);
  expect(seen).toEqual([1, 2, 3]);
  expect(caught).toBeInstanceOf(AggregateError);
  expect((caught as AggregateError).errors).toEqual(errors);
});

it("defers re-subscriptions to the next frame and preserves a single error", () => {
  const [a, b] = localPair<number>((n) => n);
  const seen: number[] = [];
  const observe = (n: number) => {
    seen.push(n);
  };
  const failure = new Error("listener");
  b.subscribe((n) => {
    if (n !== 1) return;
    off();
    b.subscribe(observe);
    a.send(2);
    throw failure;
  });
  const off = b.subscribe(observe);
  expect(() => a.send(1)).toThrow(failure);
  off();
  a.send(3);
  expect(seen).toEqual([2, 3]);
});

it("returns to live pacing when a Web replay is disposed directly", () => {
  const source = new Engine({ seed: 7 });
  const rec = new ReplayRecorder(source, { controllers: {} });
  source.step(0.01);
  const engine = new Engine({ seed: 7 });
  const clock = new GameClock(engine, {});
  const options = { scene: engine.scene, controllers: {} };
  const data = rec.finish();
  clock.playReplay(data, options).dispose();
  clock.playReplay(data, options).dispose();
  clock.step(100);
  expect(engine.stepCount).toBe(1);
  source.dispose();
  engine.dispose();
});
