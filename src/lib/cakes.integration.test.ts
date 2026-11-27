import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { CakeError, adjustQuote, cancelOrderByToken, changeOrderStatus, createOrder, dateStatus, quoteCake } from "@/lib/cakes";

// Runs against the demo database (seeded). "Today" is injected, far in the future, so the real clock never interferes.
const TODAY = "2031-03-03"; // Monday
const iso = (offset: number) => new Date(new Date(`${TODAY}T00:00:00.000Z`).getTime() + offset * 86_400_000).toISOString().slice(0, 10);
const emailDomain = "@cakestudio-test.example";
const id: Record<string, string> = {};
let settingsBackup: { dailyCapacity: number; closedWeekdays: string; maxAdvanceDays: number };

// 2031-03-08 is a Saturday (open), 2031-03-09 Sunday (closed), 2031-03-10 Monday (closed).
const SAT = "2031-03-08";
const base = (over: Record<string, unknown> = {}) => ({
  sizeId: id.medium, flavorId: id.chocolate, fillingId: id.ganache, decorationIds: [id.drip], pickupDate: SAT, customerName: "Test Customer", customerEmail: `cake${emailDomain}`, locale: "en" as const, ...over,
});
const cleanup = async () => {
  const orders = await db.cakeOrder.findMany({ where: { customerEmail: { endsWith: emailDomain } }, select: { id: true } });
  await db.cakeOrder.deleteMany({ where: { id: { in: orders.map((o) => o.id) } } });
  await db.blackout.deleteMany({ where: { reason: "integration test" } });
};

beforeAll(async () => {
  const bySlug = async (m: "cakeSize" | "flavor" | "filling" | "decoration", slug: string) => (await (db[m] as unknown as { findUniqueOrThrow: (a: unknown) => Promise<{ id: string }> }).findUniqueOrThrow({ where: { slug } })).id;
  id.small = await bySlug("cakeSize", "small");
  id.medium = await bySlug("cakeSize", "medium");
  id.tiered = await bySlug("cakeSize", "tiered");
  id.chocolate = await bySlug("flavor", "chocolate");
  id.ganache = await bySlug("filling", "ganache");
  id.drip = await bySlug("decoration", "drip");
  id.flowers = await bySlug("decoration", "fresh-flowers");
  id.fondant = await bySlug("decoration", "fondant-figure");
  id.painted = await bySlug("decoration", "hand-painted");
  const s = await db.setting.findUniqueOrThrow({ where: { id: 1 } });
  settingsBackup = { dailyCapacity: s.dailyCapacity, closedWeekdays: s.closedWeekdays, maxAdvanceDays: s.maxAdvanceDays };
  await cleanup();
});
afterAll(async () => {
  await cleanup();
  await db.setting.update({ where: { id: 1 }, data: settingsBackup });
  await db.$disconnect();
});

describe("server-side quote", () => {
  it("medium chocolate cake with ganache and a drip: 6200 + 300 + 300 + 800", async () => {
    const q = await quoteCake(id.medium, id.chocolate, id.ganache, [id.drip]);
    expect(q.priceCents).toBe(7600);
    expect(q.leadDays).toBe(3);
  });
  it("lead time is the size lead plus the most complex decoration", async () => {
    expect((await quoteCake(id.small, id.chocolate, id.ganache, [id.drip, id.flowers])).leadDays).toBe(3); // 2 + max(0, 1)
    expect((await quoteCake(id.medium, id.chocolate, id.ganache, [id.flowers, id.painted, id.fondant])).leadDays).toBe(7); // 3 + max(1, 4, 3)
  });
  it("collects the allergens of the chosen flavour and filling", async () => {
    expect((await quoteCake(id.medium, id.chocolate, id.ganache, [])).allergens.sort()).toEqual(["egg", "gluten", "milk"]);
  });
  it("ignores client supplied prices and rejects unknown options", async () => {
    const o = await createOrder(base({ priceCents: 1, pickupDate: SAT }), TODAY);
    expect(o.priceCents).toBe(7600);
    await expect(createOrder(base({ sizeId: "nope" }), TODAY)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(createOrder(base({ decorationIds: ["nope"] }), TODAY)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("lead time and collection dates", () => {
  it("rejects dates inside the lead time and accepts the first valid day", async () => {
    // medium + drip = 3 days: from Monday 2031-03-03 the earliest day is Thursday 2031-03-06
    await expect(createOrder(base({ pickupDate: iso(2) }), TODAY)).rejects.toMatchObject({ code: "TOO_SOON" });
    expect((await dateStatus(iso(3), 3, TODAY)).check).toBe("OK");
  });
  it("a complex decoration extends the lead time", async () => {
    // painted design: 3 + 4 = 7 days -> Saturday the 8th is too soon, the 11th (Tuesday) is the earliest
    await expect(createOrder(base({ decorationIds: [id.painted], pickupDate: SAT }), TODAY)).rejects.toMatchObject({ code: "TOO_SOON" });
    await createOrder(base({ decorationIds: [id.painted], pickupDate: "2031-03-11" }), TODAY);
  });
  it("rejects closed weekdays, past dates and dates too far ahead", async () => {
    await expect(createOrder(base({ pickupDate: "2031-03-09" }), TODAY)).rejects.toMatchObject({ code: "CLOSED" });
    await expect(createOrder(base({ pickupDate: "2031-03-10" }), TODAY)).rejects.toMatchObject({ code: "CLOSED" });
    await expect(createOrder(base({ pickupDate: "2031-03-01" }), TODAY)).rejects.toMatchObject({ code: "PAST" });
    await expect(createOrder(base({ pickupDate: "2032-03-01" }), TODAY)).rejects.toMatchObject({ code: "TOO_FAR" });
  });
  it("rejects blackout dates", async () => {
    await db.blackout.create({ data: { date: new Date("2031-03-14T00:00:00.000Z"), reason: "integration test" } });
    await expect(createOrder(base({ pickupDate: "2031-03-14" }), TODAY)).rejects.toMatchObject({ code: "BLACKOUT" });
  });
  it("validates the inscription text", async () => {
    await expect(createOrder(base({ inscription: "<b>hi</b>" }), TODAY)).rejects.toMatchObject({ code: "BAD_INSCRIPTION" });
    await expect(createOrder(base({ inscription: "x".repeat(41) }), TODAY)).rejects.toMatchObject({ code: "INVALID" });
    await createOrder(base({ inscription: "Happy Birthday Léa!", pickupDate: "2031-03-15" }), TODAY);
  });
});

describe("daily production capacity", () => {
  it("fills a day, rejects the next order, and frees a spot when one is cancelled", async () => {
    await db.setting.update({ where: { id: 1 }, data: { dailyCapacity: 2 } });
    const day = "2031-03-22"; // Saturday
    const first = await createOrder(base({ pickupDate: day, customerName: "Cap A" }), TODAY);
    await createOrder(base({ pickupDate: day, customerName: "Cap B" }), TODAY);
    expect((await dateStatus(day, 3, TODAY)).remaining).toBe(0);
    await expect(createOrder(base({ pickupDate: day, customerName: "Cap C" }), TODAY)).rejects.toMatchObject({ code: "FULL" });
    await cancelOrderByToken(first.token);
    expect((await dateStatus(day, 3, TODAY)).remaining).toBe(1);
    await createOrder(base({ pickupDate: day, customerName: "Cap D" }), TODAY);
  });
  it("never exceeds the capacity under simultaneous orders", async () => {
    await db.setting.update({ where: { id: 1 }, data: { dailyCapacity: 2 } });
    const day = "2031-03-29"; // Saturday
    const results = await Promise.allSettled([1, 2, 3, 4].map((i) => createOrder(base({ pickupDate: day, customerName: `Racer ${i}` }), TODAY)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect((results.filter((r) => r.status === "rejected") as PromiseRejectedResult[]).every((r) => r.reason instanceof CakeError && r.reason.code === "FULL")).toBe(true);
    await db.setting.update({ where: { id: 1 }, data: { dailyCapacity: settingsBackup.dailyCapacity } });
  });
});

describe("production workflow and quote adjustment", () => {
  it("moves through every stage in order and rejects skipping", async () => {
    const o = await createOrder(base({ pickupDate: "2031-04-05", customerName: "Flow" }), TODAY);
    await expect(changeOrderStatus(o.id, "CONFIRMED", "test")).rejects.toMatchObject({ code: "BAD_TRANSITION" });
    for (const s of ["QUOTE_SENT", "CONFIRMED", "IN_PRODUCTION", "READY", "COLLECTED"] as const) expect((await changeOrderStatus(o.id, s, "test")).status).toBe(s);
  });
  it("cannot be cancelled once production has started", async () => {
    const o = await createOrder(base({ pickupDate: "2031-04-12", customerName: "Late" }), TODAY);
    for (const s of ["QUOTE_SENT", "CONFIRMED", "IN_PRODUCTION"] as const) await changeOrderStatus(o.id, s, "test");
    await expect(changeOrderStatus(o.id, "CANCELLED", "test")).rejects.toMatchObject({ code: "BAD_TRANSITION" });
  });
  it("staff can adjust the price only while the order is an inquiry", async () => {
    const o = await createOrder(base({ pickupDate: "2031-04-19", customerName: "Adjust" }), TODAY);
    await adjustQuote(o.id, 9000, "test");
    expect((await db.cakeOrder.findUniqueOrThrow({ where: { id: o.id } })).priceCents).toBe(9000);
    await changeOrderStatus(o.id, "QUOTE_SENT", "test");
    await expect(adjustQuote(o.id, 9500, "test")).rejects.toMatchObject({ code: "BAD_TRANSITION" });
    await expect(adjustQuote(o.id, -5, "test")).rejects.toMatchObject({ code: "INVALID" });
  });
});
