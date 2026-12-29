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
