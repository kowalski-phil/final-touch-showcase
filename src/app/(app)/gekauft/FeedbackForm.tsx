"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RATINGS, WASH_ISSUES } from "@/lib/blocklist";

// Wasch-Feedback: Bewertung, typische Mängel, Kommentar – bei „Enttäuscht“ Angebot zur Sperre.
export function FeedbackForm({ purchaseId, brand, categoryLabel, collapsed = false }: { purchaseId: string; brand: string | null; categoryLabel: string; collapsed?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(!collapsed);
  const [rating, setRating] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-sm text-gold hover:underline">
        Jetzt schon bewerten
      </button>
    );
  }

  async function save() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/gekauft/${purchaseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, issues, comment, block: rating === "schlecht" && block }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Fehlgeschlagen");
    router.refresh();
  }

  const toggle = (x: string) => setIssues((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {RATINGS.map((r) => (
          <button
            key={r.key}
            onClick={() => setRating(r.key)}
            className={`rounded-lg border px-4 py-2 text-left text-sm transition ${
              rating === r.key ? (r.key === "schlecht" ? "border-bad text-bad" : r.key === "gut" ? "border-ok text-ok" : "border-gold text-gold") : "border-line text-mute hover:border-gold/60"
            }`}
          >
            <div className="font-medium">{r.label}</div>
            <div className="text-xs opacity-80">{r.hint}</div>
          </button>
        ))}
      </div>

      {rating && rating !== "gut" && (
        <div className="flex flex-wrap gap-2">
          {WASH_ISSUES.map((x) => (
            <button
              key={x}
              onClick={() => toggle(x)}
              className={`rounded-full border px-3 py-1 text-xs transition ${issues.includes(x) ? "border-gold bg-gold-soft text-gold" : "border-line text-mute hover:text-text"}`}
            >
              {x}
            </button>
          ))}
        </div>
      )}

      {rating && <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} placeholder="Optional: ein paar Worte" className="field" />}

      {rating === "schlecht" && brand && (
        <label className="flex items-start gap-3 rounded-lg border border-bad/40 p-3 text-sm">
          <input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} className="mt-1 accent-[var(--bad)]" />
          <span>
            <span className="text-text">
              {categoryLabel} von {brand} künftig nicht mehr vorschlagen
            </span>
            <span className="block text-xs text-mute">Andere Kategorien dieser Marke bleiben erlaubt. Du kannst die Sperre jederzeit aufheben.</span>
          </span>
        </label>
      )}

      {rating && (
        <button onClick={save} disabled={busy} className="btn-gold">
          {busy ? "Speichere …" : "Feedback speichern"}
        </button>
      )}
      {error && <div className="text-sm text-bad">{error}</div>}
    </div>
  );
}
