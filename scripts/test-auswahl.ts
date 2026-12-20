// Testlauf der Monatsauswahl OHNE Datenbank, mit Beispielprofil (inkl. No-Go „Workwear“).
// Aufruf: npm run test:auswahl
import { buildSelection } from "../src/lib/delivery-pipeline";
import { personFromProfile } from "../src/lib/person";
import { noGoList, noGoTerms, hitsNoGo, type DeliveryContext } from "../src/lib/delivery-prompts";

const ctx: DeliveryContext = {
  person: personFromProfile({
    gender: "herren",
    age_group: "50er",
    style_profile: { wirkung: ["dezent", "gepflegt", "erwachsen"], stile: ["smart-casual", "laessig-erwachsen", "klassisch"], raus: ["Hoodies", "Kapuzenjacken"], anlaesse: ["Alltag"], farben: [] },
  }),
  budgetEur: 200,
  tasteProfileText:
    "Gepflegter Smart-Casual-Stil mit gedeckten Farben (Navy, Grau, Oliv, Camel), klare Schnitte, hochwertige Naturmaterialien. Keine großen Logos, nichts Jugendliches, kein derber Arbeitskleidungs-Look.",
  tasteProfileJson: {
    grenzen: ["große Logos", "Hoodies", "Neonfarben"],
    stilrichtungen: { ja: ["Smart Casual", "lässig-erwachsen", "klassisch"], nein: ["Workwear", "sportlich"] },
    farben: { ja: ["Navy", "Grau", "Oliv", "Camel"], nein: ["Neon"] },
  },
  favoriteBrands: ["Jack & Jones", "Tom Tailor", "Tommy Hilfiger"],
  styleNotes: "Dezent, erwachsen, Gesamtbild statt Einzelteil.",
  loved: ["Marc O'Polo Strickjacke aus Wolle", "Selected Homme Overshirt Wolle", "Harrington-Jacke navy"],
  measurements: { height_cm: 182, chest_cm: 104, waist_cm: 92, inseam_cm: 82, collar_cm: 41, arm_cm: 64, foot_cm: 28 },
  sizes: { top: "L", pants: "33/32", shoe: "44" },
};

async function main() {
  // Selbsttest Wortfilter
  const terms = noGoTerms(noGoList(ctx));
  console.log("No-Go-Stichwörter:", terms.join(", "));
  console.log("Wortfilter Hollmann-Jacke:", hitsNoGo("Herren Winterjacke im Retro-Workwear-Stil", terms), "| Chino:", hitsNoGo("Regular Fit Chino Hose", terms));

  let cost = 0;
  const t0 = Date.now();
  const sel = await buildSelection(ctx, new Set(), {
    onAi: (ai, purpose, info) => {
      cost += ai.costUsd;
      console.log(`  KI ${purpose}${info ? ` (${info})` : ""}: $${ai.costUsd.toFixed(3)}${ai.searches ? `, ${ai.searches} Suchen` : ""}${ai.error ? `, Fehler: ${ai.error}` : ""}`);
    },
    onStep: (s) => console.log(`» ${s}`),
  });
  if ("error" in sel) throw new Error(sel.error);

  console.log("\nAussortiert:");
  sel.vetoed.forEach((v) => console.log(`  ✗ ${v.name} – ${v.reason}`));
  if (!sel.vetoed.length) console.log("  (nichts)");

  console.log("\nAuswahl:");
  sel.outfits.forEach((o, oi) => {
    console.log(`Outfit ${oi + 1}: ${o.titel}`);
    sel.items
      .filter((x) => x.chosen.outfitIndex === oi)
      .forEach((x) => console.log(`  [${x.info.kategorie}] ${x.info.brand} – ${x.info.name} | ${x.info.price ?? "?"} € | Bild: ${x.chosen.product.imageUrl ? "ja" : "nein"}\n     warum: ${x.text.warum}`));
  });
  const total = sel.items.reduce((a, x) => a + (x.info.price || 0), 0);
  console.log(`\nErgebnis: ${sel.items.length} Teile, Gesamtwert ${total.toFixed(2)} € · Kosten $${cost.toFixed(3)} · Dauer ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
