import { dependencyOrder, layers, sdkSource } from "./sdk-packages.mjs";
import "./sdk-version.mjs";
import "./check-package-readmes.mjs";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { build } from "vite";

const root = resolve(import.meta.dirname, "..");
process.chdir(root);
const selected = process.argv.slice(2);
const targets = dependencyOrder(selected.length ? selected : undefined);
const types = "test-results/sdk-types";
rmSync(types, { recursive: true, force: true });
execFileSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "-p", "tsconfig.build.json"],
  { stdio: "inherit" },
);
function declarations(directory, owner) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) declarations(path, owner);
    else if (path.endsWith(".d.ts")) {
      const source = readFileSync(path, "utf8");
      // Emitted declarations contain only static from/import-type specifiers.
      const result = source.replace(
        /(\bfrom\s*|\bimport\s*\(\s*)(["'])((?:\.|@simpludify\/)[^"']+)\2/g,
        (match, prefix, quote, specifier) => {
          // Inferred public types can introduce an import absent from the source.
          if (specifier.startsWith("@simpludify/")) {
            if (!layers[owner].includes(sdkSource(specifier)))
              throw new Error(
                `Undeclared SDK type dependency: ${path}: ${specifier}`,
              );
            return match;
          }
          if (specifier.endsWith(".js")) return match;
          const suffix = existsSync(resolve(dirname(path), `${specifier}.d.ts`))
            ? ".js"
            : "/index.js";
          if (
            !existsSync(
              resolve(
                dirname(path),
                suffix === ".js"
                  ? `${specifier}.d.ts`
                  : `${specifier}/index.d.ts`,
              ),
            )
          )
            throw new Error(`Unresolved declaration: ${path}: ${specifier}`);
          return `${prefix}${quote}${specifier}${suffix}${quote}`;
        },
      );
      writeFileSync(path, result);
    }
  }
}
for (const name of targets) {
  const directory = `packages/${name}`;
  rmSync(`${directory}/dist`, { recursive: true, force: true });
  cpSync(`${types}/${name}/src`, `${directory}/dist`, { recursive: true });
  declarations(`${directory}/dist`, name);
  await build({
    configFile: false,
    build: {
      target: "es2022",
      outDir: `${directory}/dist`,
      emptyOutDir: false,
      sourcemap: true,
      minify: false,
      lib: {
        entry:
          name === "gameplay"
            ? {
                index: `${directory}/src/index.ts`,
                presets: `${directory}/src/presets.ts`,
              }
            : `${directory}/src/index.ts`,
        formats: ["es"],
        fileName: (_format, entry) => `${entry}.js`,
        cssFileName: "style",
      },
      rollupOptions: {
        external: (id) =>
          id.startsWith("@simpludify/") ||
          id === "pixi.js" ||
          id.startsWith("pixi.js/"),
        output:
          name === "web"
            ? {
                preserveModules: true,
                preserveModulesRoot: resolve(directory, "src"),
                banner: (chunk) =>
                  chunk.isEntry ? 'import "./style.css";' : "",
              }
            : {},
      },
    },
  });
  if (name === "web")
    writeFileSync(`${directory}/dist/style.css.d.ts`, "export {};\n");
  cpSync("LICENSE", `${directory}/LICENSE`);
}
