import { formatArchiveTime } from "./format";

export type PublicMessageRow = {
  id: number;
  text: string;
};

export type ArchiveMessage = PublicMessageRow & {
  sender: string;
  side: "left" | "right";
  clock: string;
  dateLabel: string;
};

const PARTICIPANTS = ["Maya", "Eli"] as const;
const ARCHIVE_DATE = new Date(Date.UTC(2026, 10, 12, 9, 0, 0));
const ARCHIVE_DATE_LABEL = "12 NOV 2026";

function hash(input: string): number {
  let value = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    value ^= input.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

/**
 * Builds deterministic presentation metadata for the archive.
 * Sender names and clocks are not part of the puzzle and contain no secret
 * information. They exist only to make the 60-message record read like a
 * real two-sided conversation.
 */
export function buildArchive(puzzleId: string, messages: PublicMessageRow[]): ArchiveMessage[] {
  const sorted = [...messages].sort((a, b) => a.id - b.id);
  const seed = hash(puzzleId);
  let cursor = ARCHIVE_DATE.getTime() + (seed % 110) * 60_000;

  return sorted.map((message, index) => {
    const gap = 1 + (hash(`${puzzleId}:${message.id}`) % 3);
    if (index > 0) cursor += gap * 60_000;
    const stamp = new Date(cursor);
    const side = index % 2 === 0 ? "left" : "right";

    return {
      id: message.id,
      text: message.text,
      sender: side === "left" ? PARTICIPANTS[0] : PARTICIPANTS[1],
      side,
      clock: formatArchiveTime(stamp),
      dateLabel: ARCHIVE_DATE_LABEL,
    };
  });
}

export function archiveDateLabel(): string {
  return ARCHIVE_DATE_LABEL;
}
