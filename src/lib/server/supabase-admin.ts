import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only Supabase client with the secret key (role service_role). Used ONLY by /api/track
// to call public.track_ticket, which is the one function that role may execute for the app.
// The key never reaches the browser: no NEXT_PUBLIC_ prefix, and this module is server-only.

let client: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !secret) {
    console.error("[supabase-admin] Missing env:", { NEXT_PUBLIC_SUPABASE_URL: !!url, SUPABASE_SECRET_KEY: !!secret });
    return null;
  }
  client = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
