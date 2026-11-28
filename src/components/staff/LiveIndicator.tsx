import type { LiveStatus } from "./use-live-tickets";

export function LiveIndicator({ status, labels }: { status: LiveStatus; labels: Record<LiveStatus, string> }) {
  const tone =
    status === "live"
      ? "border-ok text-ok"
      : status === "connecting"
        ? "border-line text-muted"
        : "border-error text-error";
  const dot = status === "live" ? "bg-ok motion-safe:animate-pulse" : status === "connecting" ? "bg-slate-500" : "bg-error";
  return (
    <p role="status" className={`inline-flex min-h-9 items-center gap-2 rounded-full border-2 bg-white px-3 text-sm font-semibold ${tone}`}>
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      {labels[status]}
    </p>
  );
}
