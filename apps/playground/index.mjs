import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { playgroundPage } from "./page.mjs";

const compilerDir = join(
  dirname(
    createRequire(import.meta.url).resolve("typescript-browser/package.json"),
  ),
  "lib",
);
function typeFiles(declarations, assets = {}) {
  const files = { ...declarations };
  function addLib(name) {
    const file = `lib.${name}.d.ts`;
    if (files[`/${file}`]) return;
    const body = readFileSync(join(compilerDir, file), "utf8");
    files[`/${file}`] = body;
    for (const match of body.matchAll(/<reference lib="([^"]+)"/g))
      addLib(match[1]);
  }
  addLib("es2022.full");
  // Mirror the import map. A wildcard would also accept misspelled paths.
  for (const file of Object.keys(assets))
    files[`/${file}?url.d.ts`] =
      "declare const url: string; export default url;";
  files["/env.d.ts"] = 'declare module "@simpludify/web/style.css" {}';
  return files;
}

// Called by the documentation build. Only trusted build inputs belong here.
// stage/runtime holds a single ES module exporting 'modules' and its stylesheet.
export function preparePlayground({
  stage,
  output,
  base,
  version,
  theme,
  examples,
  assets,
  versions,
  vite,
  typescript,
  declarations,
}) {
  if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(base)) throw Error("Invalid site base");
  if (!/^[\w.+-]+$/.test(version)) throw Error("Invalid SDK version");
  const dir = join(stage, "runtime");
  const entries = readdirSync(dir);
  if (!entries.includes("sdk.js") || !entries.includes("sdk.css"))
    throw Error("Expected runtime/sdk.js and runtime/sdk.css");
  if (
    !examples.length ||
    new Set(examples.map((ex) => ex.id)).size !== examples.length
  )
    throw Error("Expected a nonempty catalog of unique examples");
  writeFileSync(
    join(dir, "types.json"),
    JSON.stringify(typeFiles(declarations, assets)),
  );
  cpSync(join(compilerDir, "typescript.js"), join(dir, "typescript.js"));
  cpSync(new URL("compiler.js", import.meta.url), join(dir, "compiler.js"));
  writeFileSync(
    join(dir, "examples.json"),
    JSON.stringify({ examples, versions, assets, vite, typescript }),
  );
  // Version the SDK, example sources and declaration files together.
  const hash = createHash("sha256");
  for (const file of readdirSync(dir).sort())
    hash.update(file).update(readFileSync(join(dir, file)));
  const path = `playground-${hash.digest("hex").slice(0, 12)}`;
  mkdirSync(output, { recursive: true });
  renameSync(dir, join(output, path));
  mkdirSync(join(stage, "lab"), { recursive: true });
  writeFileSync(
    join(stage, "lab/editor.js"),
    'import "simpludify-playground/editor";\n',
  );
  writeFileSync(
    join(stage, "lab/editor.css"),
    '@import "simpludify-playground/style.css";\n',
  );
  const routes = ["playground.html", "en/playground.html"];
  for (const route of routes) {
    const file = join(stage, route);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(
      file,
      playgroundPage({
        base,
        dir: path,
        lang: route.startsWith("en/") ? "en" : "ja",
        version,
        theme,
      }),
    );
  }
  return { dir: path, routes };
}
