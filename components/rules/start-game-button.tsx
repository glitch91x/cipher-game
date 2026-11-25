"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, History, LockKeyhole } from "lucide-react";

import { Timer } from "@/components/game/timer";
import { Button, buttonClassName } from "@/components/ui/button";
import type { GameStatus } from "@/lib/db-types";

export function StartGameButton({
  status,
  expiresAt,
  serverNow,
  exhausted,
  hasLastResult,
  total,
}: {
  status: GameStatus | null;
  expiresAt?: string | null;
  serverNow?: string;
  exhausted: boolean;
  hasLastResult: boolean;
  total: number;
}) {
  const router = useRouter();
  const active = status === "assigned" || status === "in_progress" || status === "submitted";
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(exhausted && !active);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (pending || blocked) return;
    setError(null);

    if (active) {
      router.push("/game");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/game/start", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        status?: GameStatus;
        error?: string;
        exhausted?: boolean;
      };
      if (!response.ok) {
        if (data.exhausted) setBlocked(true);
        setError(data.error ?? "The archive could not be opened. Try again.");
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button
            size="lg"
            onClick={start}
            loading={pending}
            disabled={blocked}
            className="min-w-[210px]"
          >
            {blocked ? (
              <>
                <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                All {total} puzzles played
              </>
            ) : active ? (
              <>
                Resume game
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            ) : (
              <>
                Start new game
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
          {error ? (
            <p role="alert" className="mt-3 max-w-[360px] text-[11.5px] leading-5 text-danger">
              {error}
            </p>
          ) : blocked ? (
            <p className="mt-3 max-w-[360px] text-[10.5px] leading-5 text-faint">
              Every available archive has been assigned to this account. Your history
              and best time are preserved.
            </p>
          ) : (
            <p className="mt-3 text-[10.5px] text-faint">
              {active
                ? "The original start time and countdown are preserved."
                : "The clock starts when the game opens."}
            </p>
          )}
        </div>

        {active && expiresAt && serverNow ? (
          <div className="rounded-lg border border-line bg-canvas/50 px-4 py-3">
            <Timer
              expiresAt={expiresAt}
              serverNow={serverNow}
              status={status ?? "in_progress"}
              size="sm"
              poll={false}
              onExpired={() => router.push("/game")}
            />
          </div>
        ) : null}
      </div>

      {hasLastResult ? (
        <Link
          href="/result"
          className={buttonClassName({
            size: "md",
            variant: "secondary",
            className: "w-fit",
          })}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          View last result
        </Link>
      ) : null}
    </div>
  );
}
