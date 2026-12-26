import {
  type CanvasNode,
  canvasControlText,
  defaultCanvasStyle,
  wrapCanvasText,
} from "@simpludify/core";
import { CanvasTextMetrics, TextStyle } from "pixi.js";
import type { CanvasMetrics, CanvasTextSize } from "./canvas-frame";

/** Stored by CanvasUI for synchronous focus layout. Retain no presentation or DOM references. */
export class CanvasTextMeasure implements CanvasMetrics {
  defaultFont: string = defaultCanvasStyle.fontFamily;
  private readonly metrics = new Map<
    CanvasNode,
    { key: string; values: Map<number, CanvasTextSize> }
  >();
  get size(): number {
    return this.metrics.size;
  }
  fontFamily(node: CanvasNode): string {
    return node.inheritsFont ? this.defaultFont : node.style.fontFamily;
  }
  prune(live: ReadonlyMap<CanvasNode, unknown>): void {
    for (const node of this.metrics.keys())
      if (!live.has(node)) this.metrics.delete(node);
  }
  clear(): void {
    this.metrics.clear();
  }
  readonly measure = (node: CanvasNode, contentWidth = Infinity) => {
    const { fontSize, textWrap } = node.style;
    const fontFamily = this.fontFamily(node);
    const content = canvasControlText(node);
    const adornment = node.control?.model.kind === "checkbox" ? 30 : 0;
    const key = JSON.stringify([
      content,
      fontSize,
      fontFamily,
      textWrap,
      adornment,
    ]);
    let cache = this.metrics.get(node);
    if (cache?.key !== key) {
      cache = { key, values: new Map() };
      this.metrics.set(node, cache);
    }
    const width = textWrap ? Math.max(0, contentWidth - adornment) : Infinity;
    const previous = cache.values.get(width);
    if (previous) return previous;
    const style = new TextStyle({ fontSize, fontFamily, wordWrap: false });
    const text = Number.isFinite(width)
      ? wrapCanvasText(
          content,
          width,
          (value) => CanvasTextMetrics.measureText(value || " ", style).width,
        )
      : content.replace(/\r\n?/g, "\n");
    const measured = CanvasTextMetrics.measureText(text || " ", style);
    const result = {
      text,
      width: (text ? measured.width : 0) + adornment,
      height: measured.height,
    };
    if (cache.values.size >= 8)
      cache.values.delete(cache.values.keys().next().value as number);
    cache.values.set(width, result);
    return result;
  };
}
