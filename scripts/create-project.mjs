import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { stageCandidate } from "./sdk-candidate.mjs";
import { copyStarter } from "./starter-files.mjs";

export function createProject(output, modules) {
  // Reserve a new directory even if another process created the path during packing.
  mkdirSync(resolve(output, ".."), { recursive: true });
  mkdirSync(output);
  if (modules) {
    const manifest = { private: true, type: "module", dependencies: {} };
    writeFileSync(join(output, "package.json"), JSON.stringify(manifest));
    writeFileSync(join(output, ".gitignore"), "node_modules/\n");
  } else {
    copyStarter(output);
  }
  return stageCandidate(output, modules);
}
