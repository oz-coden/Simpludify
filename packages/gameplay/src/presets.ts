import type { BoundedValue } from "./bounded-value";
import type { Cooldown } from "./cooldown";

/** Charge only when affordable and ready. Both objects stay owned by the caller. */
export function tryConsumeWithCooldown(
  value: BoundedValue,
  amount: number,
  cooldown: Cooldown,
): boolean {
  if (!value.canConsume(amount) || !cooldown.tryStart()) return false;
  value.decrease(amount);
  return true;
}
