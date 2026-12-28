# @simpludify/core

Experimental v0.11.0 of Simpludify, a code-first TypeScript 2D engine. APIs may change between 0.x releases. This entry runs scenes, actors and components without graphics, devices or random streams. Use @simpludify/runtime for the standard configuration. It has no browser or Node runtime dependencies.

Install after publication. For a development build, use the [source instructions](https://github.com/oz-coden/Simpludify/blob/main/docs/en/npm.md).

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

Registry availability is recorded in the repository release report; a source version alone does not establish publication.
