# @simpludify/core

Experimental v0.11.0 of Simpludify, a code-first TypeScript 2D engine. APIs may change between 0.x releases. This entry runs scenes, actors and components without graphics, devices or random streams. For input, seeded random streams or replay, use `@simpludify/runtime`. When upgrading from Core 0.10, move imports for these features and the standard Engine to Runtime. It has no browser or Node runtime dependencies.

For a local development build, follow the [source instructions](https://github.com/oz-coden/Simpludify/blob/main/docs/en/npm.md).

```sh
npm install @simpludify/core@0.11.0
```

```js
import { Engine, Actor } from "@simpludify/core";
const engine = new Engine();
const actor = new Actor();
engine.use((e) => e.scene.onUpdate((dt) => console.log(dt)));
engine.scene.add(actor);
engine.step(1 / 60);
engine.dispose();
```

ESM only, ES2022, Node >=22.12 for headless usage. No CommonJS or renderer is included. For browser presentation install `@simpludify/web`, which depends on this package. This entry ships declarations. Implementation packages include source maps for executable modules. [Repository and API](https://github.com/oz-coden/Simpludify) · [Documentation](https://github.oz-coden.com/Simpludify/). MIT.
