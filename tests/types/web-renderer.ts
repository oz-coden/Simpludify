import type { RendererPort } from "@simpludify/runtime";
import type { GameOptions, WebRendererPort } from "@simpludify/web";

declare const plain: RendererPort;
const renderer: WebRendererPort = plain;
const game: GameOptions = {
  renderer: () => renderer,
  // @ts-expect-error Use game.logger.subscribe for diagnostics.
  onError: () => {},
};
void game;
const invalid: WebRendererPort = {
  ...plain,
  // @ts-expect-error A Canvas presentation has its own required focus and disposal contracts.
  prepareCanvasUI: () => ({ update() {} }),
};
void invalid;
