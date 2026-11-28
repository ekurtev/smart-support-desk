import "server-only";
import { hasLocale, localeFromAcceptLanguage, type Locale } from "@/i18n/config";

// Request helpers shared by the public API routes (/api/tickets, /api/track).

/** Locale for errors raised before the body is parsed: Referer path, then Accept-Language. */
export function requestLocale(request: Request): Locale {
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

/** True only when the Origin header matches this deployment (browsers always send it on POST). */
export function isSameOrigin(request: Request): boolean {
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
