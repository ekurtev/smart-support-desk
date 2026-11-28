import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SupportForm } from "@/components/SupportForm";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { issueFormToken } from "@/lib/server/form-token";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const dict = getDictionary(locale);
  return pageMetadata(locale, "", dict.meta.homeTitle, dict.meta.homeDescription);
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const dict = getDictionary(locale);
  // Issued per request (the page is dynamic); the API rejects forms sent less than 2 s later.
  const formToken = issueFormToken();

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{dict.home.h1}</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">{dict.home.intro}</p>
      <div className="mt-8">
        <SupportForm
          locale={locale}
          formToken={formToken}
          dict={{ form: dict.form, validation: dict.validation, api: dict.api, success: dict.success }}
        />
      </div>
    </>
  );
}
