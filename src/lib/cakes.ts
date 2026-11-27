import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { canTransition, checkPickupDate, earliestDate, quoteCents, requiredLeadDays, validInscription, type OrderStatus } from "@/lib/rules";

export class CakeError extends Error {
  constructor(
    public code: "INVALID" | "NOT_FOUND" | "BAD_INSCRIPTION" | "BAD_DATE" | "PAST" | "TOO_SOON" | "TOO_FAR" | "CLOSED" | "BLACKOUT" | "FULL" | "BAD_TRANSITION",
    public detail?: string,
  ) {
    super(code);
  }
}

const dayDate = (d: string) => new Date(`${d}T00:00:00.000Z`);
const todayStr = () => new Date().toISOString().slice(0, 10);

export async function getSettings() {
  return (await db.setting.findUnique({ where: { id: 1 } })) ?? { id: 1, dailyCapacity: 3, closedWeekdays: "0,1", maxAdvanceDays: 120 };
}

/** Server-side quote and lead time for a configuration. Used by the live preview and again when the order is placed. */
export async function quoteCake(sizeId: string, flavorId: string, fillingId: string, decorationIds: string[]) {
  const unique = [...new Set(decorationIds)];
  const [size, flavor, filling, decorations] = await Promise.all([
    db.cakeSize.findUnique({ where: { id: sizeId } }),
    db.flavor.findUnique({ where: { id: flavorId } }),
    db.filling.findUnique({ where: { id: fillingId } }),
    db.decoration.findMany({ where: { id: { in: unique }, active: true } }),
  ]);
  if (!size?.active || !flavor?.active || !filling?.active || decorations.length !== unique.length) throw new CakeError("NOT_FOUND");
  return {
    size, flavor, filling, decorations,
    priceCents: quoteCents({ basePriceCents: size.basePriceCents, flavorDeltaCents: flavor.priceDeltaCents, fillingDeltaCents: filling.priceDeltaCents, decorationPricesCents: decorations.map((d) => d.priceCents) }),
    leadDays: requiredLeadDays(size.leadDays, decorations.map((d) => d.extraLeadDays)),
    allergens: [...new Set([...flavor.allergens, ...filling.allergens])],
  };
}

async function rulesFor(leadDays: number) {
  const s = await getSettings();
  const blackouts = (await db.blackout.findMany({ select: { date: true } })).map((b) => b.date.toISOString().slice(0, 10));
  return { settings: s, rules: { leadDays, closedWeekdays: s.closedWeekdays, blackouts, maxAdvanceDays: s.maxAdvanceDays } };
}

/** First collection date for a lead time (ignores daily capacity, which is shown per date). */
export async function earliestFor(leadDays: number, today = todayStr()) {
  const { rules } = await rulesFor(leadDays);
  return earliestDate(rules, today);
}

/** Is the collection date valid for this lead time, and does the day still have production capacity? */
export async function dateStatus(date: string, leadDays: number, today = todayStr()) {
  const { settings, rules } = await rulesFor(leadDays);
  const check = checkPickupDate(date, rules, today);
  if (check !== "OK") return { check, remaining: 0, capacity: settings.dailyCapacity };
  const used = await db.cakeOrder.count({ where: { pickupDate: dayDate(date), status: { not: "CANCELLED" } } });
  const remaining = Math.max(0, settings.dailyCapacity - used);
  return { check: remaining === 0 ? ("FULL" as const) : ("OK" as const), remaining, capacity: settings.dailyCapacity };
}

export const orderInput = z.object({
  sizeId: z.string().min(1),
  flavorId: z.string().min(1),
  fillingId: z.string().min(1),
  decorationIds: z.array(z.string()).max(10).default([]),
  inscription: z.string().trim().max(40).optional(),
  dietaryNote: z.string().trim().max(200).optional(),
  requestNote: z.string().trim().max(600).optional(),
  pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  customerName: z.string().trim().min(2).max(80),
  customerEmail: z.string().trim().email().max(120),
  customerPhone: z.string().trim().max(30).optional(),
  locale: z.enum(["en", "nl", "fr"]).default("en"),
});

export async function createOrder(raw: unknown, today = todayStr()) {
  const parsed = orderInput.safeParse(raw);
  if (!parsed.success) throw new CakeError("INVALID");
  const input = parsed.data;
  if (input.inscription && !validInscription(input.inscription)) throw new CakeError("BAD_INSCRIPTION");
  const q = await quoteCake(input.sizeId, input.flavorId, input.fillingId, input.decorationIds);
  const { settings, rules } = await rulesFor(q.leadDays);
  const check = checkPickupDate(input.pickupDate, rules, today);
  if (check !== "OK") throw new CakeError(check, String(q.leadDays));
  const token = randomBytes(18).toString("base64url");

  return db.$transaction(async (tx) => {
    // Serialize orders for the same collection day so daily capacity can never be exceeded.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"cakestudio:" + input.pickupDate}))`;
    const used = await tx.cakeOrder.count({ where: { pickupDate: dayDate(input.pickupDate), status: { not: "CANCELLED" } } });
    if (used >= settings.dailyCapacity) throw new CakeError("FULL");
    const order = await tx.cakeOrder.create({
      data: {
        token, customerName: input.customerName, customerEmail: input.customerEmail.toLowerCase(), customerPhone: input.customerPhone || null,
        sizeId: q.size.id, flavorId: q.flavor.id, fillingId: q.filling.id, inscription: input.inscription || null, dietaryNote: input.dietaryNote || null, requestNote: input.requestNote || null,
        pickupDate: dayDate(input.pickupDate), priceCents: q.priceCents, locale: input.locale,
        decorations: { create: q.decorations.map((d) => ({ decorationId: d.id, priceCents: d.priceCents })) },
      },
    });
    await tx.activityLog.create({ data: { actor: "customer", action: "order.inquiry", entity: "CakeOrder", entityId: order.id, detail: `#${order.orderNo} ${input.pickupDate} ${q.size.slug}` } });
    return order;
  });
}

export async function changeOrderStatus(orderId: string, to: OrderStatus, actor: string) {
  return db.$transaction(async (tx) => {
    const o = await tx.cakeOrder.findUnique({ where: { id: orderId } });
    if (!o) throw new CakeError("NOT_FOUND");
    if (!canTransition(o.status as OrderStatus, to)) throw new CakeError("BAD_TRANSITION");
    const updated = await tx.cakeOrder.update({ where: { id: orderId }, data: { status: to } });
    await tx.activityLog.create({ data: { actor, action: `order.${to.toLowerCase()}`, entity: "CakeOrder", entityId: orderId, detail: `#${o.orderNo} ${o.status} -> ${to}` } });
    return updated;
  });
}

/** Staff may adjust the price while the order is still an inquiry (custom designs can cost more than the standard quote). */
export async function adjustQuote(orderId: string, priceCents: number, actor: string) {
  if (!Number.isInteger(priceCents) || priceCents < 0 || priceCents > 200_000) throw new CakeError("INVALID");
  const o = await db.cakeOrder.findUnique({ where: { id: orderId } });
  if (!o) throw new CakeError("NOT_FOUND");
  if (o.status !== "INQUIRY") throw new CakeError("BAD_TRANSITION");
  await db.cakeOrder.update({ where: { id: orderId }, data: { priceCents } });
  await db.activityLog.create({ data: { actor, action: "order.quote_adjusted", entity: "CakeOrder", entityId: orderId, detail: `#${o.orderNo} ${o.priceCents} -> ${priceCents}` } });
}

export async function cancelOrderByToken(token: string) {
  const o = await db.cakeOrder.findUnique({ where: { token } });
  if (!o) throw new CakeError("NOT_FOUND");
  if (o.status === "CANCELLED") return o;
  return changeOrderStatus(o.id, "CANCELLED", "customer");
}
