import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/bg";

const linkClass = "inline-flex min-h-11 items-center text-brand underline underline-offset-4 hover:text-brand-dark";

export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary["footer"] }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 border-t border-slate-300 bg-white">
      <div className="mx-auto grid max-w-3xl gap-8 px-4 py-10 sm:grid-cols-2">
        <section aria-labelledby="footer-contact">
          <h2 id="footer-contact" className="text-base font-semibold">
            {dict.contactHeading}
          </h2>
          <p className="mt-2 font-semibold">{dict.company}</p>
          <ul className="mt-1 space-y-0">
            <li>
              <a className={linkClass} href={`mailto:${dict.email}`}>
                {dict.email}
              </a>
            </li>
            <li>
              <a className={linkClass} href={`tel:${dict.phoneHref}`}>
                {dict.phone}
              </a>
            </li>
            <li className="text-muted">
              {dict.hoursLabel}: {dict.hours}
            </li>
          </ul>
        </section>
        <nav aria-labelledby="footer-links">
          <h2 id="footer-links" className="text-base font-semibold">
            {dict.linksHeading}
          </h2>
          <ul className="mt-2">
            <li>
              <Link className={linkClass} href={`/${locale}/track`}>
                {dict.track}
              </Link>
            </li>
            <li>
              <Link className={linkClass} href={`/${locale}/ai-transparency`}>
                {dict.aiTransparency}
              </Link>
            </li>
            <li>
              <Link className={linkClass} href={`/${locale}/privacy`}>
                {dict.privacy}
              </Link>
            </li>
            <li>
              <Link className={linkClass} href={`/${locale}/accessibility`}>
                {dict.accessibility}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-slate-200">
        <p className="mx-auto max-w-3xl px-4 py-4 text-sm text-muted">
          © {year} {dict.company}. {dict.rights} {dict.demo}
        </p>
      </div>
    </footer>
  );
}
