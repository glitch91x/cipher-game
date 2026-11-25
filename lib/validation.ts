export const COLLEGE_ID_PATTERN = /^202[0-9]{7}$/;
export const USERNAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{2,19}$/;
export const ANSWER_PATTERN = /^[0-9]{6}$/;

export type FieldErrors = {
  username?: string;
  collegeId?: string;
};

/**
 * Input-mask helper for the UI only. Server validation never truncates an
 * over-long value; it rejects it.
 */
export function sanitizeCollegeIdInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}

export function normalizeCollegeId(value: string): string {
  return value.trim();
}

export function normalizeUsername(value: string): string {
  return value.trim();
}

export function validateCollegeId(value: string): string | null {
  const id = value.trim();
  if (!id) return "Enter your college ID.";
  if (id.length !== 10) return "College ID must be exactly 10 digits.";
  if (!/^[0-9]+$/.test(id)) return "College ID must contain digits only.";
  if (!COLLEGE_ID_PATTERN.test(id)) {
    return "College ID must start with 202 and end with seven digits.";
  }
  return null;
}

export function validateUsername(value: string): string | null {
  const username = normalizeUsername(value);
  if (!username) return "Choose a username.";
  if (username.length < 3) return "Username must be at least 3 characters.";
  if (username.length > 20) return "Username must be 20 characters or fewer.";
  if (!USERNAME_PATTERN.test(username)) {
    return "Use letters, numbers, and underscores. Start with a letter.";
  }
  return null;
}

export function validateRegistration(input: {
  username: string;
  collegeId: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  const usernameError = validateUsername(input.username);
  const collegeIdError = validateCollegeId(input.collegeId);
  if (usernameError) errors.username = usernameError;
  if (collegeIdError) errors.collegeId = collegeIdError;
  return errors;
}

export function isValidAnswer(value: string): boolean {
  return ANSWER_PATTERN.test(value);
}
