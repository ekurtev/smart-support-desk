"use client";

import { useParams } from "next/navigation";
import { ErrorView } from "@/components/ErrorView";
import { hasLocale } from "@/i18n/config";
import { bgErrors } from "@/i18n/dictionaries/bg";
import { enErrors } from "@/i18n/dictionaries/en";

// Error boundary for pages under /bg and /en. Shows only the digest, never the message or stack.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const params = useParams<{ locale?: string }>();
  const locale = hasLocale(params?.locale) ? params.locale : "bg";
  const texts = locale === "en" ? enErrors : bgErrors;
  const digest =
    error && typeof error === "object" && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <>
      <title>{texts.error.title}</title>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 outline-none">
        <ErrorView texts={texts.error} homeHref={`/${locale}`} digest={digest} onRetry={() => retry()} />
      </main>
    </>
  );
}
