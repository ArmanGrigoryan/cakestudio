import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { alternates } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/faq">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.faqTitle,
    description: d.meta.faqDesc,
    alternates: alternates(lang, "/faq"),
    openGraph: { title: d.meta.faqTitle, description: d.meta.faqDesc, url: `/${lang}/faq`, locale: lang },
  };
}

export default async function Faq({ params }: PageProps<"/[lang]/faq">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: lang,
    mainEntity: d.faq.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="text-4xl font-bold">{d.faq.title}</h1>
      <div className="mt-8 grid gap-3">
        {d.faq.items.map((i) => (
          <details key={i.q} className="card">
            <summary className="cursor-pointer font-semibold">{i.q}</summary>
            <p className="mt-2 text-muted">{i.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
