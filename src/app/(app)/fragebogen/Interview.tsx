"use client";

import { useState, useTransition } from "react";
import { STYLE_OPTIONS } from "@/lib/person";
import { AGE_GROUPS, ANLAESSE, BRAND_SUGGESTIONS, BUDGETS, DELIVERY_DAYS, FARBEN, RAUS, WIRKUNG } from "@/lib/interview";
import { saveInterview, type InterviewAnswers } from "./actions";

type Key = keyof InterviewAnswers;

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm transition ${on ? "border-gold bg-gold-soft text-gold" : "border-line text-text/85 hover:border-mute"}`}
    >
      {children}
    </button>
  );
}

// Freitext-Zusatz für eigene Antworten: Enter oder „+“ fügt hinzu.
function AddOwn({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState("");
  const add = () => {
    if (v.trim()) onAdd(v.trim());
    setV("");
  };
  return (
    <div className="mt-4 flex gap-2">
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
        placeholder={placeholder}
        className="field text-sm"
      />
      <button type="button" onClick={add} className="btn-ghost shrink-0">
        +
      </button>
    </div>
  );
}

export function Interview({ initial, editing }: { initial: InterviewAnswers; editing: boolean }) {
  const [a, setA] = useState<InterviewAnswers>(initial);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const g = a.gender ?? "herren";

  const set = <K extends Key>(k: K, v: InterviewAnswers[K]) => setA((s) => ({ ...s, [k]: v }));
  const toggle = (k: "wirkung" | "stile" | "raus" | "anlaesse" | "farben" | "farbenNein" | "marken", v: string) =>
    setA((s) => ({ ...s, [k]: s[k].includes(v) ? s[k].filter((x) => x !== v) : [...s[k], v] }));
  const chips = (k: "wirkung" | "raus" | "anlaesse" | "farben" | "farbenNein" | "marken", options: string[]) => (
    <div className="flex flex-wrap gap-2">
      {[...options, ...a[k].filter((x) => !options.includes(x))].map((o) => (
        <Chip key={o} on={a[k].includes(o)} onClick={() => toggle(k, o)}>
          {o}
        </Chip>
      ))}
    </div>
  );

  const steps: { title: string; hint?: string; body: React.ReactNode; canNext?: boolean }[] = [
    {
      title: editing ? "Dein Stil-Fragebogen" : "Schön, dass du da bist!",
      hint: "Ein paar kurze Fragen, damit die Vorschläge von Anfang an zu dir passen. Fast alles ist zum Antippen, und du kannst jede Frage überspringen. Wie darf ich dich nennen?",
      body: <input value={a.name} onChange={(e) => set("name", e.target.value)} placeholder="Dein Vorname" className="field max-w-sm text-lg" autoFocus />,
    },
    {
      title: "Für welche Abteilung suchen wir?",
      hint: "Danach richten sich Kategorien, Größen und Shops.",
      canNext: !!a.gender,
      body: (
        <div className="grid max-w-md grid-cols-2 gap-3">
          {(["damen", "herren"] as const).map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => {
                if (a.gender !== x) setA((s) => ({ ...s, gender: x, stile: [], wirkung: [], raus: [] }));
              }}
              className={`rounded-xl border px-4 py-6 font-serif text-2xl transition ${a.gender === x ? "border-gold bg-gold-soft text-gold" : "border-line hover:border-mute"}`}
            >
              {x === "damen" ? "Damenmode" : "Herrenmode"}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: "Wie alt bist du?",
      hint: "Damit die Vorschläge zu dir passen – nicht zu jung, nicht zu bieder.",
      body: (
        <div className="flex flex-wrap gap-2">
          {AGE_GROUPS.map((x) => (
            <Chip key={x} on={a.ageGroup === x} onClick={() => set("ageGroup", a.ageGroup === x ? null : x)}>
              {x}
            </Chip>
          ))}
        </div>
      ),
    },
    {
      title: "Wie möchtest du wirken?",
      hint: "Wähle, was dir wichtig ist – gern mehrere.",
      body: (
        <>
          {chips("wirkung", WIRKUNG[g])}
          <AddOwn placeholder="Eigenes Wort, z. B. „souverän“" onAdd={(v) => toggle("wirkung", v)} />
        </>
      ),
    },
    {
      title: "Welche Stilrichtungen gefallen dir?",
      hint: "Gern mehrere. Was du nicht wählst, zeige ich dir beim ersten Swipen trotzdem ab und zu – um herauszufinden, wo deine Grenzen liegen.",
      body: (
        <div className="grid gap-2 sm:grid-cols-2">
          {STYLE_OPTIONS[g]
            .filter((o) => !o.control)
            .map((o) => {
              const on = a.stile.includes(o.tag);
              const example = o.text.match(/\((.*)\)/)?.[1] ?? "";
              return (
                <button
                  key={o.tag}
                  type="button"
                  onClick={() => toggle("stile", o.tag)}
                  className={`rounded-xl border p-4 text-left transition ${on ? "border-gold bg-gold-soft" : "border-line hover:border-mute"}`}
                >
                  <div className={`font-serif text-xl ${on ? "text-gold" : ""}`}>{o.label}</div>
                  <div className="mt-1 text-xs text-mute">{example}</div>
                </button>
              );
            })}
        </div>
      ),
    },
    {
      title: "Was soll nach und nach raus?",
      hint: "Teile, aus denen du herausgewachsen bist oder die du nicht mehr tragen willst.",
      body: (
        <>
          {chips("raus", RAUS[g])}
          <AddOwn placeholder="Eigenes, z. B. „Karohemden“" onAdd={(v) => toggle("raus", v)} />
        </>
      ),
    },
    {
      title: "Wofür brauchst du die Kleidung?",
      hint: "Wähle die Anlässe, die in deinem Alltag vorkommen.",
      body: chips("anlaesse", ANLAESSE),
    },
    {
      title: "Welche Farben trägst du gern?",
      hint: "Und darunter: was gar nicht geht.",
      body: (
        <>
          {chips("farben", FARBEN)}
          <div className="mt-6 text-sm text-mute">Geht gar nicht:</div>
          <div className="mt-2">{chips("farbenNein", FARBEN)}</div>
        </>
      ),
    },
    {
      title: "Welche Marken magst du?",
      hint: "Tipp an, was dir gefällt, oder ergänze eigene. Die Marken sind nur ein Startpunkt – vorgeschlagen werden auch andere.",
      body: (
        <>
          {chips("marken", BRAND_SUGGESTIONS[g])}
          <AddOwn placeholder="Weitere Marke" onAdd={(v) => toggle("marken", v)} />
        </>
      ),
    },
    {
      title: "Budget und Rhythmus",
      hint: "Einmal im Monat bekommst du eine Auswahl mit etwa 10 Teilen. Die App schlägt bewusst mehr vor, als das Budget hergibt – du suchst dir deine Lieblinge aus.",
      body: (
        <div className="space-y-6">
          <div>
            <div className="text-sm text-mute">Monatsbudget</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {BUDGETS.map((b) => (
                <Chip key={b} on={a.budget === b} onClick={() => set("budget", b)}>
                  {b} €
                </Chip>
              ))}
              <input
                type="number"
                min={0}
                step={10}
                value={a.budget}
                onChange={(e) => set("budget", Number(e.target.value))}
                className="field w-28 text-sm"
                aria-label="Eigener Betrag in Euro"
              />
            </div>
          </div>
          <div>
            <div className="text-sm text-mute">Neue Auswahl am … des Monats</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {DELIVERY_DAYS.map((d) => (
                <Chip key={d} on={a.deliveryDay === d} onClick={() => set("deliveryDay", d)}>
                  {d}.
                </Chip>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "Noch etwas?",
      hint: "Freiwillig: Gibt es etwas, das ich über deinen Stil wissen sollte? Zum Beispiel „Ich mag es bequem, aber nicht schlampig“.",
      body: <textarea value={a.notiz} onChange={(e) => set("notiz", e.target.value)} rows={4} maxLength={1000} className="field" placeholder="Ein, zwei Sätze – oder einfach leer lassen." />,
    },
  ];

  const last = step === steps.length - 1;
  const cur = steps[step];
  const progress = Math.round(((step + 1) / steps.length) * 100);

  const finish = () => {
    setError(null);
    start(async () => {
      const res = await saveInterview(a);
      if (res?.error) setError(res.error);
    });
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between text-xs text-mute">
        <span className="eyebrow">Stil-Fragebogen</span>
        <span>
          {step + 1} von {steps.length}
        </span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-panel-2">
        <div className="h-full bg-gold transition-all" style={{ width: `${progress}%` }} />
      </div>

      <section className="mt-8 rounded-xl border border-line bg-panel p-6 sm:p-8">
        <h1 className="font-serif text-3xl sm:text-4xl">
          {step === 0 || !a.name.trim() ? cur.title : step === 1 ? `${a.name.trim()}, ${cur.title.charAt(0).toLowerCase()}${cur.title.slice(1)}` : cur.title}
        </h1>
        {cur.hint && <p className="mt-2 text-sm leading-relaxed text-mute">{cur.hint}</p>}
        <div className="mt-6">{cur.body}</div>
      </section>

      {error && <p className="mt-4 text-sm text-bad">{error}</p>}

      <div className="mt-6 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="btn-ghost disabled:opacity-30">
          Zurück
        </button>
        {last ? (
          <button type="button" onClick={finish} disabled={pending || !a.gender} className="btn-gold">
            {pending ? "Speichere …" : editing ? "Speichern" : "Fertig – weiter zu den Größen"}
          </button>
        ) : (
          <button type="button" onClick={() => setStep((s) => s + 1)} disabled={cur.canNext === false} className="btn-gold disabled:opacity-40">
            Weiter
          </button>
        )}
      </div>
    </div>
  );
}
