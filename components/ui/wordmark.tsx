import { cn } from "@/lib/cn";

export function CipherMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid w-[18px] grid-cols-3 gap-[3px] text-ink",
        className
      )}
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <span
          key={index}
          className={cn(
            "h-[4px] w-[4px] rounded-[1px] bg-current",
            index === 2 && "bg-accent",
            index === 3 && "opacity-60"
          )}
        />
      ))}
    </span>
  );
}

export function Wordmark({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <CipherMark />
      <span className="text-[13px] font-semibold tracking-[0.12em] text-ink">
        CIPHER<span className="mx-[1px] font-normal text-faint">//</span>60
      </span>
      {!compact ? (
        <span className="hidden text-[9px] font-medium uppercase tracking-[0.22em] text-faint sm:inline">
          Archive
        </span>
      ) : null}
    </span>
  );
}
