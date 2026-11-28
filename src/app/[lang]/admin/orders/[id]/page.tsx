import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../../dictionaries";
import { saveStaffNote, setQuote } from "../../actions";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params }: PageProps<"/[lang]/admin/orders/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang);
  const d = await getDictionary(lang);
  const t = d.admin.order;
  const o = await db.cakeOrder.findUnique({ where: { id }, include: { size: true, flavor: true, filling: true, decorations: { include: { decoration: true } } } });
  if (!o) notFound();
  const allergens = [...new Set([...o.flavor.allergens, ...o.filling.allergens])];
  return (
    <div>
      <Link href={`/${lang}/admin/board`} className="underline">← {t.back}</Link>
      <h1 className="mt-3 text-3xl font-bold">{t.title} #{o.orderNo}</h1>
      <p className="font-semibold" data-testid="detail-status">{d.cake.status[o.status]}</p>
      <dl className="card mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="font-semibold">{d.admin.board.customer}</dt><dd>{o.customerName} · {o.customerEmail}{o.customerPhone ? ` · ${o.customerPhone}` : ""}</dd>
        <dt className="font-semibold">{d.cake.size}</dt><dd>{pick(o.size, "name", lang)}</dd>
        <dt className="font-semibold">{d.cake.flavor}</dt><dd>{pick(o.flavor, "name", lang)}</dd>
        <dt className="font-semibold">{d.cake.filling}</dt><dd>{pick(o.filling, "name", lang)}</dd>
        <dt className="font-semibold">{d.cake.decorations}</dt><dd>{o.decorations.length ? o.decorations.map((x) => pick(x.decoration, "name", lang)).join(", ") : d.cake.none}</dd>
        <dt className="font-semibold">{d.cake.inscription}</dt><dd>{o.inscription ? `“${o.inscription}”` : d.cake.none}</dd>
        <dt className="font-semibold">{t.allergens}</dt><dd>{allergens.length ? allergens.join(", ") : d.cake.none}</dd>
        {o.dietaryNote && (<><dt className="font-semibold">{d.cake.dietary}</dt><dd>{o.dietaryNote}</dd></>)}
        {o.requestNote && (<><dt className="font-semibold">{d.cake.requestNote}</dt><dd>{o.requestNote}</dd></>)}
        <dt className="font-semibold">{d.cake.pickup}</dt><dd className="font-mono">{o.pickupDate.toISOString().slice(0, 10)}</dd>
        <dt className="font-semibold">{d.cake.quote}</dt><dd data-testid="detail-price">{formatPrice(o.priceCents, lang)}</dd>
      </dl>

      {user.role === "OWNER" && (
        <form action={setQuote.bind(null, lang, o.id)} className="card mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="price">{t.price}</label>
            <input id="price" name="price" type="number" min={0} step="0.01" defaultValue={(o.priceCents / 100).toFixed(2)} disabled={o.status !== "INQUIRY"} className="field w-36" />
          </div>
          <button className="btn" disabled={o.status !== "INQUIRY"}>{t.adjust}</button>
          <p className="basis-full text-sm text-muted">{t.adjustNote}</p>
        </form>
      )}

      <form action={saveStaffNote.bind(null, lang, o.id)} className="card mt-4 grid gap-3">
        <label className="label" htmlFor="note">{t.staffNote}</label>
        <textarea id="note" name="note" rows={3} maxLength={500} defaultValue={o.staffNote ?? ""} className="field" />
        <button className="btn w-fit">{t.saveNote}</button>
      </form>
    </div>
  );
}
