import { staffBg } from "@/i18n/dictionaries/staff-bg";

/** Shown to a signed-in user without a support_staff row. RLS returns zero rows for such a user anyway. */
export function NoAccess() {
  return (
    <div className="max-w-xl rounded-xl border-2 border-error bg-white p-6">
      <h1 className="text-3xl font-bold tracking-tight text-error">{staffBg.noAccess.h1}</h1>
      <p className="mt-3 text-lg">{staffBg.noAccess.body}</p>
    </div>
  );
}
