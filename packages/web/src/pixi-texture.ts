import { EngineError } from "@simpludify/foundation";
import { Texture } from "pixi.js";
import type { AssetData } from "./assets";

/** Narrow at the renderer boundary without importing Pixi types into public asset declarations. */
export function pixiTexture(image: AssetData["image"]): Texture {
  if (!(image instanceof Texture))
    throw new EngineError("ASSET_LOAD_FAILED", "Expected a Pixi texture");
  return image;
}
