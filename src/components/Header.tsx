import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import type { Lang } from "@/lib/site";
import { LangSwitcher } from "./LangSwitcher";

export function Header({ lang, dict }: { lang: Lang; dict: Dictionary }) {
  const links = [
    { href: `/${lang}`, label: dict.nav.home },
    { href: `/${lang}/packages`, label: dict.nav.packages },
    { href: `/${lang}/gallery`, label: dict.nav.gallery },
    { href: `/${lang}/faq`, label: dict.nav.faq },
    { href: `/${lang}/manage`, label: dict.nav.manage },
  ];
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href={`/${lang}`} className="font-display text-2xl font-bold tracking-tight">
          Auto<span className="text-brass">Shine</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="py-2 hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <LangSwitcher lang={lang} label={dict.nav.language} />
          <Link href={`/${lang}/book`} className="btn">
            {dict.nav.book}
          </Link>
        </div>
      </div>
    </header>
  );
}
