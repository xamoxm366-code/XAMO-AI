import { test } from "node:test";
import assert from "node:assert/strict";
import { speechText } from "../src/lib/speech";

test("read aloud treats XAMO and spelled-out versions as one word", () => {
  for (const variant of ["XAMO", "Xamo", "xamo", "X A M O", "X.A.M.O.", "X-A-M-O"]) {
    assert.match(speechText(`I am **${variant}**!`), /^I am Zahmo[.!]+$/);
  }
});

test("read aloud leaves other words and identifiers unchanged", () => {
  assert.equal(
    speechText("xamoxm366, XAMO123, my_XAMO and مثالXAMO."),
    "xamoxm366, XAMO123, my_XAMO and مثالXAMO.",
  );
});
