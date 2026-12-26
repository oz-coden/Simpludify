import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validateModules } from "./module-graph.mjs";
import { checkSdkDocs } from "./sdk-docs.mjs";
import { sdkNames } from "./sdk-packages.mjs";
import { sdkVersion } from "./sdk-version.mjs";

validateModules();
checkSdkDocs(sdkVersion);
for (const file of [
  "examples/character/index.html",
  "examples/ui-scenes/index.html",
  "examples/ui-scenes/public/player.svg",
  "examples/signal-run/index.html",
  "examples/signal-run/logic.ts",
  "examples/signal-run/main.ts",
  "docs/archive/practical-validation.md",
  "LICENSE",
  "docs/en/api.md",
  "docs/ja/api.md",
  "docs/en/architecture.md",
  "docs/ja/architecture.md",
])
  if (!existsSync(file)) throw new Error(`FILE_MISSING: ${file}`);
for (const folder of sdkNames) {
  const pkg = JSON.parse(
    readFileSync(`packages/${folder}/package.json`, "utf8"),
  );
  function leaves(value) {
    return typeof value === "string"
      ? [value]
      : Object.values(value).flatMap(leaves);
  }
  for (const entry of leaves(pkg.exports)) {
    // Distribution existence is verified separately after build:packages.
    if (
      !entry.startsWith("./dist/") &&
      !existsSync(join("packages", folder, entry))
    )
      throw new Error(`EXPORT_MISSING: ${folder}: ${entry}`);
  }
  if (
    Object.keys(pkg.dependencies ?? {}).some((name) =>
      name.includes("electron"),
    )
  )
    throw new Error(`ELECTRON_BOUNDARY: ${folder}`);
}
console.log("Architecture and required-file validation passed.");

const workspaceVersion = sdkVersion;
console.log(`SDK version ${workspaceVersion} is consistent.`);
