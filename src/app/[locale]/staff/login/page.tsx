import type { Metadata } from "next";
import { LoginForm } from "@/components/staff/LoginForm";
import { staffBg } from "@/i18n/dictionaries/staff-bg";

export const metadata: Metadata = { title: staffBg.meta.loginTitle };

// Signed-in users are redirected to /bg/staff by src/proxy.ts.
export default function StaffLoginPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold tracking-tight">{staffBg.login.h1}</h1>
      <p className="mt-2 text-muted">{staffBg.login.intro}</p>
      <LoginForm t={staffBg.login} />
    </div>
  );
}
