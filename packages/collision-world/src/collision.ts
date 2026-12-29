import {
  allowsPair,
  Collider,
  CollisionBody,
  CollisionResponse,
  type Contact,
  pairResponse,
} from "@simpludify/colliders";
import { EngineError, Lifetime } from "@simpludify/foundation";
import { type Scene, SceneState } from "@simpludify/scene";
import { Transform } from "@simpludify/spatial";
import { type Tilemap, TilemapLayer } from "@simpludify/tilemap";
import {
  contactManifold,
  createGeometry,
  type Manifold,
  updateGeometry,
} from "./collision-geometry";
import { correctPositions } from "./collision-response";
import {
  collidable,
  type Entry,
  eligible,
  type MapEntry,
  placed,
  tileShape,
} from "./collision-targets";
import { ContactPairs, comparePairs, type Pair } from "./contact-pairs";
import type { RaycastHit, RaycastOptions, RaycastQuery } from "./raycast";
import { byX, sortForSweep } from "./sweep";
import {
  exposedFaces,
  tileGeometry,
  tileRange,
  tileRegionGeometry,
  tileResponseManifold,
} from "./tile-collision-geometry";
import { TileCollisionIndex } from "./tile-collision-index";
import type { TileContact } from "./tile-contact";
import { cast } from "./world-raycast";

export * from "@simpludify/colliders";
export type {
  ColliderRaycastHit,
  RaycastHit,
  RaycastOptions,
  RaycastQuery,
  TileRaycastHit,
} from "./raycast";
export * from "./tile-contact";

export interface CollisionWorldOptions {
  /** Direct cells suit small Actors; rectangles cache equal-policy 16x16 chunks. */
  tileSearch?: "cells" | "rectangles";
  iterations?: number;
  tolerance?: number;
}
const collisionTypes = [Collider.type, TilemapLayer.type] as const;
const sceneWorlds = new WeakMap<Scene, CollisionWorld>();
/** One Scene-owned candidate/response/contact pipeline, with typed delivery at its boundary. */
export class CollisionWorld {
  private readonly lifetime = new Lifetime();
  private readonly entries = new Map<Collider, Entry>();
  private readonly maps = new Map<Tilemap<string>, MapEntry>();
  private readonly contacts: ContactPairs;
  private readonly sorted: Entry[] = [];
  private vertical = false;
  private readonly activeMaps: MapEntry[] = [];
  private readonly solving: Pair[] = [];
  private readonly manifold: Manifold = { normalX: 0, normalY: 0, depth: 0 };
  private readonly scratchTile = {
    collider: tileShape,
    geometry: createGeometry(),
  };
  private readonly range = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private readonly tileSearch: "cells" | "rectangles";
  private readonly tileCells: number[] = [];
  private regionTests = 0;
  private regionNarrowTests = 0;
  private readonly iterations: number;
  private readonly tolerance: number;
  private corrections = 0;
  private solverPasses = 0;
  private unresolved = 0;
  private revision = -1;
  private serial = 0;
  private mapSerial = 0;
  private stepping = false;
  private candidates = 0;
  private tests = 0;
  private tileCandidates = 0;
  private policyRejected = 0;
  private tileTests = 0;
  private tileCorrections = 0;
  private tileResponseTests = 0;
  private tileUnresolved = 0;
  private neighborProbes = 0;
  constructor(
    readonly scene: Scene,
    options: CollisionWorldOptions = {},
  ) {
    this.contacts = new ContactPairs(scene);
    this.tileSearch = options.tileSearch ?? "cells";
    if (this.tileSearch !== "cells" && this.tileSearch !== "rectangles")
      throw new EngineError(
        "INVALID_VALUE",
        "tileSearch must be cells or rectangles",
      );
    this.iterations = options.iterations ?? 6;
    this.tolerance = options.tolerance ?? 1e-7;
    if (
      !Number.isInteger(this.iterations) ||
      this.iterations < 1 ||
      this.iterations > 32 ||
      !Number.isFinite(this.tolerance) ||
      this.tolerance < 0
    )
      throw new EngineError(
        "INVALID_VALUE",
        "Collision iterations must be 1..32 and tolerance must be finite and nonnegative",
      );
    if (sceneWorlds.has(scene))
      throw new EngineError(
        "COLLISION_WORLD_DUPLICATE",
        "Only one automatic collision world may own a scene",
      );
    this.lifetime.onDispose(scene.onPostUpdate(() => this.step()));
    this.lifetime.onDispose(scene.onDispose(() => this.dispose()));
    sceneWorlds.set(scene, this);
    this.lifetime.onDispose(() => {
      sceneWorlds.delete(scene);
    });
  }
  get disposed(): boolean {
    return this.lifetime.disposed;
  }
  /** Query current world geometry, independently of the contact step. */
  raycast(
    query: RaycastQuery,
    options?: RaycastOptions,
  ): RaycastHit | undefined {
    this.assertAlive();
    return cast(this.scene, query, options);
  }
  /** One first hit per target, sorted by distance then stable world order. */
  raycastAll(
    query: RaycastQuery,
    options?: RaycastOptions,
  ): readonly RaycastHit[] {
    const hits: RaycastHit[] = [];
    this.assertAlive();
    cast(this.scene, query, options, hits);
    return hits.sort((a, b) => a.distance - b.distance);
  }
  private assertAlive(): void {
    if (this.disposed)
      throw new EngineError(
        "COLLISION_WORLD_DISPOSED",
        "Collision world has been disposed",
      );
  }
  /** Actor broad-phase counters retain their existing meaning; terrain is separate below. */
  get diagnostics() {
    return {
      colliders: this.entries.size,
      contacts: this.contacts.contactCount,
      candidates: this.candidates,
      narrowTests: this.tests,
    };
  }
  get responseDiagnostics() {
    return {
      passes: this.solverPasses,
      corrections: this.corrections,
      unresolved: this.unresolved,
    };
  }
  get tileDiagnostics() {
    let retainedCells = 0;
    for (const entry of this.maps.values()) retainedCells += entry.targets.size;
    return {
      maps: this.maps.size,
      candidateCells: this.tileCandidates,
      policyRejected: this.policyRejected,
      narrowTests: this.tileTests,
      contacts: this.contacts.tileCount,
      corrections: this.tileCorrections,
      responseTests: this.tileResponseTests,
      unresolved: this.tileUnresolved,
      neighborProbes: this.neighborProbes,
      retainedCells,
    };
  }
  /** Cached candidate geometry only; not public contact/response shape counts. */
  get tileIndexDiagnostics() {
    let chunks = 0,
      regions = 0,
      cells = 0,
      builds = 0,
      builtCells = 0;
    for (const entry of this.maps.values()) {
      const d = entry.index?.diagnostics;
      if (!d) continue;
      chunks += d.chunks;
      regions += d.regions;
      cells += d.cells;
      builds += d.builds;
      builtCells += d.builtCells;
    }
    return {
      mode: this.tileSearch,
      chunks,
      regions,
      cells,
      builds,
      builtCells,
      regionTests: this.regionTests,
      regionNarrowTests: this.regionNarrowTests,
    };
  }
  contactsFor(collider: Collider): readonly Contact[] {
    return this.contacts.contactsFor(collider);
  }
  tileContactsFor(collider: Collider): readonly TileContact[] {
    return this.contacts.tileContactsFor(this.entries.get(collider));
  }
  private inverseMass(entry: Entry): number {
    const body = entry.actor.get(CollisionBody.type);
    return body?.enabled ? body.inverseMass : 0;
  }
  private reconcile(): void {
    const revision = this.scene.componentRevision(collisionTypes);
    if (this.revision === revision) return;
    this.revision = revision;
    for (const [collider, entry] of this.entries)
      if (
        collider.disposed ||
        entry.actor.scene !== this.scene ||
        entry.actor.get(Collider.type) !== collider
      )
        this.entries.delete(collider);
    for (const [map, entry] of this.maps)
      if (!placed(this.scene, entry.layer)) {
        entry.index?.dispose();
        this.maps.delete(map);
      }
    for (const actor of this.scene.actorsWith(Collider.type)) {
      const collider = actor.get(Collider.type);
      if (collider && !this.entries.has(collider))
        this.entries.set(collider, {
          id: ++this.serial,
          collider,
          actor,
          transform: actor.require(Transform.type),
          geometry: createGeometry(),
        });
    }
    for (const actor of this.scene.actorsWith(TilemapLayer.type)) {
      const layer = actor.get(TilemapLayer.type);
      if (layer && placed(this.scene, layer) && !this.maps.has(layer.map)) {
        const map = layer.map;
        this.maps.set(map, {
          layer,
          id: ++this.mapSerial,
          map,
          targets: new Map(),
          ...(this.tileSearch === "rectangles"
            ? { index: new TileCollisionIndex(map) }
            : {}),
        });
      }
    }
  }
  private capture(): void {
    this.sorted.length = 0;
    for (const entry of this.entries.values())
      if (eligible(this.scene, entry) && updateGeometry(entry))
        this.sorted.push(entry);
    this.vertical = sortForSweep(this.sorted, this.tolerance);
    this.activeMaps.length = 0;
    for (const entry of this.maps.values())
      if (collidable(this.scene, entry.layer)) this.activeMaps.push(entry);
  }
  private scanActors(solidOnly: boolean): void {
    for (let i = 0; i < this.sorted.length; i++) {
      const first = this.sorted[i];
      if (!first) continue;
      const f = first.geometry;
      const limit = (this.vertical ? f.maxY : f.maxX) + this.tolerance;
      for (let j = i + 1; j < this.sorted.length; j++) {
        const next = this.sorted[j];
        if (!next) break;
        const g = next.geometry;
        if ((this.vertical ? g.minY : g.minX) > limit) break;
        this.candidates++;
        if (
          this.vertical
            ? f.maxX + this.tolerance < g.minX ||
              g.maxX + this.tolerance < f.minX
            : f.maxY + this.tolerance < g.minY ||
              g.maxY + this.tolerance < f.minY
        )
          continue;
        if (!allowsPair(first.collider, next.collider)) continue;
        const solid =
          pairResponse(first.collider, next.collider) ===
          CollisionResponse.Solid;
        if (solidOnly && !solid) continue;
        // Keep the old narrow-phase orientation even for coincident shapes
        // and tied axes. Delivery and correction are sorted by discovery ID.
        const reverse = this.vertical && byX(first, next) > 0;
        const a = reverse ? next : first;
        const b = reverse ? first : next;
        this.tests++;
        if (contactManifold(a, b, this.manifold, this.tolerance)) {
          const pair = this.contacts.actorPair(a, b, this.manifold);
          if (solidOnly) this.solving.push(pair);
          else if (
            solid &&
            this.manifold.depth > this.tolerance &&
            (this.inverseMass(a) > 0 || this.inverseMass(b) > 0)
          )
            this.unresolved++;
        }
      }
    }
  }
  private scanTiles(solidOnly: boolean): void {
    for (const a of this.sorted)
      for (const owner of this.activeMaps) {
        const map = owner.map;
        if (!tileRange(map, a.geometry, this.tolerance, this.range)) continue;
        if (owner.index) {
          owner.index.query(
            this.range,
            (region) => {
              this.regionTests++;
              if (
                (solidOnly &&
                  pairResponse(a.collider, region.policy) !==
                    CollisionResponse.Solid) ||
                !allowsPair(a.collider, region.policy)
              )
                return false;
              this.regionNarrowTests++;
              tileRegionGeometry(map, region, this.scratchTile.geometry);
              return contactManifold(
                a,
                this.scratchTile,
                this.manifold,
                this.tolerance,
              );
            },
            this.tileCells,
          );
          for (const index of this.tileCells)
            this.scanTile(
              a,
              owner,
              index % map.width,
              Math.floor(index / map.width),
              solidOnly,
            );
        } else {
          for (let y = this.range.y0; y <= this.range.y1; y++)
            for (let x = this.range.x0; x <= this.range.x1; x++)
              this.scanTile(a, owner, x, y, solidOnly);
        }
      }
  }
  private scanTile(
    a: Entry,
    owner: MapEntry,
    x: number,
    y: number,
    solidOnly: boolean,
  ): void {
    this.tileCandidates++;
    const policy = owner.map.getCollision(x, y);
    const solid =
      policy && pairResponse(a.collider, policy) === CollisionResponse.Solid;
    if (!policy || (solidOnly && !solid) || !allowsPair(a.collider, policy)) {
      this.policyRejected++;
      return;
    }
    this.tileTests++;
    tileGeometry(owner.map, x, y, this.scratchTile.geometry);
    if (!contactManifold(a, this.scratchTile, this.manifold, this.tolerance))
      return;
    const pair = this.contacts.tilePair(this.manifold, a, owner, x, y, policy);
    if (solidOnly) this.solving.push(pair);
    else if (
      solid &&
      this.manifold.depth > this.tolerance &&
      this.inverseMass(a) > 0
    ) {
      this.unresolved++;
      this.tileUnresolved++;
    }
  }
  private correct(pair: Pair): boolean {
    updateGeometry(pair.a);
    let hit: boolean;
    if (pair.kind === "actor") {
      updateGeometry(pair.b);
      hit = contactManifold(pair.a, pair.b, this.manifold, this.tolerance);
    } else {
      tileGeometry(pair.b.owner.map, pair.b.x, pair.b.y, pair.b.geometry);
      this.tileResponseTests++;
      this.neighborProbes += 4;
      hit = tileResponseManifold(
        pair.a,
        pair.b,
        exposedFaces(pair.b.owner.map, pair.b.x, pair.b.y, pair.b.policy),
        this.manifold,
        this.tolerance,
      );
    }
    if (!hit || this.manifold.depth <= this.tolerance) return false;
    const moved = correctPositions(
      pair.a.transform,
      pair.kind === "actor" ? pair.b.transform : pair.b.geometry,
      this.manifold,
      this.inverseMass(pair.a),
      pair.kind === "actor" ? this.inverseMass(pair.b) : 0,
    );
    if (moved) {
      this.corrections++;
      pair.aContact.resolved = true;
      if (pair.kind === "actor") pair.bContact.resolved = true;
      else this.tileCorrections++;
    }
    return moved;
  }
  step(): void {
    this.assertAlive();
    if (this.stepping)
      throw new EngineError(
        "COLLISION_REENTRANT",
        "Contact delivery cannot recursively step the same world",
      );
    if (this.scene.state !== SceneState.Active)
      throw new EngineError(
        "SCENE_STATE",
        "Contact detection requires an active scene",
      );
    this.stepping = true;
    this.contacts.begin();
    this.regionTests = this.regionNarrowTests = 0;
    this.candidates =
      this.tests =
      this.tileCandidates =
      this.policyRejected =
      this.tileTests =
      this.tileResponseTests =
      this.neighborProbes =
        0;
    this.corrections =
      this.solverPasses =
      this.unresolved =
      this.tileCorrections =
      this.tileUnresolved =
        0;
    try {
      this.reconcile();
      this.capture(); // Validate all Actor geometry before any translation.
      if (
        this.sorted.some(
          (entry) =>
            entry.collider.response === CollisionResponse.Solid &&
            this.inverseMass(entry) > 0,
        )
      ) {
        for (let iteration = 0; iteration < this.iterations; iteration++) {
          this.solving.length = 0;
          this.scanActors(true);
          this.scanTiles(true);
          this.solving.sort(comparePairs);
          let changed = false;
          this.solverPasses++;
          for (const pair of this.solving)
            changed = this.correct(pair) || changed;
          if (!changed) break;
          this.capture();
        }
      }
      // Triggers sample final positions; encountered Solid pairs remain observed for this pass.
      this.scanActors(false);
      this.scanTiles(false);
      this.contacts.deliver();
    } finally {
      this.stepping = false;
      this.sorted.length = this.activeMaps.length = this.solving.length = 0;
    }
  }
  dispose(): void {
    if (this.disposed) return;
    try {
      this.lifetime.dispose();
    } finally {
      this.entries.clear();
      for (const entry of this.maps.values()) entry.index?.dispose();
      this.maps.clear();
      this.contacts.dispose();
      this.sorted.length = this.activeMaps.length = this.solving.length = 0;
      this.tileCells.length = 0;
    }
  }
}
