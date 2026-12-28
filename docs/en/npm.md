# Start an independent npm SDK project

Start with **Simpludify 0.11.0** by generating a [Vite starter](../../templates/npm-vite/README.md) from source in section 1. Section 2 installs the published 0.10.0 SDK. Check [package compatibility](compatibility.md) before combining versions.

## 1. Requirements and packages

- Node.js 22.12+ and npm (CI uses Node 24).
- Modern browser supporting ES2022 and ResizeObserver. Automated testing covers Chromium/WebGL.
- A modern browser bundler supporting ESM and CSS imports, such as Vite.

| Package            | Description                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@simpludify/core` | Minimal engine, Scene, Actor, Component and time management                                                                                            |
| `@simpludify/web`  | Runtime, Game, PixiJS renderer, browser input and DOM UI                                                                                               |
| `@simpludify/web`  | Game, PixiJS renderer, browser input, Canvas UI and DOM UI presentation. Re-exports Core APIs. Automatically installs Core and PixiJS as dependencies. |

For browser games, installing `@simpludify/web` is sufficient. It does not bundle CommonJS, Node/SSR Web runners, Electron/Tauri packaging tools, visual editors, or sample assets.

### Generate a starter from source

Run these commands from the repository root at the version above.

```sh
npm ci
npm run create -- ../my-game
cd ../my-game
npm install
npm run dev
```

Edit `main.ts` and use `index.html` for the host element and page size. The project stores the matching SDK archives in `.sdk/`. File dependencies and overrides in `package.json` pin transitive dependencies as well. Keep those files with your new lockfile. Use `npm ci` for subsequent clean installs, `npm run check` for types and `npm run build -- --base /my-game/` for deployment. The generated project is independent and will not track later engine edits. See [package choices](specs/packages.md).

For a smaller project, [select just the packages you need](specs/packages.md).

## 2. Manually set up the published 0.10.0 release

Skip this section if you generated the starter in section 1. These commands target the registry release.

```sh
mkdir my-game
cd my-game
npm init -y
npm pkg set type=module
npm pkg set scripts.dev=vite scripts.build="tsc --noEmit && vite build" scripts.preview="vite preview"
npm install --save-exact @simpludify/web@0.10.0
npm install --save-dev vite typescript
```

> **Note on version pinning**: During the 0.x experimental phase, you can optionally pin an exact release with `npm install --save-exact @simpludify/web`.

Create `index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>My Simpludify game</title>
    <style>html, body, #app { margin: 0; width: 100%; height: 100%; }</style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/main.ts"></script>
  </body>
</html>
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "noEmit": true
  },
  "include": ["main.ts"]
}
```

Create `main.ts`:

```ts verify
import {
  Action,
  ActionController,
  CanvasButton,
  CanvasColumn,
  CanvasLabel,
  Character,
  defineActions,
  Game,
  KeyboardBindings,
} from "@simpludify/web";

const game = new Game({
  parent: document.querySelector<HTMLElement>("#app") ?? document.body,
});
const actions = defineActions({ Move: Action.axis2D() });
const controls = new ActionController(actions, {
  scene: game.engine.scene,
  input: game.engine.input,
  bindings: { Move: KeyboardBindings.WASD },
});
game.add(Character({ movement: controls.reader(actions.Move) }));
game.canvasUI(
  CanvasColumn(
    [
      CanvasLabel("My first game"),
      CanvasButton("Pause", () => game.pause()),
      CanvasButton("Resume", () => game.resume()),
    ],
    { padding: 16, gap: 12 },
  ),
);
await game.run();

// Call game.dispose() when unmounting the game from the page.
```

Start the local development server:

```sh
npm run dev
```

Open the printed URL, click or Tab into the game surface, and use WASD to move. Canvas UI buttons respond to both pointer and keyboard interaction. Commit the generated `package-lock.json` to Git and use `npm ci` in CI workflows.

## 3. CSS, assets and lifecycle

The root `@simpludify/web` entry imports scoped default CSS automatically. Explicit import is also available:

```ts
import "@simpludify/web/style.css";
```

Provide game assets using Vite imports or `new URL("./player.png", import.meta.url).href`. Do not reference internal SDK paths or engine source files.

A Scene manages its own Actors, input, events, UI, and asset resources. Use Game Scene APIs for transitions, and call `game.dispose()` when tearing down the game or within component unmount hooks in frameworks like React.

## 4. Production build and static hosting

```sh
npm run build
npm run preview
```

To build for a subpath, run `npx vite build --base /my-game/` after typechecking. Deploy the entire `dist/` directory to any static HTTP(S) host. Maintain third-party license notices in distributed applications. The SDK is distributed under the MIT license, and dependencies like PixiJS carry their respective licenses.

The [independent template](../../templates/npm-vite/README.md) automates `THIRD-PARTY-NOTICES.txt` generation for production dependencies.

## 5. Verify development archives

Run from the engine repository to build once and exercise the same archives in isolated consumers and the Vite starter.

```sh
npm run pack:packages
npm run test:packages -- --packed
npm run test:starter -- --packed
```

Browser checks need Chromium. See [release checks](npm-publishing.md).

## 6. Compatibility and limits

- Distributed as standard ESM and TypeScript declarations. Direct imports into `dist/` or CommonJS `require()` are not supported.
- Source maps for executable modules embed the original sources. The Core facade consists of re-exports.
- If importing Core directly, use the version pinned by Web. Web re-exports Core, allowing all imports to originate from `@simpludify/web`.
- Core compiles and verifies without DOM or Node ambient types. Web requires browser DOM types and runtime APIs.
- See [Platform limits](limitations.md), [API reference](api.md), and [Core/Host boundary](host-boundary.md) for full contracts.
