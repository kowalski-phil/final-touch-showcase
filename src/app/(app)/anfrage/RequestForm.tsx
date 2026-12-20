"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { categoriesFor, type Gender } from "@/lib/person";

const EXAMPLES: Record<Gender, string[]> = {
  herren: ["Neuer Pulli, eher dunkel, max. 80 €", "Schuhe zu meiner olivfarbenen Chino", "Etwas Schickeres für ein Abendessen", "Leichte Jacke für den Übergang"],
  damen: ["Neuer Pulli, eher hell, max. 80 €", "Ein Kleid für ein Abendessen", "Schuhe zu meiner weiten Stoffhose", "Leichte Jacke für den Übergang"],
};

// Chatfeld + Schnellknöpfe für die Spontananfrage.
export function RequestForm({ disabled, gender = "herren" }: { disabled?: boolean; gender?: Gender }) {
  const CATEGORIES = categoriesFor(gender);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [kategorie, setKategorie] = useState<string | null>(null);
  const [maxPreis, setMaxPreis] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/anfrage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, kategorie, maxPreis: maxPreis ? Number(maxPreis.replace(",", ".")) : null }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Konnte nicht starten");
    setQuery("");
    router.push(`/anfrage?id=${data.id}`);
    router.refresh();
  }

  const canSend = !disabled && !busy && (query.trim().length >= 3 || !!kategorie);

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-panel p-6">
      <textarea
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && canSend) {
            e.preventDefault();
            void submit();
          }
        }}
        rows={2}
        placeholder={`Was suchst du? z. B. „${EXAMPLES[gender][0]}“`}
        className="field resize-none font-serif text-xl"
      />
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((c) => (
          <button
            type="button"
            key={c.key}
            onClick={() => setKategorie((k) => (k === c.key ? null : c.key))}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${kategorie === c.key ? "border-gold bg-gold-soft text-gold" : "border-line text-mute hover:text-text"}`}
          >
            {c.label}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-mute">
          max.
          <input value={maxPreis} onChange={(e) => setMaxPreis(e.target.value)} inputMode="decimal" placeholder="–" className="field w-20 py-1.5 text-right" />€
        </label>
        <button type="submit" disabled={!canSend} className="btn-gold">
          {busy ? "Starte …" : "Vorschläge finden"}
        </button>
      </div>
      {!query && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="text-mute">Beispiele:</span>
          {EXAMPLES[gender].map((x) => (
            <button type="button" key={x} onClick={() => setQuery(x)} className="text-mute underline-offset-2 hover:text-gold hover:underline">
              {x}
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-mute">Nur Kategorie gewählt und nichts geschrieben? Dann suche ich einfach etwas Passendes in dieser Kategorie. Dauer ca. 2–3 Minuten.</p>
      {error && <div className="text-sm text-bad">{error}</div>}
    </form>
  );
}
