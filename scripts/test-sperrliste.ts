// Prüft den Abgleich der Sperrliste (ohne KI, ohne Datenbank). Aufruf: npx tsx scripts/test-sperrliste.ts
import { isBlocked, type BlockEntry } from "../src/lib/blocklist";
import { blockedText } from "../src/lib/delivery-prompts";

const list: BlockEntry[] = [
  { brand: "Tom Tailor", category: "oberteil" },
  { brand: "Jack & Jones", category: "hose" },
];

const cases: [string | null, string, boolean][] = [
  ["Tom Tailor", "oberteil", true],
  ["TOM TAILOR", "oberteil", true],
  ["Tom Tailor Denim", "oberteil", true],
  ["tom-tailor", "oberteil", true],
  ["Tom Tailor", "hose", false], // andere Kategorie bleibt erlaubt
  ["JACK & JONES", "hose", true],
  ["Jack&Jones Premium", "hose", true],
  ["Jack Wolfskin", "hose", false],
  ["Tommy Hilfiger", "oberteil", false],
  [null, "oberteil", false],
];

let failed = 0;
for (const [brand, cat, want] of cases) {
  const got = isBlocked(brand, cat, list);
  if (got !== want) failed++;
  console.log(`${got === want ? "✓" : "✗"} ${brand ?? "(keine Marke)"} / ${cat} → ${got ? "gesperrt" : "erlaubt"}`);
}
console.log(`Prompt-Text: ${blockedText(list)}`);
console.log(failed ? `${failed} Fehler` : "Alle Fälle korrekt");
process.exit(failed ? 1 : 0);
