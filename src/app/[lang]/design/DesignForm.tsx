"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkDate, previewCake, submitOrder } from "./actions";

type Dict = {
  size: string; flavor: string; filling: string; decorations: string; servings: string; days: string; extraDays: string; inscription: string; dietary: string; request: string;
  quote: string; leadTime: string; earliest: string; allergens: string; disclaimer: string; calculating: string; date: string; checking: string; dateOk: string; dateFull: string; dateClosed: string;
  dateBlackout: string; dateSoon: string; datePast: string; dateFar: string; you: string; name: string; email: string; phone: string; submit: string; submitting: string; privacy: string;
  errors: Record<string, string>;
};
type Opt = { id: string; name: string; price: string; sub?: string };
type Preview = Awaited<ReturnType<typeof previewCake>>;
type DateInfo = Awaited<ReturnType<typeof checkDate>>;

const euro = (c: number, lang: string) => new Intl.NumberFormat(`${lang}-BE`, { style: "currency", currency: "EUR" }).format(c / 100);
const todayStr = () => new Date().toISOString().slice(0, 10);

export function DesignForm({ lang, dict, sizes, flavors, fillings, decorations, allergenNames }: {
  lang: "en" | "nl" | "fr"; dict: Dict; sizes: Opt[]; flavors: Opt[]; fillings: Opt[]; decorations: Opt[]; allergenNames: Record<string, string>;
}) {
  const router = useRouter();
  const [sizeId, setSize] = useState(sizes[0]?.id ?? "");
  const [flavorId, setFlavor] = useState(flavors[0]?.id ?? "");
  const [fillingId, setFilling] = useState(fillings[0]?.id ?? "");
  const [decos, setDecos] = useState<string[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [date, setDate] = useState("");
  const [info, setInfo] = useState<DateInfo | null>(null);
  const [f, setF] = useState({ inscription: "", dietaryNote: "", requestNote: "", customerName: "", customerEmail: "", customerPhone: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    let cancelled = false;
    // Intentional: show "calculating" while the server recomputes the quote.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(null);
    previewCake(sizeId, flavorId, fillingId, decos).then((r) => !cancelled && setPreview(r));
    return () => { cancelled = true; };
  }, [sizeId, flavorId, fillingId, decos]);

  const leadDays = preview && preview.ok ? preview.leadDays : null;
  useEffect(() => {
    if (!date || leadDays == null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInfo(null);
    checkDate(date, leadDays).then((r) => !cancelled && setInfo(r));
    return () => { cancelled = true; };
  }, [date, leadDays]);

  const toggleDeco = (id: string) => setDecos((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const dateMsg = !info ? null : info.check === "OK" ? dict.dateOk.replace("{n}", String(info.remaining))
    : info.check === "FULL" ? dict.dateFull : info.check === "CLOSED" ? dict.dateClosed : info.check === "BLACKOUT" ? dict.dateBlackout
    : info.check === "TOO_SOON" ? dict.dateSoon.replace("{n}", String(leadDays)) : info.check === "PAST" ? dict.datePast : dict.dateFar;
  const dateOk = info?.check === "OK";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (f.customerName.trim().length < 2) return setError("name");
    if (!/^\S+@\S+\.\S+$/.test(f.customerEmail.trim())) return setError("email");
    if (f.inscription.length > 40) return setError("inscription");
    if (!date) return setError("date");
    if (!dateOk) return setError(info?.check === "FULL" ? "full" : info?.check === "TOO_SOON" ? "soon" : info?.check === "CLOSED" ? "closed" : info?.check === "BLACKOUT" ? "blackout" : "date");
    start(async () => {
      const res = await submitOrder({
        sizeId, flavorId, fillingId, decorationIds: decos, inscription: f.inscription || undefined, dietaryNote: f.dietaryNote || undefined, requestNote: f.requestNote || undefined,
        pickupDate: date, customerName: f.customerName, customerEmail: f.customerEmail, customerPhone: f.customerPhone || undefined, locale: lang,
      });
      if (res.ok) router.push(`/${lang}/cake/${res.token}`);
      else {
        setError(res.error);
        if (leadDays != null) checkDate(date, leadDays).then(setInfo);
      }
    });
  }

  const radio = "flex cursor-pointer items-center gap-3 rounded border border-line bg-white p-3 has-[:checked]:border-charcoal has-[:checked]:ring-2 has-[:checked]:ring-brass";
  const fieldErr = (k: string) => error === k && <p className="err" role="alert">{dict.errors[k]}</p>;
  const group = (legend: string, name: string, opts: Opt[], value: string, onChange: (id: string) => void) => (
    <fieldset className="card">
      <legend className="px-1 text-lg font-bold">{legend}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup">
        {opts.map((o) => (
          <label key={o.id} className={radio}>
            <input type="radio" name={name} className="size-5" checked={value === o.id} onChange={() => onChange(o.id)} />
            <span className="flex-1"><span className="font-semibold">{o.name}</span>{o.sub && <span className="block text-xs text-muted">{o.sub}</span>}</span>
            <span className="text-sm text-muted">{o.price}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      {group(dict.size, "size", sizes, sizeId, setSize)}
      {group(dict.flavor, "flavor", flavors, flavorId, setFlavor)}
      {group(dict.filling, "filling", fillings, fillingId, setFilling)}
      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">{dict.decorations}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {decorations.map((o) => (
            <label key={o.id} className={radio}>
              <input type="checkbox" className="size-5" checked={decos.includes(o.id)} onChange={() => toggleDeco(o.id)} />
              <span className="flex-1"><span className="font-semibold">{o.name}</span>{o.sub && <span className="block text-xs text-muted">{o.sub}</span>}</span>
              <span className="text-sm text-muted">{o.price}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="card">
        <div className="grid gap-4">
          <div>
            <label className="label" htmlFor="inscription">{dict.inscription}</label>
            <input id="inscription" className="field" maxLength={40} value={f.inscription} onChange={set("inscription")} />
            {fieldErr("inscription")}
          </div>
          <div><label className="label" htmlFor="dietaryNote">{dict.dietary}</label><input id="dietaryNote" className="field" maxLength={200} value={f.dietaryNote} onChange={set("dietaryNote")} /></div>
          <div><label className="label" htmlFor="requestNote">{dict.request}</label><textarea id="requestNote" className="field" rows={3} maxLength={600} value={f.requestNote} onChange={set("requestNote")} /></div>
        </div>
      </fieldset>

      <section className="card border-2 border-charcoal" aria-live="polite" aria-label={dict.quote}>
        <p className="text-sm text-muted">{dict.quote}</p>
        <p className="text-4xl font-bold" data-testid="quote">{preview && preview.ok ? euro(preview.priceCents, lang) : dict.calculating}</p>
        {preview && preview.ok && (
          <>
            <p className="mt-1 text-sm" data-testid="lead">{dict.leadTime.replace("{n}", String(preview.leadDays))}</p>
            {preview.earliest && <p className="text-sm font-semibold">{dict.earliest.replace("{date}", preview.earliest)}</p>}
            {preview.allergens.length > 0 && <p className="mt-1 text-sm text-muted">{dict.allergens}: {preview.allergens.map((a) => allergenNames[a] ?? a).join(", ")}</p>}
          </>
        )}
        <p className="mt-2 text-sm text-muted">{dict.disclaimer}</p>
      </section>

      <fieldset className="card">
        <label className="label" htmlFor="date">{dict.date}</label>
        <input id="date" type="date" className="field max-w-xs" min={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />
        <p className="mt-2 min-h-6" aria-live="polite">
          {date && !info && <span className="text-muted">{dict.checking}</span>}
          {dateMsg && <span className={dateOk ? "font-semibold text-ok" : "err"}>{dateMsg}</span>}
        </p>
        {fieldErr("date")}{fieldErr("soon")}{fieldErr("closed")}{fieldErr("blackout")}{fieldErr("full")}
      </fieldset>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">{dict.you}</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="customerName">{dict.name}</label><input id="customerName" className="field" autoComplete="name" value={f.customerName} onChange={set("customerName")} />{fieldErr("name")}</div>
          <div><label className="label" htmlFor="customerEmail">{dict.email}</label><input id="customerEmail" type="email" className="field" autoComplete="email" value={f.customerEmail} onChange={set("customerEmail")} />{fieldErr("email")}</div>
          <div><label className="label" htmlFor="customerPhone">{dict.phone}</label><input id="customerPhone" type="tel" className="field" autoComplete="tel" value={f.customerPhone} onChange={set("customerPhone")} /></div>
        </div>
        <p className="mt-3 text-sm text-muted">{dict.privacy}</p>
      </fieldset>

      {error && !["name", "email", "inscription", "date", "soon", "closed", "blackout", "full"].includes(error) && <p className="err text-base" role="alert">{dict.errors[error] ?? dict.errors.generic}</p>}
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>{pending ? dict.submitting : dict.submit}</button>
    </form>
  );
}
