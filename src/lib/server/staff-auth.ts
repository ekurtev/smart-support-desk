import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const STAFF_LOGIN_PATH = "/bg/staff/login";
export const STAFF_HOME_PATH = "/bg/staff";

export type StaffRole = "agent" | "manager";

/** Verifies the session on the server (getClaims) without redirecting. Deduplicated per request. */
export const getSessionUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return { supabase, userId: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
});

/** Signed-in user or redirect to the staff login. Use in every staff page and server action. */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect(STAFF_LOGIN_PATH);
  return user;
}

/**
 * Signed-in user plus their support_staff row (read through RLS: a user can only see their own row).
 * staff is null for a signed-in user who is not approved - such a user gets zero data from RLS anyway.
 */
export const requireStaff = cache(async () => {
  const user = await requireUser();
  const { data, error } = await user.supabase
    .from("support_staff")
    .select("role, email")
    .eq("user_id", user.userId)
    .maybeSingle();
  if (error) console.error("[staff-auth] support_staff lookup failed:", error.code);
  const staff = data ? { role: data.role as StaffRole, email: data.email as string } : null;
  return { ...user, staff };
});
