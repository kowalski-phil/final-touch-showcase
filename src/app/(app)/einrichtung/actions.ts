"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { MEASUREMENTS_BY_GENDER } from "@/lib/measurements";
import { personFromProfile } from "@/lib/person";

export type SaveState = { error?: string; saved?: boolean };

const num = (v: FormDataEntryValue | null) => {
  if (v === null || String(v).trim() === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const text = (v: FormDataEntryValue | null, max = 300) => {
  const s = String(v ?? "").trim();
  return s ? s.slice(0, max) : null;
};

export async function saveProfile(_prev: SaveState, form: FormData): Promise<SaveState> {
  const { supabase, user } = await requireUser();

  const { data: existing } = await supabase.from("ft_profiles").select("onboarding_done, gender").eq("user_id", user.id).maybeSingle();
  const gender = personFromProfile(existing).gender;

  const row: Record<string, unknown> = { user_id: user.id, onboarding_done: true };
  for (const m of MEASUREMENTS_BY_GENDER[gender]) {
    const v = num(form.get(m.key));
    if (Number.isNaN(v) || (v !== null && (v < m.min || v > m.max))) {
      return { error: `${m.label}: bitte einen Wert zwischen ${m.min} und ${m.max} cm eingeben.` };
    }
    row[m.key] = v;
  }

  const budget = num(form.get("budget_monthly_eur"));
  if (budget === null || Number.isNaN(budget) || budget < 0 || budget > 5000) return { error: "Budget: bitte einen Betrag zwischen 0 und 5000 € eingeben." };
  row.budget_monthly_eur = budget;

  const day = num(form.get("delivery_day"));
  row.delivery_day = day && day >= 1 && day <= 28 ? Math.round(day) : 1;

  row.size_top = text(form.get("size_top"), 20);
  row.size_pants = text(form.get("size_pants"), 20);
  row.size_shoe = text(form.get("size_shoe"), 20);
  row.style_notes = text(form.get("style_notes"), 1000);
  row.favorite_brands = String(form.get("favorite_brands") ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);

  const { error } = await supabase.from("ft_profiles").upsert(row);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  if (!existing?.onboarding_done) redirect("/swipen");
  return { saved: true };
}
