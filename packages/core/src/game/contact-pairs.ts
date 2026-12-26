import type { EventType } from "../foundation/events";
import type { Scene } from "../scene/scene";
import {
  type Collider,
  CollisionResponse,
  type Contact,
  ContactEnter,
  ContactExit,
  ContactStay,
} from "./collider";
import {
  contactPhase,
  type Mutable,
  observeContact,
} from "./collision-contact";
import { createGeometry, type Manifold } from "./collision-geometry";
import { pairResponse } from "./collision-policy";
import {
  collidable,
  type Entry,
  eligible,
  type MapEntry,
  type TileTarget,
  tileShape,
} from "./collision-targets";
import { tileGeometry } from "./tile-collision-geometry";
import {
  type TileContact,
  TileContactEnter,
  TileContactExit,
  TileContactStay,
} from "./tile-contact";
import type { ResolvedTileCollision } from "./tilemap-collision";

interface PairState {
  seen: number;
  aEntered: boolean;
  bEntered: boolean;
}
interface ActorPair extends PairState {
  readonly kind: "actor";
  readonly a: Entry;
  readonly b: Entry;
  readonly aContact: Mutable<Contact>;
  readonly bContact: Mutable<Contact>;
}
interface TilePair extends PairState {
  readonly kind: "tile";
  readonly a: Entry;
  readonly b: TileTarget;
  readonly aContact: Mutable<TileContact>;
  previous: TileContact | undefined;
}
export type Pair = ActorPair | TilePair;
const actorEvents = {
  enter: ContactEnter,
  stay: ContactStay,
  exit: ContactExit,
};
const tileEvents = {
  enter: TileContactEnter,
  stay: TileContactStay,
  exit: TileContactExit,
};
export function comparePairs(a: Pair, b: Pair): number {
  if (a.kind !== b.kind) return a.kind === "actor" ? -1 : 1;
  if (a.kind === "actor" && b.kind === "actor")
    return a.a.id - b.a.id || a.b.id - b.b.id;
  if (a.kind === "tile" && b.kind === "tile")
    return (
      a.a.id - b.a.id || a.b.owner.id - b.b.owner.id || a.b.index - b.b.index
    );
  return 0;
}

/** Own the last observations and per-recipient enter/stay/exit history across passes. */
export class ContactPairs {
  private readonly pairs = new Map<Entry, Map<Entry | TileTarget, Pair>>();
  private readonly delivery: Pair[] = [];
  private pass = 0;
  private disposed = false;
  contactCount = 0;
  tileCount = 0;
  constructor(private readonly scene: Scene) {}
  begin(): void {
    this.pass++;
  }
  contactsFor(collider: Collider): readonly Contact[] {
    const contacts: Contact[] = [];
    for (const group of this.pairs.values())
      for (const pair of group.values())
        if (
          pair.kind === "actor" &&
          pair.seen === this.pass &&
          this.valid(pair)
        ) {
          if (pair.a.collider === collider) contacts.push({ ...pair.aContact });
          else if (pair.b.collider === collider)
            contacts.push({ ...pair.bContact });
        }
    return contacts;
  }
  tileContactsFor(entry: Entry | undefined): readonly TileContact[] {
    const contacts: TileContact[] = [];
    if (entry)
      for (const pair of this.pairs.get(entry)?.values() ?? [])
        if (pair.kind === "tile" && pair.seen === this.pass && this.valid(pair))
          contacts.push({ ...pair.aContact });
    return contacts;
  }
  private valid(pair: Pair): boolean {
    return (
      eligible(this.scene, pair.a) &&
      (pair.kind === "actor"
        ? eligible(this.scene, pair.b)
        : collidable(this.scene, pair.b.owner.layer))
    );
  }
  private group(a: Entry): Map<Entry | TileTarget, Pair> {
    let group = this.pairs.get(a);
    if (!group) {
      group = new Map();
      this.pairs.set(a, group);
    }
    return group;
  }
  actorPair(a: Entry, b: Entry, manifold: Manifold): ActorPair {
    let sign = 1;
    if (a.id > b.id) {
      const swap = a;
      a = b;
      b = swap;
      sign = -1;
    }
    const group = this.group(a);
    let pair = group.get(b) as ActorPair | undefined;
    if (!pair) {
      pair = {
        kind: "actor",
        a,
        b,
        seen: this.pass,
        aEntered: false,
        bEntered: false,
        aContact: {
          normalX: 0,
          normalY: 0,
          depth: 0,
          response: CollisionResponse.Trigger,
          resolved: false,
          self: a.collider,
          other: b.collider,
          selfActor: a.actor,
          otherActor: b.actor,
        },
        bContact: {
          normalX: 0,
          normalY: 0,
          depth: 0,
          response: CollisionResponse.Trigger,
          resolved: false,
          self: b.collider,
          other: a.collider,
          selfActor: b.actor,
          otherActor: a.actor,
        },
      };
      group.set(b, pair);
      this.contactCount++;
    }
    observeContact(
      pair,
      this.pass,
      manifold,
      pairResponse(a.collider, b.collider),
      sign,
    );
    return pair;
  }
  tilePair(
    manifold: Manifold,
    a: Entry,
    owner: MapEntry,
    x: number,
    y: number,
    policy: ResolvedTileCollision,
  ): TilePair {
    const index = y * owner.map.width + x;
    let target = owner.targets.get(index);
    if (!target) {
      target = {
        owner,
        index,
        x,
        y,
        collider: tileShape,
        geometry: createGeometry(),
        policy,
        users: 0,
      };
      owner.targets.set(index, target);
    }
    target.policy = policy;
    tileGeometry(owner.map, x, y, target.geometry);
    const group = this.group(a);
    let pair = group.get(target) as TilePair | undefined;
    const response = pairResponse(a.collider, policy);
    if (!pair) {
      pair = {
        kind: "tile",
        a,
        b: target,
        seen: this.pass,
        aEntered: false,
        bEntered: false,
        previous: undefined,
        aContact: {
          normalX: 0,
          normalY: 0,
          depth: 0,
          response,
          resolved: false,
          self: a.collider,
          selfActor: a.actor,
          map: owner.map,
          tileX: x,
          tileY: y,
          tileId: owner.map.get(x, y),
          policy,
        },
      };
      group.set(target, pair);
      target.users++;
      this.tileCount++;
    }
    if (pair.seen !== this.pass && pair.aContact.response !== response) {
      if (pair.aEntered) pair.previous = { ...pair.aContact };
      pair.aEntered = false;
    }
    observeContact(pair, this.pass, manifold, response);
    pair.aContact.tileId = owner.map.get(x, y);
    pair.aContact.policy = policy;
    return pair;
  }
  private remove(pair: Pair): void {
    const group = this.pairs.get(pair.a);
    if (group?.delete(pair.b)) {
      if (pair.kind === "actor") this.contactCount--;
      else {
        this.tileCount--;
        if (--pair.b.users === 0) pair.b.owner.targets.delete(pair.b.index);
      }
    }
    if (!group?.size) this.pairs.delete(pair.a);
  }
  private notify<T>(
    collider: Collider,
    type: EventType<T>,
    contact: T,
    errors: unknown[],
  ): void {
    try {
      collider.notify(type, contact);
    } catch (error) {
      errors.push(error);
    }
  }
  deliver(): void {
    const errors: unknown[] = [];
    try {
      this.dispatch(errors);
    } finally {
      this.delivery.length = 0;
    }
    if (errors.length)
      throw new AggregateError(errors, "Contact handlers failed");
  }
  private dispatch(errors: unknown[]): void {
    this.delivery.length = 0;
    for (const group of this.pairs.values())
      for (const pair of group.values()) this.delivery.push(pair);
    this.delivery.sort(comparePairs);
    for (const pair of this.delivery) {
      if (this.disposed) break;
      if (pair.kind === "tile" && pair.previous) {
        const previous = pair.previous;
        pair.previous = undefined;
        if (!pair.a.collider.disposed)
          this.notify(pair.a.collider, TileContactExit, previous, errors);
        if (this.disposed) break;
      }
      const active = pair.seen === this.pass && this.valid(pair);
      const phase = contactPhase(pair.aEntered, active);
      if (!active) {
        this.remove(pair);
        if (pair.aEntered && !pair.a.collider.disposed) {
          if (pair.kind === "actor")
            this.notify(
              pair.a.collider,
              actorEvents[phase],
              pair.aContact,
              errors,
            );
          else
            this.notify(
              pair.a.collider,
              tileEvents[phase],
              pair.aContact,
              errors,
            );
        }
        if (
          !this.disposed &&
          pair.kind === "actor" &&
          pair.bEntered &&
          !pair.b.collider.disposed
        )
          this.notify(pair.b.collider, ContactExit, pair.bContact, errors);
        continue;
      }
      pair.aEntered = true;
      if (pair.kind === "actor")
        this.notify(pair.a.collider, actorEvents[phase], pair.aContact, errors);
      else
        this.notify(pair.a.collider, tileEvents[phase], pair.aContact, errors);
      if (this.disposed || !this.valid(pair)) continue;
      if (pair.kind === "actor") {
        const bPhase = contactPhase(pair.bEntered, true);
        pair.bEntered = true;
        this.notify(
          pair.b.collider,
          actorEvents[bPhase],
          pair.bContact,
          errors,
        );
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    this.pairs.clear();
    this.delivery.length = 0;
    this.contactCount = this.tileCount = 0;
  }
}
