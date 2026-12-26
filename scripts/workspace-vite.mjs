import { resolve } from "node:path";
import {
  mergeConfig,
  build as viteBuild,
  createServer as viteServer,
} from "vite";

export { preview } from "vite";

// Repository tools always use editable sources. Packed consumers use dist exports.
export const workspaceConfig = {
  resolve: {
    alias: [
      {
        find: /^@simpludify\/web\/style\.css$/,
        replacement: resolve(
          import.meta.dirname,
          "../packages/web/src/style.css",
        ),
      },
      {
        find: /^@simpludify\/gameplay\/presets$/,
        replacement: resolve(
          import.meta.dirname,
          "../packages/gameplay/src/presets.ts",
        ),
      },
      {
        find: /^@simpludify\/([a-z-]+)$/,
        replacement: resolve(
          import.meta.dirname,
          "../packages/$1/src/index.ts",
        ),
      },
    ],
  },
};
export const createServer = (config = {}) =>
  viteServer(mergeConfig(workspaceConfig, config));
export const build = (config = {}) =>
  viteBuild(mergeConfig(workspaceConfig, config));
