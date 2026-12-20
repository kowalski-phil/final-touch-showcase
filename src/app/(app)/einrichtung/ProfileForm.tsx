"use client";

import { useActionState } from "react";
import { MEASUREMENTS_BY_GENDER, SIZE_HINTS, type MeasurementKey } from "@/lib/measurements";
import type { Gender } from "@/lib/person";
import { saveProfile, type SaveState } from "./actions";

export type ProfileValues = Record<MeasurementKey, number | null> & {
  size_top: string;
  size_pants: string;
  size_shoe: string;
  budget_monthly_eur: number;
  delivery_day: number;
  favorite_brands: string;
  style_notes: string;
};

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line py-10 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-serif text-2xl">{title}</h2>
        {hint && <p className="mt-1 text-sm text-mute">{hint}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function ProfileForm({ values, first, gender }: { values: ProfileValues; first: boolean; gender: Gender }) {
  const hints = SIZE_HINTS[gender];
  const [state, action, pending] = useActionState<SaveState, FormData>(saveProfile, {});

  return (
    <form action={action} className="mt-10">
      <Section title="Stil & Marken" hint="Woran die KI sich anfangs orientiert. Das Swipen verfeinert es danach.">
        <label className="block">
          <span className="eyebrow">Marken, die du magst (mit Komma getrennt)</span>
          <input name="favorite_brands" defaultValue={values.favorite_brands} className="field mt-1.5" />
        </label>
        <label className="mt-5 block">
          <span className="eyebrow">Wohin soll die Reise gehen?</span>
          <textarea name="style_notes" defaultValue={values.style_notes} rows={3} className="field mt-1.5" />
        </label>
      </Section>

      <Section title="Budget & Rhythmus" hint="Weiche Grenze – die App schlägt bewusst mehr vor, du wählst aus.">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="eyebrow">Monatsbudget (€)</span>
            <input name="budget_monthly_eur" type="number" min={0} step={10} defaultValue={values.budget_monthly_eur} className="field mt-1.5" />
          </label>
          <label className="block">
            <span className="eyebrow">Neue Auswahl am … des Monats</span>
            <input name="delivery_day" type="number" min={1} max={28} defaultValue={values.delivery_day} className="field mt-1.5" />
          </label>
        </div>
      </Section>

      <Section title="Körpermaße" hint="In Zentimetern. Mit Maßband, am besten mit Hilfe. Leere Felder sind okay.">
        <div className="grid gap-x-6 gap-y-7 sm:grid-cols-2">
          {MEASUREMENTS_BY_GENDER[gender].map((m) => (
            <label key={m.key} className="block">
              <div className="flex items-baseline justify-between">
                <span className="eyebrow">{m.label}</span>
                <span className="text-[11px] text-mute/70">{m.forWhat}</span>
              </div>
              <div className="relative mt-1.5">
                <input
                  name={m.key}
                  type="number"
                  step="0.5"
                  min={m.min}
                  max={m.max}
                  defaultValue={values[m.key] ?? ""}
                  className="field pr-10"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-mute">cm</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-mute">{m.how}</p>
            </label>
          ))}
        </div>
      </Section>

      <Section title="Bekannte Größen" hint="Was dir aktuell meistens passt – als Rückfall, falls Maße fehlen.">
        <div className="grid gap-5 sm:grid-cols-3">
          <label className="block">
            <span className="eyebrow">Oberteile</span>
            <input name="size_top" placeholder={hints.top} defaultValue={values.size_top} className="field mt-1.5" />
          </label>
          <label className="block">
            <span className="eyebrow">Hosen</span>
            <input name="size_pants" placeholder={hints.pants} defaultValue={values.size_pants} className="field mt-1.5" />
          </label>
          <label className="block">
            <span className="eyebrow">Schuhe (EU)</span>
            <input name="size_shoe" placeholder={hints.shoe} defaultValue={values.size_shoe} className="field mt-1.5" />
          </label>
        </div>
      </Section>

      <div className="flex items-center gap-4 border-t border-line pt-8">
        <button className="btn-gold" disabled={pending}>
          {pending ? "Speichere …" : first ? "Speichern & mit dem Swipen beginnen" : "Speichern"}
        </button>
        {state.error && <span className="text-sm text-bad">{state.error}</span>}
        {state.saved && <span className="text-sm text-ok">Gespeichert.</span>}
      </div>
    </form>
  );
}
