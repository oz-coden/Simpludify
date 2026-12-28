import { Engine as BaseEngine } from "@simpludify/core";
import { InputSystem } from "@simpludify/input";
import { RandomManager } from "@simpludify/random";
import { Transform } from "@simpludify/spatial";

/** Standard headless configuration used by the browser Game and replay. */
export class Engine extends BaseEngine {
  declare readonly input: InputSystem;
  readonly random: RandomManager;

  constructor(options: { seed?: number } = {}) {
    const random = new RandomManager(options.seed);
    super({ input: new InputSystem() });
    this.random = random;
    super.use(() => () => random.dispose());
  }

  override snapshot() {
    return {
      ...this.snapshotState(),
      random: this.random.snapshot(),
      input: this.input.snapshot(),
      actors: this.scene.actors.map((actor) => {
        const transform = actor.get(Transform.type);
        return {
          id: actor.id,
          enabled: actor.enabled,
          ...(transform
            ? {
                transform: {
                  x: transform.x,
                  y: transform.y,
                  rotation: transform.rotation,
                  scaleX: transform.scaleX,
                  scaleY: transform.scaleY,
                },
              }
            : {}),
        };
      }),
    };
  }
}

export function createDefaultEngine(options?: { seed?: number }): Engine {
  return new Engine(options);
}
