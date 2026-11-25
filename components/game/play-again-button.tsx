"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ButtonProps } from "@/components/ui/button";

export function PlayAgainButton({
  label = "Play another puzzle",
  exhausted = false,
  total = 97,
  size = "lg",
  variant = "primary",
}: {
  label?: string;
  exhausted?: boolean;
  total?: number;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(exhausted);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (pending || blocked) return;
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/game/start", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        exhausted?: boolean;
      };
      if (!response.ok) {
        if (data.exhausted) setBlocked(true);
        setError(data.error ?? "The next archive could not be opened. Try again.");
        return;
      }
      router.push("/game");
      router.refresh();
    } catch {
      setError("The archive could not be reached. Check your connection.");
    } finally {
      setPending(false);
    }
  }

  if (blocked) {
    return (
      <div className="flex flex-col gap-1.5">
        <Button size={size} variant={variant} disabled>
          All {total} puzzles played
        </Button>
        <p className="text-[10.5px] leading-5 text-faint">
          Every available archive has been assigned to this account.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Button size={size} variant={variant} onClick={start} loading={pending}>
        {label}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
      {error ? (
        <p role="alert" className="text-[10.5px] leading-5 text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
