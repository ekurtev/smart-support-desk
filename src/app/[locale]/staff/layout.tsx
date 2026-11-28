import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/staff/SignOutButton";
import { staffBg } from "@/i18n/dictionaries/staff-bg";
import { getSessionUser, STAFF_HOME_PATH } from "@/lib/server/staff-auth";

export const metadata: Metadata = {
  title: { default: staffBg.meta.title, template: `%s - ${staffBg.meta.title}` },
  robots: { index: false, follow: false, nocache: true },
};

// Staff area: Bulgarian only, not linked from the public site, noindex + no-store (set in src/proxy.ts).
export default async function StaffLayout({ children, params }: LayoutProps<"/[locale]/staff">) {
  const { locale } = await params;
  if (locale !== "bg") redirect(STAFF_HOME_PATH);
  const user = await getSessionUser();

  return (
    <>
      <header className="border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href={STAFF_HOME_PATH} className="inline-flex min-h-11 items-center gap-2 text-lg font-bold text-ink">
            <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white">
              H
            </span>
            <span>
              {staffBg.header.brand} <span className="font-normal text-muted">- {staffBg.header.suffix}</span>
            </span>
          </Link>
          {user ? (
            <div className="flex flex-wrap items-center gap-3">
              {user.email ? (
                <p className="text-sm text-muted">
                  {staffBg.header.signedInAs} <span className="font-semibold text-ink">{user.email}</span>
                </p>
              ) : null}
              <SignOutButton label={staffBg.header.signOut} />
            </div>
          ) : null}
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 outline-none">
        {children}
      </main>
    </>
  );
}
