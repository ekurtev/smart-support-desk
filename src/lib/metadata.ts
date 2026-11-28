import type { Metadata } from "next";
import { locales, type Locale } from "@/i18n/config";

function siteUrl(): URL {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(host ? `https://${host}` : "http://localhost:3000");
}

/** Title, description and hreflang alternates for a page path ("" for home, "/privacy", ...). */
export function pageMetadata(locale: Locale, path: string, title: string, description?: string): Metadata {
  const languages: Record<string, string> = Object.fromEntries(locales.map((l) => [l, `/${l}${path}`]));
  languages["x-default"] = `/bg${path}`;
  return {
    metadataBase: siteUrl(),
    title,
    description,
    alternates: { canonical: `/${locale}${path}`, languages },
  };
}
