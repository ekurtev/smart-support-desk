// Shared by the browser (live validation) and the API route (source of truth).
import { z } from "zod";
import type { Dictionary } from "@/i18n/dictionaries/bg";

export type ValidationMessages = Dictionary["validation"];

export const FIELD_NAMES = ["name", "email", "orderNumber", "message"] as const;
export type FieldName = (typeof FIELD_NAMES)[number];

export const MESSAGE_MAX = 2000;
export const MESSAGE_WARN_AT = 1800;
export const NAME_MAX = 100;
export const EMAIL_MAX = 254;

// Letters (Latin and Cyrillic, incl. accents), spaces, hyphen and apostrophe; must start with a letter.
const NAME_RE = /^[\p{Script=Latin}\p{Script=Cyrillic}][\p{Script=Latin}\p{Script=Cyrillic}\p{M} '’-]*$/u;
const ORDER_RE = /^HT-\d{5}$/;
const LINK_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
// Control characters except \n and \t, plus zero-width / BOM characters.
const CONTROL_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F​-‍⁠﻿]/g;

/** Single-line fields: NFC, strip control and zero-width characters, collapse whitespace, trim. */
export function normalizeLine(value: string): string {
  return value.normalize("NFC").replace(CONTROL_RE, "").replace(/\s+/g, " ").trim();
}

/** Message: NFC, strip control and zero-width characters, collapse spaces, max 2 consecutive newlines, trim. */
export function normalizeMessage(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_RE, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Accepts "ht10421", "HT 10421" or "HT-10421" and returns "HT-10421". */
export function normalizeOrderNumber(value: string): string {
  const upper = normalizeLine(value).toUpperCase();
  const match = /^HT\s*-?\s*(\d{5})$/.exec(upper);
  return match ? `HT-${match[1]}` : upper;
}

export function countLinks(value: string): number {
  return value.match(LINK_RE)?.length ?? 0;
}

function isOnlyLinks(value: string): boolean {
  return countLinks(value) > 0 && value.replace(LINK_RE, "").replace(/[\s\p{P}]/gu, "") === "";
}

export function fieldSchemas(m: ValidationMessages) {
  return {
    name: z
      .string()
      .transform(normalizeLine)
      .pipe(
        z
          .string()
          .min(1, m.nameRequired)
          .min(2, m.nameMin)
          .max(NAME_MAX, m.nameMax)
          .regex(NAME_RE, m.nameChars),
      ),
    email: z
      .string()
      .transform((v) => normalizeLine(v).toLowerCase())
      .pipe(z.string().min(1, m.emailRequired).max(EMAIL_MAX, m.emailMax))
      .pipe(z.email(m.emailInvalid)),
    orderNumber: z
      .string()
      .transform(normalizeOrderNumber)
      .pipe(z.string().min(1, m.orderRequired).regex(ORDER_RE, m.orderFormat)),
    message: z
      .string()
      .transform(normalizeMessage)
      .pipe(
        z
          .string()
          .min(1, m.messageRequired)
          .min(10, m.messageMin)
          .max(MESSAGE_MAX, m.messageMax)
          .refine((v) => !isOnlyLinks(v), m.messageLinksOnly)
          .refine((v) => countLinks(v) <= 3, m.messageTooManyLinks),
      ),
  };
}

/** Full request schema used by the API route. Unknown keys are rejected. */
export function ticketRequestSchema(m: ValidationMessages) {
  const f = fieldSchemas(m);
  return z.strictObject({
    name: f.name,
    email: f.email,
    orderNumber: f.orderNumber,
    message: f.message,
    locale: z.enum(["bg", "en"]),
    website: z.string().max(500).optional(),
    formToken: z.string().max(200).optional(),
  });
}

export type TicketRequest = z.output<ReturnType<typeof ticketRequestSchema>>;

/** Validates one field and returns the first error message, or null when valid. */
export function validateField(m: ValidationMessages, field: FieldName, value: string): string | null {
  const result = fieldSchemas(m)[field].safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? m.nameRequired);
}

const DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gamil.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "abv.gb": "abv.bg",
  "abv.bgg": "abv.bg",
};

/** Returns a corrected email for common domain typos, or null. */
export function emailTypoHint(email: string): string | null {
  const value = normalizeLine(email).toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 1) return null;
  const fix = DOMAIN_TYPOS[value.slice(at + 1)];
  return fix ? `${value.slice(0, at)}@${fix}` : null;
}

export const ERROR_CODES = ["VALIDATION", "ORDER_NOT_FOUND", "RATE_LIMITED", "INTERNAL"] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type TicketSuccess = { ok: true; ticket: { number: string; expectedResponse: string } };
export type TicketFailure = { ok: false; code: ErrorCode; message: string };
export type TicketResponse = TicketSuccess | TicketFailure;
