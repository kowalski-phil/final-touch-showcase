import { seasonRule } from "./prompts";
import { blockedForCategory, type BlockEntry } from "./blocklist";
import { CATEGORIES, MEASUREMENTS_BY_GENDER } from "./measurements";
import { categoriesFor, grammar, personText, type Person } from "./person";
import { feedbackBlock, type Feedback } from "./feedback-text";

// Prompts für die monatliche Auswahl (Bauphase ②): planen → suchen → abstimmen.

export type DeliveryContext = {
  person: Person; // Damen/Herren, Alter, Wirkung, Stilrichtungen (aus dem Fragebogen)
  budgetEur: number;
  tasteProfileText: string | null;
  tasteProfileJson: Record<string, unknown> | null;
  favoriteBrands: string[];
  styleNotes: string | null;
  loved: string[]; // Volltreffer aus dem Swipen (Kurzbeschreibung)
  measurements: Record<string, number | null>;
  sizes: { top: string | null; pants: string | null; shoe: string | null };
  blocked?: BlockEntry[]; // Sperrliste Marke × Kategorie (schlechte Qualität)
  feedback?: Feedback; // Umfragen zu früheren Auswahlen und Käufe (Bauphase ⑤)
};

// „Oberteile: Marke A, Marke B · Hosen: Marke C“ – nur Kategorien mit Sperren
export function blockedText(blocked: BlockEntry[] = [], categories?: string[]) {
  return CATEGORIES.filter((c) => !categories || categories.includes(c.key))
    .map((c) => ({ label: c.label, brands: blockedForCategory(c.key, blocked) }))
    .filter((x) => x.brands.length)
    .map((x) => `${x.label}: ${x.brands.join(", ")}`)
    .join(" · ");
}

export type PlanSlot = { kategorie: string; beschreibung: string; max_preis: number };
export type PlanOutfit = { titel: string; idee: string; teile: PlanSlot[] };
export type Plan = { outfits: PlanOutfit[] };

// Alles, was die Person ausdrücklich nicht will – aus dem Geschmacksprofil (Swipes, Gründe, Kommentare).
export function noGoList(ctx: DeliveryContext): string[] {
  return noGosFromProfile(ctx.tasteProfileJson);
}

export function noGosFromProfile(profileJson: Record<string, unknown> | null | undefined): string[] {
  const j = (profileJson || {}) as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []) as string[];
  const nein = (k: string) => arr((j[k] as { nein?: unknown } | undefined)?.nein);
  return [...new Set([...arr(j.grenzen), ...nein("stilrichtungen"), ...arr(j.mag_nicht), ...nein("farben"), ...nein("schnitte"), ...nein("materialien"), ...nein("marken")].map((x) => x.trim()).filter(Boolean))];
}

// Kurze No-Gos (1–2 Wörter, z. B. „Workwear“, „Hoodies“) taugen als Stichwort für einen wörtlichen Abgleich.
export function noGoTerms(noGos: string[]): string[] {
  return noGos
    .map((x) => x.replace(/\(.*?\)/g, "").replace(/^(keine?n?|kein|zu)\s+/i, "").trim())
    .filter((x) => x.length >= 4 && x.split(/\s+/).length <= 2)
    .map((x) => x.toLowerCase());
}

// Wörtlicher Treffer: z. B. „Workwear“ im Produktnamen. Pluralformen (Hoodies → Hoodie) werden mit erkannt.
export function hitsNoGo(text: string, terms: string[]): string | null {
  const t = text.toLowerCase();
  for (const term of terms) {
    const stem = term.replace(/(s|e|en|n)$/i, "");
    if (t.includes(term) || (stem.length >= 4 && t.includes(stem))) return term;
  }
  return null;
}

function profileBlock(ctx: DeliveryContext) {
  const j = ctx.tasteProfileJson as Record<string, unknown> | null;
  const list = (k: string) => {
    const v = j?.[k];
    return Array.isArray(v) && v.length ? v.join(", ") : null;
  };
  const yesNo = (k: string) => {
    const v = j?.[k] as { ja?: string[]; nein?: string[] } | undefined;
    if (!v) return null;
    return `ja: ${(v.ja || []).join(", ") || "–"} | nein: ${(v.nein || []).join(", ") || "–"}`;
  };
  return [
    ctx.tasteProfileText ? `Geschmacksprofil: ${ctx.tasteProfileText}` : null,
    list("mag") ? `Mag: ${list("mag")}` : null,
    list("mag_nicht") ? `Mag nicht: ${list("mag_nicht")}` : null,
    list("grenzen") ? `Klare No-Gos: ${list("grenzen")}` : null,
    yesNo("stilrichtungen") ? `Stilrichtungen – ${yesNo("stilrichtungen")}` : null,
    yesNo("farben") ? `Farben – ${yesNo("farben")}` : null,
    yesNo("schnitte") ? `Schnitte – ${yesNo("schnitte")}` : null,
    yesNo("materialien") ? `Materialien – ${yesNo("materialien")}` : null,
    yesNo("marken") ? `Marken – ${yesNo("marken")}` : null,
    ctx.favoriteBrands.length ? `Eigene Lieblingsmarken: ${ctx.favoriteBrands.join(", ")}` : null,
    ctx.styleNotes ? `Eigene Notizen: ${ctx.styleNotes}` : null,
    ctx.loved.length ? `Volltreffer beim Swipen (Inspiration):\n- ${ctx.loved.slice(0, 15).join("\n- ")}` : null,
    feedbackBlock(ctx.feedback) || null,
  ]
    .filter(Boolean)
    .join("\n");
}

export function planPrompt(ctx: DeliveryContext) {
  const target = Math.round(ctx.budgetEur * 2.5);
  const g = grammar(ctx.person);
  return `Du bist Personal Stylist und stellst die monatliche Auswahl für ${g.einenKunden} zusammen. Noch keine Websuche – zuerst planen.

Person: ${personText(ctx.person)}
${profileBlock(ctx)}

Regeln:
${seasonRule()}
- Plane 3 Outfits mit zusammen 10 bis 12 Teilen. Mische flexibel: mal 2 Hosen + 1 Oberteil, mal Schuhe + Hose + Shirt, mal mit Jacke${ctx.person.gender === "damen" ? ", mal mit Kleid oder Rock" : ""}.
- Alle Teile sollen auch outfit-übergreifend gut kombinierbar sein.
- Gesamtwert aller Teile etwa ${target} € (Monatsbudget ${ctx.budgetEur} € – ${g.er} sucht sich daraus ${g.seine} Lieblinge aus).
- Beschreibe jedes Teil so konkret, dass man es suchen kann: Farbe, Material, Schnitt, Art (z. B. ${ctx.person.gender === "damen" ? "„camelfarbener Feinstrick-Cardigan aus Merino, gerade geschnitten“" : "„dunkelgrüner Merino-Troyer mit Reißverschluss, Regular Fit“"}).
- Qualität vor Preis: Naturfasern bevorzugt, Mittelklasse-Marken aufwärts, keine Discounter.
- Halte dich an das Geschmacksprofil, plane aber 1 Teil, das behutsam Neues ausprobiert.
- kategorie ist genau eins von: ${categoriesFor(ctx.person.gender).map((c) => c.key).join(", ")}.

Antworte mit genau einem JSON-Codeblock:
\`\`\`json
{
  "outfits": [
    {
      "titel": "Kurzer, eleganter Titel",
      "idee": "1–2 Sätze: Anlass und Wirkung",
      "teile": [{ "kategorie": "oberteil", "beschreibung": "…", "max_preis": 90 }]
    }
  ]
}
\`\`\``;
}

export function searchPrompt(person: Person, outfit: PlanOutfit, avoidUrls: string[], noGos: string[] = [], blocked: BlockEntry[] = []) {
  const g = grammar(person);
  const blockedLine = blockedText(blocked, outfit.teile.map((t) => t.kategorie));
  const slots = outfit.teile.map((t, i) => `${i + 1}. [${t.kategorie}] ${t.beschreibung} – bis ca. ${t.max_preis} €`).join("\n");
  return `Du bist Personal Shopper. Finde im Web konkrete, aktuell kaufbare Produkte für dieses Outfit.

Person: ${personText(person)}

Outfit „${outfit.titel}“: ${outfit.idee}
Gesuchte Teile:
${slots}

Regeln:
${seasonRule()}
- Pro Teil GENAU 2 Kandidaten aus verschiedenen Shops oder Marken, der bessere zuerst. Weicht ein Kandidat von der Beschreibung ab (z. B. Farbe oder Material), ist das ok, solange er zum Outfit passt – aber niemals bei den No-Gos.${
    noGos.length ? `\n- ABSOLUTE NO-GOS ${g.kunde === "Kundin" ? "der Kundin" : "des Kunden"} – nichts vorschlagen, das so heißt, so beschrieben ist oder so aussieht: ${noGos.join("; ")}.` : ""
  }${blockedLine ? `\n- GESPERRTE MARKEN je Kategorie (schlechte Qualität erlebt) – in diesen Kategorien NICHT vorschlagen: ${blockedLine}.` : ""}
- Nur Online-Shops, die nach Deutschland liefern UND aus Deutschland bzw. einem deutschen Lager versenden. Keine Händler mit Versand aus Fernost.
- Nur ${g.mode} (keine Teile aus der ${person.gender === "damen" ? "Herren" : "Damen"}abteilung).
- Nur direkte Produktseiten. Verwende ausschließlich URLs, die du in den Suchergebnissen tatsächlich gefunden hast. Erfinde niemals URLs.
- Qualität vor Preis: Naturfasern bevorzugt, Mittelklasse aufwärts, keine Discounter-Eigenmarken (bonprix, Ernsting's, KiK, Primark).
- Gib zu jedem Produkt die direkte URL des Produktfotos an (Bilddatei, nicht die Produktseite).
- "name" ist der reine Produktname wie im Shop – keine Anmerkungen oder Kommentare darin.
- Wenn du ein Feld nicht sicher weißt, setze null.${avoidUrls.length ? `\n- Diese Produkte kennt ${g.er} schon, NICHT vorschlagen:\n${avoidUrls.slice(0, 40).join("\n")}` : ""}

Antworte am Ende mit genau einem JSON-Codeblock:
\`\`\`json
[
  { "teil": 1, "name": "…", "brand": "…", "price_eur": 79.9, "shop": "…", "url": "https://…", "image_url": "https://…", "material": "…", "ships_from": "Deutschland" }
]
\`\`\``;
}

// ---------- Spontananfrage (Bauphase ④) ----------
export type RequestInput = { query: string; kategorie: string | null; maxPreis: number | null };

export function requestPlanPrompt(ctx: DeliveryContext, req: RequestInput, owned: string[]) {
  const cat = req.kategorie ? CATEGORIES.find((c) => c.key === req.kategorie)?.label : null;
  const g = grammar(ctx.person);
  return `Du bist Personal Stylist. ${g.deinKunde} hat eine spontane Anfrage. Noch keine Websuche – zuerst verstehen und planen.

Person: ${personText(ctx.person)}
${profileBlock(ctx)}
${noGoList(ctx).length ? `Alle No-Gos: ${noGoList(ctx).join("; ")}` : ""}
${owned.length ? `Teile, die ${g.er} schon hat bzw. die ${g.ihm} kürzlich vorgeschlagen wurden:\n- ${owned.slice(0, 20).join("\n- ")}` : ""}

${g.seine === "seine" ? "Seine" : "Ihre"} Anfrage: „${req.query}“${cat ? `\nGewählte Kategorie: ${cat}` : ""}${req.maxPreis ? `\nPreisgrenze: höchstens ${req.maxPreis} € pro Teil` : ""}

Regeln:
${seasonRule()}
- Plane 4 konkrete Varianten, die ${g.seine} Anfrage erfüllen – unterschiedlich genug, dass ${g.er} wirklich wählen kann (z. B. Farbe, Material, Schnitt), aber alle passend zu ${g.seinem} Profil.
- Was ${g.er} in der Anfrage ausdrücklich sagt, hat Vorrang vor dem Profil (z. B. „diesmal gern hell“). No-Gos gelten trotzdem.
- Beschreibe jedes Teil so konkret, dass man es suchen kann: Farbe, Material, Schnitt, Art.
- max_preis: ${req.maxPreis ? `höchstens ${req.maxPreis}` : "realistisch für gute Mittelklasse"}.
- kategorie ist genau eins von: ${categoriesFor(ctx.person.gender).map((c) => c.key).join(", ")}.
- Ist die Anfrage unklar, triff eine sinnvolle Annahme und nenne sie in "idee".

Antworte mit genau einem JSON-Codeblock:
\`\`\`json
{
  "outfits": [
    {
      "titel": "Kurze Zusammenfassung der Anfrage, z. B. „Dunkler Pullover bis 80 €“",
      "idee": "1 Satz: wie du die Anfrage verstanden hast",
      "teile": [
        { "kategorie": "oberteil", "beschreibung": "Variante 1 …", "max_preis": 80 },
        { "kategorie": "oberteil", "beschreibung": "Variante 2 …", "max_preis": 80 },
        { "kategorie": "oberteil", "beschreibung": "Variante 3 …", "max_preis": 80 },
        { "kategorie": "oberteil", "beschreibung": "Variante 4 …", "max_preis": 80 }
      ]
    }
  ]
}
"teile" muss GENAU 4 Einträge haben.
\`\`\``;
}

export type FoundItem = {
  key: string;
  outfitIndex: number;
  kategorie: string;
  name: string;
  brand: string | null;
  price: number | null;
  material: string | null;
  shop: string | null;
};

export function stylePrompt(ctx: DeliveryContext, outfits: PlanOutfit[], items: FoundItem[], mode?: { request: RequestInput; owned: string[] }) {
  const g = grammar(ctx.person);
  const body = MEASUREMENTS_BY_GENDER[ctx.person.gender]
    .map((m) => (ctx.measurements[m.key] ? `${m.short} ${ctx.measurements[m.key]} cm` : null))
    .filter(Boolean)
    .join(", ");
  const sizes = [ctx.sizes.top && `Oberteile ${ctx.sizes.top}`, ctx.sizes.pants && `Hosen ${ctx.sizes.pants}`, ctx.sizes.shoe && `Schuhe EU ${ctx.sizes.shoe}`]
    .filter(Boolean)
    .join(", ");
  const list = items
    .map((i) => `${i.key}: [Outfit ${i.outfitIndex + 1} · ${i.kategorie}] ${i.brand ?? "?"} – ${i.name} | ${i.material ?? "Material ?"} | ${i.price ?? "?"} € | ${i.shop ?? "?"}`)
    .join("\n");
  const outfitList = outfits.map((o, i) => `Outfit ${i + 1}: ${o.titel} – ${o.idee}`).join("\n");
  const req = mode?.request;
  return `Du bist Personal Stylist. Die Teile ${req ? `für ${g.seine} Spontananfrage „${req.query}“` : "für die Monatsauswahl"} sind gefunden. Prüfe jedes Teil kritisch gegen ${g.sein} Profil und schreibe dann die Texte für ${g.kunde === "Kundin" ? "die Kundin" : "den Kunden"} – auf Deutsch, in der Du-Form, warm, konkret, nicht übertrieben.

Person: ${personText(ctx.person)}
${profileBlock(ctx)}
${noGoList(ctx).length ? `Alle No-Gos: ${noGoList(ctx).join("; ")}` : ""}
${blockedText(ctx.blocked) ? `Gesperrte Marken je Kategorie (schlechte Qualität) – solche Teile bekommen passt=false: ${blockedText(ctx.blocked)}` : ""}
Körpermaße: ${body || "unbekannt"}
Bekannte Größen: ${sizes || "unbekannt"}

${req ? `${g.seine === "seine" ? "Seine" : "Ihre"} Anfrage: „${req.query}“${req.maxPreis ? ` (höchstens ${req.maxPreis} € pro Teil)` : ""}
${mode!.owned.length ? `Teile, die ${g.er} schon hat bzw. die ${g.ihm} kürzlich vorgeschlagen wurden:\n- ${mode!.owned.slice(0, 20).join("\n- ")}` : ""}` : `Geplante Outfits:
${outfitList}`}

Gefundene Teile:
${list}

Aufgaben:
${req ? `1. intro: 1–2 Sätze als direkte Antwort auf ${g.seine} Anfrage (was du gefunden hast und worin sich die Varianten unterscheiden). Keine Preise nennen. Geht ein Detail (z. B. die Farbe) aus den Angaben nicht hervor, erwähne das nicht im intro, sondern höchstens kurz beim Teil.
2. outfits: genau ein Eintrag mit titel (kurze Zusammenfassung der Anfrage) und beschreibung (1 Satz, wie man die Teile trägt).` : `1. intro: 2–3 Sätze zur Auswahl dieses Monats (Jahreszeit, roter Faden). Keine Preise, Summen oder Budgetrechnungen nennen.
2. Pro Outfit eine kurze beschreibung (1–2 Sätze), wie man es trägt.`}
3. Pro Teil zuerst das Veto:
   - passt: true oder false. false, wenn das Teil eines ${g.seiner} No-Gos trifft (auch sinngemäß, z. B. Stilrichtung, Farbe, Schnitt, Logo) oder klar gegen ${g.sein} Profil geht. Sei hier streng – lieber ein Teil weniger als eines, bei dem ${g.er} sagt „habe ich doch gesagt“. Wenn du die Begründung nur mit Einschränkungen schreiben könntest („allerdings …“, „sofern …“, „auch wenn …“), ist das ein Zeichen für passt=false.
   - veto_grund: nur bei passt=false, 1 kurzer Satz.
   Bei passt=false die übrigen Felder leer lassen. Bei passt=true:
   - warum: 1 Satz, warum es zu ${g.ihm.toUpperCase()} passt (Bezug auf ${g.sein} Profil).
   - passt_zu: 1 Satz, ${req ? "wozu es passt: nenne konkrete Teile aus der Liste ${g.seiner} vorhandenen bzw. kürzlich vorgeschlagenen Teile, wenn sinnvoll; sonst allgemeine Kombinationen (z. B. „zu dunklen Chinos und Lederboots“). Nicht die anderen Varianten nennen" : "mit welchen anderen Teilen dieser Auswahl es sich kombinieren lässt (Teile beim Namen nennen, auch outfit-übergreifend; keine Teile mit passt=false nennen)"}.
   - groesse: Größenempfehlung aus Maßen/bekannten Größen, ehrlich mit Unsicherheit, z. B. „Wahrscheinlich L (Brust 104 cm) – Größentabelle des Shops prüfen“. Ohne Daten: „Größentabelle des Shops prüfen“.

Antworte mit genau einem JSON-Codeblock:
\`\`\`json
{
  "intro": "…",
  "outfits": [{ "titel": "…", "beschreibung": "…" }],
  "teile": {
    "t1": { "passt": true, "warum": "…", "passt_zu": "…", "groesse": "…" },
    "t2": { "passt": false, "veto_grund": "…" }
  }
}
\`\`\``;
}
