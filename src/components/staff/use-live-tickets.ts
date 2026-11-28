"use client";

import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export type LiveStatus = "connecting" | "live" | "offline";

const BACKOFF_SECONDS = [1, 2, 5, 10, 30];
/** After the tab was hidden (or the laptop slept) this long, the socket may be dead without an error: rebuild it. */
const STALE_AFTER_HIDDEN_MS = 30_000;
/** Safety net while the tab is visible: refetch even if no event arrived (events can be dropped silently). */
const WATCHDOG_MS = 60_000;
const LOGIN_PATH = "/bg/staff/login";

type Row = { id: string };

/**
 * Subscribes to Supabase Realtime postgres_changes on public.tickets (RLS applies: only staff receive rows).
 * Recovery, because a channel can stop delivering without ever reporting an error:
 * - reconnect with backoff on CHANNEL_ERROR / TIMED_OUT / CLOSED;
 * - on visibilitychange / focus / online after the tab was hidden or offline: rebuild the channel and refetch;
 * - every 60 s while visible: refetch (and reconnect if the channel is not joined);
 * - auth guard: sign-out in any tab -> login page; a different user in this browser -> reload, so the
 *   server checks the new session again (otherwise RLS would silently filter every event).
 * `refetch` runs after every re-subscribe, so no change is missed while offline.
 */
export function useLiveChannel<T extends Row>(options: {
  channelName: string;
  filter?: string;
  onChange: (payload: RealtimePostgresChangesPayload<T>) => void;
  refetch: () => Promise<void>;
}): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const latest = useRef(options);

  useEffect(() => {
    latest.current = options;
  });

  const { channelName, filter } = options;

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let channel: RealtimeChannel | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let disposed = false;
    let subscribedOnce = false;
    let connecting = false;
    let hiddenAt: number | null = document.visibilityState === "hidden" ? Date.now() : null;
    let wentOffline = false;
    let userId: string | null = null;

    const scheduleReconnect = () => {
      if (disposed || timer) return;
      const delay = BACKOFF_SECONDS[Math.min(attempt, BACKOFF_SECONDS.length - 1)] * 1000;
      attempt += 1;
      timer = setTimeout(() => {
        timer = undefined;
        void connect();
      }, delay);
    };

    const connect = async () => {
      if (disposed || connecting) return;
      connecting = true;
      try {
        if (channel) {
          const old = channel;
          channel = null;
          await supabase.removeChannel(old);
        }
        setStatus("connecting");
        try {
          // getSession refreshes an expired access token first (timers are throttled in background tabs).
          const { data } = await supabase.auth.getSession();
          await supabase.realtime.setAuth(data.session?.access_token ?? null);
        } catch {
          // fall through - subscribe reports an error and we retry
        }
        if (disposed) return;
        const ch: RealtimeChannel = supabase
          .channel(`${channelName}-${Date.now()}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "tickets", ...(filter ? { filter } : {}) },
            (payload) => latest.current.onChange(payload as RealtimePostgresChangesPayload<T>),
          );
        channel = ch;
        ch.subscribe((state) => {
          if (disposed || ch !== channel) return;
          if (state === "SUBSCRIBED") {
            setStatus("live");
            attempt = 0;
            if (subscribedOnce) void latest.current.refetch();
            subscribedOnce = true;
          } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") {
            setStatus("offline");
            scheduleReconnect();
          }
        });
      } finally {
        connecting = false;
      }
    };

    const reconnectNow = () => {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
      attempt = 0;
      void connect();
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt ??= Date.now();
        return;
      }
      const stale = (hiddenAt !== null && Date.now() - hiddenAt >= STALE_AFTER_HIDDEN_MS) || wentOffline;
      hiddenAt = null;
      wentOffline = false;
      // A rebuilt channel refetches on SUBSCRIBED; a healthy one still gets a refetch after a long absence.
      if (stale || !channel || channel.state !== "joined") reconnectNow();
    };

    const onOffline = () => {
      wentOffline = true;
      setStatus("offline");
    };

    const onOnline = () => {
      wentOffline = false;
      reconnectNow();
    };

    const watchdog = setInterval(() => {
      if (disposed || document.visibilityState !== "visible") return;
      if (!channel || channel.state !== "joined") reconnectNow();
      else void latest.current.refetch();
    }, WATCHDOG_MS);

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (disposed) return;
      if (event === "SIGNED_OUT") {
        // Full page load on purpose: drops all client state and the cached Supabase client.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(LOGIN_PATH);
        return;
      }
      const id = session?.user?.id ?? null;
      if (!id) return;
      if (userId === null) {
        userId = id;
      } else if (id !== userId) {
        // Another account signed in in this browser (cookies are shared between tabs).
        window.location.reload();
      }
    });

    void connect();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      clearInterval(watchdog);
      authListener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [channelName, filter]);

  return status;
}
