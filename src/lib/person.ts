// Wer ist die Person, für die wir suchen? Alles, was früher fest für einen Nutzer im Code stand,
// kommt jetzt aus dem Profil: Damen- oder Herrenmode, Alter, Wirkung, Stilrichtungen, Anlässe.

export type Gender = "damen" | "herren";

export type StyleProfile = {
  wirkung: string[];
  stile: string[]; // Schlüssel aus STYLE_OPTIONS
  raus: string[]; // was ersetzt werden soll
  anlaesse: string[];
  farben: string[]; // Farbwelten, die gefallen
  farbenNein: string[]; // Farbwelten, die gar nicht gehen
  notiz?: string;
};

export type Person = {
  name: string | null;
  gender: Gender;
  ageGroup: string | null;
  style: StyleProfile;
};

export const EMPTY_STYLE: StyleProfile = { wirkung: [], stile: [], raus: [], anlaesse: [], farben: [], farbenNein: [] };

const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()) : []);

export function personFromProfile(row: Record<string, unknown> | null | undefined): Person {
  const sp = (row?.style_profile ?? {}) as Record<string, unknown>;
  return {
    name: typeof row?.display_name === "string" ? row.display_name : null,
    gender: row?.gender === "damen" ? "damen" : "herren",
    ageGroup: typeof row?.age_group === "string" ? row.age_group : null,
    style: {
      wirkung: strArr(sp.wirkung),
      stile: strArr(sp.stile),
      raus: strArr(sp.raus),
      anlaesse: strArr(sp.anlaesse),
      farben: strArr(sp.farben),
      farbenNein: strArr(sp.farbenNein),
      notiz: typeof sp.notiz === "string" ? sp.notiz : undefined,
    },
  };
}

// ---------- Sprache: „er/sein“ bzw. „sie/ihr“ in den Prompts ----------
export function grammar(p: Person) {
  const f = p.gender === "damen";
  return {
    kunde: f ? "Kundin" : "Kunde",
    einenKunden: f ? "eine Kundin" : "einen Kunden",
    deinKunde: f ? "Deine Kundin" : "Dein Kunde",
    er: f ? "sie" : "er",
    Er: f ? "Sie" : "Er",
    ihm: f ? "ihr" : "ihm",
    sein: f ? "ihr" : "sein", // sein Profil / ihr Profil
    seine: f ? "ihre" : "seine",
    seinen: f ? "ihren" : "seinen",
    seiner: f ? "ihrer" : "seiner",
    seinem: f ? "ihrem" : "seinem",
    seines: f ? "ihres" : "seines",
    abteilung: f ? "Damen" : "Herren",
    mode: f ? "Damenmode" : "Herrenmode",
  };
}

// ---------- Kategorien ----------
export const ALL_CATEGORIES = [
  { key: "oberteil", label: "Oberteile" },
  { key: "hose", label: "Hosen" },
  { key: "kleid", label: "Kleider & Röcke" },
  { key: "jacke", label: "Jacken" },
  { key: "schuhe", label: "Schuhe" },
  { key: "accessoire", label: "Accessoires" },
] as const;

export type Category = (typeof ALL_CATEGORIES)[number]["key"];

export function categoriesFor(gender: Gender) {
  return ALL_CATEGORIES.filter((c) => c.key !== "kleid" || gender === "damen");
}

export const CATEGORY_HINTS: Record<Gender, Record<Category, { text: string; maxPrice: number }>> = {
  herren: {
    oberteil: { text: "Oberteile (Pullover, Strick, Hemden, Polos, T-Shirts, Sweatshirts)", maxPrice: 130 },
    hose: { text: "Hosen (Chinos, Jeans, Stoffhosen, Cordhosen)", maxPrice: 140 },
    kleid: { text: "–", maxPrice: 0 },
    jacke: { text: "Jacken (Overshirt, Feldjacke, Blouson, Übergangsjacke, Mantel)", maxPrice: 250 },
    schuhe: { text: "Schuhe (Sneaker aus Leder, Boots, Loafer, Derbys)", maxPrice: 200 },
    accessoire: { text: "Accessoires (Gürtel, Schal, Mütze, Uhrenarmband, Tasche)", maxPrice: 90 },
  },
  damen: {
    oberteil: { text: "Oberteile (Pullover, Strick, Blusen, Shirts, Tops, Cardigans)", maxPrice: 120 },
    hose: { text: "Hosen (Jeans, Stoffhosen, Marlene- und Culotte-Hosen, Chinos)", maxPrice: 130 },
    kleid: { text: "Kleider und Röcke (Strickkleid, Midikleid, Hemdblusenkleid, Midi- und Plisseerock)", maxPrice: 160 },
    jacke: { text: "Jacken und Blazer (Blazer, Übergangsjacke, Trenchcoat, Wollmantel, Lederjacke)", maxPrice: 250 },
    schuhe: { text: "Schuhe (Sneaker aus Leder, Stiefeletten, Loafer, Ballerinas, Pumps)", maxPrice: 180 },
    accessoire: { text: "Accessoires (Tasche, Schal, Gürtel, Mütze, Schmuck)", maxPrice: 100 },
  },
};

// ---------- Stilrichtungen (Fragebogen + Swipe-Suche) ----------
export type StyleOption = { tag: string; label: string; text: string; control?: boolean };

export const STYLE_OPTIONS: Record<Gender, StyleOption[]> = {
  herren: [
    { tag: "smart-casual", label: "Smart Casual", text: "Smart Casual (z. B. Chino, Strick, Hemd ohne Krawatte, cleane Sneaker)" },
    { tag: "laessig-erwachsen", label: "Lässig-erwachsen", text: "lässig-erwachsen (gute Jeans, hochwertiger Pullover, Boots, Overshirt)" },
    { tag: "klassisch", label: "Klassisch", text: "klassisch (Hemd, Feinstrick, Lederschuhe, Mantel)" },
    { tag: "minimalistisch", label: "Minimalistisch", text: "skandinavisch-minimalistisch (gedeckte Farben, klare Schnitte, keine Logos)" },
    { tag: "italienisch", label: "Italienisch-elegant", text: "italienisch-elegant (Polo aus Strick, Leinen, Loafer, warme Töne)" },
    { tag: "heritage", label: "Workwear / Heritage", text: "Workwear/Heritage (Cord, schwere Baumwolle, Feldjacke, robuste Stiefel)" },
    { tag: "mutig", label: "Modisch-mutig", text: "modisch-mutig (kräftige Farbe oder auffälliges Muster, ungewöhnlicher Schnitt)" },
    { tag: "sportlich", label: "Sportlich-modern", text: "sportlich-modern (Track-Elemente, Hoodie-Varianten) – nur als Kontrolle", control: true },
  ],
  damen: [
    { tag: "klassisch-elegant", label: "Klassisch-elegant", text: "klassisch-elegant (Blazer, Bluse, Stoffhose, Trenchcoat, Loafer oder Pumps)" },
    { tag: "smart-casual", label: "Smart Casual", text: "Smart Casual (Feinstrick, gute Jeans, Blazer, cleane Ledersneaker)" },
    { tag: "laessig-entspannt", label: "Lässig-entspannt", text: "lässig-entspannt (weicher Oversize-Strick, Straight-Jeans, Stiefeletten, Overshirt)" },
    { tag: "minimalistisch", label: "Minimalistisch", text: "skandinavisch-minimalistisch (gedeckte Farben, klare Schnitte, keine Logos)" },
    { tag: "feminin", label: "Feminin-romantisch", text: "feminin-romantisch (Midikleid, Bluse mit Details, florale Muster, Ballerinas)" },
    { tag: "boho", label: "Boho", text: "Boho (fließende Stoffe, Muster, Wildleder, Maxirock, Fransen)" },
    { tag: "mutig", label: "Modisch-mutig", text: "modisch-mutig (kräftige Farben, auffällige Muster, Statement-Teile)" },
    { tag: "sportlich", label: "Sportlich-modern", text: "sportlich-modern (Athleisure, Sweat-Teile, Sneaker) – nur als Kontrolle", control: true },
  ],
};

export type Probe = { tag: string; text: string; core: boolean };

// Gewählte Stilrichtungen sind der Kern; alle anderen testen beim ersten Swipen die Grenzen.
export function probesFor(p: Person): Probe[] {
  const opts = STYLE_OPTIONS[p.gender];
  const chosen = new Set(p.style.stile);
  if (!chosen.size) for (const o of opts.slice(0, 3)) chosen.add(o.tag); // ohne Angabe: die ersten drei als Kern
  return opts.map((o) => ({ tag: o.tag, text: o.text, core: chosen.has(o.tag) && !o.control }));
}

// ---------- Beschreibung der Person für die Prompts (ersetzt das frühere feste BASE_PERSON) ----------
export function personText(p: Person) {
  const g = grammar(p);
  const opts = STYLE_OPTIONS[p.gender];
  const stile = p.style.stile.map((t) => opts.find((o) => o.tag === t)?.label ?? t);
  const age = p.ageGroup ? `, Alter: ${p.ageGroup}` : "";
  return [
    `${p.gender === "damen" ? "Eine Frau" : "Ein Mann"}${age}. Gesucht wird ausschließlich ${g.mode}.`,
    p.style.wirkung.length ? `Gewünschte Wirkung: ${p.style.wirkung.join(", ")}.` : null,
    stile.length ? `Bevorzugte Stilrichtungen: ${stile.join(", ")}.` : null,
    p.style.raus.length ? `${g.Er} möchte nach und nach ersetzen bzw. nicht mehr tragen: ${p.style.raus.join(", ")}.` : null,
    p.style.anlaesse.length ? `Anlässe: ${p.style.anlaesse.join(", ")}.` : null,
    p.style.farben.length ? `Farben, die gefallen: ${p.style.farben.join(", ")}.` : null,
    p.style.farbenNein.length ? `Farben, die gar nicht gehen: ${p.style.farbenNein.join(", ")}.` : null,
    p.style.notiz ? `In ${g.seinen} Worten: ${p.style.notiz}` : null,
  ]
    .filter(Boolean)
    .join(" ");
}
