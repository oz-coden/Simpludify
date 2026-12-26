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
  /** Pure predicate on the isolated draft subsequently passed to apply. */
  allow: (actor: string, command: Command, state: Readonly<State>) => boolean;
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
      if (revision !== this.revision)
        return { ...this.snapshot(), accepted: false, reason: "stale" };
      const draft = this.rules.copy(this.state);
      if (!this.rules.allow(actor, command, draft))
        return { ...this.snapshot(), accepted: false, reason: "forbidden" };
      const result = this.rules.apply(actor, command, draft);
      // Commit a private copy even when a rule returned a command-owned value.
      this.state = this.rules.copy(result);
      return { revision: ++this.revision, state: result, accepted: true };
    } finally {
      this.busy = false;
    }
  }
}
