import test from "node:test";
import assert from "node:assert/strict";

import { signSessionToken, verifySessionToken } from "../lib/session-token.js";

const SECRET = "cipher60-test-secret-".padEnd(64, "x");

test("a signed token verifies and returns the user id", () => {
  const token = signSessionToken("11111111-1111-4111-8111-111111111111", SECRET, {
    now: 1_700_000_000_000,
    ttlMs: 60_000,
  });
  const verified = verifySessionToken(token, SECRET, 1_700_000_030_000);

  assert.equal(verified?.userId, "11111111-1111-4111-8111-111111111111");
  assert.equal(verified?.issuedAt, 1_700_000_000_000);
  assert.equal(verified?.expiresAt, 1_700_000_060_000);
});

test("expired tokens are rejected", () => {
  const token = signSessionToken("user-1", SECRET, { now: 1_000, ttlMs: 1_000 });
  assert.equal(verifySessionToken(token, SECRET, 2_001), null);
});

test("tampered payloads and signatures are rejected", () => {
  const token = signSessionToken("user-1", SECRET, { now: 1_000, ttlMs: 60_000 });
  const [payload, signature] = token.split(".");

  const changedPayload = `${payload.slice(0, -1)}${payload.endsWith("A") ? "B" : "A"}.${signature}`;
  const changedSignature = `${payload}.${signature[0] === "a" ? "b" : "a"}${signature.slice(1)}`;

  assert.equal(verifySessionToken(changedPayload, SECRET, 2_000), null);
  assert.equal(verifySessionToken(changedSignature, SECRET, 2_000), null);
  assert.equal(verifySessionToken(token, `${SECRET}-wrong`, 2_000), null);
});

test("malformed tokens fail closed", () => {
  assert.equal(verifySessionToken(null, SECRET), null);
  assert.equal(verifySessionToken("", SECRET), null);
  assert.equal(verifySessionToken("abc", SECRET), null);
  assert.equal(verifySessionToken("a.b.c", SECRET), null);
  assert.equal(verifySessionToken("!!!.???", SECRET), null);
});

test("signing refuses a short secret", () => {
  assert.throws(() => signSessionToken("user-1", "short"), /at least 32/);
});
