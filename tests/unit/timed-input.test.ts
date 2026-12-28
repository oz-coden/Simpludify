import {
  Action,
  ActionController,
  defineActions,
  Engine,
  KeyCode,
  MouseButton,
  parseActionFrame,
  TimeMapping,
} from "@simpludify/runtime";
import { expect, it } from "vitest";

const controls = defineActions({ Trigger: Action.button() });
function setup() {
  const engine = new Engine();
  const pad = new ActionController(controls, {
    scene: engine.scene,
    input: engine.input,
    bindings: {
      Trigger: {
        keys: [KeyCode.Space, KeyCode.Enter],
        mouse: [MouseButton.Left],
      },
    },
  });
  const keyboard = engine.input.createKeyboardSource();
  const mouse = engine.input.createMouseSource();
  const program = pad.createSource();
  engine.step(0);
  return { engine, pad, keyboard, mouse, program };
}
it("projects earlier input and changes rate continuously without consulting a host clock", () => {
  const timeline = new TimeMapping({ sourceTime: 60, localTime: 4 });
  expect(timeline.at(59.75)).toBe(3.75);
  const slow = timeline.withRate(61, 0.5);
  const paused = slow.withRate(63, 0);
  const reverse = paused.withRate(68, -2);
  expect(timeline.at(63)).toBe(7);
  expect(slow.at(63)).toBe(6);
  expect(paused.at(67)).toBe(6);
  expect(reverse.at(68)).toBe(6);
  expect(reverse.at(70)).toBe(2);
  expect(Object.isFrozen(reverse)).toBe(true);
  expect(timeline.at(55)).toBe(-1);
});
it("rejects invalid clock readings and overflow", () => {
  const m = new TimeMapping({ sourceTime: 1, localTime: 2 });
  for (const v of [NaN, Infinity, -Infinity]) {
    expect(() => new TimeMapping({ sourceTime: v, localTime: 0 })).toThrow();
    expect(() => new TimeMapping({ sourceTime: 0, localTime: v })).toThrow();
    expect(() => m.at(v)).toThrow();
    expect(() => m.withRate(2, v)).toThrow();
  }
  expect(() => m.withRate(1, 2).at(Number.MAX_VALUE)).toThrow();
});
it("reveals just the first press and last release across multiple sources, in logical order", () => {
  const { engine, pad, keyboard, mouse, program } = setup();
  keyboard.set(KeyCode.Space, true, 0);
  keyboard.set(KeyCode.Space, true, 0.1);
  keyboard.set(KeyCode.Enter, true, 0.2);
  mouse.set(MouseButton.Left, true, 0.3);
  program.set(controls.Trigger, true, 0.4);
  keyboard.clear();
  mouse.set(MouseButton.Left, false, 0.5);
  program.set(controls.Trigger, false, 0.6);
  mouse.set(MouseButton.Left, true, 0.15);
  mouse.set(MouseButton.Left, false, 0.15);
  expect(pad.events).toHaveLength(0);
  engine.step(0);
  expect(pad.events.map((e) => [e.down, e.time])).toEqual([
    [true, 0],
    [false, 0.6],
    [true, 0.15],
    [false, 0.15],
  ]);
  expect(pad.button(controls.Trigger).pressCount).toBe(2);
  for (const e of pad.events) expect(Object.isFrozen(e)).toBe(true);
  const frame = pad.frame();
  expect(frame.events[0]).toEqual({ name: "Trigger", down: true });
  expect(JSON.stringify(frame)).not.toContain("time");
  expect(parseActionFrame(frame, pad.schema())).toEqual(frame);
  engine.step(0);
  expect(pad.events).toHaveLength(0);
});
it("rejects invalid event times atomically and never reuses timestamps on cleanup", () => {
  const { engine, pad, keyboard, mouse, program } = setup();
  expect(() => keyboard.set(KeyCode.Space, true, NaN)).toThrow();
  expect(() => mouse.set(MouseButton.Left, true, -Infinity)).toThrow();
  expect(() => program.set(controls.Trigger, true, Infinity)).toThrow();
  engine.step(0);
  expect(pad.events).toHaveLength(0);
  program.set(controls.Trigger, true, 12);
  program.dispose();
  keyboard.set(KeyCode.Space, true);
  keyboard.clear();
  engine.step(0);
  expect(pad.events.map((e) => e.time)).toEqual([
    12,
    undefined,
    undefined,
    undefined,
  ]);
  expect(Object.hasOwn(pad.events[1] ?? {}, "time")).toBe(false);
  mouse.set(MouseButton.Left, true, 13);
  engine.input.clear();
  engine.step(0);
  expect(pad.events).toHaveLength(0);
});

it("gives the same charge across a slow interval, a freeze and different capture batches", () => {
  const initial = new TimeMapping({ sourceTime: 10, localTime: 0 });
  const slow = initial.withRate(11, 0.5);
  const paused = slow.withRate(12, 0);
  const resumed = paused.withRate(14, 1);
  function project(t: number) {
    const segment =
      [resumed, paused, slow].find((s) => s.sourceTime <= t) ?? initial;
    return segment.at(t);
  }
  for (const batches of [1, 4, 30, 60, 240]) {
    const { engine, pad, keyboard, program } = setup();
    const inputs: [number, (t: number) => void][] = [
      [10.25, (t) => keyboard.set(KeyCode.Space, true, t)],
      [11.25, (t) => program.set(controls.Trigger, true, t)],
      [11.75, (t) => keyboard.set(KeyCode.Space, false, t)],
      [14.5, (t) => program.set(controls.Trigger, false, t)],
    ];
    const observed: number[] = [];
    for (let i = 1; i <= batches; i++) {
      while (inputs[0] && inputs[0][0] <= 10 + (5 * i) / batches) {
        const [t, deliver] = inputs[0];
        inputs.shift();
        deliver(t);
      }
      engine.step(1 / 60);
      for (const edge of pad.events) observed.push(project(edge.time ?? NaN));
    }
    expect(observed).toEqual([0.25, 2]);
    engine.dispose();
  }
});
