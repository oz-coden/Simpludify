import { cleanupAll } from "@simpludify/foundation";
import type { PointerRouting } from "@simpludify/pointer";
import {
  CanvasBoundsIndex,
  type CanvasNode,
  type CanvasUI,
} from "@simpludify/ui";
import { CanvasButtonMirror } from "./canvas-button";
import type { CanvasFrame } from "./canvas-frame";
import {
  CanvasNativeSelect,
  CanvasNativeText,
  clipNativeRegions,
  type NativeControlHost,
} from "./canvas-native";

type Editor = CanvasNativeSelect | CanvasNativeText;
type Entry =
  | { kind: "label"; element: HTMLSpanElement }
  | {
      kind: "button";
      control: CanvasButtonMirror;
      element: HTMLButtonElement;
      signature?: string;
    }
  | {
      kind: "editor";
      control: Editor;
      element: HTMLSelectElement | HTMLInputElement;
      signature?: string;
    };

function labelFor(node: CanvasNode): HTMLSpanElement {
  const label = document.createElement("span");
  label.className = "s-canvas-label";
  const semantics = node.labelSemantics;
  if (semantics?.role) {
    label.setAttribute("role", semantics.role);
    if (semantics.role === "heading")
      label.setAttribute("aria-level", String(semantics.level));
    else {
      label.setAttribute(
        "aria-live",
        semantics.role === "alert" ? "assertive" : "polite",
      );
      label.setAttribute("aria-atomic", "true");
    }
  }

  return label;
}

function remove(entry: Entry): void {
  if (entry.kind === "label") entry.element.remove();
  else entry.control.dispose();
}

/** Only a mounted mirror owns host listeners, focus, DOM order and native edit sessions. */
export class CanvasMirror implements NativeControlHost {
  private readonly element = document.createElement("div");
  private readonly entries = new Map<CanvasNode, Entry>();
  private readonly events = new AbortController();
  private mounted = false;
  private controlCount = 0;
  private covers: CanvasBoundsIndex | undefined;
  private mirroredFocus: CanvasNode | undefined;
  constructor(
    private readonly ui: CanvasUI,
    private readonly host: HTMLElement,
    private readonly routing: Pick<
      PointerRouting,
      "key" | "releaseKeys" | "controlKey" | "scroll"
    >,
    private readonly refresh: () => void,
    private readonly invalidate: () => void,
  ) {
    this.element.className = "s-canvas-accessibility";
    this.element.setAttribute("aria-label", "Game controls");
  }
  get buttons(): number {
    return this.controlCount;
  }
  private mount(): void {
    const { signal } = this.events;
    window.addEventListener(
      "blur",
      (event) => {
        if (event.target === window) this.interrupt();
      },
      { signal },
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.interrupt();
      },
      { signal },
    );
    this.host.addEventListener(
      "keydown",
      (event) => {
        if (
          event.target !== this.host ||
          event.code !== "Tab" ||
          event.shiftKey ||
          event.isComposing ||
          event.keyCode === 229
        )
          return;
        try {
          this.refresh();
          if (this.traverse(false)) event.preventDefault();
        } catch (error) {
          this.ui.report(error);
        }
      },
      { signal },
    );
    this.host.append(this.element);
    this.mounted = true;
  }
  private interrupt(): void {
    try {
      cleanupAll(
        [
          ...[...this.entries.values()]
            .filter((e) => e.kind === "editor")
            .map((e) => () => e.control.dispose()),
          () => {
            if (!this.ui.disposed) this.ui.focus();
          },
        ],
        "Native controls interruption failed",
      );
    } catch (error) {
      this.ui.report(error);
    } finally {
      this.invalidate();
    }
  }
  focus(node: CanvasNode): void {
    const entry = this.entries.get(node);
    if (node.available && entry && entry.kind !== "label")
      entry.element.focus({ preventScroll: true });
  }
  readonly traverse = (reverse: boolean): boolean => {
    const next = this.ui.focusNext(reverse);
    if (!next) return false;
    this.refresh();
    this.focus(next);
    return true;
  };
  wheel(event: WheelEvent): void {
    const rect = this.host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const unit =
      event.deltaMode === 1
        ? 16
        : event.deltaMode === 2
          ? this.host.clientHeight
          : 1;
    if (
      this.routing.scroll(
        ((event.clientX - rect.x) * this.host.clientWidth) / rect.width,
        ((event.clientY - rect.y) * this.host.clientHeight) / rect.height,
        event.deltaX * unit,
        event.deltaY * unit,
      )
    )
      event.preventDefault();
  }
  private create(node: CanvasNode): Entry {
    if (node.kind === "label")
      return { kind: "label", element: labelFor(node) };
    const native = node.control?.native;
    if (native) {
      const control =
        native.kind === "select"
          ? new CanvasNativeSelect(node, this.ui, this)
          : new CanvasNativeText(node, this.ui, this);
      return { kind: "editor", control, element: control.element };
    }
    const control = new CanvasButtonMirror(
      node,
      this.ui,
      this.host,
      this.routing,
      this.traverse,
    );
    return { kind: "button", control, element: control.element };
  }
  updateName(node: CanvasNode): void {
    const entry = this.entries.get(node);
    if (entry?.kind === "button") entry.control.updateName();
  }
  update(frame: CanvasFrame): void {
    if (!this.mounted) this.mount();
    if (!frame.partial) {
      const { covers } = frame;
      this.covers = frame.hasEditors
        ? new CanvasBoundsIndex(covers.length, (i) => covers[i])
        : undefined;
    }
    const buttons: HTMLElement[] = [];
    let restoreNativeFocus: CanvasNode | undefined;
    for (const box of frame.boxes.values()) {
      const { node, clip, signature, opacity, firstCover } = box;
      if (!node.interactive && node.kind !== "label") continue;
      let entry = this.entries.get(node);
      if (
        entry?.kind === "editor" &&
        (entry.control.disposed ||
          entry.control.revision !== node.control?.revision)
      ) {
        if (document.activeElement === entry.element) restoreNativeFocus = node;
        this.entries.delete(node);
        this.controlCount--;
        remove(entry);
        entry = undefined;
      }
      if (!entry) {
        entry = this.create(node);
        this.entries.set(node, entry);
        if (entry.kind !== "label") this.controlCount++;
        this.element.append(entry.element);
      }
      buttons.push(entry.element);
      if (entry.kind === "label") {
        if (entry.element.textContent !== node.text)
          entry.element.textContent = node.text;
        entry.element.setAttribute("aria-hidden", String(opacity === 0));
        continue;
      }
      if (entry.signature !== signature) {
        entry.control.update(clip);
        if (entry.kind === "editor")
          entry.element.style.opacity = String(opacity);
        entry.signature = signature;
      }
      if (entry.kind === "editor")
        clipNativeRegions(
          entry.element,
          node,
          this.ui,
          clip,
          this.covers?.overlaps(node.bounds, firstCover) ?? [],
        );
    }
    if (frame.partial) {
      this.syncFocus(undefined);
      return;
    }
    const removed: Array<() => void> = [];
    for (const [node, entry] of this.entries)
      if (!frame.boxes.has(node)) {
        this.entries.delete(node);
        if (entry.kind !== "label") this.controlCount--;
        removed.push(() => remove(entry));
      }
    cleanupAll(removed, "Canvas mirror removal failed");
    this.order(buttons);
    this.syncFocus(restoreNativeFocus);
  }
  private order(buttons: HTMLElement[]): void {
    // Move siblings around the active element: detaching it would end selection/IME.
    let anchor: Element | null = null;
    for (let i = buttons.length - 1; i >= 0; i--) {
      const button = buttons[i];
      if (!button) continue;
      if (
        button !== document.activeElement &&
        button.nextElementSibling !== anchor
      )
        this.element.insertBefore(button, anchor);
      anchor = button;
    }
  }
  private syncFocus(restoreNativeFocus: CanvasNode | undefined): void {
    const focused = this.ui.focusedNode;
    if (!focused && this.mirroredFocus) {
      const previous = this.entries.get(this.mirroredFocus)?.element;
      if (previous && document.activeElement === previous) previous.blur();
    }
    const button = focused ? this.entries.get(focused)?.element : undefined;
    if (
      (focused !== this.mirroredFocus || focused === restoreNativeFocus) &&
      button &&
      "disabled" in button &&
      !button.disabled &&
      document.activeElement !== button
    )
      button.focus({ preventScroll: true });
    this.mirroredFocus = this.ui.focusedNode;
  }
  dispose(): void {
    const entries = [...this.entries.values()];
    this.entries.clear();
    this.covers = undefined;
    this.controlCount = 0;
    cleanupAll(
      [
        () => this.events.abort(),
        ...entries.map((entry) => () => remove(entry)),
        () => this.element.remove(),
      ],
      "Canvas mirror cleanup failed",
    );
  }
}
