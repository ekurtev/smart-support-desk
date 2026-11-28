// Ticket enums (stored in English as defined in the brief) and their Bulgarian labels for the staff UI.

export const STATUSES = [
  "New",
  "Auto-answered",
  "Waiting for approval",
  "Approved & sent",
  "Rejected",
  "Manual review",
  "Closed",
] as const;
export type TicketStatus = (typeof STATUSES)[number];

export const DEPARTMENTS = [
  "Technical support",
  "Returns & refunds",
  "Shipping & delivery",
  "Billing & invoices",
  "Other",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const URGENCIES = ["High", "Medium", "Low"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  New: "Ново",
  "Auto-answered": "Автоматичен отговор",
  "Waiting for approval": "Чака одобрение",
  "Approved & sent": "Одобрено и изпратено",
  Rejected: "Отказано",
  "Manual review": "Ръчен преглед",
  Closed: "Затворено",
};

export const DEPARTMENT_LABELS: Record<Department, string> = {
  "Technical support": "Техническа поддръжка",
  "Returns & refunds": "Връщане и възстановяване",
  "Shipping & delivery": "Доставка",
  "Billing & invoices": "Плащания и фактури",
  Other: "Друго",
};

export const URGENCY_LABELS: Record<Urgency, string> = { High: "Висока", Medium: "Средна", Low: "Ниска" };

export const SENTIMENT_LABELS: Record<string, string> = {
  Positive: "Положително",
  Neutral: "Неутрално",
  Negative: "Отрицателно",
};

export const NO_DEPARTMENT = "Без отдел";
export const NO_URGENCY = "Неопределена";

/** "Open" = every status except Closed, Approved & sent and Rejected (also documented in CLAUDE.md). */
export const CLOSED_STATUSES: ReadonlySet<string> = new Set(["Closed", "Approved & sent", "Rejected"]);
export const isOpen = (status: string) => !CLOSED_STATUSES.has(status);

export const statusLabel = (s: string | null) => (s && s in STATUS_LABELS ? STATUS_LABELS[s as TicketStatus] : (s ?? "-"));
export const departmentLabel = (d: string | null) =>
  d && d in DEPARTMENT_LABELS ? DEPARTMENT_LABELS[d as Department] : (d ?? NO_DEPARTMENT);
export const urgencyLabel = (u: string | null) => (u && u in URGENCY_LABELS ? URGENCY_LABELS[u as Urgency] : (u ?? NO_URGENCY));
export const sentimentLabel = (s: string | null) => (s && s in SENTIMENT_LABELS ? SENTIMENT_LABELS[s] : (s ?? "-"));

export type TicketListItem = {
  id: string;
  ticket_number: string;
  created_at: string;
  updated_at: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  department: string | null;
  urgency: string | null;
  sentiment: string | null;
  status: string;
  policy_rule: string | null;
};

export type TicketDetail = TicketListItem & {
  message: string;
  image_url: string | null;
  language: string | null;
  ui_locale: string | null;
  sentiment_strength: number | string | null;
  sentiment_confidence: number | string | null;
  ai_summary: string | null;
  ai_draft_reply: string | null;
  final_reply: string | null;
  refund_requested: boolean | null;
  refund_amount_eur: number | string | null;
  defect_reported: boolean | null;
  answer_found_in_kb: boolean | null;
  status_reason: string | null;
  handled_by: string | null;
};

export const LIST_COLUMNS =
  "id,ticket_number,created_at,updated_at,order_number,customer_name,customer_email,department,urgency,sentiment,status,policy_rule";
export const DETAIL_COLUMNS = `${LIST_COLUMNS},message,image_url,language,ui_locale,sentiment_strength,sentiment_confidence,ai_summary,ai_draft_reply,final_reply,refund_requested,refund_amount_eur,defect_reported,answer_found_in_kb,status_reason,handled_by`;

/** High urgency first, then newest first. */
export function compareTickets(a: TicketListItem, b: TicketListItem): number {
  const ra = a.urgency === "High" ? 0 : 1;
  const rb = b.urgency === "High" ? 0 : 1;
  if (ra !== rb) return ra - rb;
  return b.created_at.localeCompare(a.created_at);
}

const dateTime = new Intl.DateTimeFormat("bg-BG", {
  timeZone: "Europe/Sofia",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** Date and time in Europe/Sofia, e.g. "28.11.2026 г., 12:05". */
export function formatSofia(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : dateTime.format(d);
}

export const TICKET_NUMBER_RE = /^SD-\d{6,}$/;
