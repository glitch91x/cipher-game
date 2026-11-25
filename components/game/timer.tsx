"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { formatCountdown } from "@/lib/format";
import type { GameStatus } from "@/lib/db-types";

import { useCountdown } from "./use-countdown";

type TimerProps = {
  expiresAt: string;
  serverNow: string;
  status: GameStatus;
  size?: "sm" | "md" | "lg";
  onExpired?: () => void;
  showStatus?: boolean;
  poll?: boolean;
  className?: string;
};

export function Timer({
  expiresAt,
  serverNow,
  status,
  size = "md",
  onExpired,
  showStatus = true,
  poll = true,
  className,
}: TimerProps) {
  const [synced, setSynced] = useState({ expiresAt, serverNow });
  const remaining = useCountdown(synced.expiresAt, synced.serverNow);
  const fired = useRef(false);

  useEffect(() => {
    if (!poll) return;
    let cancelled = false;

    const sync = async () => {
      try {
        const response = await fetch("/api/game/state", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as {
          expiresAt?: string | null;
          serverNow?: string;
          status?: GameStatus;
        };
        if (cancelled || !data.expiresAt || !data.serverNow) return;
        setSynced({ expiresAt: data.expiresAt, serverNow: data.serverNow });
      } catch {
        // The local clock remains authoritative until the next sync.
      }
    };

    const interval = window.setInterval(sync, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [poll]);

  useEffect(() => {
    fired.current = false;
  }, [synced.expiresAt, synced.serverNow]);

  useEffect(() => {
    if (remaining <= 0 && status !== "completed" && !fired.current) {
      fired.current = true;
      onExpired?.();
    }
  }, [remaining, status, onExpired]);

  const expired = status === "expired" || status === "completed" || remaining <= 0;
  const critical = !expired && remaining <= 60_000;
  const low = !expired && remaining <= 5 * 60_000;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {showStatus ? (
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              expired
                ? "bg-danger"
                : critical
                  ? "animate-soft-pulse bg-danger"
                  : low
                    ? "animate-soft-pulse bg-warn"
                    : "bg-signal"
            )}
          />
          <span
            className={cn(
              "text-[10px] font-medium uppercase tracking-[0.18em]",
              expired ? "text-danger" : low ? "text-warn" : "text-faint"
            )}
          >
            {status === "completed"
              ? "Session closed"
              : expired
                ? "Time expired"
                : low
                  ? "Time running low"
                  : "Session active"}
          </span>
        </div>
      ) : null}
      <div
        role="timer"
        aria-label={`${formatCountdown(remaining)} remaining`}
        className={cn(
          "font-mono tabular-nums leading-none tracking-[-0.03em] transition-colors duration-300",
          size === "lg" && "text-[44px] sm:text-[48px]",
          size === "md" && "text-[30px]",
          size === "sm" && "text-[18px]",
          expired ? "text-danger/90" : low ? "text-warn" : "text-ink"
        )}
      >
        {formatCountdown(remaining)}
      </div>
    </div>
  );
}
