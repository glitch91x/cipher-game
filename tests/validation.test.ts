import test from "node:test";
import assert from "node:assert/strict";

import {
  isValidAnswer,
  sanitizeCollegeIdInput,
  validateCollegeId,
  validateRegistration,
  validateUsername,
} from "../lib/validation.js";

test("college ID accepts exactly ten digits starting with 202", () => {
  assert.equal(validateCollegeId("2021234567"), null);
  assert.equal(validateCollegeId("2020000000"), null);
  assert.equal(validateCollegeId("2029999999"), null);
});

test("college ID rejects wrong length and prefixes", () => {
  assert.notEqual(validateCollegeId(""), null);
  assert.notEqual(validateCollegeId("202123456"), null);
  assert.notEqual(validateCollegeId("20212345678"), null);
  assert.notEqual(validateCollegeId("2011234567"), null);
  assert.notEqual(validateCollegeId("2031234567"), null);
  assert.notEqual(validateCollegeId("202123456A"), null);
  assert.notEqual(validateCollegeId("2021 234567"), null);
});

test("server validation never truncates an over-long college ID into a valid one", () => {
  assert.notEqual(validateCollegeId("20212345678"), null);
  assert.equal(sanitizeCollegeIdInput("20212345678"), "2021234567");
});

test("username rules accept safe names and reject malformed ones", () => {
  assert.equal(validateUsername("night_owl"), null);
  assert.equal(validateUsername("Maya"), null);
  assert.equal(validateUsername("abc"), null);
  assert.equal(validateUsername("A_1_b"), null);

  assert.notEqual(validateUsername(""), null);
  assert.notEqual(validateUsername("ab"), null);
  assert.notEqual(validateUsername("a".repeat(21)), null);
  assert.notEqual(validateUsername("1maya"), null);
  assert.notEqual(validateUsername("bad name"), null);
  assert.notEqual(validateUsername("bad-name"), null);
  assert.notEqual(validateUsername("ümlaut"), null);
});

test("registration validation reports both fields", () => {
  const errors = validateRegistration({ username: "a", collegeId: "123" });
  assert.ok(errors.username);
  assert.ok(errors.collegeId);

  const clean = validateRegistration({ username: "maya_01", collegeId: "2021234567" });
  assert.deepEqual(clean, {});
});

test("answer validation requires exactly six numeric digits", () => {
  assert.equal(isValidAnswer("123456"), true);
  assert.equal(isValidAnswer("000000"), true);
  assert.equal(isValidAnswer("12345"), false);
  assert.equal(isValidAnswer("1234567"), false);
  assert.equal(isValidAnswer("12 456"), false);
  assert.equal(isValidAnswer("abcdef"), false);
});
