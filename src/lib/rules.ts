// Pure bakery rules (no database access) so they are easy to test.

export type OrderStatus = "INQUIRY" | "QUOTE_SENT" | "CONFIRMED" | "IN_PRODUCTION" | "READY" | "COLLECTED" | "CANCELLED";

/** Quote = size base price + flavour + filling + decorations. All amounts are integer cents. */
export function quoteCents(input: { basePriceCents: number; flavorDeltaCents: number; fillingDeltaCents: number; decorationPricesCents: number[] }): number {
  return input.basePriceCents + input.flavorDeltaCents + input.fillingDeltaCents + input.decorationPricesCents.reduce((a, b) => a + b, 0);
}

/** The lead time is the size's own lead time plus the extra time of the most complex decoration (not the sum). */
export function requiredLeadDays(sizeLeadDays: number, decorationExtraDays: number[]): number {
  return sizeLeadDays + Math.max(0, ...decorationExtraDays);
}

const addDays = (d: string, n: number) => new Date(new Date(`${d}T00:00:00.000Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

export type DateCheck = "OK" | "BAD_DATE" | "PAST" | "TOO_SOON" | "CLOSED" | "BLACKOUT" | "TOO_FAR";

/** Validates a collection date. `today` is YYYY-MM-DD, `blackouts` is a list of YYYY-MM-DD. */
export function checkPickupDate(
  date: string,
  rules: { leadDays: number; closedWeekdays: string; blackouts: string[]; maxAdvanceDays: number },
  today: string,
): DateCheck {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "BAD_DATE";
  if (date < today) return "PAST";
  if (date < addDays(today, rules.leadDays)) return "TOO_SOON";
  if (date > addDays(today, rules.maxAdvanceDays)) return "TOO_FAR";
  const wd = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  if (rules.closedWeekdays.split(",").filter(Boolean).map(Number).includes(wd)) return "CLOSED";
  if (rules.blackouts.includes(date)) return "BLACKOUT";
  return "OK";
}

/** First collection date that passes every rule except daily capacity, searching up to `maxAdvanceDays`. */
export function earliestDate(rules: { leadDays: number; closedWeekdays: string; blackouts: string[]; maxAdvanceDays: number }, today: string): string | null {
  for (let i = rules.leadDays; i <= rules.maxAdvanceDays; i++) {
    const d = addDays(today, i);
    if (checkPickupDate(d, rules, today) === "OK") return d;
  }
  return null;
}

export const INSCRIPTION_MAX = 40;
/** Inscription text on the cake: letters, digits, spaces and basic punctuation only. */
export function validInscription(s: string): boolean {
  return s.length <= INSCRIPTION_MAX && /^[\p{L}\p{N} .,!?'’&:;()-]*$/u.test(s);
}

export const STATUS_FLOW = ["INQUIRY", "QUOTE_SENT", "CONFIRMED", "IN_PRODUCTION", "READY", "COLLECTED"] as const;

export function nextStatus(s: OrderStatus): OrderStatus | null {
  if (s === "CANCELLED" || s === "COLLECTED") return null;
  return STATUS_FLOW[STATUS_FLOW.indexOf(s) + 1];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (to === "CANCELLED") return from === "INQUIRY" || from === "QUOTE_SENT" || from === "CONFIRMED"; // not once production has started
  return nextStatus(from) === to;
}

/** Statuses that occupy one of the day's production slots. */
export const usesCapacity = (s: OrderStatus) => s !== "CANCELLED";
