import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { CakeArt } from "@/components/CakeArt";
import { alternates } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/gallery">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.galleryTitle,
    description: d.meta.galleryDesc,
    alternates: alternates(lang, "/gallery"),
    openGraph: { title: d.meta.galleryTitle, description: d.meta.galleryDesc, url: `/${lang}/gallery`, locale: lang },
  };
}

export default async function Gallery({ params }: PageProps<"/[lang]/gallery">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const items = [
    { label: d.gallery.c1, hue: 20, tiers: 1 as const, drip: true },
    { label: d.gallery.c2, hue: 330, tiers: 1 as const, drip: false },
    { label: d.gallery.c3, hue: 270, tiers: 2 as const, drip: false },
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-4xl font-bold">{d.gallery.title}</h1>
      <p className="mt-2 text-muted">{d.gallery.lead}</p>
      <ul className="mt-8 grid gap-6 sm:grid-cols-3">
        {items.map((i) => (
          <li key={i.label} className="card !p-3">
            <CakeArt hue={i.hue} tiers={i.tiers} drip={i.drip} className="h-auto w-full rounded" />
            <h2 className="mt-3 text-lg font-bold">{i.label}</h2>
            <Link href={`/${lang}/design`} className="btn mt-3 !min-h-[36px] !px-3">{d.gallery.cta}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
