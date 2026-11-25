"use client";

import { useEffect, useState } from "react";

function remainingAt(expiresAt: string, serverNow: string): number {
  const expiry = Date.parse(expiresAt);
  const server = Date.parse(serverNow);
  if (!Number.isFinite(expiry) || !Number.isFinite(server)) return 0;
  return Math.max(0, expiry - server);
}

export function useCountdown(expiresAt: string, serverNow: string): number {
  const [remaining, setRemaining] = useState(() => remainingAt(expiresAt, serverNow));

  useEffect(() => {
    const offset = Date.parse(serverNow) - Date.now();
    const expiry = Date.parse(expiresAt);
    if (!Number.isFinite(offset) || !Number.isFinite(expiry)) {
      setRemaining(0);
      return;
    }

    const tick = () => {
      setRemaining(Math.max(0, expiry - (Date.now() + offset)));
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [expiresAt, serverNow]);

  return remaining;
}
