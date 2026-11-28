import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { saveOption } from "../actions";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

type Row = { id: string; name: string; cents: number; lead?: number; active: boolean };

export default async function OptionsAdmin({ params }: PageProps<"/[lang]/admin/options">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const d = await getDictionary(lang);
  const t = d.admin.options;
  const [sizes, flavors, fillings, decorations] = await Promise.all([
    db.cakeSize.findMany({ orderBy: { sortOrder: "asc" } }),
    db.flavor.findMany({ orderBy: { priceDeltaCents: "asc" } }),
    db.filling.findMany({ orderBy: { priceDeltaCents: "asc" } }),
    db.decoration.findMany({ orderBy: { priceCents: "asc" } }),
  ]);
  const sections: { kind: string; title: string; priceLabel: string; leadLabel?: string; rows: Row[] }[] = [
    { kind: "size", title: t.sizes, priceLabel: t.price, leadLabel: t.lead, rows: sizes.map((s) => ({ id: s.id, name: pick(s, "name", lang), cents: s.basePriceCents, lead: s.leadDays, active: s.active })) },
    { kind: "flavor", title: t.flavors, priceLabel: t.delta, rows: flavors.map((s) => ({ id: s.id, name: pick(s, "name", lang), cents: s.priceDeltaCents, active: s.active })) },
    { kind: "filling", title: t.fillings, priceLabel: t.delta, rows: fillings.map((s) => ({ id: s.id, name: pick(s, "name", lang), cents: s.priceDeltaCents, active: s.active })) },
    { kind: "decoration", title: t.decorations, priceLabel: t.price, leadLabel: t.extraLead, rows: decorations.map((s) => ({ id: s.id, name: pick(s, "name", lang), cents: s.priceCents, lead: s.extraLeadDays, active: s.active })) },
  ];
  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      {sections.map((sec) => (
        <section key={sec.kind} className="mt-8" aria-labelledby={`s-${sec.kind}`}>
          <h2 id={`s-${sec.kind}`} className="text-2xl font-bold">{sec.title}</h2>
          <ul className="mt-3 grid gap-3">
            {sec.rows.map((r) => (
              <li key={r.id} className="card">
                <form action={saveOption.bind(null, lang)} className="grid items-end gap-3 sm:grid-cols-[1fr_130px_150px_auto_auto]">
                  <input type="hidden" name="kind" value={sec.kind} />
                  <input type="hidden" name="id" value={r.id} />
                  <p className="py-2 font-semibold">{r.name}</p>
                  <div><label className="label" htmlFor={`p-${r.id}`}>{sec.priceLabel}</label><input id={`p-${r.id}`} name="price" type="number" min={0} step="0.01" defaultValue={(r.cents / 100).toFixed(2)} className="field" /></div>
                  {sec.leadLabel ? <div><label className="label" htmlFor={`l-${r.id}`}>{sec.leadLabel}</label><input id={`l-${r.id}`} name="lead" type="number" min={0} max={60} defaultValue={r.lead} className="field" /></div> : <span />}
                  <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" name="active" defaultChecked={r.active} className="size-5" /> {t.active}</label>
                  <button className="btn">{t.save}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
