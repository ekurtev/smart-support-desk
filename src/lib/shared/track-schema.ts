// "Track a request": shared by the browser (live validation) and /api/track (source of truth).
import { z } from "zod";
import { fieldSchemas, normalizeLine, type ValidationMessages } from "@/lib/shared/ticket-schema";

export const TRACK_FIELDS = ["ticketNumber", "email"] as const;
export type TrackField = (typeof TRACK_FIELDS)[number];

const TICKET_RE = /^SD-\d{6,9}$/;

/** Accepts "sd123", "SD 000123" or "SD-000123" and returns "SD-000123". */
export function normalizeTicketNumber(value: string): string {
  const upper = normalizeLine(value).toUpperCase();
  const match = /^SD\s*-?\s*(\d{1,9})$/.exec(upper);
  return match ? `SD-${match[1].padStart(6, "0")}` : upper;
}

export function trackFieldSchemas(m: ValidationMessages) {
  return {
    ticketNumber: z
      .string()
      .transform(normalizeTicketNumber)
      .pipe(z.string().min(1, m.ticketRequired).regex(TICKET_RE, m.ticketFormat)),
    email: fieldSchemas(m).email,
  };
}

/** Full request schema used by /api/track. Unknown keys are rejected. */
export function trackRequestSchema(m: ValidationMessages) {
  const f = trackFieldSchemas(m);
  return z.strictObject({
    ticketNumber: f.ticketNumber,
    email: f.email,
    locale: z.enum(["bg", "en"]),
    website: z.string().max(500).optional(),
    formToken: z.string().max(200).optional(),
  });
}

export function validateTrackField(m: ValidationMessages, field: TrackField, value: string): string | null {
  const result = trackFieldSchemas(m)[field].safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? m.ticketRequired);
}

export const TRACK_ERROR_CODES = ["VALIDATION", "NOT_FOUND", "RATE_LIMITED", "INTERNAL"] as const;
export type TrackErrorCode = (typeof TRACK_ERROR_CODES)[number];

export type TrackedTicket = {
  number: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  /** Only for Auto-answered, Approved & sent and Rejected (decided in the database). */
  reply: string | null;
};

export type TrackResponse = { ok: true; ticket: TrackedTicket } | { ok: false; code: TrackErrorCode; message: string };
