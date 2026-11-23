import test from "node:test";
import assert from "node:assert/strict";
import { generatePuzzle } from "../src/cipher/generate.js";
import { countWords, validatePuzzle } from "../src/cipher/validator.js";

for (let run = 1; run <= 100; run++) {
  test(`generated puzzle ${run} passes all invariants`, () => {
    const puzzle = generatePuzzle();
    const result = validatePuzzle(puzzle.messages, puzzle.targets, puzzle.keywords);

    assert.equal(result.valid, true, result.errors.join("; "));
    assert.equal(puzzle.messages.length, 60);
    assert.equal(puzzle.targets.length, 6);
    assert.match(puzzle.secretCode, /^[1-9]{6}$/);
    assert.equal(new Set(puzzle.messages.map((m) => m.position)).size, 60);
    assert.deepEqual(
      puzzle.targets.map((target) => target.expectedWordCount).join(""),
      puzzle.secretCode
    );
    assert.ok(puzzle.messages.every((message) => countWords(message.text) >= 1 && countWords(message.text) <= 9));
  });
}
