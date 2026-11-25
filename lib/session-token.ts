import { createHmac, timingSafeEqual } from "node:crypto";

export type SessionPayload = {
  uid: string;
  iat: number;
  exp: number;
};

export type VerifiedSession = {
  userId: string;
  issuedAt: number;
  expiresAt: number;
};

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? 0 : 4 - (normalized.length % 4);
  return Buffer.from(normalized + "=".repeat(padding), "base64");
}

function signPayload(encodedPayload: string, secret: string): string {
  return toBase64Url(createHmac("sha256", secret).update(encodedPayload).digest());
}

export function signSessionToken(
  userId: string,
  secret: string,
  options: { now?: number; ttlMs?: number } = {}
): string {
  if (!userId) throw new Error("A user id is required to sign a session.");
  if (!secret || secret.length < 32) {
    throw new Error("The session secret must be at least 32 characters.");
  }

  const now = options.now ?? Date.now();
  const ttlMs = options.ttlMs ?? 30 * 24 * 60 * 60 * 1000;
  const payload: SessionPayload = {
    uid: userId,
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  return `${encoded}.${signPayload(encoded, secret)}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  secret: string,
  now = Date.now()
): VerifiedSession | null {
  if (!token || !secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = signPayload(encoded, secret);
  const actualBuffer = fromBase64Url(signature);
  const expectedBuffer = fromBase64Url(expected);
  if (actualBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(actualBuffer, expectedBuffer)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(encoded).toString("utf8"));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") return null;
  const payload = parsed as Partial<SessionPayload>;

  if (typeof payload.uid !== "string" || !payload.uid) return null;
  if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat)) return null;
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) return null;
  if (payload.exp <= now) return null;

  return {
    userId: payload.uid,
    issuedAt: payload.iat,
    expiresAt: payload.exp,
  };
}
