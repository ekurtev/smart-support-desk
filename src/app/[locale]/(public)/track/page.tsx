import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrackForm } from "@/components/TrackForm";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { issueFormToken } from "@/lib/server/form-token";
import { pageMetadata } from "@/lib/metadata";
import { normalizeTicketNumber } from "@/lib/shared/track-schema";

export async function generateMetadata({ params }: PageProps<"/[locale]/track">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const dict = getDictionary(locale);
  return pageMetadata(locale, "/track", dict.meta.trackTitle, dict.meta.trackDescription);
}

export default async function TrackPage({ params, searchParams }: PageProps<"/[locale]/track">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const dict = getDictionary(locale);
  const formToken = issueFormToken();

  // ?number= prefill from the success card; only a well-formed ticket number is accepted.
  const { number } = await searchParams;
  const candidate = typeof number === "string" ? normalizeTicketNumber(number.slice(0, 20)) : "";
  const initialNumber = /^SD-\d{6,9}$/.test(candidate) ? candidate : "";

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{dict.track.h1}</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">{dict.track.intro}</p>
      <div className="mt-8">
        <TrackForm
          locale={locale}
          formToken={formToken}
          initialNumber={initialNumber}
          dict={{ track: dict.track, validation: dict.validation, api: dict.api, form: dict.form }}
        />
      </div>
    </>
  );
}
