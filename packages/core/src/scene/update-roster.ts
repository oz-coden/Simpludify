import type { Actor } from "./actor";
import { ComponentPhase, type UpdateContext } from "./component";

const phases = Object.values(ComponentPhase);
const input = ComponentPhase.Input,
  update = ComponentPhase.Update,
  integrate = ComponentPhase.Integrate,
  late = ComponentPhase.LateUpdate;

/** Membership is fixed until the next step. Actors own the captured components
 * and recheck membership, disposal and enabled state before invoking them. */
export class UpdateRoster {
  private readonly participants: Actor[] = [];
  private readonly phases: Record<ComponentPhase, Actor[]> = {
    [input]: [],
    [update]: [],
    [integrate]: [],
    [late]: [],
  };
  constructor(members: Iterable<Actor>) {
    for (const actor of members) {
      if (!actor.hasUpdates) continue;
      this.participants.push(actor);
      for (const phase of phases)
        if (actor.hasUpdatesIn(phase)) this.phases[phase].push(actor);
    }
  }

  capture(): void {
    for (const actor of this.participants) actor.beginStep();
  }

  run(context: UpdateContext): void {
    for (const actor of this.phases[input]) actor.updatePhase(input, context);
    for (const actor of this.phases[update]) actor.updatePhase(update, context);
    for (const actor of this.phases[integrate])
      actor.updatePhase(integrate, context);
    for (const actor of this.phases[late]) actor.updatePhase(late, context);
  }
}
