import { BoundedValue, Cooldown } from "@simpludify/gameplay";
import { tryConsumeWithCooldown } from "@simpludify/gameplay/presets";
import { Engine } from "@simpludify/runtime";
import { expect, it } from "vitest";
import { Raid, Unit } from "../../examples/prism-raid/logic";
import { Round } from "../../examples/signal-run/logic";

it("distinguishes clamping from an all-or-nothing payment", () => {
  const value = new BoundedValue(3, { min: -1, max: 5 });
  expect(value.tryConsume(5)).toBe(false);
  expect(value.value).toBe(3);
  expect(value.tryConsume(4)).toBe(true);
  value.increase(15);
  expect(value.value).toBe(5);
  value.decrease(10);
  expect(value.value).toBe(-1);
  for (const invalid of [
    0,
    -1,
    0.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    expect(() => value.tryConsume(invalid)).toThrow(RangeError);
    expect(() => value.increase(invalid)).toThrow(RangeError);
  }
  expect(() => new BoundedValue(6, { max: 5 })).toThrow(RangeError);
  expect(() => new BoundedValue(1, { min: 2, max: 1 })).toThrow(RangeError);
  expect(value.value).toBe(-1);
});

it("composes costs and deadlines without charging a failed attempt", () => {
  const balance = new BoundedValue(2, { max: 3 });
  let now = 0;
  const lock = new Cooldown(1, () => now);
  expect(tryConsumeWithCooldown(balance, 3, lock)).toBe(false);
  expect(lock.ready).toBe(true);
  expect(tryConsumeWithCooldown(balance, 1, lock)).toBe(true);
  now = 0.75;
  expect(tryConsumeWithCooldown(balance, 1, lock)).toBe(false);
  expect(lock.remaining).toBe(0.25);
  expect(balance.value).toBe(1);
  now = 1;
  expect(tryConsumeWithCooldown(balance, 1, lock)).toBe(true);
  lock.reset();
  expect(lock.ready).toBe(true);
});

it("has no per-frame registration and rejects unrepresentable deadlines", () => {
  let reads = 0,
    time = 0;
  const clock = () => {
    reads++;
    return time;
  };
  const timers = Array.from({ length: 10000 }, () => new Cooldown(1, clock));
  expect(reads).toBe(0);
  for (const t of timers) t.tryStart();
  const engine = new Engine();
  for (let i = 0; i < 120; i++) {
    engine.step(1 / 120);
    time += 1 / 120;
  }
  expect(reads).toBe(timers.length);
  expect(timers[0]?.ready).toBe(true);
  expect(reads).toBe(timers.length + 1);
  engine.dispose();
  for (const invalid of [-1, 0.0000001, NaN, Infinity])
    expect(() => new Cooldown(invalid, clock)).toThrow(RangeError);
  const instant = new Cooldown(0, clock);
  expect(instant.tryStart() && instant.tryStart()).toBe(true);
  const value = new BoundedValue(1, { max: 1 });
  const lock = new Cooldown(1, clock);
  for (const invalid of [NaN, -1, Number.MAX_SAFE_INTEGER / 1e6, Infinity]) {
    time = invalid;
    expect(() => tryConsumeWithCooldown(value, 1, lock)).toThrow(RangeError);
    expect(value.value).toBe(1);
  }
});

for (const rate of [30, 60, 120]) {
  it(`ends invulnerability on the exact second at ${rate} Hz, ignoring pauses`, () => {
    const a = new Engine({ seed: 42 }),
      b = new Engine({ seed: 42 });
    const raid = new Raid(a.scene, a.input, () => a.random.next(), {
      spawnInterval: 100,
    });
    const round = new Round(b.scene, b.input, { hazards: false });
    const step = (seconds: number) => {
      a.step(seconds);
      b.step(seconds);
    };
    step(0.1234567);
    expect(raid.hit()).toBe(true);
    expect(round.health.hit()).toBe(true);
    raid.breach();
    expect(raid.hp).toBe(3);
    expect(raid.player.require(Unit.type).hp).toBe(raid.hp);
    a.pause();
    b.pause();
    step(2);
    a.resume();
    b.resume();
    expect(raid.invulnerable).toBe(1);
    for (let i = 0; i < rate; i++) {
      expect(round.health.hit()).toBe(false);
      expect(raid.hit()).toBe(false);
      step(1 / rate);
    }
    expect(raid.hit()).toBe(true);
    expect(round.health.hit()).toBe(true);
    a.dispose();
    b.dispose();
  });
}
