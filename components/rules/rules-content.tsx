"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Braces,
  Clock3,
  Eye,
  Hash,
  ListOrdered,
  Search,
  ShieldCheck,
  TimerReset,
  Trophy,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Panel, SectionLabel } from "@/components/ui/panel";
import type { GameStatus } from "@/lib/db-types";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format";

import { StartGameButton } from "./start-game-button";

const steps = [
  {
    title: "Read the archive",
    body: "Open the conversation and read all 60 messages in order. Nothing is hidden from view.",
    icon: Eye,
  },
  {
    title: "Find the two target keywords",
    body: "You are given two target keywords. Each one is woven into the conversation and appears exactly three times.",
    icon: Search,
  },
  {
    title: "Locate the six messages",
    body: "Three messages contain the first keyword, three contain the second. Those six messages are your targets.",
    icon: Hash,
  },
  {
    title: "Count the words",
    body: "Count the words in each target message. Every target has between one and nine words.",
    icon: Braces,
  },
  {
    title: "Keep archive order",
    body: "Arrange the six word counts in the original message order — not grouped by keyword.",
    icon: ListOrdered,
  },
  {
    title: "Assemble the code",
    body: "Read the six counts as digits. That six-digit string is the final answer.",
    icon: ShieldCheck,
  },
] as const;

const rules = [
  {
    title: "One archive per run",
    body: "Every run assigns a unique archive from the 97-puzzle pool. Play as many as you like, one active run at a time.",
    icon: Hash,
  },
  {
    title: "Server clock",
    body: "The countdown is held on the server and continues across screens and refreshes.",
    icon: Clock3,
  },
  {
    title: "Keep trying",
    body: "An incorrect code does not end the run. Submit again while time remains.",
    icon: TimerReset,
  },
  {
    title: "No leaks",
    body: "The transcript never marks target messages. Your two keywords are listed separately — search for them yourself.",
    icon: Eye,
  },
  {
    title: "Hard stop",
    body: "When the timer reaches zero, submissions close and the run is marked expired.",
    icon: Clock3,
  },
  {
    title: "Fastest wins",
    body: "The leaderboard keeps each player's fastest verified completion across all runs. A slower run never replaces your best.",
    icon: Trophy,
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
    <div className="mx-auto w-full max-w-[940px] px-5 pb-16 pt-10 sm:px-8 lg:pb-20 lg:pt-14">
      <motion.header
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease }}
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

        <h1 className="mt-6 max-w-[700px] text-balance text-[38px] font-medium leading-[1.06] tracking-[-0.04em] text-ink sm:text-[48px]">
          How the archive works.
        </h1>
        <p className="mt-5 max-w-[620px] text-[14px] leading-7 text-muted">
          CIPHER//60 is a reading puzzle. There is no cipher wheel and no hidden
          interface — only a conversation, two target words, and a code built
          from the messages that contain them.
        </p>
      </motion.header>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.08, ease }}
        className="mt-10"
      >
        <Panel className="overflow-hidden">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
            <div className="p-6 sm:p-8">
              <SectionLabel>Objective</SectionLabel>
              <h2 className="mt-3 max-w-[420px] text-[22px] font-medium tracking-[-0.025em] text-ink">
                Find the six messages that matter.
              </h2>
              <p className="mt-3 max-w-[480px] text-[13px] leading-6 text-muted">
                The archive contains 60 messages. You are given two target
                keywords, and each appears three times. Identify all six
                occurrences, then turn their word counts into a six-digit
                verification code.
              </p>
            </div>
            <div className="grid grid-cols-2 border-t border-line/80 bg-canvas/30 lg:border-l lg:border-t-0">
              {[
                ["60", "messages"],
                ["02", "target keywords"],
                ["06", "target messages"],
                ["01", "code"],
              ].map(([value, label], index) => (
                <div
                  key={`${value}-${label}`}
                  className={cn(
                    "px-5 py-5 sm:px-6",
                    index % 2 === 0 && "border-r border-line/70",
                    index < 2 && "border-b border-line/70"
                  )}
                >
                  <p className="font-mono text-[20px] text-ink">{value}</p>
                  <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-faint">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </motion.div>

      <section className="mt-12" aria-labelledby="process-heading">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <SectionLabel>Process</SectionLabel>
            <h2 id="process-heading" className="mt-2 text-[20px] font-medium tracking-[-0.02em]">
              Six steps, in order.
            </h2>
          </div>
          <span className="hidden text-[10px] uppercase tracking-[0.16em] text-faint sm:block">
            Read → identify → count → submit
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.title}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.2), ease }}
              >
                <Panel className="h-full p-5">
                  <div className="flex items-start gap-3.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-elevated font-mono text-[10px] text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-faint" aria-hidden="true" />
                        <h3 className="text-[13px] font-medium text-ink">{step.title}</h3>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-6 text-muted">{step.body}</p>
                    </div>
                  </div>
                </Panel>
              </motion.div>
            );
          })}
        </div>
      </section>

      <motion.section
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease }}
        className="mt-12 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]"
        aria-labelledby="example-heading"
      >
        <Panel className="p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <SectionLabel>Counting example</SectionLabel>
              <h2 id="example-heading" className="mt-2 text-[17px] font-medium tracking-[-0.01em]">
                Count every word in the message.
              </h2>
            </div>
            <Badge tone="accent">Example only</Badge>
          </div>

          <div className="mt-6 rounded-xl border border-line bg-canvas/40 p-4">
            <div className="mb-2 flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-faint">
              <span className="text-muted">Maya</span>
              <span>09:42</span>
            </div>
            <div className="max-w-[86%] rounded-2xl rounded-tl-sm border border-line bg-elevated px-4 py-3 text-[13px] leading-6 text-[#E7E7EA]">
              I left the notes in the lab.
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {["I", "left", "the", "notes", "in", "the", "lab."].map((word, index) => (
                <span
                  key={`${word}-${index}`}
                  className="rounded border border-line bg-surface px-2 py-1 font-mono text-[10px] text-muted"
                >
                  {word}
                </span>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-muted">
              <span>Word count</span>
              <span className="rounded border border-accent/25 bg-accent/10 px-1.5 py-0.5 font-mono text-[11px] text-[#93B4F8]">
                7
              </span>
            </div>
          </div>
        </Panel>

        <Panel className="flex flex-col p-6">
          <SectionLabel>Final answer</SectionLabel>
          <h2 className="mt-2 text-[17px] font-medium tracking-[-0.01em]">
            One count per target message.
          </h2>
          <p className="mt-2 text-[12px] leading-6 text-muted">
            Keep the counts in the archive&apos;s original message order. The six
            digits are submitted exactly as they appear.
          </p>
          <div className="my-auto flex items-center justify-center py-8">
            <div className="flex items-center gap-2">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <span
                  key={index}
                  className="flex h-11 w-9 items-center justify-center rounded-md border border-line bg-elevated font-mono text-[16px] text-faint"
                >
                  —
                </span>
              ))}
            </div>
          </div>
          <p className="text-center text-[9px] uppercase tracking-[0.18em] text-faint">
            Six digits · no spaces · no separators
          </p>
        </Panel>
      </motion.section>

      <section className="mt-12" aria-labelledby="rules-heading">
        <div className="mb-6">
          <SectionLabel>Ground rules</SectionLabel>
          <h2 id="rules-heading" className="mt-2 text-[20px] font-medium tracking-[-0.02em]">
            What the clock does not forgive.
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rules.map((rule, index) => {
            const Icon = rule.icon;
            return (
              <motion.div
                key={rule.title}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: Math.min(index * 0.03, 0.15), ease }}
              >
                <Panel className="h-full p-5">
                  <Icon className="h-4 w-4 text-faint" aria-hidden="true" />
                  <h3 className="mt-4 text-[12.5px] font-medium text-ink">{rule.title}</h3>
                  <p className="mt-1.5 text-[11.5px] leading-5 text-muted">{rule.body}</p>
                </Panel>
              </motion.div>
            );
          })}
        </div>
      </section>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease }}
        className="mt-12 rounded-2xl border border-line bg-surface p-6 shadow-panel hairline-top sm:p-8"
      >
        <div className="mb-6 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-faint">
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
      </motion.div>
    </div>
  );
}
