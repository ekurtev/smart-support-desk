"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { staffBg } from "@/i18n/dictionaries/staff-bg";
import { requireStaff, STAFF_HOME_PATH, STAFF_LOGIN_PATH } from "@/lib/server/staff-auth";
import { STATUSES, type TicketStatus } from "@/lib/shared/ticket-labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SignInState = { error: string | null };

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(200),
});

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: staffBg.login.missing };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Never reveal whether the email exists; never log the email or password.
    const rateLimited =
      error.status === 429 || error.code === "over_request_rate_limit" || error.code === "over_email_send_rate_limit";
    if (!rateLimited && (error.status ?? 0) >= 500) {
      console.error("[staff] sign-in failed with server error:", error.status);
      return { error: staffBg.login.unavailable };
    }
    return { error: rateLimited ? staffBg.login.rateLimited : staffBg.login.invalid };
  }
  redirect(STAFF_HOME_PATH);
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(STAFF_LOGIN_PATH);
}

export type StatusUpdateResult =
  | { ok: true; ticket: { id: string; status: TicketStatus; updated_at: string } }
  | { ok: false; message: string };

const statusSchema = z.object({ ticketId: z.uuid(), status: z.enum(STATUSES) });

/** Changes tickets.status with the user's own session - RLS and the column-level grant decide. */
export async function updateTicketStatus(ticketId: string, status: string): Promise<StatusUpdateResult> {
  const parsed = statusSchema.safeParse({ ticketId, status });
  if (!parsed.success) return { ok: false, message: staffBg.actions.invalid };

  const { supabase, staff } = await requireStaff();
  if (!staff) return { ok: false, message: staffBg.actions.forbidden };

  const { data, error } = await supabase
    .from("tickets")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.ticketId)
    .select("id, status, updated_at");

  if (error) {
    console.error("[staff] status update failed:", error.code);
    return { ok: false, message: error.code === "42501" ? staffBg.actions.forbidden : staffBg.actions.failed };
  }
  const row = data?.[0];
  // 0 rows: the ticket no longer exists (staff are already checked above, so this is not a permission issue).
  if (!row) return { ok: false, message: staffBg.actions.failed };
  return { ok: true, ticket: { id: row.id, status: row.status as TicketStatus, updated_at: row.updated_at } };
}
