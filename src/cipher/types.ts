export type PublicMessage = {
  position: number;
  text: string;
};

export type TargetMessage = PublicMessage & {
  // Private metadata. Never send this object to a player.
  keyword: string;
  expectedWordCount: number;
};

export type CipherConfig = {
  totalMessages: number;
  keywordOccurrences: number;
  minWords: number;
  maxWords: number;
};

export type GeneratedPuzzle = {
  id: string;
  keywords: [string, string];
  messages: PublicMessage[];
  /** Keep this on the server only. */
  secretCode: string;
  /** Keep these on the server only; useful for admin preview/debugging. */
  targets: TargetMessage[];
};

export type ValidationResult = {
  valid: boolean;
  errors: string[];
};
