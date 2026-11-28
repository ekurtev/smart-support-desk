import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/staff/NoAccess";
import { TicketDetailView } from "@/components/staff/TicketDetailView";
import { staffBg } from "@/i18n/dictionaries/staff-bg";
import { requireStaff } from "@/lib/server/staff-auth";
import { DETAIL_COLUMNS, TICKET_NUMBER_RE, type TicketDetail } from "@/lib/shared/ticket-labels";

const BACK_KEYS = ["status", "department", "urgency", "q"];

export async function generateMetadata({ params }: PageProps<"/[locale]/staff/tickets/[number]">): Promise<Metadata> {
  const { number } = await params;
  return { title: TICKET_NUMBER_RE.test(number) ? number : staffBg.meta.ticketTitle };
}

/** Keeps only known filter keys from the ?back= query so the back link cannot point anywhere else. */
function backHref(back: string | string[] | undefined): string {
  const raw = typeof back === "string" ? back : "";
  const src = new URLSearchParams(raw);
  const out = new URLSearchParams();
  for (const key of BACK_KEYS) {
    const v = src.get(key);
    if (v) out.set(key, v.slice(0, 100));
  }
  const qs = out.toString();
  return qs ? `/bg/staff?${qs}` : "/bg/staff";
}

export default async function TicketPage({ params, searchParams }: PageProps<"/[locale]/staff/tickets/[number]">) {
  const { supabase, staff } = await requireStaff();
  if (!staff) return <NoAccess />;

  const { number } = await params;
  if (!TICKET_NUMBER_RE.test(number)) notFound();

  const { data, error } = await supabase.from("tickets").select(DETAIL_COLUMNS).eq("ticket_number", number).maybeSingle();
  if (error) console.error("[staff] ticket detail failed:", error.code);
  if (!data) notFound();

  const { back } = await searchParams;
  return (
    <TicketDetailView
      initial={data as unknown as TicketDetail}
      backHref={backHref(back)}
      t={staffBg.detail}
      liveLabels={{
        live: staffBg.dashboard.live,
        connecting: staffBg.dashboard.connecting,
        offline: staffBg.dashboard.offline,
      }}
    />
  );
}
