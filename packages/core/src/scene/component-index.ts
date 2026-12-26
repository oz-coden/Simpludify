import type { Actor } from "./actor";
import type { ComponentType } from "./component";

interface Group {
  readonly type: ComponentType;
  revision: number;
  actors: readonly Actor[] | undefined;
}

/** Track only the component types requested by a Scene's consumers. A revision
 * check never materializes an Actor list. All groups share one change sequence
 * so the maximum for a fixed set advances on every relevant mutation. */
export class ComponentIndex {
  private readonly groups = new Map<symbol, Group>();
  private sequence = 0;

  private group(type: ComponentType): Group {
    let group = this.groups.get(type.id);
    if (!group) {
      group = { type, revision: 0, actors: undefined };
      this.groups.set(type.id, group);
    }
    return group;
  }

  revision(types: readonly ComponentType[]): number {
    let latest = 0;
    for (const type of types)
      latest = Math.max(latest, this.group(type).revision);
    return latest;
  }

  candidates(
    type: ComponentType,
    members: ReadonlyMap<string, Actor>,
  ): readonly Actor[] {
    const group = this.group(type);
    if (group.actors) return group.actors;
    const actors: Actor[] = [];
    for (const actor of members.values())
      if (actor.get(type)) actors.push(actor);
    group.actors = actors;
    return actors;
  }

  invalidate(type: ComponentType): void {
    const group = this.groups.get(type.id);
    if (group) {
      group.revision = ++this.sequence;
      group.actors = undefined;
    }
  }

  membershipChanged(actor: Actor): void {
    for (const { type } of this.groups.values())
      if (actor.get(type)) this.invalidate(type);
  }

  clear(): void {
    this.groups.clear();
  }
}
