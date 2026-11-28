import "../globals.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SiteFooter } from "@/components/SiteFooter";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1e3a8a",
};

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const dict = getDictionary(locale);
  return {
    title: { default: dict.meta.siteName, template: `%s - ${dict.meta.siteName}` },
    applicationName: dict.meta.siteName,
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  // Nonce-based CSP requires dynamic rendering of every page.
  await connection();
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const dict = getDictionary(locale);

  return (
    <html lang={locale} className="h-full">
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-brand focus:px-4 focus:font-semibold focus:text-white"
        >
          {dict.header.skip}
        </a>
        <header className="border-b border-slate-300 bg-white">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
            <Link
              href={`/${locale}`}
              aria-label={dict.header.homeLink}
              className="inline-flex min-h-11 items-center gap-2 text-lg font-bold text-ink"
            >
              <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white">
                H
              </span>
              <span>
                {dict.header.brand} <span className="font-normal text-muted">{dict.header.brandSuffix}</span>
              </span>
            </Link>
            <LanguageSwitcher locale={locale} label={dict.header.switchTo} ariaLabel={dict.header.switchAria} />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 outline-none">
          {children}
        </main>
        <SiteFooter locale={locale} dict={dict.footer} />
      </body>
    </html>
  );
}
