import { copyFileSync, lstatSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const template = resolve(import.meta.dirname, "../templates/npm-vite");
// Only reviewed template inputs travel into a game, even in a used checkout.
const files = [
  ".gitignore",
  "LICENSE",
  "README.md",
  "index.html",
  "main.ts",
  "package.json",
  "tsconfig.json",
  "scripts/build.mjs",
  "scripts/licenses.mjs",
  "third-party/colord/LICENSE.md",
  "third-party/colord/README.md",
];

export function copyStarter(destination, source = template) {
  for (const name of files) {
    const from = join(source, name);
    const to = join(destination, name);
    if (!lstatSync(from).isFile())
      throw new Error(`Invalid starter file: ${name}`);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
}
