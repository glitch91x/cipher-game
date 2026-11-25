import Link from "next/link";

import { Wordmark } from "@/components/ui/wordmark";

export default function NotFoundPage() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-6 py-12">
      <div aria-hidden="true" className="dot-field absolute inset-0 opacity-40" />
      <div className="relative w-full max-w-[440px] rounded-2xl border border-line bg-surface p-7 shadow-panel hairline-top sm:p-8">
        <Wordmark compact />
        <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.2em] text-faint">
          404 / No record
        </p>
        <h1 className="mt-2 text-[26px] font-medium tracking-[-0.03em]">
          This page is not in the archive.
        </h1>
        <p className="mt-2 text-[12.5px] leading-6 text-muted">
          The address you followed does not match a recovered document.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-ink px-4 text-[13px] font-medium text-canvas transition-colors hover:bg-white"
        >
          Return to access
        </Link>
      </div>
    </main>
  );
}
