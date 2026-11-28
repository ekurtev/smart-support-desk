"use client";

import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format } from "@/i18n/config";
import type { StaffDictionary } from "@/i18n/dictionaries/staff-bg";
import {
  compareTickets,
  DEPARTMENT_LABELS,
  DEPARTMENTS,
  departmentLabel,
  formatSofia,
  isOpen,
  LIST_COLUMNS,
  NO_DEPARTMENT,
  NO_URGENCY,
  sentimentLabel,
  STATUS_LABELS,
  STATUSES,
  statusLabel,
  URGENCIES,
  URGENCY_LABELS,
  urgencyLabel,
  type TicketListItem,
} from "@/lib/shared/ticket-labels";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { LiveIndicator } from "./LiveIndicator";
import { useLiveChannel } from "./use-live-tickets";

type Filters = { status: string; department: string; urgency: string; q: string };
const FILTER_KEYS = ["status", "department", "urgency", "q"] as const;

const selectClass =
  "mt-1 block min-h-11 w-full rounded-lg border-2 border-line bg-white px-3 text-base text-ink focus:border-brand";

function pick(list: TicketListItem[], row: TicketListItem): TicketListItem[] {
  const i = list.findIndex((t) => t.id === row.id);
  if (i === -1) return [row, ...list];
  const next = list.slice();
  next[i] = { ...next[i], ...row };
  return next;
}

export function StaffDashboard({ initialTickets, t }: { initialTickets: TicketListItem[]; t: StaffDictionary["dashboard"] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tickets, setTickets] = useState<TicketListItem[]>(initialTickets);
  const [announcement, setAnnouncement] = useState("");

  const filters: Filters = {
    status: searchParams.get("status") ?? "",
    department: searchParams.get("department") ?? "",
    urgency: searchParams.get("urgency") ?? "",
    q: searchParams.get("q") ?? "",
  };
  const [query, setQuery] = useState(filters.q);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setFilter = useCallback(
    (key: keyof Filters, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const refetch = useCallback(async () => {
    const { data, error } = await getSupabaseBrowserClient()
      .from("tickets")
      .select(LIST_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(500);
    if (!error && data) setTickets(data as unknown as TicketListItem[]);
  }, []);

  const onChange = useCallback(
    (payload: RealtimePostgresChangesPayload<TicketListItem>) => {
      if (payload.eventType === "DELETE") {
        const oldId = (payload.old as Partial<TicketListItem>).id;
        if (oldId) setTickets((list) => list.filter((x) => x.id !== oldId));
        return;
      }
      const row = payload.new as TicketListItem;
      setTickets((list) => pick(list, row));
      setAnnouncement(
        payload.eventType === "INSERT"
          ? `${format(t.announceNew, { number: row.ticket_number })}${row.urgency === "High" ? ` - ${t.urgent}` : ""}`
          : format(t.announceUpdate, { number: row.ticket_number, status: statusLabel(row.status) }),
      );
    },
    [t],
  );

  const live = useLiveChannel<TicketListItem>({ channelName: "staff-tickets", onChange, refetch });

  const shown = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return tickets
      .filter((x) => !filters.status || x.status === filters.status)
      .filter((x) => !filters.department || x.department === filters.department)
      .filter((x) => !filters.urgency || x.urgency === filters.urgency)
      .filter(
        (x) =>
          !q ||
          x.ticket_number.toLowerCase().includes(q) ||
          x.customer_name.toLowerCase().includes(q) ||
          x.order_number.toLowerCase().includes(q),
      )
      .sort(compareTickets);
  }, [tickets, filters.status, filters.department, filters.urgency, filters.q]);

  const stats = useMemo(() => {
    const open = tickets.filter((x) => isOpen(x.status));
    const byDepartment = new Map<string, number>();
    const byUrgency = new Map<string, number>();
    for (const d of DEPARTMENTS) byDepartment.set(DEPARTMENT_LABELS[d], 0);
    for (const u of URGENCIES) byUrgency.set(URGENCY_LABELS[u], 0);
    for (const x of open) {
      const d = departmentLabel(x.department);
      byDepartment.set(d, (byDepartment.get(d) ?? 0) + 1);
      const u = urgencyLabel(x.urgency);
      byUrgency.set(u, (byUrgency.get(u) ?? 0) + 1);
    }
    if (!byDepartment.get(NO_DEPARTMENT)) byDepartment.delete(NO_DEPARTMENT);
    if (!byUrgency.get(NO_URGENCY)) byUrgency.delete(NO_URGENCY);
    return { total: open.length, byDepartment: [...byDepartment], byUrgency: [...byUrgency] };
  }, [tickets]);

  const backQuery = searchParams.toString();
  const hasFilters = FILTER_KEYS.some((k) => searchParams.get(k));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t.h1}</h1>
        <LiveIndicator status={live} labels={{ live: t.live, connecting: t.connecting, offline: t.offline }} />
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <section aria-labelledby="stats-title" className="mt-6">
        <h2 id="stats-title" className="sr-only">
          {t.openTotal}
        </h2>
        <div className="grid gap-4 md:grid-cols-[auto_1fr_1fr]">
          <div className="rounded-xl border border-slate-300 bg-white p-4">
            <p className="text-sm font-semibold text-muted">{t.openTotal}</p>
            <p className="text-4xl font-bold">{stats.total}</p>
            <p className="mt-1 max-w-56 text-xs text-muted">{t.openHint}</p>
          </div>
          {[
            { title: t.statsByDepartment, rows: stats.byDepartment },
            { title: t.statsByUrgency, rows: stats.byUrgency },
          ].map((card) => (
            <div key={card.title} className="rounded-xl border border-slate-300 bg-white p-4">
              <h3 className="text-sm font-semibold text-muted">{card.title}</h3>
              <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                {card.rows.map(([label, count]) => (
                  <div key={label} className="contents">
                    <dt>{label}</dt>
                    <dd className="text-right font-bold tabular-nums">{count}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="filters-title" className="mt-6 rounded-xl border border-slate-300 bg-white p-4">
        <h2 id="filters-title" className="text-lg font-bold">
          {t.filters}
        </h2>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="f-status" className="font-semibold">
              {t.status}
            </label>
            <select id="f-status" className={selectClass} value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
              <option value="">{t.all}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-department" className="font-semibold">
              {t.department}
            </label>
            <select
              id="f-department"
              className={selectClass}
              value={filters.department}
              onChange={(e) => setFilter("department", e.target.value)}
            >
              <option value="">{t.all}</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {DEPARTMENT_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-urgency" className="font-semibold">
              {t.urgency}
            </label>
            <select id="f-urgency" className={selectClass} value={filters.urgency} onChange={(e) => setFilter("urgency", e.target.value)}>
              <option value="">{t.all}</option>
              {URGENCIES.map((u) => (
                <option key={u} value={u}>
                  {URGENCY_LABELS[u]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-q" className="font-semibold">
              {t.search}
            </label>
            <input
              id="f-q"
              type="search"
              value={query}
              aria-describedby="f-q-help"
              onChange={(e) => {
                const value = e.target.value;
                setQuery(value);
                clearTimeout(searchTimer.current);
                searchTimer.current = setTimeout(() => setFilter("q", value.trim()), 300);
              }}
              className={selectClass}
            />
            <p id="f-q-help" className="mt-1 text-sm text-muted">
              {t.searchHelp}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-muted">
            {format(t.results, { shown: shown.length, total: tickets.length })}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                router.replace(pathname, { scroll: false });
              }}
              className="inline-flex min-h-11 items-center rounded-md border-2 border-brand px-4 font-semibold text-brand hover:bg-blue-50"
            >
              {t.clear}
            </button>
          ) : null}
        </div>
      </section>

      <div role="region" aria-label={t.tableRegion} tabIndex={0} className="mt-6 overflow-x-auto rounded-xl border border-slate-300 bg-white">
        <table className="w-full min-w-[60rem] border-collapse text-left">
          <caption className="sr-only">{t.tableCaption}</caption>
          <thead className="bg-slate-100">
            <tr>
              {Object.values(t.cols).map((c) => (
                <th key={c} scope="col" className="border-b border-slate-300 px-3 py-3 text-sm font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-muted">
                  {t.empty}
                </td>
              </tr>
            ) : (
              shown.map((x) => {
                const urgent = x.urgency === "High";
                return (
                  <tr key={x.id} className={urgent ? "border-l-4 border-l-error bg-red-50" : "border-l-4 border-l-transparent"}>
                    <th scope="row" className="border-b border-slate-200 px-3 py-2 font-semibold">
                      <Link
                        href={`/bg/staff/tickets/${x.ticket_number}${backQuery ? `?back=${encodeURIComponent(backQuery)}` : ""}`}
                        className="inline-flex min-h-11 items-center font-mono text-brand underline underline-offset-4"
                      >
                        {x.ticket_number}
                      </Link>
                    </th>
                    <td className="border-b border-slate-200 px-3 py-2 whitespace-nowrap">{formatSofia(x.created_at)}</td>
                    <td className="border-b border-slate-200 px-3 py-2">{x.customer_name}</td>
                    <td className="border-b border-slate-200 px-3 py-2 font-mono">{x.order_number}</td>
                    <td className="border-b border-slate-200 px-3 py-2">{departmentLabel(x.department)}</td>
                    <td className="border-b border-slate-200 px-3 py-2">
                      {urgent ? (
                        <span className="inline-flex items-center gap-1 font-bold text-error">
                          <span aria-hidden="true">!</span> {t.urgent}
                        </span>
                      ) : (
                        urgencyLabel(x.urgency)
                      )}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2">{sentimentLabel(x.sentiment)}</td>
                    <td className="border-b border-slate-200 px-3 py-2">{statusLabel(x.status)}</td>
                    <td className="border-b border-slate-200 px-3 py-2">{x.policy_rule ?? "-"}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
