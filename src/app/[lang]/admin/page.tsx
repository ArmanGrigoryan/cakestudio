import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/cakes";
import { requireUser } from "@/lib/session";
import { formatPrice } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function Dashboard({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  await requireUser(lang);
  const d = await getDictionary(lang);
  const t = d.admin.dashboard;

  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
  const horizon = new Date(today.getTime() + 14 * 86_400_000);
  const settings = await getSettings();
  const [upcoming, revenue, open, perDay] = await Promise.all([
    db.cakeOrder.count({ where: { pickupDate: { gte: today }, status: { notIn: ["CANCELLED", "COLLECTED"] } } }),
    db.cakeOrder.aggregate({ where: { status: { notIn: ["CANCELLED", "INQUIRY"] } }, _sum: { priceCents: true } }),
    db.cakeOrder.count({ where: { status: { in: ["INQUIRY", "QUOTE_SENT"] } } }),
    db.cakeOrder.groupBy({ by: ["pickupDate"], where: { pickupDate: { gte: today, lt: horizon }, status: { not: "CANCELLED" } }, _count: true, orderBy: { pickupDate: "asc" } }),
  ]);

  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      {sp.forbidden && <p className="err mt-2" role="alert">{d.admin.forbidden}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="text-sm text-muted">{t.upcoming}</p><p className="text-3xl font-bold" data-testid="upcoming-count">{upcoming}</p></div>
        <div className="card"><p className="text-sm text-muted">{t.open}</p><p className="text-3xl font-bold">{open}</p></div>
        <div className="card"><p className="text-sm text-muted">{t.revenue}</p><p className="text-3xl font-bold">{formatPrice(revenue._sum.priceCents ?? 0, lang)}</p></div>
      </div>

      <h2 className="mt-8 text-xl font-bold">{t.workload}</h2>
      {perDay.length === 0 ? <p className="mt-2 text-muted">{t.none}</p> : (
        <ul className="mt-2 grid gap-2">
          {perDay.map((r) => (
            <li key={r.pickupDate.toISOString()} className="card flex items-center justify-between gap-3 py-3">
              <span className="font-mono">{d.days[r.pickupDate.getUTCDay()]} {r.pickupDate.toISOString().slice(0, 10)}</span>
              <span aria-hidden="true" className="h-3 flex-1 rounded bg-line"><span className="block h-3 rounded bg-brass" style={{ width: `${Math.min(100, (r._count / settings.dailyCapacity) * 100)}%` }} /></span>
              <strong>{r._count} {t.of} {settings.dailyCapacity}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
