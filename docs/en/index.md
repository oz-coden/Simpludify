<div id="english-documentation"></div>

# Find a guide

Build a 2D game with Simpludify and TypeScript. Pick a task to open a guide or jump to an API section.

<!--guides-->

## Start here

For **Simpludify 0.11.0**, check [published packages and compatibility](compatibility.md), then [set up a game with npm](npm.md) or [run your first game](getting-started.md).

- **Character** — connect [actions](specs/action-input.md) to [movement](specs/movement.md).
- **Signal Run** — use [collision events](collision.md) to distinguish pickups from walls.
- **Tile trail** — combine [tile rendering](specs/tilemap.md) with [terrain collisions](specs/tilemap-collision.md).

See [core concepts](concepts.md), [API contracts](api.md) and [current limits](limitations.md) for details.

## Language coverage

The language switch opens the matching guide where available. The **JA** label marks Japanese sample walkthroughs. For controls in English, see the [gallery](examples.md).

## Source examples

From the repository root, use Node.js 22.12 or newer and run

```sh
npm ci
npm run dev -- --example unified-input
```

Click or Tab into the game. The [two-player lab](../../examples/unified-input/README.md) supports keyboard, touch and programmatic input without a physical gamepad.
