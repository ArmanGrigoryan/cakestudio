import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "./dictionaries";
import { CakeArt } from "@/components/CakeArt";
import { alternates, siteUrl } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.homeTitle,
    description: d.meta.homeDesc,
    alternates: alternates(lang),
    openGraph: { title: d.meta.homeTitle, description: d.meta.homeDesc, url: `/${lang}`, locale: lang },
    twitter: { title: d.meta.homeTitle, description: d.meta.homeDesc },
  };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);

  // Structured data only states what the demo contains. No address, rating or phone is invented.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Bakery",
    name: "CakeStudio Demo Bakery",
    description: d.meta.homeDesc,
    url: `${siteUrl}/${lang}`,
    inLanguage: lang,
  };
  const steps = [[d.home.step1, d.home.step1d], [d.home.step2, d.home.step2d], [d.home.step3, d.home.step3d]];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="bg-charcoal text-[#fff5f7]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#ffb3c6]">{d.home.eyebrow}</p>
            <h1 className="text-4xl font-bold leading-tight md:text-6xl">{d.home.title}</h1>
            <p className="mt-5 max-w-lg text-lg text-[#f0d6dd]">{d.home.lead}</p>
            <Link href={`/${lang}/design`} className="btn mt-8 !bg-[#ffb3c6] !border-[#ffb3c6] !text-[#4a1f33]">{d.home.cta}</Link>
          </div>
          <div aria-hidden="true" className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
            <CakeArt hue={340} drip className="h-auto w-full rounded" />
            <CakeArt hue={30} tiers={2} className="h-auto w-full rounded" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14" aria-label="How it works">
        <ol className="grid gap-6 md:grid-cols-3">
          {steps.map(([t, text], i) => (
            <li key={t} className="card">
              <span className="grid size-10 place-items-center rounded-full bg-charcoal font-display text-xl text-white">{i + 1}</span>
              <h2 className="mt-3 text-xl font-bold">{t}</h2>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
        <div className="card"><h2 className="text-xl font-bold">{d.home.hoursTitle}</h2><p className="mt-2">{d.home.hours}</p></div>
        <div className="card"><h2 className="text-xl font-bold">{d.home.allergenTitle}</h2><p className="mt-2 text-muted">{d.home.allergen}</p></div>
      </section>
    </>
  );
}
