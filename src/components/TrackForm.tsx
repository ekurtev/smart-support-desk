"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FocusEvent, type FormEvent } from "react";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/bg";
import {
  normalizeTicketNumber,
  TRACK_FIELDS,
  validateTrackField,
  type TrackedTicket,
  type TrackField,
  type TrackResponse,
} from "@/lib/shared/track-schema";

type TrackDict = Pick<Dictionary, "track" | "validation" | "api" | "form">;
type Values = Record<TrackField, string>;
type FieldMap<T> = Partial<Record<TrackField, T>>;

const CLIENT_TIMEOUT_MS = 20_000;
const DEBOUNCE_MS = 300;

function formatDate(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "en-GB", {
    timeZone: "Europe/Sofia",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function TrackForm({
  locale,
  formToken,
  initialNumber,
  dict,
}: {
  locale: Locale;
  formToken: string;
  initialNumber: string;
  dict: TrackDict;
}) {
  const t = dict.track;
  const [values, setValues] = useState<Values>({ ticketNumber: initialNumber, email: "" });
  const [errors, setErrors] = useState<FieldMap<string>>({});
  const [valid, setValid] = useState<FieldMap<boolean>>({});
  const [formError, setFormError] = useState<{ text: string; hint?: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<TrackedTicket | null>(null);

  const touched = useRef<FieldMap<boolean>>({});
  const attempted = useRef(false);
  const timers = useRef<FieldMap<ReturnType<typeof setTimeout>>>({});
  const inputs = useRef<FieldMap<HTMLInputElement | null>>({});
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach((x) => x && clearTimeout(x));
  }, []);

  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);

  function check(field: TrackField, value: string, show: boolean): string | null {
    const message = validateTrackField(dict.validation, field, value);
    setValid((v) => ({ ...v, [field]: message === null }));
    setErrors((e) => {
      if (message === null) {
        if (!e[field]) return e;
        const next = { ...e };
        delete next[field];
        return next;
      }
      return show ? { ...e, [field]: message } : e;
    });
    return message;
  }

  function shouldShow(field: TrackField, value: string) {
    return attempted.current || (touched.current[field] === true && value.trim() !== "");
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const field = event.target.name as TrackField;
    const value = field === "ticketNumber" ? event.target.value.toUpperCase() : event.target.value;
    setValues((v) => ({ ...v, [field]: value }));
    setFormError(null);
    const pending = timers.current[field];
    if (pending) clearTimeout(pending);
    timers.current[field] = setTimeout(() => check(field, value, shouldShow(field, value)), DEBOUNCE_MS);
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const field = event.target.name as TrackField;
    touched.current[field] = true;
    const pending = timers.current[field];
    if (pending) clearTimeout(pending);
    let value = event.target.value;
    if (field === "ticketNumber") {
      // "sd105" or "SD 000105" -> "SD-000105"
      value = normalizeTicketNumber(value);
      if (value !== event.target.value) setValues((v) => ({ ...v, ticketNumber: value }));
    }
    check(field, value, shouldShow(field, value));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    attempted.current = true;

    const firstInvalid = TRACK_FIELDS.filter((f) => check(f, values[f], true) !== null)[0];
    if (firstInvalid) {
      setFormError({ text: t.fixErrors });
      inputs.current[firstInvalid]?.focus();
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketNumber: normalizeTicketNumber(values.ticketNumber),
          email: values.email,
          locale,
          website: honeypot.current?.value ?? "",
          formToken,
        }),
        signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
      });
      let body: TrackResponse | null = null;
      try {
        body = (await res.json()) as TrackResponse;
      } catch {
        body = null;
      }
      if (body?.ok) {
        setResult(body.ticket);
        return;
      }
      if (body && !body.ok && body.code === "NOT_FOUND") {
        setFormError({ text: body.message, hint: t.notFoundHint });
        inputs.current.ticketNumber?.focus();
        return;
      }
      setFormError({ text: body && !body.ok && typeof body.message === "string" ? body.message : dict.api.INTERNAL });
    } catch (err) {
      const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
      setFormError({ text: timedOut ? dict.api.TIMEOUT : dict.api.NETWORK });
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setResult(null);
    setValues({ ticketNumber: "", email: "" });
    setErrors({});
    setValid({});
    setFormError(null);
    touched.current = {};
    attempted.current = false;
    requestAnimationFrame(() => inputs.current.ticketNumber?.focus());
  }

  if (result) {
    const status = (t.statuses as Record<string, { label: string; help: string }>)[result.status] ?? t.unknownStatus;
    return (
      <section aria-labelledby="track-result-title" className="rounded-xl border-2 border-brand bg-white p-6 shadow-sm">
        <h2 id="track-result-title" ref={resultHeading} tabIndex={-1} className="text-2xl font-bold outline-none">
          {format(t.resultTitle, { number: result.number })}
        </h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt className="text-sm font-semibold text-muted">{t.statusLabel}</dt>
            <dd className="text-xl font-bold">{status.label}</dd>
            <dd className="mt-1">{status.help}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">{t.createdLabel}</dt>
            <dd>{formatDate(result.createdAt, locale)}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">{t.updatedLabel}</dt>
            <dd>{formatDate(result.updatedAt, locale)}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm font-semibold text-muted">{t.replyLabel}</dt>
            <dd className="mt-1">
              {/* Plain text only - React escapes it; never rendered as HTML. */}
              {result.reply ? (
                <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4">{result.reply}</p>
              ) : (
                <p className="text-muted">{t.replyPending}</p>
              )}
            </dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-lg border-2 border-brand px-5 font-semibold text-brand hover:bg-blue-50"
        >
          {t.checkAnother}
        </button>
      </section>
    );
  }

  function describedBy(field: TrackField) {
    return [`track-${field}-help`, errors[field] ? `track-${field}-error` : null].filter(Boolean).join(" ");
  }

  function inputClass(field: TrackField) {
    const state = errors[field] ? "border-error bg-red-50" : valid[field] ? "border-ok" : "border-line";
    return `block w-full rounded-lg border-2 ${state} bg-white px-3 py-3 pr-11 text-base text-ink focus:border-brand`;
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="track-form-title"
      className="rounded-xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6"
    >
      <h2 id="track-form-title" className="text-xl font-bold">
        {t.formTitle}
      </h2>
      <p className="mt-1 text-muted">{t.requiredNote}</p>

      <div className="mt-5 space-y-5">
        {TRACK_FIELDS.map((field) => (
          <div key={field}>
            <label htmlFor={`track-${field}`} className="block font-semibold">
              {t.fields[field].label}
            </label>
            <p id={`track-${field}-help`} className="text-sm text-muted">
              {t.fields[field].help}
            </p>
            <div className="relative mt-1">
              <input
                id={`track-${field}`}
                name={field}
                ref={(el) => {
                  inputs.current[field] = el;
                }}
                type={field === "email" ? "email" : "text"}
                inputMode={field === "email" ? "email" : "text"}
                autoComplete={field === "email" ? "email" : "off"}
                autoCapitalize={field === "ticketNumber" ? "characters" : "none"}
                spellCheck={false}
                placeholder={field === "ticketNumber" ? "SD-000123" : undefined}
                maxLength={field === "email" ? 254 : 16}
                aria-required="true"
                aria-invalid={errors[field] ? true : undefined}
                aria-describedby={describedBy(field)}
                value={values[field]}
                onChange={handleChange}
                onBlur={handleBlur}
                className={inputClass(field)}
              />
              {valid[field] && !errors[field] ? (
                <span
                  role="img"
                  aria-label={dict.form.valid}
                  className="pointer-events-none absolute right-3 top-3 text-xl font-bold text-ok"
                >
                  ✓
                </span>
              ) : null}
            </div>
            <p id={`track-${field}-error`} aria-live="polite" className="mt-1 font-semibold text-error">
              {errors[field] ? (
                <>
                  <span aria-hidden="true">! </span>
                  {errors[field]}
                </>
              ) : null}
            </p>
          </div>
        ))}

        {/* Honeypot for bots: hidden from people and assistive technology. */}
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label htmlFor="track-website">{dict.form.honeypotLabel}</label>
          <input id="track-website" name="website" type="text" tabIndex={-1} autoComplete="off" ref={honeypot} defaultValue="" />
        </div>
      </div>

      <div aria-live="polite" className="mt-5">
        {formError ? (
          <div className="rounded-lg border-2 border-error bg-red-50 p-3 text-error">
            <p className="font-semibold">{formError.text}</p>
            {formError.hint ? <p className="mt-1">{formError.hint}</p> : null}
          </div>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-lg bg-brand px-5 text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-90 sm:w-auto"
      >
        {submitting ? (
          <svg aria-hidden="true" className="h-5 w-5 motion-safe:animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.3" />
            <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>
        ) : null}
        {submitting ? t.submitting : t.submit}
      </button>
    </form>
  );
}
