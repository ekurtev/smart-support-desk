"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "@/app/[locale]/staff/actions";
import type { StaffDictionary } from "@/i18n/dictionaries/staff-bg";

const inputClass =
  "block w-full rounded-lg border-2 border-line bg-white px-3 py-3 text-base text-ink focus:border-brand";

export function LoginForm({ t }: { t: StaffDictionary["login"] }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, { error: null });

  return (
    <form action={action} className="mt-6 space-y-5 rounded-xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <label htmlFor="email" className="block font-semibold">
          {t.email}
        </label>
        <input id="email" name="email" type="email" autoComplete="username" inputMode="email" required className={`mt-1 ${inputClass}`} />
      </div>
      <div>
        <label htmlFor="password" className="block font-semibold">
          {t.password}
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={`mt-1 ${inputClass}`} />
      </div>
      <div aria-live="polite">
        {state.error ? (
          <p className="rounded-lg border-2 border-error bg-red-50 p-3 font-semibold text-error">{state.error}</p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-brand px-5 text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-90"
      >
        {pending ? t.submitting : t.submit}
      </button>
    </form>
  );
}
