import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { DesignForm } from "./DesignForm";
import { db } from "@/lib/db";
import { alternates, formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/design">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.designTitle,
    description: d.meta.designDesc,
    alternates: alternates(lang, "/design"),
    openGraph: { title: d.meta.designTitle, description: d.meta.designDesc, url: `/${lang}/design`, locale: lang },
  };
}

const ALLERGEN_LABELS: Record<string, Record<"en" | "nl" | "fr", string>> = {
  gluten: { en: "gluten", nl: "gluten", fr: "gluten" }, egg: { en: "egg", nl: "ei", fr: "œuf" }, milk: { en: "milk", nl: "melk", fr: "lait" }, nuts: { en: "nuts", nl: "noten", fr: "fruits à coque" },
};

export default async function Design({ params }: PageProps<"/[lang]/design">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const [sizes, flavors, fillings, decorations] = await Promise.all([
    db.cakeSize.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.flavor.findMany({ where: { active: true }, orderBy: { priceDeltaCents: "asc" } }),
    db.filling.findMany({ where: { active: true }, orderBy: { priceDeltaCents: "asc" } }),
    db.decoration.findMany({ where: { active: true }, orderBy: { priceCents: "asc" } }),
  ]);
  const extra = (c: number) => (c ? `+${formatPrice(c, lang)}` : "");
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{d.design.title}</h1>
      <DesignForm
        lang={lang}
        dict={d.design}
        allergenNames={Object.fromEntries(Object.entries(ALLERGEN_LABELS).map(([k, v]) => [k, v[lang]]))}
        sizes={sizes.map((s) => ({ id: s.id, name: pick(s, "name", lang), price: formatPrice(s.basePriceCents, lang), sub: `${s.servings} ${d.design.servings} · ${s.leadDays} ${d.design.days}` }))}
        flavors={flavors.map((f) => ({ id: f.id, name: pick(f, "name", lang), price: extra(f.priceDeltaCents) }))}
        fillings={fillings.map((f) => ({ id: f.id, name: pick(f, "name", lang), price: extra(f.priceDeltaCents) }))}
        decorations={decorations.map((x) => ({ id: x.id, name: pick(x, "name", lang), price: `+${formatPrice(x.priceCents, lang)}`, sub: x.extraLeadDays ? d.design.extraDays.replace("{n}", String(x.extraLeadDays)) : undefined }))}
      />
    </div>
  );
}
