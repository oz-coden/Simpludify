import { defineConfig } from "vitest/config";
// @ts-expect-error The shared Vite configuration is a JavaScript module.
import { workspaceConfig } from "./scripts/workspace-vite.mjs";
export default defineConfig({
  ...workspaceConfig,
  test: { include: ["tests/unit/**/*.test.ts"] },
});
