// Testlauf der Spontananfrage OHNE Datenbank, mit Beispielprofil.
// Aufruf: npm run test:anfrage -- "Neuer Pulli, eher dunkel" 80
import { buildSelection } from "../src/lib/delivery-pipeline";
import { personFromProfile } from "../src/lib/person";
import type { DeliveryContext } from "../src/lib/delivery-prompts";

const ctx: DeliveryContext = {
  person: personFromProfile({
    gender: "herren",
    age_group: "50er",
    style_profile: { wirkung: ["dezent", "gepflegt", "erwachsen"], stile: ["smart-casual", "laessig-erwachsen", "klassisch"], raus: ["Hoodies", "Kapuzenjacken"], anlaesse: ["Alltag"], farben: [] },
  }),
  budgetEur: 200,
  tasteProfileText: "Gepflegter Smart-Casual-Stil mit gedeckten Farben (Navy, Grau, Oliv, Camel), klare Schnitte, hochwertige Naturmaterialien. Keine großen Logos, nichts Jugendliches.",
  tasteProfileJson: {
    grenzen: ["große Logos", "Hoodies", "Neonfarben"],
    stilrichtungen: { ja: ["Smart Casual", "lässig-erwachsen", "klassisch"], nein: ["Workwear", "sportlich"] },
  },
  favoriteBrands: ["Jack & Jones", "Tom Tailor", "Tommy Hilfiger"],
  styleNotes: "Dezent, erwachsen, Gesamtbild statt Einzelteil.",
  loved: ["Marc O'Polo Strickjacke aus Wolle"],
  measurements: { height_cm: 182, chest_cm: 104, waist_cm: 92, inseam_cm: 82, collar_cm: 41, arm_cm: 64, foot_cm: 28 },
  sizes: { top: "L", pants: "33/32", shoe: "44" },
  blocked: [{ brand: "Tom Tailor", category: "oberteil" }],
};

async function main() {
  const query = process.argv[2] || "Neuer Pulli, eher dunkel";
  const maxPreis = process.argv[3] ? Number(process.argv[3]) : 80;
  const owned = ["Lee Regular Chino olive grove (gekauft)", "Rieker Chelsea Boots braun (aus seiner letzten Auswahl)"];
  let cost = 0;
  const t0 = Date.now();
  const sel = await buildSelection(
    ctx,
    new Set(),
    {
      onAi: (ai, purpose, info) => {
        cost += ai.costUsd;
        console.log(`  KI ${purpose}${info ? ` (${info})` : ""}: $${ai.costUsd.toFixed(3)}${ai.error ? `, Fehler: ${ai.error}` : ""}`);
      },
      onStep: (s) => console.log(`» ${s}`),
    },
    { request: { query, kategorie: null, maxPreis }, owned },
  );
  if ("error" in sel) throw new Error(sel.error);
  console.log(`\nAnfrage: „${query}“ (max. ${maxPreis} €) → verstanden als: ${sel.outfits[0]?.titel} – ${sel.outfits[0]?.idee}`);
  console.log(`Antwort: ${sel.style.intro}`);
  sel.vetoed.forEach((v) => console.log(`  ✗ ${v.name} – ${v.reason}`));
  for (const x of sel.items) {
    console.log(`  • ${x.info.brand} – ${x.info.name} | ${x.info.price ?? "?"} € | ${x.info.shop} | Bild: ${x.chosen.product.imageUrl ? "ja" : "nein"}`);
    console.log(`      warum: ${x.text.warum}\n      passt zu: ${x.text.passt_zu}\n      Größe: ${x.text.groesse}`);
  }
  const over = sel.items.filter((x) => (x.info.price ?? 0) > maxPreis * 1.1);
  console.log(`\n${sel.items.length} Vorschläge · über Preisgrenze: ${over.length} · Kosten $${cost.toFixed(3)} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
