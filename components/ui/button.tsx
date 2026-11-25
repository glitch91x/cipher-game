import * as React from "react";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "link";
type Size = "sm" | "md" | "lg";

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
};

const variants: Record<Variant, string> = {
  primary:
    "border border-transparent bg-ink text-canvas hover:bg-white active:bg-[#e8e8ea] shadow-[0_1px_0_rgba(255,255,255,0.18)_inset]",
  secondary:
    "border border-line bg-elevated text-ink hover:border-line-strong hover:bg-[#1d1d21] active:bg-[#202024]",
  ghost:
    "border border-transparent text-muted hover:bg-elevated hover:text-ink active:bg-[#202024]",
  danger:
    "border border-danger/30 bg-danger/10 text-danger hover:bg-danger/15 active:bg-danger/20",
  link: "border border-transparent text-muted underline-offset-4 hover:text-ink hover:underline",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[12px] rounded-lg gap-1.5",
  md: "h-11 px-4.5 text-[13px] rounded-lg gap-2",
  lg: "h-12 px-5 text-[13px] rounded-xl gap-2",
};

const base =
  "inline-flex select-none items-center justify-center whitespace-nowrap font-medium tracking-[0.01em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-50";

export function buttonClassName({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(base, variants[variant], sizes[size], fullWidth && "w-full", className);
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      disabled,
      children,
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={buttonClassName({ variant, size, fullWidth, className })}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {children}
      </button>
    );
  }
);
