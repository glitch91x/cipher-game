"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimation, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  CornerDownLeft,
  KeyRound,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/panel";
import type { GameStatus } from "@/lib/db-types";
import { cn } from "@/lib/cn";

import { Timer } from "./timer";

const LENGTH = 6;

export function AnswerTerminal({
  username,
  expiresAt,
  serverNow,
  status,
  attempts: initialAttempts,
}: {
  username: string;
  expiresAt: string;
  serverNow: string;
  status: GameStatus;
  attempts: number;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const shake = useAnimation();
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(""));
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [expired, setExpired] = useState(false);
  const [attempts, setAttempts] = useState(initialAttempts);

  const closed = expired || status === "expired" || status === "completed";

  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      inputs.current[0]?.focus();
    }
  }, []);

  const focusIndex = useCallback((index: number) => {
    const bounded = Math.max(0, Math.min(LENGTH - 1, index));
    setActive(bounded);
    inputs.current[bounded]?.focus();
    inputs.current[bounded]?.select();
  }, []);

  function setDigitAt(index: number, value: string) {
    setDigits((current) => {
      const next = [...current];
      next[index] = value;
      return next;
    });
  }

  function applyDigits(raw: string, startIndex: number) {
    const numeric = raw.replace(/\D/g, "");
    if (!numeric) return;
    setDigits((current) => {
      const next = [...current];
      for (let offset = 0; offset < numeric.length && startIndex + offset < LENGTH; offset += 1) {
        next[startIndex + offset] = numeric[offset];
      }
      return next;
    });
    const nextIndex = Math.min(LENGTH - 1, startIndex + numeric.length);
    focusIndex(nextIndex);
    if (error) setError(null);
  }

  function handleChange(index: number, raw: string) {
    const numeric = raw.replace(/\D/g, "");
    if (!numeric) {
      setDigitAt(index, "");
      return;
    }
    if (numeric.length > 1) {
      applyDigits(numeric, index);
      return;
    }
    setDigitAt(index, numeric);
    setError(null);
    if (index < LENGTH - 1) focusIndex(index + 1);
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (digits[index]) {
        setDigitAt(index, "");
      } else if (index > 0) {
        setDigitAt(index - 1, "");
        focusIndex(index - 1);
      }
      if (error) setError(null);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusIndex(index - 1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusIndex(index + 1);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      focusIndex(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      focusIndex(LENGTH - 1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      void submit();
    }
  }

  function handlePaste(index: number, event: React.ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    applyDigits(event.clipboardData.getData("text"), index);
  }

  async function submit() {
    if (pending || success || closed) return;
    const code = digits.join("");
    if (code.length !== LENGTH || !/^\d{6}$/.test(code)) {
      setError("Enter all six digits before submitting.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/game/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: code }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        correct?: boolean;
        expired?: boolean;
        alreadyCompleted?: boolean;
        attempts?: number;
        error?: string;
      };

      if (data.correct || data.alreadyCompleted) {
        setSuccess(true);
        window.setTimeout(() => {
          router.push("/result");
          router.refresh();
        }, 700);
        return;
      }

      if (data.expired) {
        setExpired(true);
        return;
      }

      if (response.status === 401) {
        setError("Your session has ended. Log in again to continue.");
        return;
      }

      if (response.status === 429) {
        setError(data.error ?? "Too many attempts. Wait a moment.");
        return;
      }

      if (!response.ok) {
        setError(data.error ?? "The code could not be verified. Try again.");
        return;
      }

      setError("That code doesn't match. Recheck the six word counts and try again.");
      if (typeof data.attempts === "number") setAttempts(data.attempts);
      setDigits(Array(LENGTH).fill(""));
      window.setTimeout(() => focusIndex(0), 30);
      if (!reduceMotion) {
        void shake.start({
          x: [0, -5, 5, -5, 5, 0],
          transition: { duration: 0.32, ease: "easeInOut" },
        });
      }
    } catch {
      setError("The archive could not be reached. Check your connection.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-16 pt-8 sm:px-8 lg:pt-12">
      <div className="flex flex-wrap items-start justify-between gap-5 border-b border-line/80 pb-6">
        <div>
          <SectionLabel>Verification / 02</SectionLabel>
          <h1 className="mt-2 text-[28px] font-medium tracking-[-0.03em] text-ink sm:text-[34px]">
            Enter the code.
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            Signed in as <span className="text-ink">{username}</span>
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-panel">
          <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-faint">
            <Clock3 className="h-3 w-3" aria-hidden="true" />
            Remaining
          </div>
          <Timer
            expiresAt={expiresAt}
            serverNow={serverNow}
            status={status}
            size="md"
            showStatus={false}
            onExpired={() => setExpired(true)}
            className="mt-1.5"
          />
        </div>
      </div>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="mt-8"
      >
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-panel hairline-top sm:p-9">
          <AnimatePresence mode="wait">
            {success ? (
              <motion.div
                key="success"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center py-10 text-center"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-signal/30 bg-signal/10">
                  <Check className="h-6 w-6 text-signal" aria-hidden="true" />
                </span>
                <h2 className="mt-5 text-[22px] font-medium tracking-[-0.02em]">Archive closed.</h2>
                <p className="mt-2 text-[12.5px] text-muted">Recording your completion time…</p>
              </motion.div>
            ) : (
              <motion.div key="form" initial={false} exit={{ opacity: 0 }}>
                <div className="mb-7 flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated">
                    <KeyRound className="h-4 w-4 text-muted" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-medium text-ink">Six digits, in archive order.</h2>
                    <p className="mt-1 text-[12px] leading-6 text-muted">
                      One digit per target message. No spaces or separators.
                    </p>
                  </div>
                </div>

                <motion.div animate={shake} className="flex justify-center gap-2 sm:gap-3">
                  {digits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(node) => {
                        inputs.current[index] = node;
                      }}
                      value={digit}
                      onChange={(event) => handleChange(index, event.target.value)}
                      onKeyDown={(event) => handleKeyDown(index, event)}
                      onPaste={(event) => handlePaste(index, event)}
                      onFocus={() => setActive(index)}
                      disabled={closed || pending}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      aria-label={`Digit ${index + 1} of 6`}
                      aria-invalid={!!error}
                      className={cn(
                        "h-[58px] w-[44px] rounded-xl border bg-elevated text-center font-mono text-[24px] text-ink outline-none transition-all duration-150 sm:h-[64px] sm:w-[52px] sm:text-[27px]",
                        active === index && !closed
                          ? "border-line-strong ring-2 ring-accent/25"
                          : "border-line hover:border-line-strong",
                        error && "border-danger/45",
                        closed && "opacity-50"
                      )}
                    />
                  ))}
                </motion.div>

                <div className="mt-4 flex items-center justify-center gap-2 text-[9.5px] uppercase tracking-[0.15em] text-faint">
                  <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                  <span className="sm:hidden">Enter submits · Paste supported</span>
                  <span className="hidden sm:inline">
                    Enter submits · Backspace moves back · Paste supported
                  </span>
                </div>

                <AnimatePresence initial={false}>
                  {error ? (
                    <motion.div
                      initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      role="alert"
                      className="mt-5 flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger/10 px-3.5 py-3 text-[12px] leading-5 text-danger"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{error}</span>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {expired ? (
                  <div className="mt-5 rounded-lg border border-danger/25 bg-danger/10 px-3.5 py-3 text-[12px] leading-5 text-danger">
                    Time has expired. The archive is closed and no further codes will be accepted.
                  </div>
                ) : null}

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button
                    size="lg"
                    onClick={() => void submit()}
                    loading={pending}
                    disabled={closed || success}
                    className="sm:min-w-[180px]"
                  >
                    Verify code
                    {!pending ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
                  </Button>
                  {closed ? (
                    <Button size="lg" variant="secondary" onClick={() => router.push("/result")}>
                      View result
                    </Button>
                  ) : (
                    <Button size="lg" variant="ghost" onClick={() => router.push("/game")}>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Return to archive
                    </Button>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-faint">
                    Attempts recorded · <span className="font-mono text-muted">{attempts}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-faint">
                    <ShieldCheck className="h-3 w-3 text-signal/80" aria-hidden="true" />
                    Server-verified
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <Link
          href="/rules"
          className="text-[10.5px] text-faint underline-offset-4 transition-colors hover:text-muted hover:underline"
        >
          Read the instructions again
        </Link>
        <span className="text-[9px] uppercase tracking-[0.18em] text-faint">
          Incorrect codes do not pause the clock
        </span>
      </div>
    </div>
  );
}
