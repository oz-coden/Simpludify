import {
  CanvasButton,
  type CanvasNode,
  CanvasPanel,
  CanvasRow,
  CanvasScroll,
  CanvasUI,
  CanvasVirtualList,
  PointerRouting,
  Scene,
  ScenePointer,
  screenPoint,
  worldPoint,
} from "@simpludify/runtime";
import { expect, it, vi } from "vitest";

const measure = (n: CanvasNode) => ({ width: n.text.length * 8, height: 20 });
const button = (i: number) =>
  CanvasButton(String(i), () => {}, { height: 20, padding: 0, shrink: 0 });

it("bounds creation, geometry, hit testing and disposal across a million rows", () => {
  const made: number[] = [];
  const freed: number[] = [];
  const list = CanvasVirtualList(
    {
      count: 1_000_000,
      rowHeight: 20,
      createRow(i) {
        made.push(i);
        const row = button(i);
        row.onDispose(() => freed.push(i));
        return row;
      },
    },
    { height: 100, width: 200 },
  );
  const scene = new Scene("million"),
    ui = new CanvasUI(scene, list);
  const flush = () => ui.layout(200, 100, measure);
  flush();
  expect(made).toEqual([0, 1, 2, 3, 4, 5]);
  expect(list.maxScrollY).toBe(19999900);
  const retained = list.getRow(2);
  expect(() => list.scrollToRow(list.count)).toThrow();
  list.scrollToRow(2);
  flush();
  expect(list.getRow(2)).toBe(retained);
  expect(freed).toEqual([0]);
  expect(ui.hitTest(10, 2)).toBe(retained);
  const before = ui.diagnostics;
  list.scrollToRow(list.count - 1);
  flush();
  expect(retained?.disposed).toBe(true);
  expect(ui.diagnostics.nodes).toBe(7);
  expect(ui.diagnostics.layoutVisits - before.layoutVisits).toBe(7);
  expect(ui.hitTest(10, 98)?.text).toBe("999999");
  expect(ui.pick(195, 94).bar?.axis).toBe("vertical");
  expect(made.length).toBe(14);
  list.refresh(3);
  flush();
  expect(list.scrollY).toBe(0);
  expect(list.maxScrollY).toBe(0);
  expect(list.getRow(2)?.text).toBe("2");
  list.clear();
  flush();
  expect(list.children).toHaveLength(0);
  expect(ui.hitTest(1, 1)).toBe(list);
  scene.dispose();
  expect(freed.length).toBe(made.length);
});
it("retains order and focuses through unseen controls in either direction", () => {
  const scene = new Scene("focus");
  const list = CanvasVirtualList(
    {
      count: 8,
      rowHeight: 30,
      overscan: 0,
      createRow(i) {
        const a = button(i * 2),
          b = button(i * 2 + 1);
        a.enabled = i !== 3;
        b.enabled = i !== 3;
        return CanvasRow([a, b]);
      },
    },
    { height: 60, shrink: 0 },
  );
  const ui = new CanvasUI(scene, CanvasPanel([button(-1), list, button(16)]));
  ui.layout(200, 100, measure);
  list.scrollTo(0, 180);
  const expected = [-1, 0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  for (const value of expected)
    expect(ui.focusNext()?.text).toBe(String(value));
  expect(ui.focusNext()).toBeUndefined();
  expect(list.scrollY).toBeGreaterThan(150);
  for (const value of expected.slice(0, -1).reverse())
    expect(ui.focusNext(true)?.text).toBe(String(value));
  expect(ui.focusNext(true)).toBeUndefined();
  expect(list.scrollY).toBe(0);
  scene.dispose();
});

it("keeps a drag on the scroller after the pressed row leaves its window", () => {
  const press = vi.fn();
  const scene = new Scene("touch");
  const list = CanvasVirtualList({
    count: 5000,
    rowHeight: 20,
    overscan: 0,
    createRow: (i) => CanvasButton(String(i), press),
  });
  const ui = new CanvasUI(scene, list),
    routing = new PointerRouting();
  routing.setScene(new ScenePointer(scene), ui);
  const flush = () => ui.layout(160, 100, measure);
  const point = (y: number) => ({
    pointerId: 1,
    pointerType: "touch",
    button: 0,
    buttons: 1,
    screen: screenPoint(20, y),
    world: worldPoint(20, y),
    inside: true,
  });
  flush();
  const first = list.getRow(0);
  routing.down(point(10));
  routing.move(point(-70));
  flush();
  expect(first?.disposed).toBe(true);
  expect(routing.diagnostics.scrollDrags).toBe(1);
  routing.move(point(-100));
  flush();
  routing.up(point(-100));
  expect(press).not.toHaveBeenCalled();
  expect(list.scrollY).toBe(110);
  expect(routing.diagnostics.captures).toBe(0);
  routing.down(point(18));
  routing.up(point(18));
  expect(press).toHaveBeenCalledTimes(1);
  scene.dispose();
});
it("matches a fixed-height Scroll with fractional offsets, padding, gaps and changing viewports", () => {
  const scene = new Scene("compare");
  const count = 100,
    rowHeight = 20;
  const style = { padding: 4, gap: 2, scrollbar: "hidden" as const };
  const list = CanvasVirtualList(
    { count, rowHeight, createRow: button, overscan: 0 },
    style,
  );
  const all = CanvasScroll(
    Array.from({ length: count }, (_, i) => button(i)),
    style,
  );
  const a = new CanvasUI(scene, list),
    b = new CanvasUI(scene, all);
  for (const height of [60, 12, 0, 195, 199.5, 2400, 130]) {
    for (const position of [0, 2.5, 20, 71.125, 1950, 10000]) {
      list.scrollTo(0, position);
      all.scrollTo(0, position);
      a.layout(100, height, measure);
      b.layout(100, height, measure);
      expect(list.maxScrollY).toBe(all.maxScrollY);
      for (let y = 0; y < height; y += 2.5)
        expect(a.hitTest(10, y)?.text).toBe(b.hitTest(10, y)?.text);
    }
  }
  scene.dispose();
});
it("validates extents, protects ownership and cleans up incomplete windows", () => {
  const scene = new Scene("error");
  const options = { count: 10, rowHeight: 20, createRow: button };
  expect(() => CanvasVirtualList({ ...options, count: -1 })).toThrow();
  expect(() => CanvasVirtualList({ ...options, overscan: 1.2 })).toThrow();
  expect(() => CanvasVirtualList({ ...options, rowHeight: 0 })).toThrow();
  expect(() => CanvasVirtualList(options, { wrap: true })).toThrow();
  const foreign = button(1);
  const owner = CanvasPanel([foreign]);
  let valid = false;
  const made: CanvasNode[] = [];
  const list = CanvasVirtualList({
    ...options,
    createRow: (i) => {
      if (i === 2 && !valid) return foreign;
      const node = button(i);
      made.push(node);
      return node;
    },
  });
  const ui = new CanvasUI(scene, list);
  expect(() => list.add(button(4))).toThrow();
  expect(() => ui.layout(100, 60, measure)).toThrow();
  expect(made.every((n) => n.disposed)).toBe(true);
  expect(foreign.parent).toBe(owner);
  expect(foreign.disposed).toBe(false);
  valid = true;
  ui.layout(100, 60, measure);
  expect(ui.hitTest(10, 2)?.text).toBe("0");
  owner.dispose();
  scene.dispose();
  expect(made.every((n) => n.disposed)).toBe(true);
});

it("can skip sparse or display-only data in a single focus query", () => {
  const scene = new Scene("sparse focus");
  const count = 1000000;
  const createRow = vi.fn(button);
  const last = CanvasVirtualList({
    count,
    rowHeight: 20,
    createRow,
    nextFocusableRow: (_from, reverse) => (reverse ? undefined : count - 1),
  });
  const ui = new CanvasUI(scene, last);
  ui.layout(180, 100, measure);
  expect(ui.focusNext()?.text).toBe("999999");
  expect(last.scrollY).toBe(last.maxScrollY);
  expect(ui.focusNext(true)).toBeUndefined();
  expect(createRow.mock.calls.length).toBeLessThan(16);
  const bad = CanvasVirtualList({
    count,
    rowHeight: 20,
    createRow,
    nextFocusableRow: () => -1,
  });
  const invalid = new CanvasUI(scene, bad);
  invalid.layout(180, 100, measure);
  expect(() => invalid.focusNext()).toThrow(/focus search/);
  scene.dispose();
});
