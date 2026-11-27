import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { moveOrder } from "../actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { db } from "@/lib/db";
import { nextStatus, type OrderStatus } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

const COLUMNS = ["INQUIRY", "QUOTE_SENT", "CONFIRMED", "IN_PRODUCTION", "READY"] as const;

/** Production board: one column per stage, cards grouped by collection date (earliest first). */
export default async function Board({ params }: PageProps<"/[lang]/admin/board">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang);
  const d = await getDictionary(lang);
  const t = d.admin.board;
  const orders = await db.cakeOrder.findMany({
    where: { status: { in: [...COLUMNS] } },
    include: { size: true, flavor: true, filling: true, decorations: { include: { decoration: true } } },
    orderBy: [{ pickupDate: "asc" }, { orderNo: "asc" }],
  });

  return (
    <div>
      <AutoRefresh seconds={12} />
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <div className="mt-6 grid gap-4 xl:grid-cols-5">
        {COLUMNS.map((col) => {
          const inCol = orders.filter((o) => o.status === col);
          const dates = [...new Set(inCol.map((o) => o.pickupDate.toISOString().slice(0, 10)))];
          return (
            <section key={col} aria-labelledby={`col-${col}`} className="rounded border border-line bg-surface p-3">
              <h2 id={`col-${col}`} className="font-bold">{d.cake.status[col]} <span className="text-sm font-normal text-muted">({inCol.length} {t.cakes})</span></h2>
              {inCol.length === 0 ? <p className="mt-2 text-sm text-muted">{t.empty}</p> : dates.map((date) => (
                <div key={date} className="mt-3">
                  <h3 className="border-b border-line pb-1 text-sm font-semibold">{t.due} {d.days[new Date(`${date}T00:00:00.000Z`).getUTCDay()]} {date}</h3>
                  <ul className="mt-2 grid gap-2">
                    {inCol.filter((o) => o.pickupDate.toISOString().slice(0, 10) === date).map((o) => {
                      const next = nextStatus(o.status as OrderStatus);
                      const canCancel = ["INQUIRY", "QUOTE_SENT", "CONFIRMED"].includes(o.status);
                      return (
                        <li key={o.id} className="rounded border border-line bg-white p-2 text-sm">
                          <p className="font-bold">#{o.orderNo} · {o.customerName}</p>
                          <p>{pick(o.size, "name", lang)} · {pick(o.flavor, "name", lang)} · {pick(o.filling, "name", lang)}</p>
                          {o.decorations.length > 0 && <p className="text-muted">{o.decorations.map((x) => pick(x.decoration, "name", lang)).join(", ")}</p>}
                          {o.inscription && <p className="italic">“{o.inscription}”</p>}
                          <p className="font-mono">{formatPrice(o.priceCents, lang)}</p>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {next && (
                              <form action={moveOrder.bind(null, lang, o.id, next)}>
                                <button className="btn !min-h-[32px] !px-2 !text-xs">{t.advance}: {d.cake.status[next]}</button>
                              </form>
                            )}
                            {canCancel && (
                              <form action={moveOrder.bind(null, lang, o.id, "CANCELLED")}>
                                <button className="btn btn-danger !min-h-[32px] !px-2 !text-xs">{t.cancel}</button>
                              </form>
                            )}
                            <Link href={`/${lang}/admin/orders/${o.id}`} className="btn btn-ghost !min-h-[32px] !px-2 !text-xs">{t.details}</Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
