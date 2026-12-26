import type { ScreenPoint, ViewTransform } from "@simpludify/graphics";
import { screenToWorld } from "@simpludify/graphics";
import type { InputSystem } from "@simpludify/input";
import type { Scene } from "@simpludify/scene";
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
    { element, input, scene, screen, view, report }: InputHost,
    resources: HostLifetime,
  ) {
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
}
