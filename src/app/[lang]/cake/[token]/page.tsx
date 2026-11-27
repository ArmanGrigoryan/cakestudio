import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { CancelButton } from "./CancelButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { db } from "@/lib/db";
import { STATUS_FLOW } from "@/lib/rules";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

// Private page: never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function CakePage({ params }: PageProps<"/[lang]/cake/[token]">) {
  const { lang, token } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const o = await db.cakeOrder.findUnique({ where: { token }, include: { size: true, flavor: true, filling: true, decorations: { include: { decoration: true } } } });
  if (!o) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-3xl font-bold">{d.cake.notFound}</h1>
      </div>
    );
  }
  const pickup = new Intl.DateTimeFormat(lang, { dateStyle: "full", timeZone: "UTC" }).format(o.pickupDate);
  const idx = (STATUS_FLOW as readonly string[]).indexOf(o.status);
  const cancelled = o.status === "CANCELLED";
  const final = cancelled || o.status === "COLLECTED";
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <AutoRefresh seconds={10} enabled={!final} />
      <h1 className="text-4xl font-bold">{d.cake.title}</h1>
      <p className="mt-3 text-lg">{d.cake.thanks.replace("{name}", o.customerName.split(" ")[0])}</p>
      <p className="mt-1 font-mono">{d.cake.number} #{o.orderNo}</p>

      <h2 className="mt-6 text-lg font-bold">{d.cake.progress}</h2>
      {cancelled ? (
        <p className="mt-2 font-semibold text-danger" data-testid="status">{d.cake.status.CANCELLED}</p>
      ) : (
        <ol className="mt-2 grid gap-2" aria-label={d.cake.progress}>
          {STATUS_FLOW.map((s, i) => (
            <li key={s} aria-current={i === idx ? "step" : undefined} className={`flex items-center gap-3 rounded border p-2 ${i < idx ? "border-ok text-ok" : i === idx ? "border-charcoal bg-charcoal font-bold text-white" : "border-line text-muted"}`}>
              <span aria-hidden="true" className="grid size-6 place-items-center rounded-full border text-xs">{i < idx ? "✓" : i + 1}</span>
              <span {...(i === idx ? { "data-testid": "status" } : {})}>{d.cake.status[s]}</span>
            </li>
          ))}
        </ol>
      )}

      <h2 className="mt-6 text-lg font-bold">{d.cake.summary}</h2>
      <dl className="card mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="font-semibold">{d.cake.size}</dt><dd>{pick(o.size, "name", lang)}</dd>
        <dt className="font-semibold">{d.cake.flavor}</dt><dd>{pick(o.flavor, "name", lang)}</dd>
        <dt className="font-semibold">{d.cake.filling}</dt><dd>{pick(o.filling, "name", lang)}</dd>
        <dt className="font-semibold">{d.cake.decorations}</dt><dd>{o.decorations.length ? o.decorations.map((x) => pick(x.decoration, "name", lang)).join(", ") : d.cake.none}</dd>
        <dt className="font-semibold">{d.cake.inscription}</dt><dd>{o.inscription ? `“${o.inscription}”` : d.cake.none}</dd>
        {o.dietaryNote && (<><dt className="font-semibold">{d.cake.dietary}</dt><dd>{o.dietaryNote}</dd></>)}
        {o.requestNote && (<><dt className="font-semibold">{d.cake.requestNote}</dt><dd>{o.requestNote}</dd></>)}
        <dt className="font-semibold">{d.cake.pickup}</dt><dd>{pickup}</dd>
        <dt className="font-semibold">{d.cake.quote}</dt><dd data-testid="quote">{formatPrice(o.priceCents, lang)}</dd>
      </dl>
      <p className="mt-2 text-sm text-muted">{d.cake.payment}</p>

      {["INQUIRY", "QUOTE_SENT", "CONFIRMED"].includes(o.status) && <CancelButton token={token} labels={d.cake} />}
      {!final && <p className="mt-2 text-sm text-muted">{d.cake.cancelNote}</p>}
      <p className="mt-6 text-sm text-muted">{d.cake.keep} <span className="break-all font-mono">/{lang}/cake/{token}</span></p>
      <p className="mt-1 text-sm text-muted">{d.cake.emailNote}</p>
    </div>
  );
}
