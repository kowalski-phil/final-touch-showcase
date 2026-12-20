"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { STYLE_OPTIONS, type Gender, type StyleProfile } from "@/lib/person";
import { AGE_GROUPS } from "@/lib/interview";

export type InterviewAnswers = {
  name: string;
  gender: Gender | null;
  ageGroup: string | null;
  wirkung: string[];
  stile: string[];
  raus: string[];
  anlaesse: string[];
  farben: string[];
  farbenNein: string[];
  marken: string[];
  budget: number;
  deliveryDay: number;
  notiz: string;
};

const clean = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, maxItems = 20, max = 80) =>
  Array.isArray(v) ? [...new Set(v.map((x) => clean(x, max)).filter(Boolean))].slice(0, maxItems) : [];

export async function saveInterview(a: InterviewAnswers): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();
  if (a.gender !== "damen" && a.gender !== "herren") return { error: "Bitte wähle Damen- oder Herrenmode." };

  const validStyles = new Set(STYLE_OPTIONS[a.gender].map((o) => o.tag));
  const style: StyleProfile = {
    wirkung: list(a.wirkung),
    stile: list(a.stile).filter((s) => validStyles.has(s)),
    raus: list(a.raus),
    anlaesse: list(a.anlaesse),
    farben: list(a.farben),
    farbenNein: list(a.farbenNein),
    notiz: clean(a.notiz, 1000) || undefined,
  };
  const budget = Number(a.budget);
  const day = Number(a.deliveryDay);

  const { data: existing } = await supabase.from("ft_profiles").select("onboarding_done, style_notes").eq("user_id", user.id).maybeSingle();
  const row: Record<string, unknown> = {
    user_id: user.id,
    display_name: clean(a.name, 40) || null,
    gender: a.gender,
    age_group: (AGE_GROUPS as readonly string[]).includes(a.ageGroup ?? "") ? a.ageGroup : null,
    style_profile: style,
    favorite_brands: list(a.marken, 30, 60),
    budget_monthly_eur: Number.isFinite(budget) && budget >= 0 && budget <= 5000 ? Math.round(budget) : 200,
    delivery_day: Number.isFinite(day) && day >= 1 && day <= 28 ? Math.round(day) : 1,
    interview_done: true,
  };
  // „Wohin soll die Reise gehen?“ in den Einstellungen mit den eigenen Worten vorbelegen
  if (!existing?.style_notes && style.notiz) row.style_notes = style.notiz;

  const { error } = await supabase.from("ft_profiles").upsert(row);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  redirect(existing?.onboarding_done ? "/profil" : "/einrichtung");
}
