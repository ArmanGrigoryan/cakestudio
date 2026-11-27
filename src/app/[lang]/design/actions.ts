"use server";

import { CakeError, cancelOrderByToken, createOrder, dateStatus, earliestFor, quoteCake } from "@/lib/cakes";

/** Server-calculated quote, lead time, allergens and earliest collection date for the live preview. */
export async function previewCake(sizeId: string, flavorId: string, fillingId: string, decorationIds: string[]) {
  try {
    const q = await quoteCake(sizeId, flavorId, fillingId, decorationIds);
    return { ok: true as const, priceCents: q.priceCents, leadDays: q.leadDays, allergens: q.allergens, earliest: await earliestFor(q.leadDays) };
  } catch {
    return { ok: false as const };
  }
}

export async function checkDate(date: string, leadDays: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(leadDays)) return { check: "BAD_DATE" as const, remaining: 0, capacity: 0 };
  return dateStatus(date, leadDays);
}

export type SubmitError = "name" | "email" | "inscription" | "soon" | "closed" | "blackout" | "full" | "past" | "far" | "date" | "generic";
export type SubmitResult = { ok: true; token: string } | { ok: false; error: SubmitError };

export async function submitOrder(input: {
  sizeId: string; flavorId: string; fillingId: string; decorationIds: string[]; inscription?: string; dietaryNote?: string; requestNote?: string;
  pickupDate: string; customerName: string; customerEmail: string; customerPhone?: string; locale: "en" | "nl" | "fr";
}): Promise<SubmitResult> {
  try {
    const o = await createOrder(input);
    return { ok: true, token: o.token };
  } catch (e) {
    if (e instanceof CakeError) {
      const map: Record<string, SubmitError> = { BAD_INSCRIPTION: "inscription", TOO_SOON: "soon", CLOSED: "closed", BLACKOUT: "blackout", FULL: "full", PAST: "past", TOO_FAR: "far", BAD_DATE: "date" };
      if (map[e.code]) return { ok: false, error: map[e.code] };
      if (e.code === "INVALID") {
        if (String(input.customerName ?? "").trim().length < 2) return { ok: false, error: "name" };
        if (!/^\S+@\S+\.\S+$/.test(String(input.customerEmail ?? "").trim())) return { ok: false, error: "email" };
        if ((input.inscription ?? "").length > 40) return { ok: false, error: "inscription" };
      }
    }
    console.error("submitOrder failed", e);
    return { ok: false, error: "generic" };
  }
}

export async function cancelRequest(token: string) {
  try {
    await cancelOrderByToken(token);
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
}
