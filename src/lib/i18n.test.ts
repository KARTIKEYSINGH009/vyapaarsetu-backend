import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { choices, labels, steps } from "./business";
import { briefHi, choiceHi, hi, issueHi } from "./i18n";

const devanagari = /[\u0900-\u097F]/;
// Identifiers/proper names allowed without Devanagari.
const allowedLatinOnly = new Set(["GSTIN"]);

function walk(value: unknown, path: string, out: [string, string][]) {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`, out);
}

test("every Hindi string is clean Devanagari, one language at a time", () => {
  const strings: [string, string][] = [];
  walk(hi, "hi", strings);
  assert.ok(strings.length > 250, `expected broad key-flow coverage, got ${strings.length}`);
  for (const [path, value] of strings) {
    if (allowedLatinOnly.has(value) || /^[₹\d,.%\s–-]+$/.test(value)) continue;
    assert.match(value, devanagari, `${path}: ${value}`);
    // No Latin words mixed into Hindi copy (digits, ₹, %, punctuation ok).
    assert.doesNotMatch(value.replace(/\{\w+\}/g, '').replace(/\bGSTIN\b/g, ''), /[A-Za-z]{2,}/, `${path}: ${value}`);
    assert.doesNotMatch(value, /₹2,300|2300/, path);
  }
});

test("Hindi onboarding covers every field label and choice value", () => {
  for (const key of steps.flat()) {
    assert.ok(hi.onboarding.labels[key], key);
    if (!allowedLatinOnly.has(hi.onboarding.labels[key]))
      assert.match(hi.onboarding.labels[key], devanagari, key);
    assert.ok(labels[key], key);
  }
  for (const values of Object.values(choices))
    for (const value of values ?? []) {
      assert.notEqual(choiceHi(value), value, value);
      assert.match(choiceHi(value), devanagari, value);
    }
  assert.equal(hi.onboarding.titles.length, 5);
  assert.equal(hi.onboarding.guidance.length, 5);
});

test("Hindi landing and workspace structures match the English flows", () => {
  assert.equal(hi.landing.steps.length, 4);
  assert.equal(hi.landing.faq.length, 7);
  assert.equal(hi.landing.agentJobs.length, 6);
  assert.equal(hi.landing.agentBios.length, 6);
  assert.equal(hi.landing.showcase.items.length, 3);
  assert.equal(hi.workspace.chips.length, 6);
  assert.equal(hi.workspace.services.length, 6);
  assert.equal(hi.chat.prompts.length, 6);
});

test("Hindi brief and validation messages never leak English", () => {
  const brief = briefHi({
    name: "x", business: "x", role: "x", email: "x", mobile: "x", site: "",
    registration: "Registered", gstin: "", street: "x", locality: "x", pin: "1",
    district: "इंदौर", state: "मध्य प्रदेश", product: "कपड़े", customer: "कैफ़े",
    inputs: "सूती कपड़ा", spend: "50000", frequency: "Monthly", margin: "28",
    goal: "35", target: "लक्ष्य", priority: "More customers",
  });
  assert.match(brief, /पेशकश:/);
  assert.match(brief, /हर महीने/);
  assert.match(brief, /और ग्राहक/);
  for (const message of [
    "Choose an option.",
    "Please give me a valid full name.",
    "Enter a valid Indian mobile number.",
    "Some server text we have never seen.",
  ]) {
    assert.match(issueHi(message), devanagari, message);
    assert.doesNotMatch(issueHi(message), /[A-Za-z]{2,}/, message);
  }
});

test("Hindi toggle is wired into landing, onboarding and workspace", () => {
  const home = readFileSync("src/app/(frontend)/Home.tsx", "utf8");
  const onboarding = readFileSync("src/app/(frontend)/Onboarding.tsx", "utf8");
  const board = readFileSync("src/app/(frontend)/Board.tsx", "utf8");
  for (const source of [home, onboarding, board]) {
    assert.match(source, /useLanguage/);
    assert.match(source, /LanguageToggle/);
    assert.match(source, /from '@\/lib\/i18n'/);
  }
  // Hindi must never render in the English italic serif, and no underlines.
  const css = readFileSync("src/app/(frontend)/styles.css", "utf8");
  assert.match(css, /html\[lang\^='hi'\] em \{[^}]*font-style: normal/);
  assert.doesNotMatch(home + onboarding + board, /className="[^"]*underline/);
});
