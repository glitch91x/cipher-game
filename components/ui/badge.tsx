import * as React from "react";

import { cn } from "@/lib/cn";

type Tone = "neutral" | "signal" | "warn" | "danger" | "accent";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-elevated text-muted",
  signal: "border-signal/25 bg-signal/10 text-signal",
  warn: "border-warn/25 bg-warn/10 text-warn",
  danger: "border-danger/25 bg-danger/10 text-danger",
  accent: "border-accent/25 bg-accent/10 text-[#93B4F8]",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em]",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
