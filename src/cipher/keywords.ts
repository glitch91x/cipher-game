import { randomInt } from "node:crypto";

// Keep keywords distinct and reasonably familiar. Expand this list as needed.
export const KEYWORD_POOL = [
  "arduino",
  "raspberrypie",
  "robotics",
  "satellite",
  "quantum",
  "telescope",
  "microcontroller",
  "drone",
  "processor",
  "galaxy",
  "circuit",
  "astronaut",
  "laser",
  "radar",
  "keyboard",
  "microscope",
  "compiler",
  "spaceship",
  "neutrino",
  "algorithm"
] as const;

export function chooseKeywords(pool: readonly string[] = KEYWORD_POOL): [string, string] {
  if (pool.length < 2) throw new Error("Keyword pool must contain at least two entries");
  const firstIndex = randomInt(pool.length);
  let secondIndex = randomInt(pool.length - 1);
  if (secondIndex >= firstIndex) secondIndex++;
  return [pool[firstIndex]!, pool[secondIndex]!];
}
