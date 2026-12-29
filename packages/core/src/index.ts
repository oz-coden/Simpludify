export * from "@simpludify/foundation";
export * from "@simpludify/scene";
export * from "@simpludify/time";
export * from "./engine";
export type { ExecutionPort } from "./execution";
export * from "./fixed-step";
export * from "./version";

import { Engine } from "./engine";
export function createHeadlessEngine(
  options?: ConstructorParameters<typeof Engine>[0],
): Engine {
  return new Engine(options);
}
