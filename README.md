# Simpludify

TypeScript で 2D ゲームを作るための実験的なエンジンです。Actor に動きや見た目を追加し、ブラウザで遊べます。

An experimental TypeScript engine for 2D games. Compose actors from reusable behaviors, run simulations without a browser or build a playable Web game.

[![Core](https://img.shields.io/npm/v/@simpludify/core?label=core)](https://www.npmjs.com/package/@simpludify/core)
[![Runtime](https://img.shields.io/npm/v/@simpludify/runtime?label=runtime)](https://www.npmjs.com/package/@simpludify/runtime)
[![Web](https://img.shields.io/npm/v/@simpludify/web?label=web)](https://www.npmjs.com/package/@simpludify/web)
[![CI](https://github.com/oz-coden/Simpludify/actions/workflows/ci.yml/badge.svg)](https://github.com/oz-coden/Simpludify/actions/workflows/ci.yml)
[![Downloads](https://img.shields.io/npm/dm/@simpludify/web?label=downloads%2Fmonth)](https://www.npmjs.com/package/@simpludify/web)
[![License](https://img.shields.io/github/license/oz-coden/Simpludify)](https://github.com/oz-coden/Simpludify/blob/main/LICENSE)
[![Stars](https://img.shields.io/github/stars/oz-coden/Simpludify)](https://github.com/oz-coden/Simpludify/stargazers)

**Simpludify 0.11.0** · [目的別ガイド](https://github.oz-coden.com/Simpludify/) · [Find a guide](https://github.oz-coden.com/Simpludify/en/index.html) · [Documentation index / 文書一覧](docs/README.md) · [Changelog](CHANGELOG.md)

| 目的 · Task                        | 日本語                                                                                                                                    | English                                                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| ブラウザで試す · Try it online     | [Playground](https://github.oz-coden.com/Simpludify/playground.html) · [ギャラリー](https://github.oz-coden.com/Simpludify/examples.html) | [Playground](https://github.oz-coden.com/Simpludify/en/playground.html) · [Gallery](https://github.oz-coden.com/Simpludify/en/examples.html) |
| ゲームを作る · Start a game        | [初めての移動](docs/ja/getting-started.md) · [npm 導入](docs/ja/npm.md)                                                                   | [First game](docs/en/getting-started.md) · [npm setup](docs/en/npm.md)                                                                       |
| 機能を調べる · Look up a feature   | [API](docs/ja/api.md) · [対応範囲](docs/ja/limitations.md)                                                                                | [API](docs/en/api.md) · [Limits](docs/en/limitations.md)                                                                                     |
| 導入する版を選ぶ · Choose versions | [互換性一覧](https://github.oz-coden.com/Simpludify/guides/compatibility.html)                                                            | [Compatibility](https://github.oz-coden.com/Simpludify/en/compatibility.html)                                                                |

## Choose an entry point

| Package               | Use it for                                                              |
| --------------------- | ----------------------------------------------------------------------- |
| `@simpludify/web`     | ブラウザゲーム · Game, rendering, input and UI, including Runtime       |
| `@simpludify/runtime` | 標準構成 · Portable simulation with input, seeded randomness and replay |
| `@simpludify/core`    | 最小構成 · Scenes, actors, components and time                          |

Core 0.10 の一括 import は Runtime に移行します。See [packages](docs/en/specs/packages.md) · [パッケージ構成](docs/ja/specs/packages.md) for migration and standalone modules. The source tree can be ahead of npm.

## Quick start

Use the [npm setup guide](docs/en/npm.md) for a published SDK, or run a sample from this checkout to try the current source.

### Run a repository example

Use Node.js **22.12 or later** and npm. Node 24 is used by the initial CI configuration. The verified rendering path uses WebGL in a modern browser with ResizeObserver and ES2022 support; Chromium is the automated browser test target. Other browsers have not yet been verified. The pinned Pixi version can select a fallback renderer; Character startup, Triangle and Prism Raid have Canvas2D fixtures, while general fallback compatibility remains unverified.

```sh
npm ci
npm run dev -- --example character
```

Run these commands from the root of this checkout. Open **http://127.0.0.1:4173**, click the game or focus it with Tab, then use WASD. The sample HTML supplies a full-height `#app` element. The equivalent SDK code is below.

```ts verify
import {
  Action,
  Character,
  defineActions,
  Game,
  KeyboardBindings,
} from "@simpludify/web";

const parent = document.querySelector<HTMLElement>("#app");
if (!parent) throw new Error("Missing #app");
const game = new Game({ parent });
const Actions = defineActions({ Move: Action.axis2D() });
const controls = game.actions(Actions, { Move: KeyboardBindings.WASD });
game.add(Character({ movement: controls.reader(Actions.Move) }));
await game.run();
```

The browser entry imports the default stylesheet automatically. With no parent specified, the game is appended to `document.body`. Give the page and parent a height for a full-screen game; the supplied example HTML already does this. Click or Tab into the game to grant keyboard focus. The rounded placeholder character needs no image asset or visual editor. Call `game.dispose()` when removing the game from a page.

## Actors, Components and the sample game

Replace `character` in the command above with a sample ID. The [gallery](docs/en/examples.md) lists controls and additional games.

| Example                             | What to try                                |
| ----------------------------------- | ------------------------------------------ |
| [composition](examples/composition) | Combine Components, events and timers      |
| [signal-run](examples/signal-run)   | Detect pickups and resolve wall contact    |
| [blockfall](examples/blockfall)     | Rotate and place pieces on an integer grid |
| [prism-raid](examples/prism-raid)   | Switch between player input and autopilot  |

<a id="sprite-sheets-and-animation"></a>
<a id="tilemap-terrain"></a>
<a id="tile-geometry"></a>
<a id="canvas-ui-and-pointer-input"></a>

For rendering and interface examples, try [sprites](examples/sprites), [tilemap](examples/tilemap), [tile-geometry](examples/tile-geometry) and [canvas-ui](examples/canvas-ui). The [guide index](docs/README.md) links each feature to its specification.

## Create a separate game workspace

From the initialized repository, run the following commands. The destination must be new and outside this repository.

```sh
npm run create -- ../my-game
cd ../my-game
npm install
npm run dev
```

Edit `main.ts`. The project includes Vite tooling and local SDK archives under `.sdk/`. Keep the archives and the generated lockfile together. See [npm and Vite](docs/en/npm.md) or [npm導入ガイド](docs/ja/npm.md).

To use selected modules in a minimal ESM project, run `npm run create -- ../logic --packages gameplay,animation`. This includes the selected archives and their dependencies. See the [module-only example](docs/en/specs/packages.md).

## Commands

<details>
<summary>Development, tests, builds and benchmarks</summary>

| Command                                             | Purpose                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                       | Start the UI/scenes example on localhost:4173                                                                 |
| `npm run check`                                     | Strict typechecking, DOM-free SDK check, lint/format, boundary/file validation, dependency license validation |
| `npm test`                                          | Node-only unit and CLI contract tests                                                                         |
| `npm run test:build:game`                           | Build and smoke-test Signal Run under `/Simpludify/` at both viewport sizes                                   |
| `npm run test:build`                                | Build and smoke-test production output under `/Simpludify/` at two viewport sizes                             |
| `npm run test:browser`                              | Playwright integration tests at two viewport sizes                                                            |
| `npm run build -- --target web`                     | Static Web output in `dist/`, including dependency notices and inventory                                      |
| `npm run build -- --target web --example character` | Build the minimal example                                                                                     |
| `npm run doctor -- --json`                          | Machine-readable tooling diagnostics                                                                          |
| `npm run bench`                                     | Runtime, collision and grid budgets with [local comparisons](docs/benchmarks/performance.md)                  |
| `npm run bench:browser`                             | Browser workload measurements as JSON                                                                         |
| `npm run bench:practical`                           | Contact workloads, accelerated sessions and forced-GC disposal observations                                   |
| `npm run bench:response`                            | Trigger/Solid costs, pair churn and memory; browser mode separates simulation and draw CPU                    |
| `npm run licenses -- --out dist`                    | Regenerate dependency notices/inventory                                                                       |
| `npm run format`                                    | Apply Biome formatting and safe lint fixes                                                                    |

Before running browser tests for the first time:

```sh
npx playwright install --with-deps chromium
npm run test:browser
```

On a machine with an existing compatible Chromium binary, `CHROMIUM_PATH` can select it. CI installs the Playwright-pinned version. A finite CLI command supports `--json`, for example `node scripts/cli.mjs check --json` or `node scripts/cli.mjs test --json`. Exit codes: **0** success, **1** validation/build/runtime command failure, **2** invalid arguments or unsupported target. The persistent development server uses text logging.

</details>

## Static hosting

```sh
npm run build -- --target web --base /Simpludify/
```

Upload **all files in `dist/`**, including `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt` and `sbom.json`, to the static host. The default base is `./`; use an explicit base for GitHub Pages project paths. Put images and local fonts in the selected example's `public/` directory, or import assets through Vite. For subpath-safe public assets use `import.meta.env.BASE_URL + 'player.svg'`. No cloud service or AI provider is required at runtime. Hosting is not enabled automatically.

## Official site development

```sh
npm run site:build -- --base /Simpludify/
npm run site:check
npm run site:serve
```

This integrates documentation and all browser examples into `site-dist/`, independently of the existing game-only `dist/`. Use `--base /` for root/custom-domain hosting. `npm run test:site` validates production pages, gallery controls and cleanup at desktop/narrow sizes. [Site build, deployment and validation](./docs/archive/site-validation.md) explains Pages Actions and language coverage. No domain or DNS settings are changed by the build.

The [Playground](apps/playground/README.md) is a private workspace. Run `npm test --workspace=simpludify-playground` for the compiler and staging tests. After building the site, run `npm run test:playground` with Playwright Chromium to exercise the editor and all TypeScript examples. With `SITE_URL` set to a deployed site root ending in `/`, the same command runs the editor workflow against that deployment.

## Documentation

- [Guides and maintenance / 使い方と更新方針](docs/README.md)
- [Contributor instructions](AGENTS.md) · [Work reports](docs/work-reports/README.md) · [Performance measurements](docs/benchmarks/performance.md)
- [開発ロードマップ](docs/ja/roadmap.md) · [Roadmap](docs/en/roadmap.md)

## License

Original engine code and included example assets are [MIT licensed](LICENSE). Games' original code and assets do not have to use MIT. Bundled dependencies retain their own licenses; see [licensing](docs/en/licensing.md) · [ライセンス詳細](docs/ja/licensing.md).
