import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }) });

const sizes = [
  { slug: "small", servings: 8, basePriceCents: 3800, leadDays: 2, sortOrder: 1, nameEn: "Small (8 servings)", nameNl: "Klein (8 porties)", nameFr: "Petit (8 parts)" },
  { slug: "medium", servings: 16, basePriceCents: 6200, leadDays: 3, sortOrder: 2, nameEn: "Medium (16 servings)", nameNl: "Middel (16 porties)", nameFr: "Moyen (16 parts)" },
  { slug: "large", servings: 28, basePriceCents: 9500, leadDays: 4, sortOrder: 3, nameEn: "Large (28 servings)", nameNl: "Groot (28 porties)", nameFr: "Grand (28 parts)" },
  { slug: "tiered", servings: 40, basePriceCents: 16000, leadDays: 7, sortOrder: 4, nameEn: "Two tiers (40 servings)", nameNl: "Twee verdiepingen (40 porties)", nameFr: "Deux étages (40 parts)" },
];
// Allergen data below is demo content only; a real bakery must verify it for every recipe.
const flavors = [
  { slug: "vanilla", priceDeltaCents: 0, allergens: ["gluten", "egg", "milk"], dietary: ["vegetarian"], nameEn: "Vanilla sponge", nameNl: "Vanillecake", nameFr: "Génoise vanille" },
  { slug: "chocolate", priceDeltaCents: 300, allergens: ["gluten", "egg", "milk"], dietary: ["vegetarian"], nameEn: "Chocolate", nameNl: "Chocolade", nameFr: "Chocolat" },
  { slug: "red-velvet", priceDeltaCents: 500, allergens: ["gluten", "egg", "milk"], dietary: ["vegetarian"], nameEn: "Red velvet", nameNl: "Red velvet", nameFr: "Red velvet" },
  { slug: "lemon", priceDeltaCents: 300, allergens: ["gluten", "egg", "milk"], dietary: ["vegetarian"], nameEn: "Lemon", nameNl: "Citroen", nameFr: "Citron" },
  { slug: "carrot", priceDeltaCents: 400, allergens: ["gluten", "egg", "milk", "nuts"], dietary: ["vegetarian"], nameEn: "Carrot and walnut", nameNl: "Wortel en walnoot", nameFr: "Carotte et noix" },
];
const fillings = [
  { slug: "buttercream", priceDeltaCents: 0, allergens: ["milk"], nameEn: "Vanilla buttercream", nameNl: "Vanille-botercrème", nameFr: "Crème au beurre vanille" },
  { slug: "ganache", priceDeltaCents: 300, allergens: ["milk"], nameEn: "Dark chocolate ganache", nameNl: "Ganache van pure chocolade", nameFr: "Ganache chocolat noir" },
  { slug: "raspberry", priceDeltaCents: 200, allergens: ["milk"], nameEn: "Raspberry jam and cream", nameNl: "Frambozenjam en room", nameFr: "Confiture de framboise et crème" },
  { slug: "lemon-curd", priceDeltaCents: 200, allergens: ["egg", "milk"], nameEn: "Lemon curd", nameNl: "Lemon curd", nameFr: "Lemon curd" },
];
const decorations = [
  { slug: "drip", priceCents: 800, extraLeadDays: 0, nameEn: "Chocolate drip", nameNl: "Chocoladedrip", nameFr: "Coulis de chocolat" },
  { slug: "gold-leaf", priceCents: 1000, extraLeadDays: 0, nameEn: "Edible gold leaf", nameNl: "Eetbaar bladgoud", nameFr: "Feuille d'or comestible" },
  { slug: "fresh-flowers", priceCents: 1200, extraLeadDays: 1, nameEn: "Fresh edible flowers", nameNl: "Verse eetbare bloemen", nameFr: "Fleurs comestibles fraîches" },
  { slug: "macarons", priceCents: 1500, extraLeadDays: 1, nameEn: "Macaron topping", nameNl: "Macarons als topping", nameFr: "Macarons en décoration" },
  { slug: "fondant-figure", priceCents: 2500, extraLeadDays: 3, nameEn: "Custom fondant figure", nameNl: "Fondantfiguur op maat", nameFr: "Figurine en pâte à sucre sur mesure" },
  { slug: "hand-painted", priceCents: 3500, extraLeadDays: 4, nameEn: "Hand-painted design", nameNl: "Handgeschilderd ontwerp", nameFr: "Décor peint à la main" },
];

const iso = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  await db.activityLog.deleteMany();
  await db.cakeOrderDecoration.deleteMany();
  await db.cakeOrder.deleteMany();
  await db.blackout.deleteMany();
  await db.decoration.deleteMany();
  await db.filling.deleteMany();
  await db.flavor.deleteMany();
  await db.cakeSize.deleteMany();
  await db.setting.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  await db.user.create({ data: { email: "owner@cakestudio.demo", name: "Demo Owner", passwordHash: hash, role: "OWNER" } });
  await db.user.create({ data: { email: "baker@cakestudio.demo", name: "Demo Baker", passwordHash: hash, role: "STAFF" } });
  await db.setting.create({ data: { id: 1, dailyCapacity: 3, closedWeekdays: "0,1", maxAdvanceDays: 120 } });

  const sz: Awaited<ReturnType<typeof db.cakeSize.create>>[] = [];
  const fl: Awaited<ReturnType<typeof db.flavor.create>>[] = [];
  const fi: Awaited<ReturnType<typeof db.filling.create>>[] = [];
  const de: Awaited<ReturnType<typeof db.decoration.create>>[] = [];
  for (const s of sizes) sz.push(await db.cakeSize.create({ data: s }));
  for (const f of flavors) fl.push(await db.flavor.create({ data: f }));
  for (const f of fillings) fi.push(await db.filling.create({ data: f }));
  for (const d of decorations) de.push(await db.decoration.create({ data: d }));

  // Blackout dates: the next 25 December and 1 January after today (demo holidays).
  const now = new Date();
  const y = now.getUTCFullYear();
  for (const d of [`${y}-12-25`, `${y}-12-26`, `${y + 1}-01-01`]) if (d >= iso(now)) await db.blackout.create({ data: { date: new Date(`${d}T00:00:00.000Z`), reason: "Public holiday (demo)" } });

  const names = ["Eva Janssens", "Marc Dubois", "Lotte Peeters", "Yasmine Amrani", "Koen Vermeulen"];
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  let n = 0;
  const create = async (offsetDays: number, status: "COLLECTED" | "CANCELLED" | "INQUIRY" | "QUOTE_SENT" | "CONFIRMED" | "IN_PRODUCTION" | "READY") => {
    let date = new Date(today.getTime() + offsetDays * 86_400_000);
    while ([0, 1].includes(date.getUTCDay())) date = new Date(date.getTime() + 86_400_000); // bakery closed Sunday/Monday
    const size = sz[n % sz.length], flavor = fl[n % fl.length], filling = fi[(n + 1) % fi.length];
    const decs = n % 3 === 0 ? [de[0]] : n % 3 === 1 ? [de[2], de[1]] : [];
    const price = size.basePriceCents + flavor.priceDeltaCents + filling.priceDeltaCents + decs.reduce((s, d) => s + d.priceCents, 0);
    await db.cakeOrder.create({ data: {
      token: randomBytes(18).toString("base64url"), status, customerName: names[n % names.length], customerEmail: `demo.baker${(n % names.length) + 1}@example.com`,
      sizeId: size.id, flavorId: flavor.id, fillingId: filling.id, inscription: n % 2 === 0 ? ["Happy Birthday!", "Congratulations", "Welcome home"][n % 3] : null,
      pickupDate: date, priceCents: price, decorations: { create: decs.map((d) => ({ decorationId: d.id, priceCents: d.priceCents })) },
    } });
    n++;
  };
  for (let back = 3; back <= 24; back += 3) await create(-back, back % 9 === 0 ? "CANCELLED" : "COLLECTED");
  await create(1, "IN_PRODUCTION");
  await create(2, "READY");
  await create(3, "CONFIRMED");
  await create(4, "CONFIRMED");
  await create(6, "QUOTE_SENT");
  await create(9, "INQUIRY");
  await create(12, "INQUIRY");
  console.log(`Seeded: ${sizes.length} sizes, ${flavors.length} flavours, ${fillings.length} fillings, ${decorations.length} decorations, ${n} demo orders. Logins: owner@cakestudio.demo / baker@cakestudio.demo, password demo1234`);
}

main().finally(() => db.$disconnect());
