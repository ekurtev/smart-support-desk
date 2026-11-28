"use client";

import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export type LiveStatus = "connecting" | "live" | "offline";

const BACKOFF_SECONDS = [1, 2, 5, 10, 30];

type Row = { id: string };

/**
 * Subscribes to Supabase Realtime postgres_changes on public.tickets (RLS applies: only staff receive rows).
 * Reconnects with backoff when the channel drops and calls `refetch` after every re-subscribe
 * so no change is missed while offline.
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
      if (disposed) return;
      if (channel) {
        const old = channel;
        channel = null;
        await supabase.removeChannel(old);
      }
      setStatus("connecting");
      try {
        await supabase.realtime.setAuth();
      } catch {
        // fall through - subscribe will report an error and we retry
      }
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
    };

    const wake = () => {
      if (document.visibilityState !== "visible") return;
      if (!channel || channel.state !== "joined") {
        if (timer) {
          clearTimeout(timer);
          timer = undefined;
        }
        void connect();
      }
    };

    void connect();
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [channelName, filter]);

  return status;
}
