import {
  type CanvasNode,
  type CanvasScrollbar,
  type CanvasUI,
  canvasScrollbars,
  intersectUI,
  type UIBounds,
} from "@simpludify/core";

export interface CanvasTextSize {
  readonly text: string;
  readonly width: number;
  readonly height: number;
}
export interface CanvasMetrics {
  fontFamily(node: CanvasNode): string;
  measure(node: CanvasNode, width: number): CanvasTextSize;
}

export interface CanvasBox {
  readonly kind: "node";
  readonly node: CanvasNode;
  readonly clip: UIBounds;
  readonly measured: CanvasTextSize | undefined;
  readonly fontFamily: string;
  readonly clipped: boolean;
  readonly visible: boolean;
  readonly enabled: boolean;
  readonly inheritedOpacity: number;
  readonly opacity: number;
  readonly signature: string;
  readonly firstCover: number;
}
export interface CanvasBars {
  readonly kind: "bars";
  readonly box: CanvasBox;
  readonly bars: readonly CanvasScrollbar[];
}
export interface CanvasFrame {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly boxes: ReadonlyMap<CanvasNode, CanvasBox>;
  readonly layers: readonly (CanvasBox | CanvasBars)[];
  readonly covers: readonly UIBounds[];
  readonly scrollVisible: boolean;
}

/** One ordered traversal for both hosts. Coordinates stay in logical UI units. */
export function resolveCanvasFrame(
  ui: CanvasUI,
  width: number,
  height: number,
  metrics: CanvasMetrics,
): CanvasFrame {
  const scale = ui.scale;
  const boxes = new Map<CanvasNode, CanvasBox>();
  const layers: (CanvasBox | CanvasBars)[] = [];
  const covers: UIBounds[] = [];
  let scrollVisible = false;
  ui.walk(
    (node, parentClip) => {
      const b = node.bounds,
        s = node.style;
      const measured =
        node.kind === "panel"
          ? undefined
          : metrics.measure(node, Math.max(0, b.width - s.padding * 2));
      const clip =
        measured &&
        (measured.width > b.width - s.padding * 2 ||
          measured.height > b.height - s.padding * 2)
          ? intersectUI(parentClip, b)
          : parentClip;
      const clipped =
        clip.x !== 0 ||
        clip.y !== 0 ||
        clip.width !== width / scale ||
        clip.height !== height / scale;
      const paint = intersectUI(b, clip);
      const parent = node.parent ? boxes.get(node.parent) : undefined;
      const alpha = (parent?.inheritedOpacity ?? 1) * node.presentation.opacity;
      const visible = paint.width > 0 && paint.height > 0 && alpha > 0;
      if (s.scroll && visible) scrollVisible = true;
      const enabled = !node.busy && node.enabled && (parent?.enabled ?? true);
      const opacity =
        alpha * (enabled ? (node.control?.model.readOnly ? 0.7 : 1) : 0.45);
      const fontFamily = metrics.fontFamily(node);
      const signature = JSON.stringify([
        node.paintRevision,
        fontFamily,
        b.x,
        b.y,
        b.width,
        b.height,
        clip.x,
        clip.y,
        clip.width,
        clip.height,
        clipped,
        node.available,
        enabled,
        scale,
        opacity,
      ]);
      if (s.pointerEvents === "auto" && visible && node.available)
        covers.push(paint);
      const box: CanvasBox = {
        kind: "node",
        node,
        clip,
        measured,
        fontFamily,
        clipped,
        visible,
        enabled,
        inheritedOpacity: alpha,
        opacity,
        signature,
        firstCover: covers.length,
      };
      boxes.set(node, box);
      layers.push(box);
    },
    (node, clip) => {
      if (!node.style.scroll) return;
      const box = boxes.get(node);
      if (!box) return;
      const bars = canvasScrollbars(node);
      if (!bars.length) return;
      layers.push({ kind: "bars", box, bars });
      if (box.visible && node.available)
        for (const bar of bars) covers.push(intersectUI(bar.track, clip));
    },
  );
  return { width, height, scale, boxes, layers, covers, scrollVisible };
}
