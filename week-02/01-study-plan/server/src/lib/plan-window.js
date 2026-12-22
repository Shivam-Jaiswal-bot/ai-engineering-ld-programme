import { ValidationError } from "../errors.js";

export const MAX_PLAN_DAYS = 30;
const DAY_MS = 86_400_000;

/** Milliseconds at 00:00 UTC of the given instant's UTC calendar day. */
export function utcDayStart(value) {
  const d = new Date(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Inclusive UTC calendar days from today to the deadline: deadline today = 1,
 * four days after today = 5. Time of day is ignored on both sides.
 */
export function inclusiveDays(deadline, now = new Date()) {
  return Math.round((utcDayStart(deadline) - utcDayStart(now)) / DAY_MS) + 1;
}

/**
 * Deterministic business rules, enforced in JavaScript BEFORE any model call.
 * A prompt can ask the model to respect a budget; only code can guarantee
 * that an invalid window never reaches it.
 */
export function planWindow(goal, now = new Date()) {
  const days = inclusiveDays(goal.deadline, now);
  if (!Number.isFinite(days)) throw new ValidationError("Study goal deadline is invalid");
  if (days < 1) throw new ValidationError("Study goal deadline has already passed");
  if (days > MAX_PLAN_DAYS) {
    throw new ValidationError(`AI plans support up to ${MAX_PLAN_DAYS} days; this goal needs ${days}`);
  }
  const availableHours = Math.round(days * goal.hoursPerDay * 100) / 100;
  return { days, availableHours };
}
