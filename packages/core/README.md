# @simpludify/core

Experimental v0.10.0 of Simpludify, a code-first TypeScript 2D engine. APIs may change between 0.x releases. This entry re-exports the host-independent Scene/Actor/Component, collision, geometry, tilemaps, tween/animation, input and Canvas UI models. It has no browser or Node runtime dependencies.

Install after publication. For a development build, use the [source instructions](https://github.com/oz-coden/Simpludify/blob/main/docs/en/npm.md).

```sh
npm install @simpludify/core@0.10.0
```

```js
import { Engine, Actor, Transform } from "@simpludify/core";
const engine = new Engine();
const actor = new Actor();
actor.add(new Transform({ x: 10, y: 20 }));
engine.scene.add(actor);
engine.step(1 / 60);
engine.dispose();
```

ESM only, ES2022, Node >=22.12 for headless usage. No CommonJS or renderer is included. For browser presentation install `@simpludify/web`, which depends on this package. This entry ships declarations. Implementation packages include source maps for executable modules. [Repository and API](https://github.com/oz-coden/Simpludify) · [Documentation](https://github.oz-coden.com/Simpludify/). MIT.

Registry availability is recorded in the repository release report; a source version alone does not establish publication.
