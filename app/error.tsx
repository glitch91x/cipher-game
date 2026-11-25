"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/wordmark";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-6 py-12">
      <div aria-hidden="true" className="dot-field absolute inset-0 opacity-40" />
      <div className="relative w-full max-w-[460px] rounded-2xl border border-line bg-surface p-7 shadow-panel hairline-top sm:p-8">
        <Wordmark compact />
        <div className="mt-8 flex h-10 w-10 items-center justify-center rounded-full border border-danger/25 bg-danger/10">
          <AlertTriangle className="h-4 w-4 text-danger" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-[24px] font-medium tracking-[-0.025em]">
          The archive is unavailable.
        </h1>
        <p className="mt-2 text-[12.5px] leading-6 text-muted">
          A server-side read failed. Your session and recorded attempts are safe.
          Try the request again.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-elevated px-4 text-[13px] font-medium text-ink transition-colors hover:border-line-strong"
          >
            Return to access
          </Link>
        </div>
      </div>
    </main>
  );
}
