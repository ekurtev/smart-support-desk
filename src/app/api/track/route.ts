import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { verifyFormToken } from "@/lib/server/form-token";
import { isSameOrigin, requestLocale } from "@/lib/server/http";
import { checkRateLimit, clientIp } from "@/lib/server/rate-limit";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { trackRequestSchema, type TrackErrorCode, type TrackedTicket } from "@/lib/shared/track-schema";

// Public "track a request" lookup. Same protections as /api/tickets. The browser never reads the
// database: this route calls public.track_ticket (EXECUTE for service_role only) with the server-only
// secret key. A wrong number and a wrong email return the same generic message (no enumeration).

const MAX_BODY_BYTES = 2 * 1024;
/** Lookups per email address (already lowercased by the schema): 10 per hour. */
const EMAIL_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };

const STATUS_BY_CODE: Record<TrackErrorCode, number> = {
  VALIDATION: 400,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

type ApiKey = keyof ReturnType<typeof getDictionary>["api"];

function fail(
  locale: Locale,
  code: TrackErrorCode,
  options: { status?: number; apiKey?: ApiKey; message?: string; headers?: Record<string, string> } = {},
): Response {
  const dict = getDictionary(locale);
  const message =
    options.message ?? (code === "NOT_FOUND" ? dict.track.notFound : dict.api[options.apiKey ?? (code as ApiKey)]);
  return Response.json(
    { ok: false, code, message },
    { status: options.status ?? STATUS_BY_CODE[code], headers: { "Cache-Control": "no-store", ...options.headers } },
  );
}

type TrackRow = {
  ticket_number: string;
  status: string;
  created_at: string;
  updated_at: string;
  final_reply: string | null;
};

export async function POST(request: Request): Promise<Response> {
  let locale = requestLocale(request);

  if (!isSameOrigin(request)) {
    console.warn("[api/track] rejected: cross-origin or missing Origin");
    return fail(locale, "INTERNAL", { status: 403, apiKey: "UNSUPPORTED" });
  }

  const limit = checkRateLimit(`track:${clientIp(request.headers)}`);
  if (!limit.allowed) {
    return fail(locale, "RATE_LIMITED", { headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return fail(locale, "VALIDATION", { status: 415, apiKey: "UNSUPPORTED" });
  }
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) {
    return fail(locale, "VALIDATION", { status: 413, apiKey: "UNSUPPORTED" });
  }

  let json: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return fail(locale, "VALIDATION", { status: 413, apiKey: "UNSUPPORTED" });
    }
    json = JSON.parse(raw);
  } catch {
    return fail(locale, "VALIDATION", { apiKey: "UNSUPPORTED" });
  }

  if (json && typeof json === "object" && hasLocale((json as { locale?: unknown }).locale)) {
    locale = (json as { locale: Locale }).locale;
  }

  const website = (json as { website?: unknown } | null)?.website;
  if (typeof website === "string" && website.trim() !== "") {
    console.warn("[api/track] rejected: honeypot filled");
    return fail(locale, "VALIDATION", { apiKey: "BOT" });
  }

  const token = verifyFormToken((json as { formToken?: unknown } | null)?.formToken as string | undefined);
  if (token === "no_key") return fail(locale, "INTERNAL");
  if (token === "too_fast") return fail(locale, "VALIDATION", { apiKey: "TOO_FAST" });
  if (token === "invalid") {
    console.warn("[api/track] rejected: invalid form token");
    return fail(locale, "VALIDATION", { apiKey: "UNSUPPORTED" });
  }

  const parsed = trackRequestSchema(getDictionary(locale).validation).safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const isFieldIssue = issue && issue.code !== "unrecognized_keys" && issue.path.length > 0;
    return isFieldIssue ? fail(locale, "VALIDATION", { message: issue.message }) : fail(locale, "VALIDATION");
  }

  // Second limit per email address, whatever the IP (in memory, per server instance): slows down
  // guessing ticket numbers for a known email. The IP limit above stays the first line of defence.
  const emailLimit = checkRateLimit(`track-email:${parsed.data.email}`, EMAIL_LIMIT);
  if (!emailLimit.allowed) {
    return fail(locale, "RATE_LIMITED", { headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return fail(locale, "INTERNAL");

  const { data, error } = await supabase.rpc("track_ticket", {
    p_number: parsed.data.ticketNumber,
    p_email: parsed.data.email,
  });
  if (error) {
    // Log the code only; never forward the upstream error.
    console.error("[api/track] track_ticket failed:", error.code);
    return fail(locale, "INTERNAL");
  }

  const row = (Array.isArray(data) ? data[0] : null) as TrackRow | null | undefined;
  if (!row) return fail(locale, "NOT_FOUND");

  const ticket: TrackedTicket = {
    number: row.ticket_number,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    reply: row.final_reply,
  };
  return Response.json({ ok: true, ticket }, { headers: { "Cache-Control": "no-store" } });
}

function methodNotAllowed(request: Request): Response {
  return fail(requestLocale(request), "INTERNAL", { status: 405, apiKey: "UNSUPPORTED", headers: { Allow: "POST" } });
}

export { methodNotAllowed as GET, methodNotAllowed as PUT, methodNotAllowed as PATCH, methodNotAllowed as DELETE };
