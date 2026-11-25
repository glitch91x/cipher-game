"use client";

import { motion, useReducedMotion } from "framer-motion";

import type { ArchiveMessage } from "@/lib/archive";
import { cn } from "@/lib/cn";

export function ChatArchive({
  dateLabel,
  messages,
}: {
  dateLabel: string;
  messages: ArchiveMessage[];
}) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-full">
      <header className="border-b border-line/80 bg-canvas/95 px-4 py-5 sm:px-7 xl:sticky xl:top-0 xl:z-20 xl:px-9 xl:py-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 text-[9px] font-medium uppercase tracking-[0.2em] text-faint">
              <span className="h-px w-5 bg-line-strong" aria-hidden="true" />
              Recovered transcript
            </div>
            <h1 className="mt-2 text-[22px] font-medium tracking-[-0.025em] text-ink sm:text-[25px]">
              Conversation Archive
            </h1>
          </div>
          <div className="text-right">
            <p className="font-mono text-[14px] text-ink">{String(messages.length).padStart(2, "0")}</p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-faint">Messages</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[9px] uppercase tracking-[0.16em] text-faint">
          <span>Chronological</span>
          <span className="h-1 w-1 rounded-full bg-line-strong" aria-hidden="true" />
          <span>{dateLabel}</span>
          <span className="h-1 w-1 rounded-full bg-line-strong" aria-hidden="true" />
          <span>Archive clock</span>
        </div>
      </header>

      <ol className="px-3 py-5 sm:px-6 xl:px-8 xl:py-7" aria-label="Conversation messages">
        <li className="mb-5 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line/70" />
          <span className="text-[9px] uppercase tracking-[0.2em] text-faint">{dateLabel}</span>
          <span className="h-px flex-1 bg-line/70" />
        </li>

        {messages.map((message, index) => {
          const right = message.side === "right";
          return (
            <motion.li
              key={message.id}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.35,
                delay: Math.min(index * 0.012, 0.3),
                ease: [0.22, 1, 0.36, 1],
              }}
              aria-label={`Message ${message.id} from ${message.sender} at ${message.clock}`}
              className="group flex gap-2.5 pb-3.5 sm:gap-3.5 sm:pb-4"
            >
              <span className="mt-[22px] w-5 shrink-0 text-right font-mono text-[9px] leading-none text-faint/60 tabular sm:w-6">
                {String(message.id).padStart(2, "0")}
              </span>

              <div className={cn("flex min-w-0 flex-1", right && "justify-end")}>
                <div className={cn("min-w-0 max-w-[87%] sm:max-w-[78%] xl:max-w-[73%]", right && "text-right")}>
                  <div
                    className={cn(
                      "mb-1.5 flex items-center gap-2 px-0.5 text-[9.5px] uppercase tracking-[0.13em]",
                      right && "justify-end"
                    )}
                  >
                    <span className={cn("font-medium", right ? "text-[#AFC1DE]" : "text-muted")}>
                      {message.sender}
                    </span>
                    <span className="font-mono text-[9px] tracking-[0.06em] text-faint/80">
                      {message.clock}
                    </span>
                  </div>

                  <div
                    className={cn(
                      "inline-block max-w-full whitespace-pre-wrap break-words border px-3.5 py-2.5 text-left text-[13.5px] leading-[1.65] transition-colors duration-150 sm:px-4 sm:py-3 sm:text-[14px]",
                      right
                        ? "rounded-2xl rounded-tr-sm border-[#2A3444] bg-[#1E2430] text-[#E9EDF5] group-hover:border-[#38455C]"
                        : "rounded-2xl rounded-tl-sm border-line bg-elevated text-[#E7E7EA] group-hover:border-line-strong"
                    )}
                  >
                    {message.text}
                  </div>
                </div>
              </div>
            </motion.li>
          );
        })}

        <li className="mt-4 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line/70" />
          <span className="text-[9px] uppercase tracking-[0.2em] text-faint">
            End of archive
          </span>
          <span className="h-px flex-1 bg-line/70" />
        </li>
      </ol>
    </div>
  );
}
