// Classic worker, shipped alongside the browser-compatible TypeScript build.
// This host resolves types only from the generated, read-only virtual filesystem.
importScripts("./typescript.js");
const compiler = self.ts;
const main = "/main.ts";
let version = 0;
const options = {
  target: compiler.ScriptTarget.ES2022,
  module: compiler.ModuleKind.ESNext,
  moduleResolution: compiler.ModuleResolutionKind.Bundler,
  moduleDetection: compiler.ModuleDetectionKind.Force,
  strict: true,
  sourceMap: true,
  skipLibCheck: true,
  noUncheckedIndexedAccess: true,
  exactOptionalPropertyTypes: true,
  verbatimModuleSyntax: true,
  noUncheckedSideEffectImports: true,
  types: [],
  paths: {
    "@simpludify/gameplay/presets": ["/sdk/gameplay/src/presets.d.ts"],
    "@simpludify/*": ["/sdk/*/src/index.d.ts"],
  },
};
async function initialize() {
  const response = await fetch("./types.json");
  if (!response.ok) throw Error(`Types HTTP ${response.status}`);
  const files = new Map(Object.entries(await response.json()));
  const snapshots = new Map();
  const host = {
    getScriptFileNames: () => [main, "/env.d.ts"],
    getCompilationSettings: () => options,
    getDefaultLibFileName: () => "/lib.es2022.full.d.ts",
    getCurrentDirectory: () => "/",
    getScriptVersion: (path) => (path === main ? String(version) : "0"),
    getScriptSnapshot(path) {
      if (!files.has(path)) return;
      if (!snapshots.has(path))
        snapshots.set(
          path,
          compiler.ScriptSnapshot.fromString(files.get(path)),
        );
      return snapshots.get(path);
    },
    fileExists: (path) => files.has(path),
    readFile: (path) => files.get(path),
    readDirectory: () => [],
  };
  const service = compiler.createLanguageService(host);
  return ({ code, kind, pos }) => {
    if (code !== files.get(main)) {
      files.set(main, code);
      snapshots.delete(main);
      version++;
    }
    if (kind === "complete") {
      const entries =
        service.getCompletionsAtPosition(main, pos, {
          includeCompletionsForModuleExports: false,
        })?.entries ?? [];
      return entries.map(({ name, kind }) => ({ label: name, type: kind }));
    }
    if (kind === "hover") {
      const info = service.getQuickInfoAtPosition(main, pos);
      if (info)
        return {
          text: compiler.displayPartsToString(info.displayParts),
          ...info.textSpan,
        };
      return null;
    }
    const errors = [
      ...service.getSyntacticDiagnostics(main),
      ...service.getSemanticDiagnostics(main),
    ]
      .slice(0, 30)
      .map(({ start = 0, length = 0, messageText, code }) => ({
        from: start,
        to: start + length,
        severity: "error",
        message: `TS${code} · ${compiler.flattenDiagnosticMessageText(messageText, "\n")}`,
      }));
    if (kind === "lint" || errors.length) return { errors };
    const output = service.getEmitOutput(main).outputFiles;
    const js = output.find((f) => f.name.endsWith(".js"));
    const map = output.find((f) => f.name.endsWith(".js.map"));
    if (!js || !map) throw Error("Missing TypeScript output");
    return {
      errors,
      js: js.text.replace(/\n\/\/# sourceMappingURL=.*\s*$/, ""),
      map: map.text,
    };
  };
}
const compilerReady = initialize().then(
  (handle) => ({ handle }),
  (error) => ({ error }),
);
self.onmessage = async ({ data }) => {
  try {
    // Export also works for unfinished drafts and when declaration loading failed.
    if (data.kind === "imports") {
      const { importedFiles } = compiler.preProcessFile(data.code, true, true);
      self.postMessage({
        id: data.id,
        result: importedFiles.map(({ fileName }) => fileName),
      });
      return;
    }
    const { handle, error } = await compilerReady;
    if (error) throw error;
    self.postMessage({ id: data.id, result: handle(data) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) });
  }
};
