"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Clock3, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Panel, SectionLabel } from "@/components/ui/panel";
import type { GameStatus } from "@/lib/db-types";
import { formatDuration } from "@/lib/format";

import { StartGameButton } from "./start-game-button";
import { TutorialPlayer } from "./tutorial-player";

const quickRules = [
  {
    id: "01",
    content: (
      <>
        Check your <strong className="font-medium text-ink">2 target keywords</strong> in the side rail.
      </>
    ),
  },
  {
    id: "02",
    content: (
      <>
        Find all <strong className="font-medium text-ink">6 messages</strong> containing them (3 occurrences each).
      </>
    ),
  },
  {
    id: "03",
    content: (
      <>
        <strong className="font-medium text-ink">Count the words</strong> in each target message (not the message number).
      </>
    ),
  },
  {
    id: "04",
    content: (
      <>
        Combine the 6 word counts in <strong className="font-medium text-ink">chronological chat order</strong>.
      </>
    ),
  },
  {
    id: "05",
    content: (
      <>
        Press <strong className="font-medium text-ink">Ready</strong> (or{" "}
        <kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 font-mono text-[10.5px] text-ink">
          Enter
        </kbd>
        ) and submit your 6-digit code—unlimited retries while the server clock runs.
      </>
    ),
  },
] as const;

const ease = [0.22, 1, 0.36, 1] as const;

export function RulesContent({
  durationMinutes,
  status,
  expiresAt,
  serverNow,
  played,
  completed,
  total,
  exhausted,
  hasLastResult,
  bestDurationMs,
}: {
  durationMinutes: number;
  status: GameStatus | null;
  expiresAt?: string | null;
  serverNow?: string;
  played: number;
  completed: number;
  total: number;
  exhausted: boolean;
  hasLastResult: boolean;
  bestDurationMs: number | null;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="mx-auto w-full max-w-[1000px] px-4 pb-16 pt-8 sm:px-8 lg:pb-20 lg:pt-12">
      {/* Header */}
      <motion.header
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SectionLabel>Briefing / 01</SectionLabel>
            <span className="h-px w-8 bg-line-strong" aria-hidden="true" />
            <span className="text-[10px] uppercase tracking-[0.18em] text-faint">
              Read before entry
            </span>
          </div>
          <Badge tone="neutral">
            <Clock3 className="h-3 w-3" aria-hidden="true" />
            {durationMinutes} minute limit
          </Badge>
        </div>

        <h1 className="mt-5 text-balance text-[32px] font-medium leading-[1.08] tracking-[-0.035em] text-ink sm:text-[42px]">
          How to play CIPHER//60
        </h1>
        <p className="mt-2.5 max-w-[560px] text-[14px] leading-6 text-muted">
          Watch this 18-second walkthrough before starting.
        </p>
      </motion.header>

      {/* Main 2-column desktop layout / stacked mobile layout */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-10">
        {/* Left Column: Interactive 18s Tutorial Player */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.06, ease }}
          className="min-w-0"
        >
          <TutorialPlayer />
        </motion.div>

        {/* Right Column: Quick Rules + Start/Resume CTA */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12, ease }}
          className="flex min-w-0 flex-col gap-5"
        >
          {/* Compact Quick Rules Card */}
          <Panel className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <SectionLabel>Quick Rules</SectionLabel>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
                60 msgs · 2 keywords · 1 code
              </span>
            </div>

            <ol className="mt-4 space-y-3.5">
              {quickRules.map((rule) => (
                <li key={rule.id} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-elevated font-mono text-[10px] text-muted">
                    {rule.id}
                  </span>
                  <p className="text-[13px] leading-6 text-muted">{rule.content}</p>
                </li>
              ))}
            </ol>
          </Panel>

          {/* Start / Resume / Last Result CTA Block */}
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-panel hairline-top sm:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-faint">
              <ShieldCheck className="h-3.5 w-3.5 text-signal/80" aria-hidden="true" />
              Verified on the server
              <span className="h-1 w-1 rounded-full bg-line-strong" aria-hidden="true" />
              Attempts do not pause the clock
            </div>

            <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.14em] text-faint">
              <span className="text-muted">
                {played} / {total} puzzles played
              </span>
              <span>{completed} completed</span>
              {bestDurationMs != null ? (
                <span>Personal best {formatDuration(bestDurationMs)}</span>
              ) : null}
            </div>

            <StartGameButton
              status={status}
              expiresAt={expiresAt}
              serverNow={serverNow}
              exhausted={exhausted}
              hasLastResult={hasLastResult}
              total={total}
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
