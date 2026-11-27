"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CakeError, adjustQuote, changeOrderStatus } from "@/lib/cakes";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import type { OrderStatus } from "@/lib/rules";

// Every mutation re-checks the session on the server. Hiding buttons in the UI is not authorization.

async function log(actor: string, action: string, entity: string, entityId?: string, detail?: string) {
  await db.activityLog.create({ data: { actor, action, entity, entityId, detail } });
}

export async function moveOrder(lang: string, orderId: string, to: OrderStatus) {
  const user = await requireUser(lang); // owner and bakers run the production board
  try {
    await changeOrderStatus(orderId, to, user.email);
  } catch (e) {
    if (!(e instanceof CakeError)) throw e; // stale page: ignore invalid transitions
  }
  revalidatePath(`/${lang}/admin`, "layout");
}

export async function setQuote(lang: string, orderId: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const eur = Number(formData.get("price"));
  if (!Number.isFinite(eur)) return;
  try {
    await adjustQuote(orderId, Math.round(eur * 100), user.email);
  } catch (e) {
    if (!(e instanceof CakeError)) throw e;
  }
  revalidatePath(`/${lang}/admin`, "layout");
}

export async function saveStaffNote(lang: string, orderId: string, formData: FormData) {
  const user = await requireUser(lang);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  await db.cakeOrder.update({ where: { id: orderId }, data: { staffNote: note || null } });
  await log(user.email, "order.note", "CakeOrder", orderId);
  revalidatePath(`/${lang}/admin`, "layout");
}

const num = (max: number) => z.coerce.number().min(0).max(max);
const optionSchema = z.object({ kind: z.enum(["size", "flavor", "filling", "decoration"]), id: z.string(), price: num(1000), lead: z.coerce.number().int().min(0).max(60).optional() });

/** One handler for sizes, flavours, fillings and decorations: price (or extra price), lead time where it applies, and active flag. */
export async function saveOption(lang: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const lead = String(formData.get("lead") ?? "").trim();
  const p = optionSchema.safeParse({ kind: formData.get("kind"), id: formData.get("id"), price: formData.get("price"), lead: lead === "" ? undefined : lead });
  if (!p.success) return;
  const cents = Math.round(p.data.price * 100);
  const active = formData.get("active") === "on";
  if (p.data.kind === "size") await db.cakeSize.update({ where: { id: p.data.id }, data: { basePriceCents: cents, ...(p.data.lead != null ? { leadDays: p.data.lead } : {}), active } });
  if (p.data.kind === "flavor") await db.flavor.update({ where: { id: p.data.id }, data: { priceDeltaCents: cents, active } });
  if (p.data.kind === "filling") await db.filling.update({ where: { id: p.data.id }, data: { priceDeltaCents: cents, active } });
  if (p.data.kind === "decoration") await db.decoration.update({ where: { id: p.data.id }, data: { priceCents: cents, ...(p.data.lead != null ? { extraLeadDays: p.data.lead } : {}), active } });
  await log(user.email, `option.${p.data.kind}.updated`, "Option", p.data.id);
  revalidatePath(`/${lang}`, "layout");
}

const settingsSchema = z.object({ dailyCapacity: z.coerce.number().int().min(1).max(50), maxAdvanceDays: z.coerce.number().int().min(7).max(365) });

export async function saveSettings(lang: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const p = settingsSchema.safeParse({ dailyCapacity: formData.get("dailyCapacity"), maxAdvanceDays: formData.get("maxAdvanceDays") });
  if (!p.success) return;
  const closed = [0, 1, 2, 3, 4, 5, 6].filter((d) => formData.get(`closed${d}`) === "on").join(",");
  await db.setting.upsert({ where: { id: 1 }, update: { ...p.data, closedWeekdays: closed }, create: { id: 1, ...p.data, closedWeekdays: closed } });
  await log(user.email, "settings.updated", "Setting", "1");
  revalidatePath(`/${lang}`, "layout");
}

export async function addBlackout(lang: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const date = String(formData.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  await db.blackout.upsert({ where: { date: new Date(`${date}T00:00:00.000Z`) }, update: { reason: String(formData.get("reason") ?? "").slice(0, 120) || null }, create: { date: new Date(`${date}T00:00:00.000Z`), reason: String(formData.get("reason") ?? "").slice(0, 120) || null } });
  await log(user.email, "blackout.added", "Blackout", date);
  revalidatePath(`/${lang}`, "layout");
}

export async function removeBlackout(lang: string, id: string) {
  const user = await requireUser(lang, ["OWNER"]);
  await db.blackout.delete({ where: { id } });
  await log(user.email, "blackout.removed", "Blackout", id);
  revalidatePath(`/${lang}`, "layout");
}
