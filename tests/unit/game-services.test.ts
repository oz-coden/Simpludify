import {
  CommandSession,
  Engine,
  fields,
  findRoute,
  integerIn,
  listOf,
  localPair,
  oneOf,
  SaveCodec,
  SnapshotHistory,
  StepClock,
  textConnection,
} from "@simpludify/core";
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
  expect(render).toHaveBeenCalledTimes(2);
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
