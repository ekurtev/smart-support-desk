import "server-only";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { ERROR_CODES, type ErrorCode, type TicketRequest } from "@/lib/shared/ticket-schema";

// Server-side proxy to the n8n WF-2 webhook. Adapted from the techcorp lib/server/n8n.ts pattern.
// The browser never sees N8N_BASE_URL or the secret; raw upstream errors are never forwarded.

const N8N_TIMEOUT_MS = 55_000;
const WEBHOOK_PATH = "support-ticket";

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION: 400,
  ORDER_NOT_FOUND: 404,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

type ApiMessageKey = keyof ReturnType<typeof getDictionary>["api"];

export function errorResponse(
  locale: Locale,
  code: ErrorCode,
  options: { status?: number; messageKey?: ApiMessageKey; message?: string; headers?: Record<string, string> } = {},
): Response {
  const api = getDictionary(locale).api;
  const message = options.message ?? api[options.messageKey ?? code];
  return Response.json(
    { ok: false, code, message },
    {
      status: options.status ?? STATUS_BY_CODE[code],
      headers: { "Cache-Control": "no-store", ...options.headers },
    },
  );
}

export function okResponse(body: unknown): Response {
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}

function readConfig() {
  const baseUrl = process.env.N8N_BASE_URL?.trim();
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (!baseUrl || !secret) {
    console.error("[n8n] Missing env:", { N8N_BASE_URL: !!baseUrl, N8N_WEBHOOK_SECRET: !!secret });
    return null;
  }
  return { baseUrl: baseUrl.replace(/\/+$/, ""), secret };
}

const successSchema = z.object({
  ok: z.literal(true),
  ticket: z.object({
    number: z.string().regex(/^SD-\d{6,}$/),
    expectedResponse: z.string().trim().min(1).max(120).optional().catch(undefined),
  }),
});

const upstreamErrorSchema = z.object({ ok: z.literal(false), code: z.string() });

export async function submitTicketToN8n(input: TicketRequest): Promise<Response> {
  const { locale } = input;
  const config = readConfig();
  if (!config) return errorResponse(locale, "INTERNAL");

  const payload = {
    name: input.name,
    email: input.email,
    orderNumber: input.orderNumber,
    message: input.message,
    locale,
  };

  let res: Response;
  try {
    res = await fetch(`${config.baseUrl}/webhook/${WEBHOOK_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Webhook-Secret": config.secret },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(N8N_TIMEOUT_MS),
      cache: "no-store",
      redirect: "error",
    });
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    console.error("[n8n] request failed:", timedOut ? "timeout" : (err as Error)?.name);
    return timedOut
      ? errorResponse(locale, "INTERNAL", { status: 504, messageKey: "TIMEOUT" })
      : errorResponse(locale, "INTERNAL", { status: 502 });
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  const success = successSchema.safeParse(data);
  if (res.ok && success.success) {
    const fallback = getDictionary(locale).success.fallbackExpected;
    return okResponse({
      ok: true,
      ticket: {
        number: success.data.ticket.number,
        expectedResponse: success.data.ticket.expectedResponse ?? fallback,
      },
    });
  }

  const upstream = upstreamErrorSchema.safeParse(data);
  const code =
    upstream.success && (ERROR_CODES as readonly string[]).includes(upstream.data.code)
      ? (upstream.data.code as ErrorCode)
      : null;

  if (code === "ORDER_NOT_FOUND" || code === "VALIDATION") {
    return errorResponse(locale, code);
  }

  const hint = res.status === 401 || res.status === 403 ? " (check the Header Auth credential on the webhook)" : "";
  console.error(`[n8n] unexpected upstream response: HTTP ${res.status}${hint}`);
  return errorResponse(locale, "INTERNAL", { status: 502 });
}
