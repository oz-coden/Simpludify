# First game and getting started

This guide covers **Simpludify 0.10.0**. Check [compatibility](compatibility.md) for published package versions. See [packages](specs/packages.md) and the [independent game guide](npm.md). Check [package compatibility](compatibility.md) before combining versions.

On the official site, open a TypeScript block in Playground to edit and run it without installing Node.js. Try adding `speed: 360` inside the first example’s `Character` options. Run it, click the game and use WASD. The character now travels twice as far per second as at the default speed of 180. Open Inspector to check position and speed.

Some entries include setup, output or demo assets. To continue locally, download the ZIP, extract it and run `npm install` followed by `npm run dev` in that folder.

## Requirements

- Node.js 22.12+ and npm (CI uses Node 24).
- Modern browser supporting WebGL, ResizeObserver, and ES2022.
- Automated testing targets Chromium. Compatibility with physical mobile devices, Safari, Firefox, and OS IME is not certified.

Select the matching revision of the [source repository](https://github.com/oz-coden/Simpludify) and open its root. The first command should report the version shown above.

```sh
npm pkg get version
npm ci
npm run dev -- --example character
```

Open the printed `http://127.0.0.1:4173` URL, click or Tab into the game surface, and use WASD to move.

## First code

Here is the core logic from `examples/character/main.ts`:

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

`examples/character/index.html` sets the page height and entry point:

```html
<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body, #app { margin: 0; width: 100%; height: 100dvh; }
</style>
<main id="app"></main>
<script type="module" src="./main.ts"></script>
```

### Code breakdown

1. **`new Game({ parent })`**: Initializes the entire game running in the browser. It automatically sets up the rendering canvas (PixiJS) and listens for keyboard and mouse events.
2. **`defineActions` and `game.actions`**: Decouples physical inputs (such as W/A/S/D keys) from game intent (moving: `Move`). This abstraction allows moving characters with the same game code regardless of input source (keyboard, gamepad, or on-screen touch virtual controls).
3. **`Character({ movement: ... })`**: A pre-composed, ready-to-use actor preset with position (`Transform`), appearance (`Renderable`), and velocity (`Motion`). If no sprite image is passed, a mint-green square placeholder is drawn automatically.
4. **`game.add(...)` and `await game.run()`**: Adds the character to the active scene and starts the main engine loop.

### Screen and coordinate basics

- **Logical resolution (800 × 450)**: The virtual baseline screen size for your game. Regardless of browser window dimensions, the viewport automatically scales and letterboxes (Fit mode) to preserve this aspect ratio.
- **World coordinates**: The character's initial position is `(400, 225)`, centered on the 800×450 screen. Default speed is `180` units/second, and size is `32`.
- **HTML and height**: The container element `#app` must have a non-zero CSS height (`height: 100dvh` or `height: 100%`). If the container height is 0, the canvas cannot render.
- For customizing speed scales or authoring your own custom components, see [Movement composition](./specs/movement.md).

The Web entry includes scoped CSS automatically. Without `parent`, Game appends its own host element to `document.body`. It does not autofocus. Give the html/body/parent element a nonzero height; standard CSS handles the outer page layout. Call `game.dispose()` when tearing down or replacing the game.

## Create a separate game directory

```sh
npm run create -- ../my-game
cd ../my-game
npm install
npm run dev
```

This creates a Vite project with matching SDK archives. Edit `main.ts` and keep `.sdk/` with the generated lockfile. Use `npm ci` for later clean installs. The destination must be new and outside the repository. Run `npm run check` and `npm run build -- --base /my-game/` in the generated game.

## Verification and production build

Run the remaining commands in the engine repository.

```sh
npm run check
npm test
npm run build -- --target web --example character --base /my-game/
```

Single-game build output is emitted to `dist/`. Deploy all files, including `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt`, and `sbom.json`, to your static HTTP(S) host. Serve over HTTP(S), not `file://`. Use `--base /` for domain-root deployments.

The official site and integrated sample gallery are built with a separate command:

```sh
npm run site:build -- --base /Simpludify/
npm run site:serve
```

See [Builds and hosting](hosting.md) for complete details.

## Troubleshooting

- **Black screen or startup error:** Check WebGL support and browser hardware acceleration settings. Examples display a diagnostic banner on initialization failure.
- **Keys not responding:** Focus the game area. On standard Buttons, Enter/Space activate UI while unconsumed keys like WASD control gameplay. Native text, number, and Select editors own all keys; Tab away from the editor to resume gameplay movement.
- **Missing images:** Place assets in the sample's `public/` directory or import them with Vite, taking base paths into account.
- **Detailed diagnostics:** Run `npm run doctor -- --json` to inspect environment and toolchain health.
