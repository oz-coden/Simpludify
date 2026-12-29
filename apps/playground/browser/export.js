import { strToU8, zipSync } from "fflate";

export function projectFiles(
  code,
  { assets, versions, vite, typescript },
  specifiers,
) {
  const imports = new Set(specifiers);
  const dependencies = {};
  for (const specifier of imports) {
    const name = specifier.split("/", 2).join("/");
    if (Object.hasOwn(versions, name)) dependencies[name] = versions[name];
  }
  const pkg = {
    name: "simpludify-playground",
    private: true,
    type: "module",
    scripts: { dev: "vite", build: "vite build", check: "tsc --noEmit" },
    dependencies,
    devDependencies: { vite, typescript },
  };
  const files = {
    "package.json": strToU8(JSON.stringify(pkg, null, 2)),
    "tsconfig.json": strToU8(
      JSON.stringify(
        {
          compilerOptions: {
            module: "ESNext",
            moduleDetection: "force",
            moduleResolution: "Bundler",
            target: "ES2022",
            types: ["vite/client"],
            strict: true,
            exactOptionalPropertyTypes: true,
            noUncheckedIndexedAccess: true,
            verbatimModuleSyntax: true,
            skipLibCheck: true,
          },
          include: ["main.ts"],
        },
        null,
        2,
      ),
    ),
    "main.ts": strToU8(code),
    "index.html": strToU8(`<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Simpludify</title>
<style>html,body,#app{height:100%;margin:0}#app:empty{display:none}.simpludify{min-height:0}</style>
<main id="app"></main>
<script type="module" src="./main.ts"></script>
`),
  };
  for (const [path, data] of Object.entries(assets)) {
    if (imports.has(`./${path}?url`))
      files[path] = Uint8Array.from(atob(data.split(",")[1]), (ch) =>
        ch.charCodeAt(0),
      );
  }
  return files;
}

export function project(code, metadata, specifiers) {
  const files = projectFiles(code, metadata, specifiers);
  const blob = new Blob([zipSync(files)], { type: "application/zip" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "simpludify-playground.zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
