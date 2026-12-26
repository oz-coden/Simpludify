export interface SessionSnapshot<State> {
  readonly revision: number;
  readonly state: State;
}
export type SessionResult<State> =
  | { accepted: false; reason: "unknown" }
  | (SessionSnapshot<State> &
      (
        | { accepted: true }
        | { accepted: false; reason: "stale" | "forbidden" }
      ));
export interface SessionRules<State, Command> {
  copy: (state: State) => State;
  allow: (actor: string, command: Command, state: State) => boolean;
  apply: (actor: string, command: Command, state: State) => State;
}
/** The authority supplies the authenticated actor separately from the wire command. */
export class CommandSession<State, Command> {
  private readonly members = new Set<string>();
  private revision = 0;
  private state: State;
  private busy = false;
  constructor(
    initial: State,
    private readonly rules: SessionRules<State, Command>,
  ) {
    this.state = rules.copy(initial);
  }
  private guard() {
    if (this.busy) throw new Error("Reentrant session change");
    if (this.revision >= Number.MAX_SAFE_INTEGER)
      throw new RangeError("Session revision exhausted");
  }
  join(actor: string): void {
    this.guard();
    if (!actor || this.members.has(actor))
      throw new Error("Invalid or duplicate participant");
    this.members.add(actor);
    this.revision++;
  }
  leave(actor: string): void {
    this.guard();
    if (this.members.delete(actor)) this.revision++;
  }
  has(actor: string) {
    return this.members.has(actor);
  }
  snapshot(): SessionSnapshot<State> {
    return { revision: this.revision, state: this.rules.copy(this.state) };
  }
  dispatch(
    actor: string,
    revision: number,
    command: Command,
  ): SessionResult<State> {
    this.guard();
    this.busy = true;
    try {
      if (!this.members.has(actor))
        return { accepted: false, reason: "unknown" };
      const current = this.snapshot();
      if (revision !== this.revision)
        return { ...current, accepted: false, reason: "stale" };
      if (!this.rules.allow(actor, command, this.rules.copy(this.state)))
        return { ...current, accepted: false, reason: "forbidden" };
      const next = this.rules.copy(
        this.rules.apply(actor, command, current.state),
      );
      const result = this.rules.copy(next);
      this.state = next;
      return { revision: ++this.revision, state: result, accepted: true };
    } finally {
      this.busy = false;
    }
  }
}
