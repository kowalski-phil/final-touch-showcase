"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ALL_CATEGORIES, categoriesFor, type Gender } from "@/lib/person";

type Entry = { id: string; brand: string; category: string; reason: string | null; created_at: string };

const label = (key: string) => ALL_CATEGORIES.find((c) => c.key === key)?.label ?? key;

// Sperrliste anzeigen, Einträge aufheben oder von Hand hinzufügen.
export function Blocklist({ entries, gender = "herren" }: { entries: Entry[]; gender?: Gender }) {
  const CATEGORIES = categoriesFor(gender);
  const router = useRouter();
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0].key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/sperrliste", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand, category, reason: "Von Hand gesperrt" }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Fehlgeschlagen");
    setBrand("");
    router.refresh();
  }

  async function remove(id: string) {
    setBusy(true);
    await fetch(`/api/sperrliste/${id}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {entries.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-3">
              <div>
                <div className="text-sm">
                  <span className="font-medium">{e.brand}</span> <span className="text-mute">· {label(e.category)}</span>
                </div>
                {e.reason && <div className="text-xs text-mute">{e.reason}</div>}
              </div>
              <button onClick={() => remove(e.id)} disabled={busy} className="text-xs text-mute hover:text-gold">
                Sperre aufheben
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-mute">Noch keine Sperren. Wenn ein Teil nach dem Waschen enttäuscht, kannst du die Marke für diese Kategorie hier sperren.</p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-mute">
          Marke
          <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="z. B. Marke XY" className="field mt-1 w-56" />
        </label>
        <label className="text-xs text-mute">
          Kategorie
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field mt-1 w-44">
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button onClick={add} disabled={busy || brand.trim().length < 2} className="btn-ghost">
          Sperren
        </button>
      </div>
      {error && <div className="text-sm text-bad">{error}</div>}
    </div>
  );
}
