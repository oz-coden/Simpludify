import { cleanupAll } from "@simpludify/foundation";
import type { PointerRouting } from "@simpludify/pointer";
import {
  type CanvasNode,
  type CanvasUI,
  intersectUI,
  type UIBounds,
} from "@simpludify/ui";
import { registerGameButton } from "./ui-keyboard";

/** Keyboard and accessibility behavior for one pointer-transparent semantic button. */
export class CanvasButtonMirror {
  readonly element = document.createElement("button");
  private readonly abort = new AbortController();
  private geometry = "";
  constructor(
    private readonly node: CanvasNode,
    private readonly ui: CanvasUI,
    private readonly host: HTMLElement,
    private readonly routing: Pick<
      PointerRouting,
      "key" | "releaseKeys" | "controlKey"
    >,
    traverse: (reverse: boolean) => boolean,
  ) {
    const button = this.element,
      signal = this.abort.signal;
    button.type = "button";
    const options = { signal };
    registerGameButton(button, signal);
    const run = (task: () => void) => {
      try {
        task();
      } catch (error) {
        this.ui.report(error);
      }
    };
    button.addEventListener(
      "focus",
      () =>
        run(() => {
          this.ui.focus(node);
        }),
      options,
    );
    button.addEventListener(
      "blur",
      () =>
        run(() => {
          cleanupAll(
            [
              () => {
                if (this.ui.focusedNode === node) this.ui.focus();
              },
              () => this.routing.releaseKeys(node),
            ],
            "Canvas button blur failed",
          );
        }),
      options,
    );
    button.addEventListener(
      "keydown",
      (event) => {
        if (event.isComposing || event.keyCode === 229) return;
        if (node.control?.keys.includes(event.code)) {
          event.preventDefault();
          run(() => {
            this.routing.controlKey(node, event.code);
          });
          return;
        }
        if (this.ui.scrollKey(node, event.code)) {
          event.preventDefault();
          return;
        }
        if (event.code === "Tab") {
          run(() => {
            if (traverse(event.shiftKey)) event.preventDefault();
          });
          return;
        }
        if (event.code !== "Enter" && event.code !== "Space") return;
        event.preventDefault();
        if (!event.repeat)
          run(() => {
            this.routing.key(node, event.code, true);
          });
      },
      options,
    );
    button.addEventListener(
      "keyup",
      (event) => {
        if (event.isComposing || event.keyCode === 229) return;
        if (event.code !== "Enter" && event.code !== "Space") return;
        event.preventDefault();
        run(() => {
          this.routing.key(node, event.code, false);
        });
      },
      options,
    );
    // AT/automation can activate the semantic control without a physical key.
    button.addEventListener(
      "click",
      () =>
        run(() => {
          if (node.kind !== "hold-button" && node.available)
            node.activate("accessibility");
        }),
      options,
    );
  }
  updateName(): void {
    const { node, element } = this;
    const name = node.accessibleName;
    if (name === node.text) {
      if (element.hasAttribute("aria-label"))
        element.removeAttribute("aria-label");
    } else if (element.getAttribute("aria-label") !== name)
      element.setAttribute("aria-label", name);
  }
  update(clip: UIBounds): void {
    const node = this.node,
      button = this.element,
      b = node.bounds,
      s = this.ui.scale,
      c = intersectUI(b, clip);
    if (button.textContent !== node.text) button.textContent = node.text;
    // Busy Canvas controls leave Core focus/Tab order. Hand off before native disable
    // would blur to the page and clear unrelated held gameplay keys.
    if (node.busy && document.activeElement === button)
      this.host.focus({ preventScroll: true });
    const disabled =
      !node.available ||
      c.width <= 0 ||
      c.height <= 0 ||
      node.style.pointerEvents !== "auto";
    if (button.disabled !== disabled) button.disabled = disabled;
    if (node.kind === "hold-button")
      button.setAttribute("aria-pressed", String(node.held));
    const model = node.control?.model;
    if (!model) this.updateName();
    if (model) {
      button.setAttribute("role", model.kind);
      button.setAttribute("aria-label", node.text);
      button.setAttribute("aria-readonly", String(model.readOnly));
      if (model.kind === "checkbox")
        button.setAttribute("aria-checked", String(model.checked));
      else if (model.kind === "slider") {
        button.setAttribute("aria-orientation", "horizontal");
        button.setAttribute("aria-valuemin", String(model.min));
        button.setAttribute("aria-valuemax", String(model.max));
        button.setAttribute("aria-valuenow", String(model.value));
      }
    }
    if (button.getAttribute("aria-busy") !== String(node.busy))
      button.setAttribute("aria-busy", String(node.busy));
    const geometry = `left:${c.x * s}px;top:${c.y * s}px;width:${c.width * s}px;height:${c.height * s}px;`;
    if (this.geometry !== geometry) {
      button.style.cssText = geometry;
      this.geometry = geometry;
    }
    if (button.disabled && document.activeElement === button) button.blur();
  }

  dispose(): void {
    cleanupAll(
      [
        () => this.abort.abort(),
        () => this.routing.releaseKeys(this.node),
        () => this.element.remove(),
      ],
      "Canvas button cleanup failed",
    );
  }
}
