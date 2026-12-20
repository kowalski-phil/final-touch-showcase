import { CATEGORY_HINTS, grammar, personText, type Category, type Person, type Probe } from "./person";

export type { Probe } from "./person";
import { feedbackBlock, type Feedback } from "./feedback-text";

// Laufendes Swipen: verfeinern statt erkunden – No-Gos sind tabu, Rückmeldungen lenken die Suche.
export type Refine = { noGos: string[]; feedback: string; focus?: string };

// Jahreszeit in Deutschland – vorgeschlagen wird, was jetzt und in den nächsten Wochen tragbar ist.
const SEASONS = [
  { months: [12, 1, 2], name: "Winter", wear: "warme, gefütterte oder wollige Teile, Strick, Mäntel, Winterjacken, Boots", avoid: "kurze Hosen, Leinen, Sandalen, dünne Sommerhemden, Kurzarm als Hauptteil" },
  { months: [3, 4, 5], name: "Frühling", wear: "Übergangsjacken, leichter Strick, Overshirts, Chinos, Sneaker", avoid: "dicke Winterjacken, Daunen, kurze Hosen (erst ab Mai vereinzelt)" },
  { months: [6, 7, 8], name: "Sommer", wear: "Leinen, leichte Baumwolle, Kurzarmhemden, Polos, kurze Hosen, leichte Sneaker und Loafer", avoid: "dicke Jacken, Mäntel, schwerer Strick, gefütterte Boots" },
  { months: [9, 10, 11], name: "Herbst", wear: "Übergangs- und Herbstjacken, Strick, Cord, Flanell, Boots", avoid: "kurze Hosen, Leinen, Sandalen" },
] as const;

export function seasonRule(date = new Date()) {
  const m = date.getMonth() + 1;
  const now = SEASONS.find((s) => (s.months as readonly number[]).includes(m))!;
  const next = SEASONS[(SEASONS.indexOf(now) + 1) % SEASONS.length];
  const lateInSeason = now.months[2] === m;
  const monthName = date.toLocaleDateString("de-DE", { month: "long" });
  return `- Jahreszeit: Wir haben ${monthName} (${now.name} in Deutschland). Schlage nur Teile vor, die jetzt und in den nächsten Wochen tragbar sind: ${now.wear}. Nicht passend: ${now.avoid}.${
    lateInSeason ? ` Da der ${next.name} naht, sind einzelne Übergangsteile für den ${next.name} willkommen.` : ""
  } Die Jahreszeit hat Vorrang vor der Stilrichtung (z. B. im Winter Strick-Polo statt Leinen).`;
}

export type ProfileForPrompt = {
  person: Person;
  favorite_brands: string[];
  style_notes: string | null;
  taste_profile_text: string | null;
};

const SHOP_RULES = `- Nur Online-Shops, die nach Deutschland liefern UND aus Deutschland bzw. einem deutschen Lager versenden. Keine Händler mit Versand aus Fernost.
- Nur direkte Produktseiten (keine Kategorie- oder Suchseiten, keine Blogartikel).
- Verwende ausschließlich URLs, die du in den Suchergebnissen tatsächlich gefunden hast. Erfinde niemals URLs.
- Qualität vor Preis: bevorzugt Naturfasern (Wolle, Merino, Baumwolle, Leinen, Leder); möglichst wenig Polyacryl/Polyester.
- Mittelklasse-Marken aufwärts. Keine Discounter-Eigenmarken (z. B. bonprix, Ernsting's, KiK, Primark).
- Abwechslung: höchstens 1 Produkt pro Marke und mindestens 2 verschiedene Shops. Die Lieblingsmarken sind Orientierung, keine Pflicht.
- Gib zu jedem Produkt die direkte URL des Produktfotos an (Bilddatei vom Bildserver des Shops, nicht die Produktseite).
- Wenn du ein Feld nicht sicher weißt, setze null.`;

export function swipeSearchPrompt(category: Category, probe: Probe, profile: ProfileForPrompt, avoidUrls: string[], blockedBrands: string[] = [], refine?: Refine) {
  const g = grammar(profile.person);
  const c = CATEGORY_HINTS[profile.person.gender][category];
  const known = profile.taste_profile_text
    ? refine
      ? `\n${g.sein === "sein" ? "Sein" : "Ihr"} Geschmacksprofil (verbindlich):\n${profile.taste_profile_text}\n`
      : `\nBisher bekanntes Geschmacksprofil (nur als Hintergrund, die Stilrichtung unten hat Vorrang):\n${profile.taste_profile_text}\n`
    : "";
  const fb = refine?.feedback ? `\n${refine.feedback}\n` : "";
  const noGos = refine?.noGos.length ? `\n- ABSOLUTE NO-GOS – nichts vorschlagen, das so heißt, so beschrieben ist oder so aussieht: ${refine.noGos.join("; ")}.` : "";
  const intro = refine
    ? `Wir verfeinern ${g.sein} Profil mit einer kurzen Swipe-Runde. Den Grundgeschmack kennen wir schon – jetzt geht es um Nuancen innerhalb ${g.seines} Stils.`
    : `Wir erstellen Karten für ein Swipe-Spiel, mit dem wir ${g.seinen} Geschmack kennenlernen.`;
  const styleLine = refine?.focus
    ? `Suche im Web nach 4 unterschiedlichen ${c.text}, ${g.mode}. Diese Runde soll eine offene Frage klären: „${refine.focus}“ Bleib dabei in ${g.seinem} Stil.`
    : `Suche im Web nach 4 unterschiedlichen ${c.text}, ${g.mode}, im Stil: ${probe.text}.`;
  const brands = profile.favorite_brands.length ? `\nMarken, die ${g.er} mag: ${profile.favorite_brands.join(", ")}. Gern auch andere, vergleichbare Marken.` : "";
  const notes = profile.style_notes ? `\nEigene Notizen: ${profile.style_notes}` : "";
  const blocked = blockedBrands.length ? `\n- Diese Marken sind für ${c.text} gesperrt (schlechte Qualität erlebt), NICHT vorschlagen: ${blockedBrands.join(", ")}` : "";
  const avoid = avoidUrls.length ? `\nDiese Produkte kennt ${g.er} schon, bitte NICHT erneut vorschlagen:\n${avoidUrls.slice(0, 40).join("\n")}` : "";
  return `Du bist Personal Shopper. ${intro}

Person: ${personText(profile.person)}${brands}${notes}${known}${fb}
${styleLine}
${probe.core || refine ? "" : `Diese Stilrichtung liegt bewusst etwas außerhalb ${g.seiner} Komfortzone – wir testen ${g.seine} Grenzen. Wähle trotzdem tragbare, hochwertige Stücke.\n`}Preis bis ca. ${c.maxPrice} € pro Stück. Variiere Farben und Schnitte.

Regeln:
${seasonRule()}
${SHOP_RULES}${noGos}${blocked}${avoid}

Antworte am Ende mit genau einem JSON-Codeblock (\`\`\`json ... \`\`\`):
[
  {
    "name": "Produktname",
    "brand": "Marke",
    "price_eur": 59.99,
    "shop": "Shopname",
    "url": "https://... (direkte Produktseite)",
    "image_url": "https://... (direkte Bilddatei)",
    "material": "z. B. 100 % Baumwolle",
    "ships_from": "z. B. Deutschland",
    "why": "Ein Satz, was dieses Teil ausmacht"
  }
]`;
}

export type SwipeForProfile = {
  verdict: "dislike" | "like" | "love";
  reasons: string[];
  comment: string | null;
  category: string;
  name: string;
  brand: string | null;
  material: string | null;
  price_eur: number | null;
  style_tag: string | null;
};

export function tasteProfilePrompt(swipes: SwipeForProfile[], profile: ProfileForPrompt, feedback?: Feedback) {
  const label = { dislike: "NEIN", like: "JA", love: "VOLLTREFFER" } as const;
  const lines = swipes.map((s) => {
    const extra = [s.reasons.length ? `Gründe: ${s.reasons.join(", ")}` : "", s.comment ? `Kommentar: "${s.comment}"` : ""].filter(Boolean).join(" · ");
    return `- [${label[s.verdict]}] ${s.category} | ${s.brand ?? "?"} | ${s.name} | ${s.material ?? "Material ?"} | ${s.price_eur ?? "?"} € | Stil: ${s.style_tag ?? "?"}${extra ? " | " + extra : ""}`;
  });
  const g = grammar(profile.person);
  return `Du bist Stilberater. Analysiere die Swipe-Entscheidungen ${g.kunde === "Kundin" ? "einer Kundin" : "eines Kunden"} und beschreibe ${g.seinen} Geschmack.

Person: ${personText(profile.person)}
Lieblingsmarken laut eigener Angabe: ${profile.favorite_brands.join(", ") || "keine"}
Eigene Notizen: ${profile.style_notes || "keine"}

Swipe-Entscheidungen (${swipes.length}, älteste zuerst):
${lines.join("\n")}
${feedbackBlock(feedback) ? `\n${feedbackBlock(feedback)}\nWenn diese Rückmeldungen älteren Swipes widersprechen, haben sie Vorrang.\n` : ""}
Schreibe auf Deutsch, in der Du-Form, konkret und ehrlich. Erfinde nichts, was die Daten nicht hergeben; wo die Datenlage dünn ist, sag das.
Antworte mit genau einem JSON-Codeblock:
\`\`\`json
{
  "zusammenfassung": "5–8 Sätze: dein Stil in Worten, was dich anzieht, was gar nicht geht",
  "mag": ["konkrete Merkmale, z. B. 'gedeckte Erdtöne', 'Merino-Strick'"],
  "mag_nicht": ["konkrete Merkmale"],
  "farben": { "ja": [], "nein": [] },
  "schnitte": { "ja": [], "nein": [] },
  "materialien": { "ja": [], "nein": [] },
  "marken": { "ja": [], "nein": [] },
  "stilrichtungen": { "ja": [], "nein": [] },
  "grenzen": ["Dinge, die klar nicht gehen"],
  "ueberraschungen": ["Was ${g.er} überraschend mochte"],
  "offene_fragen": ["Was wir noch nicht wissen und gezielt testen sollten"]
}
\`\`\``;
}
