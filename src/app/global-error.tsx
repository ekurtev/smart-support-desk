"use client";

import "./globals.css";
import { ErrorView } from "@/components/ErrorView";
import { bgErrors } from "@/i18n/dictionaries/bg";
import { enErrors } from "@/i18n/dictionaries/en";

// Replaces the root layout when it fails, so the locale is unknown: show Bulgarian and English together.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    error && typeof error === "object" && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <html lang="bg">
      <body>
        <title>{`${bgErrors.error.title} / ${enErrors.error.title}`}</title>
        <main id="main" className="mx-auto max-w-3xl space-y-12 px-4 py-10">
          <section>
            <ErrorView texts={bgErrors.error} homeHref="/bg" digest={digest} onRetry={() => retry()} />
          </section>
          <section lang="en" className="border-t border-slate-300 pt-10">
            <ErrorView texts={enErrors.error} homeHref="/en" digest={digest} onRetry={() => retry()} headingLevel={2} />
          </section>
        </main>
      </body>
    </html>
  );
}
