import type { Actor } from "./actor";
import type { ComponentType } from "./component";

const empty: readonly Actor[] = Object.freeze([]);

/** A late attachment must keep the Actor's original place. Captured arrays
 * never change in flight, including during component callbacks. */
export class OrderedActors {
  private readonly members = new Set<Actor>();
  private snapshot: readonly Actor[] | undefined;
  get size(): number {
    return this.members.size;
  }
  set(actor: Actor, present: boolean): void {
    if (present === this.members.has(actor)) return;
    if (present) this.members.add(actor);
    else this.members.delete(actor);
    this.snapshot = undefined;
  }
  read(): readonly Actor[] {
    this.snapshot ??= [...this.members].sort(
      (a, b) => a.sceneOrder - b.sceneOrder,
    );
    return this.snapshot;
  }
}

/** Index actual membership at the mutation boundary. Only watched types need
 * a change sequence after the last member leaves. No query scans Scene. */
export class ComponentIndex {
  private readonly groups = new Map<symbol, OrderedActors>();
  private readonly watched = new Map<symbol, number>();
  private sequence = 0;

  revision(types: readonly ComponentType[]): number {
    let latest = 0;
    for (const { id } of types) {
      const version = this.watched.get(id);
      if (version === undefined) this.watched.set(id, 0);
      else latest = Math.max(latest, version);
    }
    return latest;
  }

  candidates(type: ComponentType): readonly Actor[] {
    return this.groups.get(type.id)?.read() ?? empty;
  }

  set(actor: Actor, id: symbol, present: boolean): void {
    let group = this.groups.get(id);
    if (!group) {
      if (!present) return;
      group = new OrderedActors();
      this.groups.set(id, group);
    }
    group.set(actor, present);
    if (!group.size) this.groups.delete(id);
    if (this.watched.has(id)) this.watched.set(id, ++this.sequence);
  }

  clear(): void {
    this.groups.clear();
    this.watched.clear();
  }
}
