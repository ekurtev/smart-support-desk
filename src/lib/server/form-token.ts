import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Signed timestamp that proves the form was rendered by our page at least MIN_AGE_MS ago.
// No maximum age on purpose (WCAG 2.2.3 No Timing). The key is derived from
// N8N_WEBHOOK_SECRET with a fixed label, so no extra env variable is needed.
const MIN_AGE_MS = 2_000;
const LABEL = "ssd-form-token-v1";

function key(): Buffer | null {
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (!secret) return null;
  return createHmac("sha256", secret).update(LABEL).digest();
}

function sign(k: Buffer, issuedAt: string): string {
  return createHmac("sha256", k).update(`ft1.${issuedAt}`).digest("base64url");
}

export function issueFormToken(now = Date.now()): string {
  const k = key();
  if (!k) return "";
  const issuedAt = String(now);
  return `${issuedAt}.${sign(k, issuedAt)}`;
}

export type FormTokenCheck = "ok" | "invalid" | "too_fast" | "no_key";

export function verifyFormToken(token: string | undefined, now = Date.now()): FormTokenCheck {
  const k = key();
  if (!k) return "no_key";
  if (!token) return "invalid";
  const [issuedAt, signature, extra] = token.split(".");
  if (!issuedAt || !signature || extra !== undefined || !/^\d{13}$/.test(issuedAt)) return "invalid";

  const expected = Buffer.from(sign(k, issuedAt));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";

  const age = now - Number(issuedAt);
  if (age < -60_000) return "invalid"; // issued in the future (clock skew tolerance 60 s)
  if (age < MIN_AGE_MS) return "too_fast";
  return "ok";
}
