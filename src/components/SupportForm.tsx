"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type FocusEvent, type FormEvent } from "react";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/bg";
import {
  emailTypoHint,
  FIELD_NAMES,
  MESSAGE_MAX,
  MESSAGE_WARN_AT,
  normalizeOrderNumber,
  validateField,
  type FieldName,
  type TicketResponse,
} from "@/lib/shared/ticket-schema";

type FormDict = Pick<Dictionary, "form" | "validation" | "api" | "success">;
type Values = Record<FieldName, string>;
type FieldMap<T> = Partial<Record<FieldName, T>>;

const CLIENT_TIMEOUT_MS = 65_000;
const DEBOUNCE_MS = 300;
const EMPTY: Values = { name: "", email: "", orderNumber: "", message: "" };

const AUTOCOMPLETE: Record<FieldName, string> = {
  name: "name",
  email: "email",
  orderNumber: "off",
  message: "off",
};

export function SupportForm({ locale, formToken, dict }: { locale: Locale; formToken: string; dict: FormDict }) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<FieldMap<string>>({});
  const [valid, setValid] = useState<FieldMap<boolean>>({});
  const [emailHint, setEmailHint] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ number: string; expectedResponse: string } | null>(null);

  const touched = useRef<FieldMap<boolean>>({});
  const attempted = useRef(false);
  const timers = useRef<FieldMap<ReturnType<typeof setTimeout>>>({});
  const inputs = useRef<FieldMap<HTMLInputElement | HTMLTextAreaElement | null>>({});
  const successHeading = useRef<HTMLHeadingElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach((t) => t && clearTimeout(t));
  }, []);

  useEffect(() => {
    if (success) successHeading.current?.focus();
  }, [success]);

  /** Validates one field. Errors are shown only when `show`; clearing and the tick are always live. */
  function check(field: FieldName, value: string, show: boolean): string | null {
    const message = validateField(dict.validation, field, value);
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
    if (field === "email") setEmailHint(message === null || value.includes("@") ? emailTypoHint(value) : null);
    return message;
  }

  function shouldShow(field: FieldName, value: string) {
    return attempted.current || (touched.current[field] === true && value.trim() !== "");
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const field = event.target.name as FieldName;
    const value = field === "orderNumber" ? event.target.value.toUpperCase() : event.target.value;
    setValues((v) => ({ ...v, [field]: value }));
    setFormError(null);
    const pending = timers.current[field];
    if (pending) clearTimeout(pending);
    timers.current[field] = setTimeout(() => check(field, value, shouldShow(field, value)), DEBOUNCE_MS);
  }

  function handleBlur(event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const field = event.target.name as FieldName;
    touched.current[field] = true;
    const pending = timers.current[field];
    if (pending) clearTimeout(pending);
    let value = event.target.value;
    if (field === "orderNumber") {
      // "ht10421" or "HT 10421" -> "HT-10421"
      value = normalizeOrderNumber(value);
      if (value !== event.target.value) setValues((v) => ({ ...v, orderNumber: value }));
    }
    check(field, value, shouldShow(field, value));
  }

  function applyEmailHint() {
    if (!emailHint) return;
    setValues((v) => ({ ...v, email: emailHint }));
    check("email", emailHint, true);
    setEmailHint(null);
    inputs.current.email?.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    attempted.current = true;

    const firstInvalid = FIELD_NAMES.filter((f) => check(f, values[f], true) !== null)[0];
    if (firstInvalid) {
      setFormError(dict.form.fixErrors);
      inputs.current[firstInvalid]?.focus();
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          locale,
          website: honeypot.current?.value ?? "",
          formToken,
        }),
        signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
      });
      let body: TicketResponse | null = null;
      try {
        body = (await res.json()) as TicketResponse;
      } catch {
        body = null;
      }

      if (body?.ok) {
        setSuccess({
          number: body.ticket.number,
          expectedResponse: body.ticket.expectedResponse || dict.success.fallbackExpected,
        });
        return;
      }

      const message = body && !body.ok && typeof body.message === "string" ? body.message : dict.api.INTERNAL;
      setFormError(message);
      if (body && !body.ok && body.code === "ORDER_NOT_FOUND") {
        setErrors((e) => ({ ...e, orderNumber: dict.form.orderFieldCheck, email: dict.form.emailFieldCheck }));
        setValid((v) => ({ ...v, orderNumber: false, email: false }));
        inputs.current.orderNumber?.focus();
      }
    } catch (err) {
      const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
      setFormError(timedOut ? dict.api.TIMEOUT : dict.api.NETWORK);
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setValues(EMPTY);
    setErrors({});
    setValid({});
    setEmailHint(null);
    setFormError(null);
    setSuccess(null);
    touched.current = {};
    attempted.current = false;
    requestAnimationFrame(() => inputs.current.name?.focus());
  }

  if (success) {
    return (
      <section aria-labelledby="success-title" className="rounded-xl border-2 border-ok bg-white p-6 shadow-sm">
        <h2 id="success-title" ref={successHeading} tabIndex={-1} className="text-2xl font-bold text-ok outline-none">
          <span aria-hidden="true">✓ </span>
          {dict.success.title}
        </h2>
        <dl className="mt-4 space-y-3">
          <div>
            <dt className="text-sm font-semibold text-muted">{dict.success.numberLabel}</dt>
            <dd className="font-mono text-2xl font-bold tracking-wide">{success.number}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">{dict.success.expectedLabel}</dt>
            <dd className="text-lg font-semibold">{success.expectedResponse}</dd>
          </div>
        </dl>
        <p className="mt-4">{dict.success.email}</p>
        <p className="mt-2 text-muted">{dict.success.hours}</p>
        <p className="mt-2 text-muted">{dict.success.keepNumber}</p>
        <p className="mt-2">
          <Link
            href={`/${locale}/track?number=${encodeURIComponent(success.number)}`}
            className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4"
          >
            {dict.success.track}
          </Link>
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-lg border-2 border-brand px-5 font-semibold text-brand hover:bg-blue-50"
        >
          {dict.success.again}
        </button>
      </section>
    );
  }

  const messageLength = values.message.length;
  const messageWarn = messageLength >= MESSAGE_WARN_AT;

  function describedBy(field: FieldName, extra: string[] = []) {
    return [`${field}-help`, ...extra, errors[field] ? `${field}-error` : null].filter(Boolean).join(" ");
  }

  function inputClass(field: FieldName) {
    const state = errors[field]
      ? "border-error bg-red-50"
      : valid[field]
        ? "border-ok"
        : "border-line";
    return `block w-full rounded-lg border-2 ${state} bg-white px-3 py-3 pr-11 text-base text-ink focus:border-brand`;
  }

  function tick(field: FieldName) {
    if (!valid[field] || errors[field]) return null;
    return (
      <span
        role="img"
        aria-label={dict.form.valid}
        className="pointer-events-none absolute right-3 top-3 text-xl font-bold text-ok"
      >
        ✓
      </span>
    );
  }

  function errorText(field: FieldName) {
    return (
      <p id={`${field}-error`} aria-live="polite" className="mt-1 min-h-0 font-semibold text-error">
        {errors[field] ? (
          <>
            <span aria-hidden="true">! </span>
            {errors[field]}
          </>
        ) : null}
      </p>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-labelledby="form-title" className="rounded-xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
      <h2 id="form-title" className="text-xl font-bold">
        {dict.form.title}
      </h2>
      <p className="mt-1 text-muted">{dict.form.requiredNote}</p>

      <div className="mt-5 space-y-5">
        {(["name", "email", "orderNumber"] as const).map((field) => (
          <div key={field}>
            <label htmlFor={field} className="block font-semibold">
              {dict.form.fields[field].label}
            </label>
            <p id={`${field}-help`} className="text-sm text-muted">
              {dict.form.fields[field].help}
            </p>
            <div className="relative mt-1">
              <input
                id={field}
                name={field}
                ref={(el) => {
                  inputs.current[field] = el;
                }}
                type={field === "email" ? "email" : "text"}
                inputMode={field === "email" ? "email" : "text"}
                autoComplete={AUTOCOMPLETE[field]}
                autoCapitalize={field === "orderNumber" ? "characters" : field === "email" ? "none" : "words"}
                spellCheck={false}
                placeholder={field === "orderNumber" ? "HT-12345" : undefined}
                maxLength={field === "email" ? 254 : field === "orderNumber" ? 12 : 100}
                aria-required="true"
                aria-invalid={errors[field] ? true : undefined}
                aria-describedby={describedBy(field, field === "email" && emailHint ? ["email-hint"] : [])}
                value={values[field]}
                onChange={handleChange}
                onBlur={handleBlur}
                className={inputClass(field)}
              />
              {tick(field)}
            </div>
            {field === "email" && emailHint ? (
              <p id="email-hint" aria-live="polite" className="mt-2 flex flex-wrap items-center gap-2">
                <span>{format(dict.form.emailHint, { email: emailHint })}</span>
                <button
                  type="button"
                  onClick={applyEmailHint}
                  className="inline-flex min-h-11 items-center rounded-md border-2 border-brand px-3 font-semibold text-brand hover:bg-blue-50"
                >
                  {dict.form.emailHintApply}
                </button>
              </p>
            ) : null}
            {errorText(field)}
          </div>
        ))}

        <div>
          <label htmlFor="message" className="block font-semibold">
            {dict.form.fields.message.label}
          </label>
          <p id="message-help" className="text-sm text-muted">
            {dict.form.fields.message.help}
          </p>
          <div className="relative mt-1">
            <textarea
              id="message"
              name="message"
              ref={(el) => {
                inputs.current.message = el;
              }}
              rows={6}
              maxLength={MESSAGE_MAX}
              aria-required="true"
              aria-invalid={errors.message ? true : undefined}
              aria-describedby={describedBy("message", ["message-counter"])}
              value={values.message}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`${inputClass("message")} min-h-36 resize-y`}
            />
            {tick("message")}
          </div>
          <p
            id="message-counter"
            aria-live={messageWarn ? "polite" : "off"}
            className={`mt-1 text-sm ${messageWarn ? "font-semibold text-warn" : "text-muted"}`}
          >
            {messageWarn
              ? format(dict.form.counterWarning, { left: MESSAGE_MAX - messageLength })
              : format(dict.form.counter, { count: messageLength, max: MESSAGE_MAX })}
          </p>
          {errorText("message")}
        </div>

        {/* Honeypot for bots: hidden from people and assistive technology. */}
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label htmlFor="website">{dict.form.honeypotLabel}</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" ref={honeypot} defaultValue="" />
        </div>
      </div>

      <div aria-live="polite" className="mt-5">
        {formError ? (
          <p className="rounded-lg border-2 border-error bg-red-50 p-3 font-semibold text-error">{formError}</p>
        ) : null}
      </div>

      <p className="mt-5 text-sm text-muted">
        {dict.form.aiNote}{" "}
        <Link href={`/${locale}/ai-transparency`} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
          {dict.form.aiLink}
        </Link>
      </p>

      <button
        type="submit"
        disabled={submitting}
        aria-describedby={submitting ? "loading-note" : undefined}
        className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-lg bg-brand px-5 text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-90 sm:w-auto"
      >
        {submitting ? (
          <svg aria-hidden="true" className="h-5 w-5 motion-safe:animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.3" />
            <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>
        ) : null}
        {submitting ? dict.form.submitting : dict.form.submit}
      </button>
      <p id="loading-note" role="status" className="mt-2 text-muted">
        {submitting ? dict.form.loadingNote : ""}
      </p>

      <p className="mt-2 text-sm text-muted">
        {dict.form.privacyNote}{" "}
        <Link href={`/${locale}/privacy`} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
          {dict.form.privacyLink}
        </Link>
      </p>
    </form>
  );
}
