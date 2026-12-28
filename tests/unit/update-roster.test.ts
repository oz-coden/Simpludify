import {
  Actor,
  Component,
  ComponentPhase,
  type ComponentType,
  defineComponent,
  Engine,
  Transform,
  type UpdateContext,
} from "@simpludify/runtime";
import { expect, it, vi } from "vitest";

class Task extends Component {
  readonly type: ComponentType<Task> = defineComponent<Task>("Task");
  constructor(
    readonly phase: ComponentPhase,
    private readonly run: () => void = () => {},
  ) {
    super();
  }
  override update(): void {
    this.run();
  }
}

it("dispatches each actor only to occupied phases while preserving insertion order", () => {
  const engine = new Engine();
  const calls: string[] = [];
  class Counted extends Actor {
    override updatePhase(phase: ComponentPhase, context: UpdateContext): void {
      calls.push(`${this.id}/${phase}`);
      super.updatePhase(phase, context);
    }
  }
  const a = engine.scene.add(new Counted({ id: "a" }));
  const b = engine.scene.add(new Counted({ id: "b" }));
  const c = engine.scene.add(new Counted({ id: "c" }));
  a.add(new Task(ComponentPhase.LateUpdate));
  a.add(new Task(ComponentPhase.Update, () => calls.push("first")));
  a.add(new Task(ComponentPhase.Update, () => calls.push("second")));
  b.add(new Task(ComponentPhase.Input));
  b.add(new Task(ComponentPhase.Update));
  c.add(new Transform());
  engine.step(0);
  expect(calls).toEqual([
    "b/input",
    "a/update",
    "first",
    "second",
    "b/update",
    "a/late-update",
  ]);
  engine.dispose();
});

it("keeps a captured roster through phase changes and defers the replacement until the next step", () => {
  const engine = new Engine();
  const calls: string[] = [];
  const a = engine.scene.add(new Actor()),
    b = engine.scene.add(new Actor());
  const later = b.add(
    new Task(ComponentPhase.LateUpdate, () => calls.push("removed")),
  );
  const initial = a.add(
    new Task(ComponentPhase.Input, () => {
      calls.push("edit");
      b.remove(later.type);
      b.add(new Task(ComponentPhase.Integrate, () => calls.push("integrate")));
      a.add(new Task(ComponentPhase.LateUpdate, () => calls.push("late")));
      a.remove(initial.type);
    }),
  );
  engine.step(0);
  expect(calls).toEqual(["edit"]);
  engine.step(0);
  expect(calls).toEqual(["edit", "integrate", "late"]);
  engine.dispose();
});

it("keeps phase membership stable through passive edits and additions to an existing phase", () => {
  const engine = new Engine(),
    scene = engine.scene;
  const a = scene.add(new Actor());
  const scheduled = vi.spyOn(a, "hasUpdatesIn");
  const run = vi.fn();
  a.add(new Task(ComponentPhase.Update, run));
  engine.step(0);
  const before = scene.revision;
  const b = scene.add(new Actor());
  b.add(new Transform());
  a.add(new Transform());
  const extra = a.add(new Task(ComponentPhase.Update, run));
  engine.step(0);
  expect(run).toHaveBeenCalledTimes(3);
  a.remove(extra.type);
  scene.remove(b);
  engine.step(0);
  expect(scene.revision).toBeGreaterThan(before);
  expect(scheduled).toHaveBeenCalledTimes(4);
  expect(run).toHaveBeenCalledTimes(4);
  a.add(new Task(ComponentPhase.LateUpdate, run));
  engine.step(0);
  expect(scheduled).toHaveBeenCalledTimes(8);
  expect(run).toHaveBeenCalledTimes(6);
  engine.dispose();
});

it("captures changed plans and eligibility once without rescanning stable Actors", () => {
  const engine = new Engine(),
    scene = engine.scene;
  const first = scene.add(new Actor());
  const later = scene.add(new Actor({ enabled: false }));
  const capture = vi.spyOn(later, "beginStep");
  const run = vi.fn();
  first.add(
    new Task(ComponentPhase.Input, () => {
      if (!later.disposed) later.enabled = true;
    }),
  );
  later.add(new Task(ComponentPhase.Update, run));
  engine.step(0);
  expect(run).not.toHaveBeenCalled();
  engine.step(0);
  engine.step(0);
  expect(capture).toHaveBeenCalledTimes(2);
  expect(run).toHaveBeenCalledTimes(2);
  later.enabled = false;
  later.add(new Task(ComponentPhase.Update, run));
  engine.step(0);
  expect(capture).toHaveBeenCalledTimes(3);
  expect(run).toHaveBeenCalledTimes(2);
  engine.step(0);
  expect(run).toHaveBeenCalledTimes(4);
  later.enabled = false;
  later.dispose();
  engine.step(0);
  expect(capture).toHaveBeenCalledTimes(4);
  engine.dispose();
});

it("rebuilds phase plans from updating Actors only, including late membership", () => {
  const engine = new Engine();
  const early = engine.scene.add(new Actor());
  const idle = engine.scene.add(new Actor());
  const late = new Actor();
  const calls: string[] = [];
  late.add(new Task(ComponentPhase.Input, () => calls.push("late")));
  engine.scene.add(late);
  const visited = vi.spyOn(idle, "hasUpdates", "get");
  engine.step(0);
  const task = early.add(
    new Task(ComponentPhase.Input, () => calls.push("early")),
  );
  engine.step(0);
  early.remove(task.type);
  engine.step(0);
  late.dispose();
  engine.step(0);
  expect(calls).toEqual(["late", "early", "late", "late"]);
  expect(visited).not.toHaveBeenCalled();
  engine.dispose();
});

it("keeps previous candidate snapshots stable when membership changes during iteration", () => {
  const engine = new Engine();
  const scene = engine.scene;
  const first = scene.add(new Actor());
  const next = new Actor();
  next.add(new Transform());
  scene.add(next);
  const saved = scene.actorsWith(Transform.type);
  expect(saved).toEqual([next]);
  first.add(new Transform());
  expect(scene.actorsWith(Transform.type)).toEqual([first, next]);
  next.dispose();
  expect(saved).toEqual([next]);
  expect(scene.actorsWith(Transform.type)).toEqual([first]);
  first.remove(Transform.type);
  expect(scene.actorsWith(Transform.type)).toHaveLength(0);
  engine.dispose();
});
