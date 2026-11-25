"use client";

import { cn } from "@/lib/cn";

import { useCountdown } from "./use-countdown";

export function SessionProgress({
  startedAt,
  expiresAt,
  serverNow,
  className,
}: {
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  className?: string;
}) {
  const remaining = useCountdown(expiresAt, serverNow);
  const start = Date.parse(startedAt);
  const expiry = Date.parse(expiresAt);
  const total = Number.isFinite(start) && Number.isFinite(expiry) ? expiry - start : 0;
  const elapsed = total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 0;
  const low = remaining <= 5 * 60_000;

  return (
    <div className={cn("w-full", className)}>
      <div
        className="h-[3px] w-full overflow-hidden rounded-full bg-line/70"
        role="progressbar"
        aria-label="Session elapsed"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(elapsed * 100)}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500 ease-linear",
            low ? "bg-warn" : "bg-ink/70"
          )}
          style={{ width: `${Math.round(elapsed * 100)}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-[9px] uppercase tracking-[0.16em] text-faint">
        <span>Elapsed</span>
        <span className="font-mono">{Math.round(elapsed * 100)}%</span>
      </div>
    </div>
  );
}
