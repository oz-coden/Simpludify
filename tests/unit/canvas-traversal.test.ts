import {
  CanvasBoundsIndex,
  CanvasButton,
  CanvasLabel,
  type CanvasNode,
  CanvasNumberInput,
  CanvasPanel,
  CanvasRow,
  CanvasScroll,
  CanvasSelect,
  CanvasTextInput,
  CanvasUI,
  canvasScrollbars,
  containsUI,
  Scene,
  scrollbarContains,
} from "@simpludify/runtime";
import { expect, it } from "vitest";

const measure = () => ({ width: 30, height: 16 });
const button = (n: number) =>
  CanvasButton(String(n), () => {}, {
    width: 40,
    height: 20,
    padding: 0,
    shrink: 0,
  });
const buttons = (length: number) => Array.from({ length }, (_, i) => button(i));

// Exhaustive, clipped paint order, independent of all spatial pruning.
function reference(ui: CanvasUI, x: number, y: number) {
  let node: CanvasNode | undefined, axis: string | undefined;
  ui.walk(
    (current, clip) => {
      if (
        current.available &&
        current.style.pointerEvents === "auto" &&
        containsUI(clip, x, y) &&
        containsUI(current.bounds, x, y)
      ) {
        node = current;
        axis = undefined;
      }
    },
    (current, clip) => {
      if (!current.available) return;
      for (const bar of canvasScrollbars(current))
        if (scrollbarContains(bar, x, y, ui.scale, clip)) {
          node = current;
          axis = bar.axis;
        }
    },
  );
  return { node, axis };
}

it("matches exhaustive paint order for nested clips, overflow, bars and moving overlaps", () => {
  const scene = new Scene("order");
  const rows = buttons(34);
  const list = CanvasScroll(rows, {
    width: 82,
    height: 65,
    scroll: "both",
    shrink: 0,
  });
  const overlay = button(35);
  const panel = CanvasPanel([list, overlay], {
    width: 65,
    height: 80,
    shrink: 0,
  });
  const root = CanvasPanel([panel, ...buttons(8)]);
  const ui = new CanvasUI(scene, root, { scale: 1.5 });
  const flush = () => ui.layout(300, 240, measure);
  const sample = () => {
    for (const x of [
      -1, 0, 0.5, 10, 37, 40, 56, 64, 65, 72, 78, 82, 110, 199, 200,
    ])
      for (const y of [
        -1, 0, 2, 9, 19, 20, 39, 50, 59, 64, 65, 70, 80, 105, 159, 160,
      ]) {
        const actual = ui.pick(x, y);
        const expected = reference(ui, x, y);
        expect(actual.node === expected.node, `target at ${x},${y}`).toBe(true);
        expect(actual.bar?.axis).toBe(expected.axis);
      }
  };
  rows[0]?.setStyle({ width: 200 });
  overlay.setPresentation({ offsetX: 43, offsetY: -50 });
  flush();
  sample();
  panel.setStyle({ clip: true });
  sample();
  panel.setStyle({ clip: false });
  list.setStyle({ scrollbar: "hidden" });
  list.scrollTo(13, 80);
  panel.setPresentation({ offsetX: 4.5, offsetY: 3 });
  rows[6]?.setPresentation({ offsetX: 60, offsetY: -31 });
  flush();
  sample();
  list.enabled = false;
  sample();
  list.enabled = true;
  list.setStyle({ scrollbar: "always" });
  overlay.setPresentation({ opacity: 0 });
  sample();
  overlay.setPresentation({ opacity: 1 });
  panel.setStyle({ pointerEvents: "none" });
  sample();
  panel.setStyle({ pointerEvents: "children" });
  sample();
  expect(ui.diagnostics.indexBuilds).toBe(1);
  panel.move(overlay, 0);
  sample();
  flush();
  sample();
  list.visible = false;
  flush();
  sample();
  list.visible = true;
  overlay.dispose();
  ui.scale = 2;
  flush();
  sample();
  scene.dispose();
  expect(ui.pick(10, 10)).toEqual({});
  expect(ui.focusNext()).toBeUndefined();
});

it("collects index order during layout, refits a moved leaf and advances only to the next available Tab stop", () => {
  const scene = new Scene("size");
  const nodes = buttons(5000);
  const root = CanvasRow(nodes, { wrap: true, gap: 4 });
  const ui = new CanvasUI(scene, root);
  const flush = () => ui.layout(1000, 1000, measure);
  flush();
  expect(ui.diagnostics.indexBuilds).toBe(1);
  const atLayout = ui.diagnostics.indexVisits;
  expect(ui.hitTest(1, 1)).toBe(nodes[0]);
  const before = ui.diagnostics;
  expect(before.indexBuilds).toBe(1);
  expect(before.indexVisits).toBe(atLayout);
  for (let i = 0; i < 8; i++) expect(ui.hitTest(1, 1)).toBe(nodes[0]);
  expect(ui.diagnostics.hitVisits - before.hitVisits).toBeLessThan(400);
  expect(ui.diagnostics.indexVisits).toBe(before.indexVisits);
  expect(ui.focusNext()).toBe(nodes[0]);
  const second = nodes[1],
    last = nodes.at(-1);
  if (!second || !last) throw Error("Missing controls");
  second.enabled = false;
  expect(ui.focusNext()).toBe(nodes[2]);
  expect(ui.focusNext(true)).toBe(nodes[0]);
  expect(ui.focusNext(true)).toBeUndefined();
  expect(ui.diagnostics.focusVisits).toBe(5);
  const old = last.bounds;
  last.setText("Now in front");
  expect(flush()).toBe(false);
  last.setPresentation({ offsetX: -old.x, offsetY: -old.y });
  expect(flush()).toBe(true);
  expect(ui.hitTest(1, 1)).toBe(last);
  expect(ui.diagnostics.projectionVisits - before.projectionVisits).toBe(1);
  expect(ui.diagnostics.indexVisits - before.indexVisits).toBeLessThan(64);
  expect(ui.diagnostics.indexBuilds).toBe(1);
  last.setStyle({ pointerEvents: "children" });
  expect(ui.hitTest(1, 1)).toBe(nodes[0]);
  last.setStyle({ pointerEvents: "auto" });
  expect(ui.hitTest(1, 1)).toBe(last);
  scene.dispose();
});

it("projects overlapping dirty roots once and uses the existing scroll and ancestor offsets", () => {
  const scene = new Scene("subtree");
  const row = button(0);
  const list = CanvasScroll([row, ...buttons(10)], {
    width: 90,
    height: 60,
    shrink: 0,
  });
  const group = CanvasPanel([list], { width: 100, height: 100, shrink: 0 });
  const ui = new CanvasUI(scene, CanvasPanel([group, ...buttons(200)]));
  const flush = () => ui.layout(600, 600, measure);
  group.setPresentation({ offsetX: 4, offsetY: 7 });
  flush();
  expect(ui.hitTest(5, 8)).toBe(row);
  const before = ui.diagnostics;
  row.setPresentation({ offsetX: 8, offsetY: 11 });
  list.scrollTo(0, 10);
  list.scrollTo(0, 15);
  flush();
  expect(ui.diagnostics.projectionVisits - before.projectionVisits).toBe(12);
  expect(row.bounds).toMatchObject({ x: 12, y: 3 });
  expect(ui.hitTest(13, 9)).toBe(row);
  row.setPresentation({ offsetX: 12, offsetY: 12 });
  flush();
  expect(row.bounds).toMatchObject({ x: 16, y: 4 });
  expect(ui.hitTest(17, 9)).toBe(row);
  expect(ui.diagnostics.projectionVisits - before.projectionVisits).toBe(13);
  expect(ui.diagnostics.indexBuilds).toBe(1);
  scene.dispose();
});

it("moves native controls without forcing a Flex pass and reflows autosized text", () => {
  const scene = new Scene("edit");
  const fields = [
    CanvasTextInput(),
    CanvasNumberInput(),
    CanvasSelect([{ label: "One", value: 1 }]),
  ];
  const label = CanvasLabel("Auto");
  const ui = new CanvasUI(scene, CanvasPanel([...fields, label]));
  const flush = () => ui.layout(800, 600, measure);
  flush();
  for (const field of fields) {
    const { x, y } = field.bounds;
    field.setPresentation({ offsetX: 18, offsetY: 7 });
    flush();
    expect(field.bounds).toMatchObject({ x: x + 18, y: y + 7 });
    expect(ui.hitTest(x + 19, y + 8)).toBe(field);
    field.setPresentation({ offsetX: 0, offsetY: 0 });
    flush();
  }
  expect(ui.diagnostics.layouts).toBe(1);
  label.setText("Reflow");
  flush();
  expect(ui.diagnostics.layouts).toBe(2);
  scene.dispose();
});

it("detaches one child snapshot and invalidates once even with reentrant cleanup", () => {
  const scene = new Scene("clear");
  const a = button(1),
    b = button(2),
    replacement = button(3);
  const root = CanvasPanel([a, b, ...buttons(125)]);
  const ui = new CanvasUI(scene, root);
  ui.layout(300, 200, measure);
  expect(ui.hitTest(1, 1)).toBe(a);
  let invalidations = 0;
  ui.subscribe(() => invalidations++);
  let detached = false,
    released = false;
  a.onDispose(() => {
    detached =
      root.children.length === 0 &&
      !ui.hitTest(1, 1) &&
      b.disposed &&
      !b.parent;
    root.add(replacement);
    root.add(b);
  });
  b.onDispose(() => {
    released = true;
  });
  expect(() => root.clear()).toThrow(AggregateError);
  expect(detached && released).toBe(true);
  expect(invalidations).toBe(2);
  expect(root.children).toEqual([replacement]);
  ui.layout(300, 200, measure);
  expect(ui.hitTest(1, 1)).toBe(replacement);
  scene.dispose();
});

it("prunes earlier covers, retains overlapping paint order and refits across block boundaries", () => {
  const bounds = Array.from({ length: 5000 }, (_, i) => ({
    x: i * 10,
    y: 0,
    width: 10,
    height: 18,
  }));
  const index = new CanvasBoundsIndex(bounds.length, (i) => bounds[i]);
  const box = { x: 10, y: 1, width: 20, height: 15 };
  expect(index.overlaps(box, 0)).toEqual(bounds.slice(1, 3));
  expect(index.queryVisits).toBeLessThan(50);
  expect(index.overlaps(box, 2)).toEqual([bounds[2]]);
  expect(index.overlaps(box, 3)).toEqual([]);
  expect(index.overlaps({ ...box, width: 0 }, 0)).toEqual([]);
  for (let i = 62; i <= 65; i++)
    bounds[i] = { x: 12 + i / 10, y: 0, width: 2, height: 8 };
  index.refit(62, 66);
  expect(index.overlaps(box, 63)).toEqual(bounds.slice(63, 66));
  expect(index.lastAt(19, 1, (i) => (i === 65 ? undefined : i))).toBe(64);
  expect(index.lastAt(631, 1, (i) => i)).toBeUndefined();
  for (let i = 0; i < 5000; i += 37) {
    const area = { x: i * 10 + 2, y: 0, width: 83, height: 1 };
    expect(index.overlaps(area, i + 2)).toEqual(
      bounds
        .slice(i + 2)
        .filter((b) => b.x < area.x + area.width && b.x + b.width > area.x),
    );
  }
});

it("batches local availability changes on overlapping controls without stale input or repeated index rebuilds", () => {
  const scene = new Scene("overlap");
  const nodes = buttons(1000);
  const ui = new CanvasUI(scene, CanvasPanel(nodes));
  const flush = () => ui.layout(200, 200, measure);
  flush();
  for (const node of nodes) node.setPresentation({ offsetY: -node.bounds.y });
  flush();
  const last = nodes.at(-1);
  if (!last) throw Error("missing button");
  expect(ui.hitTest(1, 1)).toBe(last);
  const before = ui.diagnostics;
  for (const node of nodes.slice(1)) node.enabled = false;
  expect(ui.diagnostics.indexVisits).toBe(before.indexVisits);
  expect(ui.hitTest(1, 1)).toBe(nodes[0]);
  expect(ui.diagnostics.hitVisits - before.hitVisits).toBeLessThan(50);
  expect(ui.diagnostics.indexVisits - before.indexVisits).toBeLessThan(1200);
  last.enabled = true;
  expect(ui.hitTest(1, 1)).toBe(last);
  last.setPresentation({ opacity: 0 });
  expect(ui.hitTest(1, 1)).toBe(nodes[0]);
  last.setPresentation({ opacity: 1, offsetX: 80 });
  flush();
  expect(ui.hitTest(81, 1)).toBe(last);
  expect(ui.hitTest(1, 1)).toBe(nodes[0]);
  expect(ui.diagnostics.indexBuilds).toBe(1);
  scene.dispose();
});

it("takes base rectangles from Flex, projecting only offset branches after clamping", () => {
  const scene = new Scene("reflow");
  const child = button(0);
  const panel = CanvasScroll([child, ...buttons(3)], {
    width: 80,
    height: 40,
    shrink: 0,
  });
  const root = CanvasPanel([panel, ...buttons(120)]);
  const ui = new CanvasUI(scene, root);
  const flush = (w: number) => ui.layout(w, 500, measure);
  flush(400);
  expect(ui.diagnostics.projectionVisits).toBe(0);
  expect(panel.maxScrollY).toBe(40);
  panel.scrollTo(0, 40);
  child.setPresentation({ offsetY: 3 });
  panel.setStyle({ height: 60 });
  flush(410);
  expect(panel.scrollY).toBe(20);
  expect(child.bounds.y).toBe(-17);
  expect(ui.diagnostics.projectionVisits).toBe(5);
  panel.setStyle({ scroll: "horizontal" });
  flush(420);
  expect(panel.maxScrollY).toBe(0);
  expect(panel.scrollY).toBe(0);
  expect(child.bounds.y).toBe(3);
  const prior = ui.diagnostics.projectionVisits;
  flush(430);
  expect(ui.diagnostics.projectionVisits - prior).toBe(1);
  expect(child.bounds.y).toBe(3);
  child.setPresentation({ offsetY: 0 });
  flush(430);
  expect(child.bounds.y).toBe(0);
  expect(ui.hitTest(1, 1)).toBe(child);
  scene.dispose();
});

it("isolates an intrinsic edit within a flexed fixed panel, with moving ancestors", () => {
  const scene = new Scene("local");
  const leaf = CanvasLabel("start");
  const control = button(0);
  const panel = CanvasPanel([leaf, control], {
    width: 120,
    height: 60,
    grow: 1,
  });
  const others = buttons(5000);
  const list = CanvasScroll([panel, ...others], {
    width: 120,
    height: 140,
    shrink: 0,
  });
  const ui = new CanvasUI(scene, CanvasPanel([list]));
  const measureText = (node: CanvasNode) => ({
    width: 50,
    height: node.text.length * 4,
  });
  const flush = () => ui.layout(260, 200, measureText);
  flush();
  list.scrollBy(0, 10);
  flush();
  const before = ui.diagnostics;
  const far = others.at(-1)?.bounds;
  const allocated = panel.bounds;
  leaf.setText("after!!!");
  control.setStyle({ width: 42 });
  flush();
  expect(panel.bounds).toEqual(allocated);
  expect(control.bounds.y).toBe(22);
  expect(ui.hitTest(10, 25)).toBe(control);
  expect(ui.diagnostics.layoutVisits - before.layoutVisits).toBe(3);
  expect(ui.diagnostics.regionLayouts - before.regionLayouts).toBe(1);
  expect(ui.diagnostics.indexVisits - before.indexVisits).toBeLessThan(80);
  expect(others.at(-1)?.bounds).toBe(far);
  expect(ui.diagnostics.indexBuilds).toBe(1);
  list.scrollBy(0, 2);
  leaf.setText("after!!");
  flush();
  expect(control.bounds.y).toBe(16);
  expect(ui.hitTest(10, 17)).toBe(control);
  scene.dispose();
});

it("fits groups as items are placed and preserves bounds on a host-only clip change", () => {
  const scene = new Scene("fixed viewport");
  const group = buttons(5000);
  const ui = new CanvasUI(
    scene,
    CanvasRow(group, { width: 400, height: 200, wrap: true }),
  );
  ui.layout(400, 200, measure);
  const first = ui.diagnostics;
  expect(first.indexVisits).toBeLessThan(6000);
  expect(ui.hitTest(55, 5)).toBe(group[1]);
  expect(ui.diagnostics.indexVisits).toBe(first.indexVisits);
  ui.layout(35, 150, measure);
  expect(ui.hitTest(55, 5)).toBeUndefined();
  expect(ui.diagnostics.layoutVisits).toBe(first.layoutVisits);
  expect(ui.diagnostics.indexVisits).toBe(first.indexVisits);
  ui.root.setStyle({ maxWidth: "50%" });
  ui.layout(400, 200, measure);
  expect(ui.root.bounds.width).toBe(200);
  ui.layout(100, 200, measure);
  expect(ui.root.bounds.width).toBe(50);
  scene.dispose();
});
