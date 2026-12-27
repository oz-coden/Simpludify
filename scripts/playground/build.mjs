import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { preparePlayground } from "simpludify-playground";
import { sdkNames } from "../sdk-packages.mjs";
import { build } from "../workspace-vite.mjs";

const text = (path) => readFileSync(path, "utf8");
const data = (mime, content) =>
  `data:${mime};base64,${Buffer.from(content).toString("base64")}`;

function fixtures() {
  const player = text("examples/ui-scenes/public/player.svg");
  const strip = (frames) =>
    data(
      "image/svg+xml",
      `<svg xmlns="http://www.w3.org/2000/svg" width="${32 * frames.length}" height="32">${frames.map((shape, i) => `<g transform="translate(${i * 32} 0)">${shape}</g>`).join("")}</svg>`,
    );
  // 1 second of mono PCM silence for the audio lifecycle examples.
  const wav = Buffer.alloc(16044);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(16000, 40);
  return {
    "silence.wav": data("audio/wav", wav),
    "triangle.ttf": text("tests/fixtures/triangle.txt").trim(),
    "player.svg": data("image/svg+xml", player),
    "hero.svg": strip(
      [3, 2, 3, 0, 3, 5, 2, 0].map(
        (y) =>
          `<rect x="2" y="${y}" width="28" height="26" rx="7" fill="#73e3c0"/><path stroke="#102c28" stroke-width="3" d="M12 ${y + 9}v4m10 -4v4"/>`,
      ),
    ),
    "terrain.svg": strip(
      ["#73e3c0", "#df9e62"].map(
        (fill) => `<rect width="32" height="32" rx="3" fill="${fill}"/>`,
      ),
    ),
    "rules.json": data("application/json", '{"rounds":3}'),
  };
}

function declarations(stage) {
  const folder = `${stage}/types`;
  execFileSync(
    process.execPath,
    [
      "node_modules/typescript/bin/tsc",
      "-p",
      "tsconfig.build.json",
      "--outDir",
      folder,
    ],
    { stdio: "inherit" },
  );
  const files = {};
  for (const path of readdirSync(folder, { recursive: true })) {
    if (path.endsWith(".d.ts"))
      files[`/sdk/${path.replaceAll("\\", "/")}`] = text(`${folder}/${path}`);
  }
  return files;
}

export async function buildPlayground({
  stage,
  output,
  examples,
  base,
  version,
  theme,
}) {
  const dir = `${stage}/runtime`;
  mkdirSync(dir, { recursive: true });
  const entries = [...sdkNames, "gameplay/presets"];
  const versions = Object.fromEntries(
    sdkNames.map((name) => [
      `@simpludify/${name}`,
      JSON.parse(text(`packages/${name}/package.json`)).version,
    ]),
  );
  const { devDependencies } = JSON.parse(text("package.json"));
  const source = [
    // Install Pixi's CSP-compatible implementations before creating a renderer.
    'import "pixi.js/unsafe-eval";',
    ...entries.map(
      (name, i) => `import * as sdk${i} from "@simpludify/${name}";`,
    ),
    `export const modules={${entries.map((name, i) => `"@simpludify/${name}":sdk${i}`).join(",")}};`,
  ].join("\n");
  const entry = resolve(stage, "sdk.js");
  writeFileSync(entry, source);
  await build({
    configFile: false,
    build: {
      target: "es2022",
      outDir: dir,
      emptyOutDir: false,
      lib: {
        entry,
        formats: ["es"],
        fileName: () => "sdk.js",
        cssFileName: "sdk",
      },
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  return preparePlayground({
    stage,
    output,
    base,
    version,
    theme,
    examples,
    versions,
    assets: fixtures(),
    vite: devDependencies.vite,
    typescript: devDependencies.typescript,
    declarations: declarations(stage),
  });
}
