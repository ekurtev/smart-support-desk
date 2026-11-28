import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalPage } from "@/components/LegalPage";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/ai-transparency">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const dict = getDictionary(locale);
  return pageMetadata(locale, "/ai-transparency", dict.meta.aiTitle, dict.legal.aiTransparency.intro);
}

export default async function Page({ params }: PageProps<"/[locale]/ai-transparency">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const dict = getDictionary(locale);
  return <LegalPage content={dict.legal.aiTransparency} updatedLabel={dict.legal.updatedLabel} updated={dict.legal.updated} />;
}
