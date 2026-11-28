import { hasLocale, localeFromAcceptLanguage, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { verifyFormToken } from "@/lib/server/form-token";
import { errorResponse, submitTicketToN8n } from "@/lib/server/n8n";
import { checkRateLimit, clientIp } from "@/lib/server/rate-limit";
import { ticketRequestSchema } from "@/lib/shared/ticket-schema";

// n8n may take up to 55 s; leave headroom for our own work.
export const maxDuration = 60;

const MAX_BODY_BYTES = 8 * 1024;

/** Locale for errors raised before the body is parsed: Referer path, then Accept-Language. */
function requestLocale(request: Request): Locale {
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const first = new URL(referer).pathname.split("/")[1];
      if (hasLocale(first)) return first;
    } catch {
      // ignore malformed Referer
    }
  }
  return localeFromAcceptLanguage(request.headers.get("accept-language"));
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = new Set<string>([new URL(request.url).origin]);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
    allowed.add(`${proto}://${host}`);
  }
  return allowed.has(origin);
}

export async function POST(request: Request): Promise<Response> {
  let locale = requestLocale(request);

  if (!isSameOrigin(request)) {
    console.warn("[api/tickets] rejected: cross-origin or missing Origin");
    return errorResponse(locale, "INTERNAL", { status: 403, messageKey: "UNSUPPORTED" });
  }

  const limit = checkRateLimit(clientIp(request.headers));
  if (!limit.allowed) {
    return errorResponse(locale, "RATE_LIMITED", { headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return errorResponse(locale, "VALIDATION", { status: 415, messageKey: "UNSUPPORTED" });
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return errorResponse(locale, "VALIDATION", { status: 413, messageKey: "TOO_LARGE" });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return errorResponse(locale, "VALIDATION", { messageKey: "UNSUPPORTED" });
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return errorResponse(locale, "VALIDATION", { status: 413, messageKey: "TOO_LARGE" });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return errorResponse(locale, "VALIDATION", { messageKey: "UNSUPPORTED" });
  }

  if (json && typeof json === "object" && hasLocale((json as { locale?: unknown }).locale)) {
    locale = (json as { locale: Locale }).locale;
  }

  // Honeypot: a filled hidden field means a bot. Generic message, no hint, n8n is not called.
  const website = (json as { website?: unknown } | null)?.website;
  if (typeof website === "string" && website.trim() !== "") {
    console.warn("[api/tickets] rejected: honeypot filled");
    return errorResponse(locale, "VALIDATION", { messageKey: "BOT" });
  }

  const token = verifyFormToken((json as { formToken?: unknown } | null)?.formToken as string | undefined);
  if (token === "no_key") return errorResponse(locale, "INTERNAL");
  if (token === "too_fast") return errorResponse(locale, "VALIDATION", { messageKey: "TOO_FAST" });
  if (token === "invalid") {
    console.warn("[api/tickets] rejected: invalid form token");
    return errorResponse(locale, "VALIDATION", { messageKey: "UNSUPPORTED" });
  }

  const parsed = ticketRequestSchema(getDictionary(locale).validation).safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const isFieldIssue = issue && issue.code !== "unrecognized_keys" && issue.path.length > 0;
    return isFieldIssue
      ? errorResponse(locale, "VALIDATION", { message: issue.message })
      : errorResponse(locale, "VALIDATION");
  }

  // Prompt-injection text is intentionally NOT filtered here: WF-2 detects and logs it (security_log).
  return submitTicketToN8n(parsed.data);
}

function methodNotAllowed(request: Request): Response {
  return errorResponse(requestLocale(request), "INTERNAL", {
    status: 405,
    messageKey: "UNSUPPORTED",
    headers: { Allow: "POST" },
  });
}

export { methodNotAllowed as GET, methodNotAllowed as PUT, methodNotAllowed as PATCH, methodNotAllowed as DELETE };
