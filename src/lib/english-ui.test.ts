import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { REGIONAL_PACKS } from "./regional-packs";

const frontend = "src/app/(frontend)";

test("interface is English only with no Hindi UI toggle or copy module", () => {
  assert.equal(existsSync(`${frontend}/Language.tsx`), false);
  assert.equal(existsSync("src/lib/i18n.ts"), false);

  const sources = readdirSync(frontend)
    .filter((name) => /\.(tsx?|css)$/.test(name))
    .map((name) => readFileSync(`${frontend}/${name}`, "utf8"))
    .join("\n");

  assert.doesNotMatch(sources, /LanguageToggle|useLanguage|vs-language|@\/lib\/i18n/);
  assert.doesNotMatch(sources, /हिंदी में देखें|सामग्री पर जाएँ/);
  assert.match(readFileSync(`${frontend}/layout.tsx`, "utf8"), /<html lang="en"/);
  assert.match(readFileSync(`${frontend}/Home.tsx`, "utf8"), /The interface is in English/);
});

test("TinyASR Hindi and regional voice packs are preserved", () => {
  assert.equal(REGIONAL_PACKS.hi.speechTag, "hi-IN");
  assert.deepEqual(Object.keys(REGIONAL_PACKS).sort(), ["bn", "en", "gu", "hi", "mr", "ta", "te"]);

  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  assert.ok(pkg.dependencies["tinyasr-web"]);
  assert.match(readFileSync(`${frontend}/speech.ts`, "utf8"), /hi-IN/);
  assert.match(readFileSync(`${frontend}/Board.tsx`, "utf8"), /speechLanguage\(\)/);
  assert.match(readFileSync(`${frontend}/VoiceInput.tsx`, "utf8"), /speechLanguage\(\)/);
});
