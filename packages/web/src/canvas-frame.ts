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
  readonly order: number;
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
  readonly cover: UIBounds | undefined;
  readonly nativeRevision: number | undefined;
  readonly scrollbar: CanvasNode["style"]["scrollbar"];
}
export interface CanvasBars {
  readonly kind: "bars";
  readonly box: CanvasBox;
  readonly bars: readonly CanvasScrollbar[];
}
interface Snapshot {
  readonly boxes: Map<CanvasNode, CanvasBox>;
  readonly hasEditors: boolean;
  readonly scrollVisible: boolean;
}
export interface CanvasFrame extends Snapshot {
  readonly partial: boolean;
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly layers: readonly (CanvasBox | CanvasBars)[];
  readonly covers: readonly UIBounds[];
}

/** Keep only the inherited state needed to resolve subsequent subtrees. */
export class CanvasFrames {
  private previous: Snapshot | undefined;

  clear(): void {
    this.previous = undefined;
  }

  resolve(
    ui: CanvasUI,
    width: number,
    height: number,
    metrics: CanvasMetrics,
    changes?: ReadonlySet<CanvasNode>,
  ): CanvasFrame {
    const previous = this.previous;
    const frame = resolveCanvasFrame(
      ui,
      width,
      height,
      metrics,
      previous && changes ? { previous, changes } : undefined,
    );
    if (previous && frame.partial) {
      for (const [node, box] of frame.boxes) previous.boxes.set(node, box);
    } else {
      this.previous = {
        boxes: frame.boxes,
        hasEditors: frame.hasEditors,
        scrollVisible: frame.scrollVisible,
      };
    }
    return frame;
  }
}

function sameCover(a: UIBounds | undefined, b: UIBounds | undefined): boolean {
  return (
    a === b ||
    !!(
      a &&
      b &&
      a.x === b.x &&
      a.y === b.y &&
      a.width === b.width &&
      a.height === b.height
    )
  );
}

/** One ordered traversal for both hosts. Coordinates stay in logical UI units. */
export function resolveCanvasFrame(
  ui: CanvasUI,
  width: number,
  height: number,
  metrics: CanvasMetrics,
  patch?: { previous: Snapshot; changes: ReadonlySet<CanvasNode> },
): CanvasFrame {
  const scale = ui.scale;
  const boxes = new Map<CanvasNode, CanvasBox>();
  const layers: (CanvasBox | CanvasBars)[] = [];
  const covers: UIBounds[] = [];
  let scrollVisible = patch?.previous.scrollVisible ?? false;
  let hasEditors = patch?.previous.hasEditors ?? false;
  let rebuild = false;
  ui.walk(
    (node, parentClip) => {
      const b = node.bounds,
        s = node.style;
      const paint = intersectUI(b, parentClip);
      const parent = node.parent
        ? (boxes.get(node.parent) ?? patch?.previous.boxes.get(node.parent))
        : undefined;
      const alpha = (parent?.inheritedOpacity ?? 1) * node.presentation.opacity;
      const visible = paint.width > 0 && paint.height > 0 && alpha > 0;
      const measured =
        node.kind === "panel" || !visible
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
      if (s.scroll && visible) scrollVisible = true;
      const enabled = !node.busy && node.enabled && (parent?.enabled ?? true);
      const opacity =
        alpha * (enabled ? (node.control?.model.readOnly ? 0.7 : 1) : 0.45);
      const fontFamily = metrics.fontFamily(node);
      // A viewport resize can leave the drawn and semantic rectangles intact.
      // Only an explicit Pixi mask needs the entire ancestor clip.
      const region = clipped ? clip : paint;
      const available = node.available;
      const signature = JSON.stringify([
        node.paintRevision,
        fontFamily,
        b.x,
        b.y,
        b.width,
        b.height,
        region.x,
        region.y,
        region.width,
        region.height,
        clipped,
        available,
        enabled,
        scale,
        opacity,
      ]);
      const cover =
        s.pointerEvents === "auto" && visible && available ? paint : undefined;
      if (cover) covers.push(cover);
      const old = patch?.previous.boxes.get(node);
      const nativeRevision = node.control?.native
        ? node.control.revision
        : undefined;
      if (nativeRevision !== undefined) hasEditors = true;
      if (patch) {
        // Layer membership, cache leases and native cutouts can affect untouched siblings.
        if (
          !old ||
          (s.scroll &&
            (old.scrollbar !== s.scrollbar || old.visible !== visible)) ||
          (hasEditors &&
            (old.nativeRevision !== nativeRevision ||
              s.scroll ||
              !sameCover(old.cover, cover)))
        )
          rebuild = true;
      }
      const box: CanvasBox = {
        kind: "node",
        order: old?.order ?? layers.length,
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
        firstCover: old?.firstCover ?? covers.length,
        nativeRevision,
        cover,
        scrollbar: s.scrollbar,
      };
      boxes.set(node, box);
      layers.push(box);
    },
    (node, clip) => {
      if (!node.style.scroll) return;
      const box = boxes.get(node);
      if (!box) return;
      const bars = canvasScrollbars(node);
      // Reserve an order slot even when this scroller has no overflow.
      layers.push({ kind: "bars", box, bars });
      if (box.visible && node.available)
        for (const bar of bars) covers.push(intersectUI(bar.track, clip));
    },
    patch?.changes,
  );
  if (rebuild) return resolveCanvasFrame(ui, width, height, metrics);
  return {
    width,
    height,
    scale,
    boxes,
    layers,
    covers,
    scrollVisible,
    hasEditors,
    partial: !!patch,
  };
}
