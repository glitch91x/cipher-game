import * as React from "react";

import { cn } from "@/lib/cn";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  error?: string;
  leading?: React.ReactNode;
  mono?: boolean;
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    { className, label, hint, error, leading, mono, id, ...props },
    ref
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const descriptionId = `${inputId}-description`;

    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={inputId}
            className="mb-2 block text-[10px] font-medium uppercase tracking-[0.18em] text-faint"
          >
            {label}
          </label>
        ) : null}
        <div className="relative">
          {leading ? (
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-faint">
              {leading}
            </span>
          ) : null}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={!!error}
            aria-describedby={hint || error ? descriptionId : undefined}
            className={cn(
              "h-11 w-full rounded-lg border border-line bg-elevated px-3.5 text-[14px] text-ink outline-none transition-colors duration-150 placeholder:text-faint/80 hover:border-line-strong focus:border-line-strong focus:ring-2 focus:ring-accent/25",
              leading ? "pl-10" : null,
              mono && "font-mono tracking-[0.08em]",
              error && "border-danger/50 focus:border-danger/70 focus:ring-danger/20",
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p id={descriptionId} role="alert" className="mt-2 text-[11.5px] leading-5 text-danger">
            {error}
          </p>
        ) : hint ? (
          <p id={descriptionId} className="mt-2 text-[11.5px] leading-5 text-faint">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);
