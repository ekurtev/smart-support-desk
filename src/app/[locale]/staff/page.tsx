import { NoAccess } from "@/components/staff/NoAccess";
import { StaffDashboard } from "@/components/staff/StaffDashboard";
import { staffBg } from "@/i18n/dictionaries/staff-bg";
import { requireStaff } from "@/lib/server/staff-auth";
import { LIST_COLUMNS, type TicketListItem } from "@/lib/shared/ticket-labels";

export default async function StaffDashboardPage() {
  // Server-side check on every request (the proxy check is not trusted alone).
  const { supabase, staff } = await requireStaff();
  if (!staff) return <NoAccess />;

  const { data, error } = await supabase
    .from("tickets")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("[staff] ticket list failed:", error.code);
    return <p className="rounded-lg border-2 border-error bg-red-50 p-3 font-semibold text-error">{staffBg.dashboard.loadError}</p>;
  }

  return <StaffDashboard initialTickets={(data ?? []) as unknown as TicketListItem[]} t={staffBg.dashboard} />;
}
