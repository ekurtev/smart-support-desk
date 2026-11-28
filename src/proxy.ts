import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasLocale, localeFromAcceptLanguage } from "@/i18n/config";

const SUPABASE_ORIGIN = "asqapieguklbprkbnqtr.supabase.co";
const STAFF_PREFIX = "/bg/staff";
const STAFF_LOGIN = "/bg/staff/login";

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    // 'unsafe-eval' only in next dev (React debugging); never in production.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    // Supabase REST + Realtime for the staff dashboard.
    `connect-src 'self' https://${SUPABASE_ORIGIN} wss://${SUPABASE_ORIGIN}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

function isStaffPath(pathname: string) {
  return pathname === STAFF_PREFIX || pathname.startsWith(`${STAFF_PREFIX}/`);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const segments = pathname.split("/");
  const firstSegment = segments[1] ?? "";

  // 1. Locale routing: every page lives under /bg or /en.
  if (!hasLocale(firstSegment)) {
    const locale = localeFromAcceptLanguage(request.headers.get("accept-language"));
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    const redirect = NextResponse.redirect(url, 307);
    redirect.headers.set("Vary", "Accept-Language");
    return redirect;
  }

  // The staff dashboard is Bulgarian only.
  if (firstSegment === "en" && segments[2] === "staff") {
    const url = request.nextUrl.clone();
    url.pathname = `/bg${pathname.slice(3)}`;
    return NextResponse.redirect(url, 307);
  }

  // 2. Per-request nonce CSP (Next.js reads the nonce from the request header and applies it).
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);

  const next = () => {
    // Rebuilt after cookie refreshes so the page sees the new session cookies.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  let response = next();
  if (!isStaffPath(pathname)) return response;

  // 3. Staff area: refresh the Supabase session and verify it on the server (getClaims).
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return response; // pages show a configuration error

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = next();
        response.headers.set("X-Robots-Tag", "noindex, nofollow");
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        response.headers.set("Cache-Control", "private, no-store");
      },
    },
  });

  // Do not run code between createServerClient and getClaims (Supabase SSR guide).
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const onLogin = pathname === STAFF_LOGIN;

  if (!signedIn && !onLogin) return redirectKeepingCookies(request, response, STAFF_LOGIN);
  if (signedIn && onLogin) return redirectKeepingCookies(request, response, STAFF_PREFIX);
  return response;
}

function redirectKeepingCookies(request: NextRequest, from: NextResponse, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirect = NextResponse.redirect(url, 307);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  matcher: [
    {
      // Everything except API routes, Next internals and files with an extension.
      source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
