import Link from "next/link";
import type { ErrorTexts } from "@/i18n/dictionaries/bg";

const SUPPORT_EMAIL = "support@hometech.example";

const buttonClass =
  "inline-flex min-h-12 items-center justify-center rounded-lg px-5 font-semibold";

/** Calm error message. Never shows error messages or stacks - only an optional reference id. */
export function ErrorView({
  texts,
  homeHref,
  digest,
  onRetry,
  headingLevel = 1,
}: {
  texts: ErrorTexts["error"] | ErrorTexts["notFound"];
  homeHref: string;
  digest?: string;
  onRetry?: () => void;
  headingLevel?: 1 | 2;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const isError = "retry" in texts;
  return (
    <div className="max-w-2xl">
      <Heading className="text-3xl font-bold tracking-tight">{texts.title}</Heading>
      <p className="mt-3 text-lg">{texts.body}</p>
      {isError && digest ? (
        <p className="mt-3 text-muted">
          {texts.reference}: <code className="rounded bg-slate-100 px-2 py-1 font-mono text-ink">{digest}</code>
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        {isError && onRetry ? (
          <button type="button" onClick={onRetry} className={`${buttonClass} bg-brand text-white hover:bg-brand-dark`}>
            {texts.retry}
          </button>
        ) : null}
        <Link href={homeHref} className={`${buttonClass} border-2 border-brand text-brand hover:bg-blue-50`}>
          {texts.home}
        </Link>
      </div>
      <p className="mt-6 text-muted">
        {texts.contact}{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </div>
  );
}
