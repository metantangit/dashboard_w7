import assert from "node:assert/strict";
import test from "node:test";
import { signedMagnitude } from "./market-direction.ts";

test("Given a signed falling value, When its direction is falling, Then it remains negative", () => {
  assert.equal(signedMagnitude(-491.23, -1), -491.23);
  assert.equal(signedMagnitude(-6.74, -1), -6.74);
});

test("Given an unsigned rising value, When its direction is rising, Then it remains positive", () => {
  assert.equal(signedMagnitude(491.23, 1), 491.23);
  assert.equal(signedMagnitude(6.74, 1), 6.74);
});
