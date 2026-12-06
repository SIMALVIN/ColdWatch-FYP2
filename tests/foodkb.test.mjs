// Unit tests for the cold-chain knowledge base (web/assets/foodkb.js).
// Run from the ColdWatch_Final folder:   node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { assess, normaliseCategory, zoneOfRange, bestRangeFor } from "../web/assets/foodkb.js";

// ---- assess(category, liveTemp, boxMin, boxMax) ------------------------------------
// Poultry must be kept 0..2 C. "warn" = just outside, "bad" = more than 1 C outside.
test("UT-01 assess: poultry at 1 C in a 0..4 C box is ok", () => {
  assert.equal(assess("poultry", 1, 0, 4).status, "ok");
});
test("UT-02 assess: poultry at 2 C (upper limit) is still ok", () => {
  assert.equal(assess("poultry", 2, 0, 4).status, "ok");
});
test("UT-03 assess: poultry at 2.5 C is warn (outside, but within 1 C)", () => {
  assert.equal(assess("poultry", 2.5, 0, 4).status, "warn");
});
test("UT-04 assess: poultry at 3.1 C is bad (more than 1 C too warm)", () => {
  assert.equal(assess("poultry", 3.1, 0, 4).status, "bad");
});
test("UT-05 assess: ice cream in a 0..4 C chiller box is a mismatch", () => {
  assert.equal(assess("ice_cream", null, 0, 4).status, "mismatch");
});
test("UT-06 assess: unknown category returns unknown", () => {
  assert.equal(assess("unknown", 3, 0, 4).status, "unknown");
});
test("UT-07 assess: missing sensor value (NaN) does not crash and uses range only", () => {
  const r = assess("dairy", NaN, 0, 4);
  assert.equal(r.temp, null);
  assert.equal(r.status, "ok");
});

// ---- normaliseCategory(aiCategory, itemName) --------------------------------------
test("UT-08 normaliseCategory: exact key is kept", () => {
  assert.equal(normaliseCategory("seafood", "Salmon"), "seafood");
});
test("UT-09 normaliseCategory: loose AI text 'Frozen chicken nuggets' -> frozen_food", () => {
  assert.equal(normaliseCategory("frozen snack", "Frozen chicken nuggets"), "frozen_food");
});
test("UT-10 normaliseCategory: Chinese name 雪糕 -> ice_cream", () => {
  assert.equal(normaliseCategory("", "雪糕"), "ice_cream");
});
test("UT-11 normaliseCategory: non-food text -> unknown", () => {
  assert.equal(normaliseCategory("electronics", "Circuit board"), "unknown");
});

// ---- zoneOfRange(min, max) ----------------------------------------------------------
test("UT-12 zoneOfRange: -20..-18 C is the freezer zone", () => {
  assert.equal(zoneOfRange(-20, -18), "deepfreeze");
});
test("UT-13 zoneOfRange: 0..4 C is the chiller zone", () => {
  assert.equal(zoneOfRange(0, 4), "chill");
});

// ---- bestRangeFor([categories]) -----------------------------------------------------
test("UT-14 bestRangeFor: milk + eggs share 1..4 C", () => {
  assert.deepEqual(bestRangeFor(["dairy", "eggs"]), { ok: true, min: 1, max: 4 });
});
test("UT-15 bestRangeFor: ice cream + banana cannot share one range", () => {
  const r = bestRangeFor(["ice_cream", "tropical_fruit"]);
  assert.equal(r.ok, false);
});
test("UT-16 bestRangeFor: empty list returns null", () => {
  assert.equal(bestRangeFor([]), null);
});
