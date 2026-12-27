import { strToU8, zipSync } from "fflate";

export function project(code, { assets, versions, vite, typescript }) {
  const dependencies = {};
  for (const [name, version] of Object.entries(versions)) {
    if (
      code.includes(`${name}"`) ||
      code.includes(`${name}'`) ||
      code.includes(`${name}/`)
    )
      dependencies[name] = version;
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
    if (code.includes(`./${path}?url`))
      files[path] = Uint8Array.from(atob(data.split(",")[1]), (ch) =>
        ch.charCodeAt(0),
      );
  }
  const blob = new Blob([zipSync(files)], { type: "application/zip" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "simpludify-playground.zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
