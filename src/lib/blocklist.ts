// Sperrliste: Marke × Kategorie nach schlechter Erfahrung (z. B. „Oberteile von Marke XY“).

export type BlockEntry = { brand: string; category: string };

export const WASH_ISSUES = ["Eingelaufen", "Verzogen", "Ausgeblichen", "Pilling / Knötchen", "Naht aufgegangen", "Stoff wirkt billig", "Passform schlecht"] as const;

export const RATINGS = [
  { key: "gut", label: "Top", hint: "Sieht aus wie neu" },
  { key: "ok", label: "Geht so", hint: "Kleine Abstriche" },
  { key: "schlecht", label: "Enttäuscht", hint: "Qualität mangelhaft" },
] as const;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]/g, "");

// Gehört die Marke (in dieser Kategorie) auf die Sperrliste? Erkennt auch Schreibvarianten
// wie „TOM TAILOR“ / „Tom Tailor Denim“ / „tom-tailor“.
export function isBlocked(brand: string | null | undefined, category: string, list: BlockEntry[]): boolean {
  if (!brand) return false;
  const b = norm(brand);
  if (b.length < 2) return false;
  return list.some((e) => {
    if (e.category !== category) return false;
    const x = norm(e.brand);
    if (b === x) return true;
    // Präfix-Abgleich nur ab 4 Zeichen, damit kurze Namen wie „Ma“ nicht „Mavi“ oder „Marc O'Polo“ sperren
    return Math.min(b.length, x.length) >= 4 && (b.startsWith(x) || x.startsWith(b));
  });
}

export function blockedForCategory(category: string, list: BlockEntry[]): string[] {
  return list.filter((e) => e.category === category).map((e) => e.brand);
}
