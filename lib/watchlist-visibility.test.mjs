import assert from "node:assert/strict";
import test from "node:test";
import { getWatchlistVisibility } from "./watchlist-visibility.ts";

test("Given every quote failed, When the warning is shown, Then stock cards remain visible", () => {
  assert.deepEqual(getWatchlistVisibility(true), {
    showConnectionNotice: true,
    showStockCards: true,
  });
});
