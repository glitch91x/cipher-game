import test from "node:test";
import assert from "node:assert/strict";

import { buildArchive, type PublicMessageRow } from "../lib/archive.js";

function makeMessages(): PublicMessageRow[] {
  return Array.from({ length: 60 }, (_, index) => ({
    id: index + 1,
    text: `Message number ${index + 1}`,
  }));
}

test("archive preserves all 60 messages in id order", () => {
  const messages = makeMessages();
  const archive = buildArchive("P001", messages);

  assert.equal(archive.length, 60);
  assert.deepEqual(
    archive.map((message) => message.id),
    Array.from({ length: 60 }, (_, index) => index + 1)
  );
});

test("archive sorts shuffled input without mutating it", () => {
  const messages = makeMessages();
  const shuffled = [...messages].reverse();
  const before = shuffled.map((message) => message.id);
  const archive = buildArchive("P002", shuffled);

  assert.deepEqual(
    archive.map((message) => message.id),
    Array.from({ length: 60 }, (_, index) => index + 1)
  );
  assert.deepEqual(shuffled.map((message) => message.id), before);
});

test("archive alternates left and right senders", () => {
  const archive = buildArchive("P003", makeMessages());

  archive.forEach((message, index) => {
    const expectedSide = index % 2 === 0 ? "left" : "right";
    assert.equal(message.side, expectedSide);
    assert.equal(message.sender, expectedSide === "left" ? "Maya" : "Eli");
  });
});

test("archive presentation is deterministic", () => {
  const first = buildArchive("P051", makeMessages());
  const second = buildArchive("P051", makeMessages());
  assert.deepEqual(first, second);
});

test("archive metadata never contains secret solution fields", () => {
  const archive = buildArchive("P099", makeMessages());
  const keys = Object.keys(archive[0]).sort();
  assert.deepEqual(keys, ["clock", "dateLabel", "id", "sender", "side", "text"]);

  const serialized = JSON.stringify(archive);
  for (const secretField of ["target", "keyword", "answer", "word_count", "correct"]) {
    assert.equal(serialized.includes(secretField), false);
  }
});

test("archive clocks are chronological", () => {
  const archive = buildArchive("P004", makeMessages());
  const minutes = archive.map((message) => {
    const [hours, mins] = message.clock.split(":").map(Number);
    return hours * 60 + mins;
  });

  for (let index = 1; index < minutes.length; index += 1) {
    assert.ok(minutes[index] >= minutes[index - 1]);
  }
});
