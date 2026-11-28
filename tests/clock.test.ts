import { test } from "node:test";
import assert from "node:assert/strict";
import { parseClockRequest, clockReply } from "../src/lib/clock";

const instant = new Date("2026-11-28T23:45:30Z");
test("recognizes direct time requests without replacing unrelated questions", () => {
  assert.deepEqual(parseClockRequest("GIMME TIME IN IST"), { zone: "IST" });
  assert.deepEqual(parseClockRequest("What's the time in India right now?"), { zone: "India" });
  assert.deepEqual(parseClockRequest("What time is it?"), { zone: undefined });
  assert.deepEqual(parseClockRequest("current UTC date"), { zone: "UTC" });
  for (const message of [
    "Write a poem about time", "What time should I wake up?", "Convert 5pm IST to UTC",
    "What time is it in India and tell me a joke",
  ]) {
    const parsed = parseClockRequest(message);
    if (parsed) assert.match(clockReply(parsed, undefined, instant), /couldn't identify/);
    else assert.equal(parsed, null);
  }
});

test("uses IANA time zones for date rollover and daylight saving", () => {
  assert.match(clockReply({ zone: "IST" }, undefined, instant), /India \(IST\).*Sunday, November 29, 2026 at 5:15:30 AM GMT\+5:30/);
  assert.match(clockReply({ zone: "Paris" }, undefined, instant), /Paris.*Sunday, November 29, 2026 at 12:45:30 AM GMT\+1/);
  assert.match(clockReply({ zone: "Asia/Kolkata" }, undefined, instant), /Sunday, November 29, 2026 at 5:15:30 AM GMT\+5:30/);
  assert.match(clockReply({}, "America/New_York", new Date("2026-07-01T12:00:00Z")), /8:00:00 AM EDT/);
  assert.match(clockReply({}, "America/New_York", new Date("2026-01-01T12:00:00Z")), /7:00:00 AM EST/);
  assert.match(clockReply({}, undefined, instant), /UTC.*11:45:30 PM UTC/);
  assert.match(clockReply({ zone: "somewhere" }, undefined, instant), /couldn't identify/i);
  assert.match(clockReply({}, "invalid/local", instant), /couldn't identify/i);
});
