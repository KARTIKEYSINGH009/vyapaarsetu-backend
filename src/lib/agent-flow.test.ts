import { test } from "node:test";
import assert from "node:assert/strict";
import { extractStoryDeterministic, proposalsFor, runSpecialists } from "./agent-flow";

test("Hindi story extraction proposes canonical memory for confirmation", () => {
  const memory = extractStoryDeterministic("Main achar banati hoon. 1000 glass jars chahiye, 15 rupaye se neeche.");
  assert.equal(memory.quantity, 1000);
  assert.equal(memory.ceilingPaise, 1500);
  assert.equal(memory.language, "hi");
  assert.equal(proposalsFor(memory, "deterministic").length, 4);
});

test("six specialists honest deterministic trace and canonical maths", () => {
  const result = runSpecialists(extractStoryDeterministic("1000 jars below 15 rupaye"));
  assert.deepEqual(result.trace.map((t) => t.agent), ["Lead", "Sourcing", "Negotiator", "Pooling", "Guard", "Benchmark"]);
  assert.ok(result.trace.every((t) => t.mode === "DETERMINISTIC" && t.durationMs >= 0));
  assert.equal(result.quotes.find((q) => q.supplier === "Shree Packaging")?.landedPaise, 1540);
  assert.equal(result.quotes.find((q) => q.supplier === "Shree Packaging")?.blocked, true);
  assert.equal(result.quotes.find((q) => q.supplier === "JarWala")?.landedPaise, 1460);
  assert.equal(result.best.supplier, "PackPro");
  assert.equal(result.best.landedPaise, 1390);
  assert.equal(result.saving.totalPaise, 110000);
  assert.equal(result.pool.founderCount, 5);
  assert.equal(result.pool.totalUnits, 5000);
  assert.match(result.hindiSummary, /₹1,100/);
});

test("price-before-quantity extraction keeps quantity tied to unit noun", () => {
  const memory = extractStoryDeterministic("Under ₹15 I need 1,000 glass jars.");
  assert.equal(memory.quantity, 1000);
  assert.equal(memory.ceilingPaise, 1500);
});

test("higher ceiling does not falsely report Shree Packaging as blocked", () => {
  const result = runSpecialists(extractStoryDeterministic("1000 jars under ₹16"));
  const shree = result.quotes.find((q) => q.supplier === "Shree Packaging");
  assert.equal(shree?.blocked, false);
  const guardTrace = result.trace.find((t) => t.agent === "Guard");
  assert.doesNotMatch(guardTrace?.detail ?? "", /blocked above/);
  assert.doesNotMatch(result.hindiSummary, /Guard ne rok diya/);
});

test("ceiling below cheapest simulated offer fails cleanly instead of crashing", () => {
  assert.throws(
    () => runSpecialists(extractStoryDeterministic("1000 jars under ₹12")),
    /No simulated supplier quote fits within/,
  );
});
