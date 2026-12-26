import {
  CanvasButton,
  CanvasLabel,
  type CanvasNode,
  CanvasPanel,
  CanvasScroll,
  CanvasUI,
  canvasScrollbars,
  Scene,
} from "@simpludify/core";
import { expect, it } from "vitest";
import { resolveCanvasFrame } from "../../packages/web/src/canvas-frame";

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
