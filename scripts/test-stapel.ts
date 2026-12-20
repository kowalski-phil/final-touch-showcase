// Testet die Swipe-Suche ohne Datenbank.
// Start: npm run test:stapel -- oberteil smart-casual [damen|herren]
import { callAi, parseJson } from "../src/lib/openrouter";
import { checkProduct, type RawProduct } from "../src/lib/products";
import { swipeSearchPrompt } from "../src/lib/prompts";
import { personFromProfile, probesFor, type Category } from "../src/lib/person";

async function main() {
  const category = (process.argv[2] || "oberteil") as Category;
  const gender = process.argv[4] === "damen" ? "damen" : "herren";
  const person = personFromProfile({
    gender,
    age_group: gender === "damen" ? "40er" : "50er",
    style_profile: gender === "damen" ? { wirkung: ["elegant", "zeitlos"], stile: ["klassisch-elegant", "smart-casual"] } : { wirkung: ["dezent", "gepflegt"], stile: ["smart-casual", "laessig-erwachsen", "klassisch"] },
  });
  const probe = probesFor(person).find((p) => p.tag === (process.argv[3] || "smart-casual"))!;
  const t0 = Date.now();
  const ai = await callAi(
    swipeSearchPrompt(category, probe, { person, favorite_brands: gender === "damen" ? ["s.Oliver", "Marc O'Polo"] : ["Jack & Jones", "Tom Tailor", "Tommy Hilfiger"], style_notes: null, taste_profile_text: null }, []),
    { webSearch: true },
  );
  console.log(`KI: ${ai.model}, $${ai.costUsd.toFixed(4)}, ${((Date.now() - t0) / 1000).toFixed(0)} s, Suchen ${ai.searches}, Fehler: ${ai.error ?? "-"}`);
  const raw = parseJson<RawProduct[]>(ai.text);
  const list = Array.isArray(raw) ? raw : [];
  for (const p of list) {
    const c = await checkProduct(p);
    console.log(
      `- ${p.brand} | ${p.name} | ${p.price_eur} € | ${p.shop}\n    Link ${c ? c.linkStatus : "VERWORFEN"}${c?.blocked ? " (gesperrt)" : ""} | Bild: ${c?.imageUrl ? "ja" : "nein"} | Seitenpreis ${c?.pagePrice ?? "-"}`,
    );
  }
}

main();
