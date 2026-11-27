import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { addBlackout, removeBlackout, saveSettings } from "../actions";
import { getSettings } from "@/lib/cakes";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SettingsAdmin({ params }: PageProps<"/[lang]/admin/settings">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const d = await getDictionary(lang);
  const t = d.admin.settings;
  const s = await getSettings();
  const closed = s.closedWeekdays.split(",").filter(Boolean).map(Number);
  const blackouts = await db.blackout.findMany({ orderBy: { date: "asc" } });
  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <form action={saveSettings.bind(null, lang)} className="card mt-6 grid max-w-xl gap-4">
        <div><label className="label" htmlFor="cap">{t.capacity}</label><input id="cap" name="dailyCapacity" type="number" min={1} max={50} defaultValue={s.dailyCapacity} className="field max-w-[160px]" /></div>
        <div><label className="label" htmlFor="adv">{t.advance}</label><input id="adv" name="maxAdvanceDays" type="number" min={7} max={365} defaultValue={s.maxAdvanceDays} className="field max-w-[160px]" /></div>
        <fieldset>
          <legend className="label">{t.closed}</legend>
          <div className="flex flex-wrap gap-3">
            {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
              <label key={wd} className="flex min-h-[44px] items-center gap-2"><input type="checkbox" name={`closed${wd}`} defaultChecked={closed.includes(wd)} className="size-5" /> {d.days[wd]}</label>
            ))}
          </div>
        </fieldset>
        <button className="btn w-fit">{t.save}</button>
      </form>

      <h2 className="mt-10 text-2xl font-bold">{t.holidays}</h2>
      {blackouts.length === 0 ? <p className="mt-2 text-muted">{t.none}</p> : (
        <ul className="mt-3 grid gap-2">
          {blackouts.map((b) => (
            <li key={b.id} className="card flex flex-wrap items-center justify-between gap-3 py-3">
              <span><span className="font-mono">{b.date.toISOString().slice(0, 10)}</span>{b.reason && <span className="ml-3 text-muted">{b.reason}</span>}</span>
              <form action={removeBlackout.bind(null, lang, b.id)}><button className="btn btn-ghost !min-h-[36px] !px-3">{t.remove}</button></form>
            </li>
          ))}
        </ul>
      )}
      <form action={addBlackout.bind(null, lang)} className="card mt-4 flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="bd">{t.date}</label><input id="bd" name="date" type="date" required className="field" /></div>
        <div><label className="label" htmlFor="br">{t.reason}</label><input id="br" name="reason" maxLength={120} className="field" /></div>
        <button className="btn">{t.add}</button>
      </form>
    </div>
  );
}
