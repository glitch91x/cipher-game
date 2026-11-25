"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Fingerprint, LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/ui/wordmark";
import { cn } from "@/lib/cn";
import {
  normalizeCollegeId,
  sanitizeCollegeIdInput,
  validateCollegeId,
  validateUsername,
  type FieldErrors,
} from "@/lib/validation";

type Mode = "register" | "login";

export function AccessScreen() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [mode, setMode] = useState<Mode>("register");
  const [username, setUsername] = useState("");
  const [collegeId, setCollegeId] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const heading = mode === "register" ? "Create your access" : "Return to the archive";
  const subcopy =
    mode === "register"
      ? "Two fields. No password. Your college ID is the key to this session."
      : "Enter the college ID you registered with. Your archive and timer will be waiting.";

  const metadata = useMemo(
    () =>
      [
        ["60", "messages"],
        ["02", "keywords"],
        ["01", "code"],
      ] as const,
    []
  );

  function switchMode(next: Mode) {
    if (pending || next === mode) return;
    setMode(next);
    setErrors({});
    setFormError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const nextErrors: FieldErrors = {};
    if (mode === "register") {
      const usernameError = validateUsername(username);
      if (usernameError) nextErrors.username = usernameError;
    }
    const collegeError = validateCollegeId(collegeId);
    if (collegeError) nextErrors.collegeId = collegeError;

    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setPending(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          collegeId: normalizeCollegeId(collegeId),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: FieldErrors;
      };

      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error ?? "Access could not be granted. Try again.");
        return;
      }

      router.replace("/rules");
      router.refresh();
    } catch {
      setFormError("The archive could not be reached. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="dot-field absolute inset-0 opacity-[0.55]" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(720px_360px_at_30%_0%,rgba(59,130,246,0.07),transparent_70%)]"
      />

      <div className="relative mx-auto grid min-h-dvh w-full max-w-[1180px] items-center gap-12 px-6 py-10 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16 lg:px-10 lg:py-12">
        <section className="hidden flex-col self-stretch lg:flex">
          <Wordmark />
          <div className="my-auto max-w-[560px] py-16">
            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="mb-7 flex items-center gap-2.5 text-[10px] font-medium uppercase tracking-[0.24em] text-faint"
            >
              <span className="h-px w-6 bg-line-strong" />
              Investigation archive / Access
            </motion.p>
            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-[540px] text-balance text-[46px] font-medium leading-[1.03] tracking-[-0.045em] text-ink sm:text-[56px]"
            >
              Sixty messages.
              <br />
              Two keywords.
              <br />
              <span className="text-muted">One code.</span>
            </motion.h1>
            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 max-w-[440px] text-[14px] leading-7 text-muted"
            >
              Read a recovered conversation. Find what repeats. Count carefully.
              The archive closes when the clock does.
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.24 }}
              className="mt-10"
            >
              <div className="mb-3 flex items-center gap-2 text-[9px] font-medium uppercase tracking-[0.2em] text-faint">
                <LockKeyhole className="h-3 w-3" aria-hidden="true" />
                Six-digit verification
              </div>
              <div className="flex items-center gap-2">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <span
                    key={index}
                    className="flex h-10 w-9 items-center justify-center rounded-md border border-line bg-elevated/60 font-mono text-[15px] text-faint"
                  >
                    —
                  </span>
                ))}
                <span className="ml-2 hidden text-[10px] uppercase tracking-[0.16em] text-faint sm:inline">
                  Recovered
                </span>
              </div>
            </motion.div>
          </div>

          <div className="flex items-end justify-between border-t border-line/80 pt-5">
            <div className="flex gap-8">
              {metadata.map(([value, label]) => (
                <div key={label}>
                  <div className="font-mono text-[14px] text-ink">{value}</div>
                  <div className="mt-1 text-[9px] uppercase tracking-[0.18em] text-faint">
                    {label}
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-faint">
              CIPHER//60 · 2026
            </p>
          </div>
        </section>

        <section className="w-full max-w-[430px] justify-self-center lg:justify-self-end">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Wordmark />
            <span className="text-[9px] uppercase tracking-[0.18em] text-faint">Access</span>
          </div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-line bg-surface p-6 shadow-panel hairline-top sm:p-8"
          >
            <div
              role="group"
              aria-label="Access mode"
              className="mb-7 flex rounded-lg border border-line bg-canvas p-1"
            >
              {(["register", "login"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={mode === tab}
                  onClick={() => switchMode(tab)}
                  className={cn(
                    "relative flex h-8 flex-1 items-center justify-center rounded-md text-[11px] font-medium uppercase tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                    mode === tab ? "text-ink" : "text-faint hover:text-muted"
                  )}
                >
                  {mode === tab ? (
                    <motion.span
                      layoutId="access-tab"
                      transition={{ type: "spring", stiffness: 480, damping: 38 }}
                      className="absolute inset-0 rounded-md border border-line bg-elevated"
                    />
                  ) : null}
                  <span className="relative">{tab === "register" ? "Register" : "Log in"}</span>
                </button>
              ))}
            </div>

            <div className="mb-7">
              <div className="mb-3 flex items-center gap-2 text-faint">
                <Fingerprint className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-[9px] font-medium uppercase tracking-[0.2em]">
                  {mode === "register" ? "New player" : "Returning player"}
                </span>
              </div>
              <h2 className="text-[23px] font-medium tracking-[-0.025em] text-ink">{heading}</h2>
              <p className="mt-2 min-h-[42px] text-[12.5px] leading-6 text-muted">{subcopy}</p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <AnimatePresence initial={false} mode="popLayout">
                {mode === "register" ? (
                  <motion.div
                    key="username"
                    initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <Input
                      label="User_Name"
                      placeholder="e.g. night_owl"
                      value={username}
                      onChange={(event) => {
                        setUsername(event.target.value.slice(0, 20));
                        if (errors.username) setErrors((current) => ({ ...current, username: undefined }));
                      }}
                      autoComplete="username"
                      spellCheck={false}
                      maxLength={20}
                      error={errors.username}
                      hint="3–20 characters. Letters, numbers, underscores."
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <Input
                label="College_ID"
                placeholder="2021234567"
                value={collegeId}
                onChange={(event) => {
                  setCollegeId(sanitizeCollegeIdInput(event.target.value));
                  if (errors.collegeId) setErrors((current) => ({ ...current, collegeId: undefined }));
                }}
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                maxLength={10}
                mono
                error={errors.collegeId}
                hint={mode === "login" ? "Your 10-digit ID is your access key." : "Exactly 10 digits, beginning with 202."}
              />

              <AnimatePresence initial={false}>
                {formError ? (
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    role="alert"
                    className="rounded-lg border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-[12px] leading-5 text-danger"
                  >
                    {formError}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={pending}
                className="mt-1"
              >
                {pending
                  ? mode === "register"
                    ? "Creating access"
                    : "Opening archive"
                  : mode === "register"
                    ? "Create access"
                    : "Open archive"}
                {!pending ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
              </Button>
            </form>

            <div className="mt-6 border-t border-line/80 pt-4">
              <p className="text-[10.5px] leading-5 text-faint">
                No password is created or stored. Your session uses a signed,
                HTTP-only cookie tied to your player record.
              </p>
            </div>
          </motion.div>

          <p className="mt-6 text-center text-[10px] uppercase tracking-[0.18em] text-faint lg:hidden">
            CIPHER//60 · Investigation archive
          </p>
        </section>
      </div>
    </main>
  );
}
