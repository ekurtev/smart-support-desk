import Link from "next/link";
import { notFound } from "next/navigation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SiteFooter } from "@/components/SiteFooter";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

// Public site chrome (bilingual): header with language switcher, main, footer.
export default async function PublicLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const dict = getDictionary(locale);

  return (
    <>
      <header className="border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link
            href={`/${locale}`}
            className="inline-flex min-h-11 items-center gap-2 text-lg font-bold text-ink"
          >
            <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white">
              H
            </span>
            <span>
              {dict.header.brand} <span className="font-normal text-muted">{dict.header.brandSuffix}</span>
              <span className="sr-only">{dict.header.homeHint}</span>
            </span>
          </Link>
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
            <Link
              href={`/${locale}/track`}
              className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4 hover:text-brand-dark"
            >
              {dict.header.track}
            </Link>
            <LanguageSwitcher locale={locale} label={dict.header.switchTo} ariaLabel={dict.header.switchAria} />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 outline-none">
        {children}
      </main>
      <SiteFooter locale={locale} dict={dict.footer} />
    </>
  );
}
