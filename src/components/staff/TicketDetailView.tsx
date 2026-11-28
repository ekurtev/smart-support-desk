"use client";

import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useState, useTransition, type ReactNode } from "react";
import { updateTicketStatus } from "@/app/[locale]/staff/actions";
import { format } from "@/i18n/config";
import type { StaffDictionary } from "@/i18n/dictionaries/staff-bg";
import {
  DETAIL_COLUMNS,
  departmentLabel,
  formatSofia,
  sentimentLabel,
  STATUS_LABELS,
  STATUSES,
  statusLabel,
  urgencyLabel,
  type TicketDetail,
} from "@/lib/shared/ticket-labels";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { LiveIndicator } from "./LiveIndicator";
import { useLiveChannel } from "./use-live-tickets";

type T = StaffDictionary["detail"];

function pct(v: number | string | null): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? `${Math.round(n * 100)}%` : null;
}

function yesNo(v: boolean | null, t: T) {
  return v === null ? t.pending : v ? t.yes : t.no;
}

function money(v: number | string | null) {
  if (v === null || v === undefined || v === "") return "-";
  const n = Number(v);
  return Number.isFinite(n) ? `€${n.toFixed(2)}` : "-";
}

/** Only http(s) URLs become links (S2-1); never rendered as an image. */
function imageLink(url: string | null, t: T) {
  if (!url) return <span>{t.none}</span>;
  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    parsed = null;
  }
  if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) return <span>{t.imageInvalid}</span>;
  return (
    <a
      href={parsed.toString()}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4"
    >
      {t.imageOpen}
    </a>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-2">
      <dt className="text-sm font-semibold text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function TextBlock({ value, t }: { value: string | null; t: T }) {
  // Plain text only - React escapes it; whitespace preserved. Never HTML.
  return value ? (
    <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3">{value}</p>
  ) : (
    <p className="text-muted">{t.pending}</p>
  );
}

const card = "rounded-xl border border-slate-300 bg-white p-5";

export function TicketDetailView({
  initial,
  backHref,
  t,
  liveLabels,
}: {
  initial: TicketDetail;
  backHref: string;
  t: T;
  liveLabels: { live: string; connecting: string; offline: string };
}) {
  const [ticket, setTicket] = useState<TicketDetail>(initial);
  // null = the dropdown follows the live status; a string = the agent picked a value and it is kept.
  const [choice, setChoice] = useState<string | null>(null);
  const selected = choice ?? ticket.status;
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const refetch = useCallback(async () => {
    const { data } = await getSupabaseBrowserClient()
      .from("tickets")
      .select(DETAIL_COLUMNS)
      .eq("id", initial.id)
      .maybeSingle();
    if (data) setTicket(data as unknown as TicketDetail);
  }, [initial.id]);

  const onChange = useCallback((payload: RealtimePostgresChangesPayload<TicketDetail>) => {
    if (payload.eventType === "UPDATE" || payload.eventType === "INSERT") {
      setTicket((prev) => ({ ...prev, ...(payload.new as TicketDetail) }));
    }
  }, []);

  const live = useLiveChannel<TicketDetail>({
    channelName: `ticket-${initial.ticket_number}`,
    filter: `ticket_number=eq.${initial.ticket_number}`,
    onChange,
    refetch,
  });

  function save() {
    if (selected === ticket.status) {
      setMessage({ kind: "error", text: t.unchanged });
      return;
    }
    const previous = ticket.status;
    const next = selected;
    setTicket((x) => ({ ...x, status: next })); // optimistic
    setMessage(null);
    startTransition(async () => {
      const res = await updateTicketStatus(ticket.id, next);
      if (res.ok) {
        setTicket((x) => ({ ...x, status: res.ticket.status, updated_at: res.ticket.updated_at }));
        setChoice(null);
        setMessage({ kind: "ok", text: format(t.saved, { status: statusLabel(res.ticket.status) }) });
      } else {
        setTicket((x) => ({ ...x, status: previous })); // rollback
        setChoice(null);
        setMessage({ kind: "error", text: format(t.saveError, { reason: res.message }) });
      }
    });
  }

  const urgent = ticket.urgency === "High";

  return (
    <div>
      <p>
        <Link href={backHref} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
          <span aria-hidden="true">&larr;&nbsp;</span>
          {t.back}
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-mono text-3xl font-bold tracking-tight">{ticket.ticket_number}</h1>
        <LiveIndicator status={live} labels={liveLabels} />
      </div>
      <p className="mt-1 text-lg">
        {statusLabel(ticket.status)}
        {urgent ? (
          <span className="ml-3 inline-flex items-center gap-1 rounded-md bg-red-50 px-2 font-bold text-error">
            <span aria-hidden="true">!</span> {t.urgent}
          </span>
        ) : null}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section aria-labelledby="sec-message" className={card}>
            <h2 id="sec-message" className="text-xl font-bold">
              {t.message}
            </h2>
            <div className="mt-3">
              <TextBlock value={ticket.message} t={t} />
            </div>
            <dl className="mt-2">
              <Field label={t.image}>{imageLink(ticket.image_url, t)}</Field>
            </dl>
          </section>

          <section aria-labelledby="sec-triage" className={card}>
            <h2 id="sec-triage" className="text-xl font-bold">
              {t.triage}
            </h2>
            <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label={t.summary}>
                  <TextBlock value={ticket.ai_summary} t={t} />
                </Field>
              </div>
              <Field label={t.sentiment}>
                {sentimentLabel(ticket.sentiment)}
                {pct(ticket.sentiment_strength) || pct(ticket.sentiment_confidence) ? (
                  <span className="text-muted">
                    {" "}
                    ({t.strength} {pct(ticket.sentiment_strength) ?? "-"}, {t.confidence} {pct(ticket.sentiment_confidence) ?? "-"})
                  </span>
                ) : null}
              </Field>
              <Field label={t.department}>{departmentLabel(ticket.department)}</Field>
              <Field label={t.urgency}>{urgencyLabel(ticket.urgency)}</Field>
              <Field label={t.language}>{ticket.language ?? "-"}</Field>
            </dl>
          </section>

          <section aria-labelledby="sec-policy" className={card}>
            <h2 id="sec-policy" className="text-xl font-bold">
              {t.policy}
            </h2>
            <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
              <Field label={t.rule}>{ticket.policy_rule ?? "-"}</Field>
              <Field label={t.reason}>{ticket.status_reason ?? "-"}</Field>
              <Field label={t.refundRequested}>{yesNo(ticket.refund_requested, t)}</Field>
              <Field label={t.refundAmount}>{money(ticket.refund_amount_eur)}</Field>
              <Field label={t.defect}>{yesNo(ticket.defect_reported, t)}</Field>
              <Field label={t.kb}>{yesNo(ticket.answer_found_in_kb, t)}</Field>
            </dl>
          </section>

          <section aria-labelledby="sec-replies" className={card}>
            <h2 id="sec-replies" className="text-xl font-bold">
              {t.replies}
            </h2>
            <dl className="mt-2">
              <Field label={t.draft}>
                <TextBlock value={ticket.ai_draft_reply} t={t} />
              </Field>
              <Field label={t.final}>
                <TextBlock value={ticket.final_reply} t={t} />
              </Field>
              <Field label={t.handledBy}>{ticket.handled_by ?? "-"}</Field>
            </dl>
          </section>
        </div>

        <div className="space-y-6">
          <section aria-labelledby="sec-status" className={card}>
            <h2 id="sec-status" className="text-xl font-bold">
              {t.statusSection}
            </h2>
            <p className="mt-2">
              {t.currentStatus}: <strong>{statusLabel(ticket.status)}</strong>{" "}
              <span className="text-sm text-muted">
                ({t.systemValue}: {ticket.status})
              </span>
            </p>
            <label htmlFor="new-status" className="mt-4 block font-semibold">
              {t.newStatus}
            </label>
            <select
              id="new-status"
              value={selected}
              aria-describedby="status-hint"
              onChange={(e) => setChoice(e.target.value)}
              className="mt-1 block min-h-11 w-full rounded-lg border-2 border-line bg-white px-3 text-base focus:border-brand"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <p id="status-hint" className="mt-2 text-sm text-muted">
              {t.sentHint}
            </p>
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-90"
            >
              {pending ? t.saving : t.save}
            </button>
            <div aria-live="polite" className="mt-3">
              {message ? (
                <p
                  className={`rounded-lg border-2 p-3 font-semibold ${
                    message.kind === "ok" ? "border-ok bg-green-50 text-ok" : "border-error bg-red-50 text-error"
                  }`}
                >
                  {message.text}
                </p>
              ) : null}
            </div>
          </section>

          <section aria-labelledby="sec-customer" className={card}>
            <h2 id="sec-customer" className="text-xl font-bold">
              {t.customer}
            </h2>
            <dl className="mt-2">
              <Field label={t.name}>{ticket.customer_name}</Field>
              <Field label={t.email}>
                <span className="break-all">{ticket.customer_email}</span>
              </Field>
              <Field label={t.order}>
                <span className="font-mono">{ticket.order_number}</span>
              </Field>
              <Field label={t.created}>{formatSofia(ticket.created_at)}</Field>
              <Field label={t.updated}>{formatSofia(ticket.updated_at)}</Field>
              <Field label={t.uiLocale}>{ticket.ui_locale ?? "-"}</Field>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
