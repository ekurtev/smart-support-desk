"use client";

import { useParams } from "next/navigation";
import { ErrorView } from "@/components/ErrorView";
import { hasLocale } from "@/i18n/config";
import { bgErrors } from "@/i18n/dictionaries/bg";
import { enErrors } from "@/i18n/dictionaries/en";

export default function NotFound() {
  const params = useParams<{ locale?: string }>();
  const locale = hasLocale(params?.locale) ? params.locale : "bg";
  const texts = locale === "en" ? enErrors : bgErrors;
  return (
    <>
      <title>{texts.notFound.title}</title>
      <ErrorView texts={texts.notFound} homeHref={`/${locale}`} />
    </>
  );
}
