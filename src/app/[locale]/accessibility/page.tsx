import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalPage } from "@/components/LegalPage";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/accessibility">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const dict = getDictionary(locale);
  return pageMetadata(locale, "/accessibility", dict.meta.accessibilityTitle, dict.legal.accessibility.intro);
}

export default async function Page({ params }: PageProps<"/[locale]/accessibility">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const dict = getDictionary(locale);
  return <LegalPage content={dict.legal.accessibility} updatedLabel={dict.legal.updatedLabel} updated={dict.legal.updated} />;
}
