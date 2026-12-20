"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Vote = "mehr" | "weniger" | null;
export type SurveyItem = { id: string; name: string; brand: string | null; image_url: string | null; vote: Vote };

// Umfrage am Ende einer Auswahl: pro Teil „Künftig mehr / weniger davon“ und 2–3 Sätze Freitext.
export function DeliverySurvey({
  deliveryId,
  items,
  text: initialText,
  submittedAt,
  title = "Wie fandest du diese Auswahl?",
}: {
  deliveryId: string;
  items: SurveyItem[];
  text: string | null;
  submittedAt: string | null;
  title?: string;
}) {
  const router = useRouter();
  const [votes, setVotes] = useState<Record<string, Vote>>(() => Object.fromEntries(items.map((i) => [i.id, i.vote])));
  const [text, setText] = useState(initialText ?? "");
  const [editing, setEditing] = useState(!submittedAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string, v: "mehr" | "weniger") => setVotes((s) => ({ ...s, [id]: s[id] === v ? null : v }));

  async function save() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/lieferung/${deliveryId}/umfrage`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ votes, text }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Speichern fehlgeschlagen");
    setEditing(false);
    router.refresh();
  }

  const more = items.filter((i) => votes[i.id] === "mehr").length;
  const less = items.filter((i) => votes[i.id] === "weniger").length;

  if (!editing) {
    return (
      <section className="rounded-xl border border-ok/30 bg-panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="eyebrow">Umfrage</div>
            <p className="mt-2 font-serif text-xl">Danke! Deine Rückmeldung fließt in die nächsten Vorschläge ein.</p>
            <p className="mt-1 text-sm text-mute">
              {more} × mehr davon · {less} × weniger davon
              {initialText ? ` · „${initialText.length > 120 ? initialText.slice(0, 120) + " …" : initialText}“` : ""}
            </p>
          </div>
          <button onClick={() => setEditing(true)} className="btn-ghost">
            Bearbeiten
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-gold/40 bg-panel p-6">
      <div className="eyebrow">Umfrage</div>
      <h2 className="mt-1 font-serif text-3xl">{title}</h2>
      <p className="mt-1 text-sm text-mute">Sag mir pro Teil, ob du künftig mehr oder weniger in diese Richtung möchtest. Alles ist freiwillig.</p>

      <ul className="mt-5 divide-y divide-line">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-4 py-3">
            <div className="h-14 w-11 shrink-0 overflow-hidden rounded bg-panel-2">
              {it.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs uppercase tracking-widest text-mute">{it.brand || "–"}</div>
              <div className="truncate text-sm">{it.name}</div>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                onClick={() => toggle(it.id, "weniger")}
                className={`rounded-full border px-3 py-1 text-xs transition ${votes[it.id] === "weniger" ? "border-bad bg-bad/10 text-bad" : "border-line text-mute hover:border-mute"}`}
              >
                − Weniger davon
              </button>
              <button
                onClick={() => toggle(it.id, "mehr")}
                className={`rounded-full border px-3 py-1 text-xs transition ${votes[it.id] === "mehr" ? "border-ok bg-ok/10 text-ok" : "border-line text-mute hover:border-mute"}`}
              >
                + Mehr davon
              </button>
            </div>
          </li>
        ))}
      </ul>

      <label className="mt-5 block">
        <span className="text-sm text-mute">2–3 Sätze: Was hat dir gefallen, was nicht?</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="z. B. Die Strickteile treffen es genau. Die Schuhe waren mir zu klobig, und insgesamt gern etwas mehr Farbe."
          className="field mt-2 text-sm"
        />
      </label>

      {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      <div className="mt-4 flex gap-3">
        <button onClick={save} disabled={busy} className="btn-gold">
          {busy ? "Speichere …" : submittedAt ? "Aktualisieren" : "Absenden"}
        </button>
        {submittedAt && (
          <button onClick={() => setEditing(false)} className="btn-ghost">
            Abbrechen
          </button>
        )}
      </div>
    </section>
  );
}
