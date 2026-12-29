import type { InputSystem } from "@simpludify/input";
import type { Scene } from "@simpludify/scene";
import type { ScreenPoint, ViewTransform } from "@simpludify/spatial";
import { screenToWorld } from "@simpludify/spatial";
import { GamepadInput } from "./gamepads";
import type { HostLifetime } from "./host-lifetime";
import { BrowserInput } from "./input";
import { InputCaptureManager } from "./input-capture";
import { BrowserPointer } from "./pointer";
import { blocksGameKeyboard } from "./ui-keyboard";

export type ActiveInputDevice = "keyboard" | "mouse" | "touch" | "gamepad";

interface InputHost {
  readonly element: HTMLElement;
  readonly input: InputSystem;
  readonly wake?: { signal: AbortSignal; step: () => void };
  scene(): Scene;
  screen(event: { clientX: number; clientY: number }): ScreenPoint | undefined;
  view(): ViewTransform;
  report(error: unknown): void;
}

/** Connect device adapters to the same capture session, focus policy and projection. */
export class GameInput {
  readonly captures: InputCaptureManager;
  readonly pointers: BrowserPointer;
  readonly gamepads: GamepadInput;
  private device: ActiveInputDevice | undefined;
  get lastDevice(): ActiveInputDevice | undefined {
    return this.device;
  }

  constructor(
    { element, input, scene, screen, view, report, wake }: InputHost,
    resources: HostLifetime,
  ) {
    if (wake) this.wakeOnInput(element, wake.signal, wake.step);
    this.captures = new InputCaptureManager(
      element,
      input,
      scene,
      () => this.pointers.release(),
      report,
    );
    resources.add(() => this.captures.dispose());
    const keyboard = new BrowserInput(element, input, () => {
      this.device = "keyboard";
    });
    resources.add(() => keyboard.dispose());
    this.gamepads = new GamepadInput(input, {
      observe: (pads) => this.captures.sample(pads),
      onActivity: () => {
        this.device = "gamepad";
      },
      active: () =>
        !document.hidden &&
        document.hasFocus() &&
        element.contains(document.activeElement) &&
        !blocksGameKeyboard(document.activeElement),
    });
    resources.add(() => this.gamepads.dispose());
    this.pointers = new BrowserPointer(
      element,
      (event) => {
        const point = screen(event);
        if (!point) return;
        const projection = view();
        return {
          screen: point,
          view: projection,
          world: screenToWorld(projection, point),
        };
      },
      report,
      view,
      input,
      (device) => {
        this.device = device;
      },
    );
    resources.add(() => this.pointers.dispose());
  }

  private wakeOnInput(
    element: HTMLElement,
    signal: AbortSignal,
    step: () => void,
  ) {
    const options = { signal, capture: true, passive: true };
    for (const name of [
      "keydown",
      "keyup",
      "compositionstart",
      "focusin",
      "focusout",
      "pointerdown",
      "lostpointercapture",
      "wheel",
      "click",
      "input",
      "change",
    ])
      element.addEventListener(name, step, options);
    element.addEventListener("pointerleave", step, { signal });
    window.addEventListener("blur", step, { signal });
    // Check ownership before BrowserPointer releases it on up/cancel. This
    // also covers drags outside the element when DOM capture is unavailable.
    for (const name of ["pointermove", "pointerup", "pointercancel"] as const)
      window.addEventListener(
        name,
        (event) => {
          if (
            (event.target instanceof Node && element.contains(event.target)) ||
            this.pointers.routing.owns(event.pointerId) ||
            this.pointers.routing.hasHover(event.pointerId)
          )
            step();
        },
        options,
      );
  }
}
