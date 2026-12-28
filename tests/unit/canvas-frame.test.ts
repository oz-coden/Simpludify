import {
  CanvasButton,
  CanvasLabel,
  type CanvasNode,
  CanvasPanel,
  CanvasScroll,
  CanvasTextInput,
  CanvasUI,
  canvasScrollbars,
  Scene,
} from "@simpludify/runtime";
import { expect, it } from "vitest";
import {
  CanvasFrames,
  resolveCanvasFrame,
} from "../../packages/web/src/canvas-frame";

const metrics = {
  measure: (node: CanvasNode) => ({ text: node.text, width: 30, height: 16 }),
  fontFamily: () => "Test",
};

it("projects one logical order for siblings, editor covers and post-subtree bars without a browser", () => {
  const scene = new Scene("frame");
  const row = CanvasButton("A", () => {}, {
    width: 90,
    height: 110,
    shrink: 0,
  });
  const list = CanvasScroll([row], { width: 100, height: 60, shrink: 0 });
  const last = CanvasButton("B", () => {}, { width: 90, height: 40 });
  const ui = new CanvasUI(
    scene,
    CanvasPanel([list, last], { align: "start" }),
    { scale: 2 },
  );
  ui.layout(600, 400, metrics.measure);
  const frame = resolveCanvasFrame(ui, 600, 400, metrics);
  expect(frame.scale).toBe(2);
  expect(frame.scrollVisible).toBe(true);
  expect(
    frame.layers.map((layer) =>
      layer.kind === "bars" ? "bars" : layer.node.text,
    ),
  ).toEqual(["", "", "A", "bars", "B"]);
  const box = frame.boxes.get(row);
  expect(box?.clip).toEqual(list.bounds);
  expect(frame.covers.slice(box?.firstCover)).toEqual([
    canvasScrollbars(list)[0]?.track,
    last.bounds,
  ]);
  expect(ui.diagnostics.layouts).toBe(1);
  scene.dispose();
});

it("recomputes interactive coverage when only a sibling or ancestor changes", () => {
  const scene = new Scene("projection");
  const label = CanvasLabel("Long", { width: 16, height: 10 });
  const button = CanvasButton("Cover", () => {});
  const root = CanvasPanel([label, button]);
  const ui = new CanvasUI(scene, root);
  ui.layout(300, 200, metrics.measure);
  const frame = () => resolveCanvasFrame(ui, 300, 200, metrics);
  const before = frame();
  expect(before.boxes.get(label)?.clipped).toBe(true);
  expect(before.covers).toHaveLength(1);
  button.setPresentation({ opacity: 0 });
  const after = frame();
  expect(after.boxes.get(label)?.signature).toBe(
    before.boxes.get(label)?.signature,
  );
  expect(after.covers).toHaveLength(0);
  button.setPresentation({ opacity: 1 });
  root.enabled = false;
  expect(frame().boxes.get(button)?.enabled).toBe(false);
  expect(frame().covers).toHaveLength(0);
  root.enabled = true;
  expect(frame().covers).toHaveLength(1);
  scene.dispose();
});

it("resolves only the outermost changed subtrees with up-to-date inherited paint and clips", () => {
  const scene = new Scene("patch");
  const child = CanvasButton("a", () => {}, { width: 90, height: 28 });
  const group = CanvasPanel([child], { width: 60, height: 30, clip: true });
  const list = CanvasScroll([CanvasLabel("tall", { height: 300, shrink: 0 })], {
    height: 80,
  });
  const ui = new CanvasUI(
    scene,
    CanvasPanel([
      group,
      list,
      ...Array.from({ length: 60 }, () => CanvasLabel("unchanged")),
    ]),
  );
  const frames = new CanvasFrames();
  const sync = (...nodes: CanvasNode[]) => {
    ui.layout(400, 300, metrics.measure);
    return frames.resolve(
      ui,
      400,
      300,
      metrics,
      nodes.length ? new Set(nodes) : undefined,
    );
  };
  const first = sync();
  expect(first.partial).toBe(false);
  group.setPresentation({ opacity: 0.3, offsetX: 20 });
  child.setStyle({ background: 0xff0000 });
  const patch = sync(child, group);
  expect(patch.partial).toBe(true);
  expect([...patch.boxes.keys()]).toEqual([group, child]);
  child.setText("changed");
  const single = sync(child);
  expect(single.boxes.size).toBe(1);
  const full = resolveCanvasFrame(ui, 400, 300, metrics);
  expect(single.boxes.get(child)?.clip).toEqual(full.boxes.get(child)?.clip);
  expect(single.boxes.get(child)?.signature).toBe(
    full.boxes.get(child)?.signature,
  );
  expect(single.boxes.get(child)?.opacity).toBe(0.3);
  expect(single.boxes.get(child)?.measured?.text).toBe("changed");
  list.scrollTo(0, 20);
  const moved = sync(list);
  expect(moved.partial).toBe(true);
  expect(moved.layers.map((layer) => layer.kind)).toEqual([
    "node",
    "node",
    "bars",
  ]);
  list.setStyle({ scrollbar: "hidden" });
  expect(sync(list).partial).toBe(false);
  frames.clear();
  expect(sync(child).partial).toBe(false);
  scene.dispose();
});

it("reuses unchanged native cutouts and rebuilds after occlusion or editor replacement", () => {
  const scene = new Scene("patch editors");
  const native = CanvasTextInput();
  const overlay = CanvasButton("overlay", () => {}, { width: 120, height: 40 });
  const ui = new CanvasUI(
    scene,
    CanvasPanel([CanvasButton("first", () => {}), native, overlay]),
  );
  ui.layout(640, 480, metrics.measure);
  const frames = new CanvasFrames();
  const sync = (...nodes: CanvasNode[]) =>
    frames.resolve(ui, 640, 480, metrics, new Set(nodes));
  const first = sync();
  ui.focus(native);
  const focus = sync(native);
  expect(focus.partial).toBe(true);
  expect(focus.boxes.get(native)?.firstCover).toBe(
    first.boxes.get(native)?.firstCover,
  );
  overlay.setText("same box");
  expect(sync(overlay).partial).toBe(true);
  overlay.setPresentation({ offsetY: -35 });
  ui.layout(640, 480, metrics.measure);
  expect(sync(overlay).partial).toBe(false);
  overlay.enabled = false;
  expect(sync(overlay).partial).toBe(false);
  native.setValue("programmatic");
  expect(sync(native).partial).toBe(false);
  scene.dispose();
});

it("keeps unchanged fixed controls stable on resize but updates clipped pixels and eligibility", () => {
  const scene = new Scene("resize");
  const button = CanvasButton("fixed", () => {}, {
    width: 150,
    height: 60,
    shrink: 0,
    padding: 0,
  });
  const ui = new CanvasUI(scene, CanvasPanel([button]));
  const sync = (width: number) => {
    ui.layout(width, 400, metrics.measure);
    return resolveCanvasFrame(ui, width, 400, metrics).boxes.get(button);
  };
  const before = sync(400);
  const roomy = sync(320);
  expect(roomy?.clip.width).toBe(320);
  expect(roomy?.signature).toBe(before?.signature);
  const clipped = sync(120);
  expect(clipped?.signature).not.toBe(roomy?.signature);
  expect(clipped?.cover?.width).toBe(120);
  const hidden = sync(0);
  expect(hidden?.visible).toBe(false);
  expect(hidden?.signature).not.toBe(clipped?.signature);
  expect(sync(300)?.signature).toBe(before?.signature);
  scene.dispose();
});
