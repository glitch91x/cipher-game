import { randomInt, randomUUID } from "node:crypto";

export function randomInteger(min: number, max: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new Error(`Invalid integer range: ${min}..${max}`);
  }
  return randomInt(min, max + 1);
}

export function pickOne<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error("Cannot pick from an empty list");
  return items[randomInt(items.length)]!;
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function createId(): string {
  return randomUUID();
}
