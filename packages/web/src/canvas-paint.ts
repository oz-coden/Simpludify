import { cleanupAll } from "@simpludify/foundation";
import {
  type CanvasNode,
  canvasHoverHighlight,
  canvasSliderGeometry,
} from "@simpludify/ui";
import { Container, Graphics, Text } from "pixi.js";
import type { CanvasBars, CanvasBox, CanvasFrame } from "./canvas-frame";

export interface CanvasPaintResources {
  graphics(graphics: Graphics, context: number | undefined): void;
  text(text: Text, key: string | undefined): void;
  changedText(key: string): void;
  cacheResolution(): number | undefined;
}

interface Entry {
  display: Container;
  background: Graphics;
  text?: Text;
  mask: Graphics;
  signature?: string;
  paintSignature?: string;
  maskSignature?: string;
  scrollbar?: Graphics;
  scrollbarSignature?: string;
  textStyleKey?: string;
}

/** Owns only the Pixi subtree, its cache lease and its private GPU resources. */
export class CanvasPaint {
  readonly display = new Container();
  private readonly entries = new Map<CanvasNode, Entry>();
  private nodes = 0;
  private readonly barOrder = new Map<CanvasNode, number>();
  private cacheResolution: number | undefined;
  constructor(private readonly resources: CanvasPaintResources) {
    this.display.eventMode = "none";
    this.display.sortableChildren = true;
    this.display.zIndex = 1;
  }
  get diagnostics() {
    return { nodes: this.nodes, visibleNodes: this.entries.size };
  }
  private clearCache(): void {
    if (this.cacheResolution === undefined) return;
    // Return the lease intact: unloading a pooled source alone leaves its framebuffer stale on reuse.
    this.display.cacheAsTexture(false);
    this.cacheResolution = undefined;
  }
  beforeResolutionChange(): void {
    this.clearCache();
    for (const entry of this.entries.values())
      if (entry.text && !entry.text.destroyed)
        this.resources.changedText(entry.text.styleKey);
  }

  private create(node: CanvasNode): Entry {
    const display = new Container(),
      background = new Graphics(),
      mask = new Graphics();
    display.visible = false;
    display.addChild(background);
    this.display.addChild(display, mask);
    mask.renderable = false;
    const entry: Entry = { display, background, mask };
    this.entries.set(node, entry);
    if (node.kind !== "panel") {
      entry.text = new Text({ text: node.text });
      display.addChild(entry.text);
    }
    return entry;
  }
  update(frame: CanvasFrame): void {
    this.display.scale.set(frame.scale);
    const removed: Array<() => void> = [];
    const release = (node: CanvasNode, entry: Entry) => {
      this.entries.delete(node);
      removed.push(() => this.releaseEntry(entry));
    };
    if (!frame.partial) {
      this.nodes = frame.boxes.size;
      this.barOrder.clear();
      for (const [node, entry] of this.entries)
        if (!frame.boxes.get(node)?.visible) release(node, entry);
    } else {
      for (const { node, visible } of frame.boxes.values()) {
        const entry = this.entries.get(node);
        if (entry && !visible) release(node, entry);
      }
    }
    cleanupAll(removed, "Canvas paint removal failed");
    // Reserve two ordered positions per logical layer. A newly revealed item
    // can join the right place on a patch without scanning its siblings.
    for (let i = 0; i < frame.layers.length; i++) {
      const layer = frame.layers[i];
      if (!layer) continue;
      if (layer.kind === "bars") {
        if (!frame.partial) this.barOrder.set(layer.box.node, i * 2);
        this.drawBars(layer, this.barOrder.get(layer.box.node));
      } else if (layer.visible) {
        const entry = this.entries.get(layer.node) ?? this.create(layer.node);
        entry.display.zIndex = layer.order * 2;
        entry.mask.zIndex = layer.order * 2 + 1;
        if (entry.scrollbar) entry.scrollbar.visible = false;
        if (entry.signature === layer.signature) continue;
        this.drawNode(entry, layer);
        entry.signature = layer.signature;
      }
    }
    if (frame.partial) {
      if (this.cacheResolution !== undefined) this.display.updateCacheTexture();
      return;
    }
    const { scrollVisible, width, height } = frame;
    // Bounded scroll screens amortize stencil/text work across unchanged world frames.
    const ratio = this.resources.cacheResolution();
    const cache =
      scrollVisible &&
      ratio !== undefined &&
      Math.max(width, height) * ratio <= 4096
        ? ratio * frame.scale
        : undefined;
    if (cache !== this.cacheResolution) {
      this.clearCache();
      this.cacheResolution = cache;
      if (cache !== undefined)
        this.display.cacheAsTexture({ resolution: cache });
    }
    if (cache !== undefined) this.display.updateCacheTexture();
  }

  private drawNode(entry: Entry, box: CanvasBox): void {
    const { node, clip, visible, clipped, enabled, fontFamily } = box;
    const b = node.bounds;
    entry.display.position.set(b.x, b.y);
    entry.display.visible = visible;
    entry.display.alpha = box.opacity;
    entry.display.mask = clipped ? entry.mask : null;
    // StencilMaskPipe collects renderables; includeInBuild is managed by Pixi.
    entry.mask.renderable = clipped && visible;
    const maskSignature = JSON.stringify([
      clipped,
      clip.x,
      clip.y,
      clip.width,
      clip.height,
    ]);
    if (clipped && entry.maskSignature !== maskSignature)
      entry.mask
        .clear()
        .rect(clip.x, clip.y, clip.width, clip.height)
        .fill(0xffffff);
    entry.maskSignature = maskSignature;
    const paintSignature = JSON.stringify([
      node.paintRevision,
      fontFamily,
      b.width,
      b.height,
      enabled,
    ]);
    if (entry.paintSignature !== paintSignature) {
      this.drawContent(entry, box);
      entry.paintSignature = paintSignature;
    }
  }
  private drawContent(entry: Entry, box: CanvasBox): void {
    const { node, measured, fontFamily } = box,
      b = node.bounds,
      s = node.style;
    entry.background.visible = s.background !== undefined || node.interactive;
    entry.background.clear();
    if (s.background !== undefined || node.interactive) {
      entry.background
        .roundRect(
          0,
          0,
          b.width,
          b.height,
          Math.min(s.radius, b.width / 2, b.height / 2),
        )
        .fill(s.background ?? 0x23594e);
      if (node.held)
        entry.background
          .roundRect(0, 0, b.width, b.height, s.radius)
          .fill({ color: 0xffffff, alpha: 0.18 });
      else if (canvasHoverHighlight(node))
        entry.background
          .roundRect(0, 0, b.width, b.height, s.radius)
          .fill({ color: 0xffffff, alpha: 0.08 });
      if (node.focused)
        entry.background
          .roundRect(
            2,
            2,
            Math.max(0, b.width - 4),
            Math.max(0, b.height - 4),
            s.radius,
          )
          .stroke({ color: 0xffd36b, width: 3 });
    }
    const model = node.control?.model;
    if (model?.kind === "checkbox") {
      const size = Math.min(
          20,
          Math.max(0, b.height - 8),
          Math.max(0, b.width - 8),
        ),
        x = Math.min(s.padding, b.width - size),
        y = (b.height - size) / 2;
      entry.background
        .rect(x, y, size, size)
        .fill({ color: s.color, alpha: 0.15 })
        .stroke({ color: s.color, width: 2 });
      if (model.checked)
        entry.background
          .moveTo(x + size * 0.2, y + size * 0.5)
          .lineTo(x + size * 0.43, y + size * 0.75)
          .lineTo(x + size * 0.83, y + size * 0.22)
          .stroke({ color: s.color, width: 3 });
    } else if (model?.kind === "slider") {
      const geometry = canvasSliderGeometry(node);
      if (geometry) {
        const t = geometry.track,
          thumb = geometry.thumb;
        entry.background
          .rect(t.x - b.x, t.y - b.y, t.width, t.height)
          .fill({ color: s.color, alpha: 0.25 });
        entry.background
          .rect(t.x - b.x, t.y - b.y, t.width * model.ratio, t.height)
          .fill(s.color);
        entry.background
          .circle(
            thumb.x - b.x + thumb.width / 2,
            thumb.y - b.y + thumb.height / 2,
            thumb.width / 2,
          )
          .fill(s.color);
      }
    }

    if (entry.text && measured) {
      entry.text.visible =
        !node.control?.native ||
        (node.control?.model.kind === "text" && !node.focused);
      const m = measured;
      if (entry.text.text !== m.text) {
        this.resources.changedText(entry.text.styleKey);
        entry.text.text = m.text;
      }
      const textStyleKey = JSON.stringify([fontFamily, s.fontSize, s.color]);
      if (entry.textStyleKey !== textStyleKey) {
        this.resources.changedText(entry.text.styleKey);
        entry.textStyleKey = textStyleKey;
        entry.text.style = {
          fontFamily,
          fontSize: s.fontSize,
          fill: s.color,
        };
      }
      entry.text.position.set(
        model?.kind === "checkbox"
          ? s.padding + 30
          : model?.kind === "slider"
            ? s.padding
            : node.interactive
              ? Math.max(s.padding, (b.width - m.width) / 2)
              : s.padding,
        model?.kind === "slider"
          ? s.padding
          : node.interactive
            ? Math.max(s.padding, (b.height - m.height) / 2)
            : s.padding,
      );
    }
  }

  private drawBars({ box, bars }: CanvasBars, order?: number): void {
    const { node, clip } = box;
    const entry = this.entries.get(node);
    if (!entry) return;
    if (!entry.scrollbar && bars.length) {
      entry.scrollbar = new Graphics();
      entry.scrollbar.eventMode = "none";
      this.display.addChild(entry.scrollbar);
    }
    const display = entry.scrollbar;
    if (!display) return;
    if (order !== undefined) display.zIndex = order;
    display.visible = box.visible && bars.length > 0;
    display.mask = entry.display.mask;
    const signature = JSON.stringify([
      node.style.color,
      clip.x,
      clip.y,
      clip.width,
      clip.height,
      ...bars.map((b) => [b.axis, b.track, b.thumb, b.enabled]),
    ]);
    if (entry.scrollbarSignature === signature) return;

    display.clear();
    for (const bar of bars) {
      const t = bar.track,
        b = bar.thumb;
      if (t.width <= 0 || t.height <= 0) continue;
      display
        .roundRect(
          t.x,
          t.y,
          t.width,
          t.height,
          Math.min(4, t.width / 2, t.height / 2),
        )
        .fill({ color: node.style.color, alpha: 0.13 });
      display
        .roundRect(
          b.x,
          b.y,
          b.width,
          b.height,
          Math.min(4, b.width / 2, b.height / 2),
        )
        .fill({ color: node.style.color, alpha: bar.enabled ? 0.7 : 0.25 });
    }

    entry.scrollbarSignature = signature;
  }
  private releaseEntry(entry: Entry): void {
    const backgroundContext = entry.background.context?.uid,
      maskContext = entry.mask.context?.uid;
    const scrollbarContext = entry.scrollbar?.context?.uid;
    const textKey =
      entry.text && !entry.text.destroyed ? entry.text.styleKey : undefined;
    cleanupAll(
      [
        // These Graphics contexts and Text styles are private to this presentation.
        // An options object with only children:true does not destroy owned GraphicsContext in Pixi8.
        () => entry.background.destroy({ context: true }),
        () => entry.scrollbar?.destroy({ context: true }),
        () => entry.text?.destroy({ style: true }),
        () => entry.display.destroy({ children: true }),
        () => entry.mask.destroy({ context: true }),
        () => this.resources.graphics(entry.background, backgroundContext),
        () => this.resources.graphics(entry.mask, maskContext),
        () => {
          if (entry.scrollbar)
            this.resources.graphics(entry.scrollbar, scrollbarContext);
        },
        () => {
          if (entry.text) this.resources.text(entry.text, textKey);
        },
      ],
      "Canvas paint entry cleanup failed",
    );
  }

  dispose(): void {
    const entries = [...this.entries.values()];
    this.entries.clear();
    this.nodes = 0;
    this.barOrder.clear();
    cleanupAll(
      [
        ...entries.map((e) => () => this.releaseEntry(e)),
        () => this.clearCache(),
        () => this.display.destroy({ children: true }),
      ],
      "Canvas paint cleanup failed",
    );
  }
}
