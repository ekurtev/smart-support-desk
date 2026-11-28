"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";

/** Links to the same page in the other locale. */
export function LanguageSwitcher({ locale, label, ariaLabel }: { locale: Locale; label: string; ariaLabel: string }) {
  const pathname = usePathname() ?? `/${locale}`;
  const target: Locale = locale === "bg" ? "en" : "bg";
  const rest = pathname.replace(/^\/(bg|en)(?=\/|$)/, "");
  const href = `/${target}${rest}`;

  return (
    <Link
      href={href}
      hrefLang={target}
      lang={target}
      aria-label={ariaLabel}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border-2 border-brand px-3 font-semibold text-brand underline-offset-4 hover:bg-blue-50 hover:underline"
    >
      {label}
    </Link>
  );
}
