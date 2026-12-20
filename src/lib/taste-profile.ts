import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { callAi, parseJson } from "./openrouter";
import { tasteProfilePrompt, type SwipeForProfile } from "./prompts";
import { aiSpendThisMonth, LIMIT_MESSAGE, logAiUsage, MONTHLY_AI_LIMIT_USD } from "./budget";
import { loadFeedback } from "./feedback";
import { personFromProfile } from "./person";

type ItemJoin = { category: string; name: string; brand: string | null; material: string | null; price_eur: number | null; style_tag: string | null };
type Result = { ok: true; costUsd: number } | { ok: false; error: string; status: number };

// Erzeugt das lesbare Geschmacksprofil aus allen Swipes plus Umfragen und Käufen.
export async function refreshTasteProfile(supabase: SupabaseClient, userId: string, reason = "profil"): Promise<Result> {
  if ((await aiSpendThisMonth(supabase, userId)) >= MONTHLY_AI_LIMIT_USD) return { ok: false, error: LIMIT_MESSAGE, status: 429 };

  const [{ data: profile }, { data: swipes, error }, feedback] = await Promise.all([
    supabase.from("ft_profiles").select("favorite_brands, style_notes, gender, age_group, display_name, style_profile").eq("user_id", userId).maybeSingle(),
    supabase
      .from("ft_swipes")
      .select("verdict, reasons, comment, ft_items(category, name, brand, material, price_eur, style_tag)")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    loadFeedback(supabase, userId),
  ]);
  if (error) return { ok: false, error: error.message, status: 500 };
  if (!swipes || swipes.length < 10) return { ok: false, error: "Für ein Profil braucht es mindestens 10 Swipes.", status: 400 };

  const list: SwipeForProfile[] = swipes.map((s) => {
    const it = (Array.isArray(s.ft_items) ? s.ft_items[0] : s.ft_items) as ItemJoin;
    return {
      verdict: s.verdict as SwipeForProfile["verdict"],
      reasons: (s.reasons as string[]) || [],
      comment: (s.comment as string) || null,
      category: it?.category ?? "?",
      name: it?.name ?? "?",
      brand: it?.brand ?? null,
      material: it?.material ?? null,
      price_eur: it?.price_eur ?? null,
      style_tag: it?.style_tag ?? null,
    };
  });

  const ai = await callAi(
    tasteProfilePrompt(
      list,
      { person: personFromProfile(profile), favorite_brands: (profile?.favorite_brands as string[]) || [], style_notes: (profile?.style_notes as string) || null, taste_profile_text: null },
      feedback,
    ),
    { timeoutMs: 100_000 },
  );
  await logAiUsage(supabase, userId, "profil", ai.model, ai.costUsd, { swipes: list.length, anlass: reason, error: ai.error ?? null });
  if (ai.error) return { ok: false, error: ai.error, status: 502 };

  const json = parseJson<Record<string, unknown>>(ai.text);
  if (!json || typeof json.zusammenfassung !== "string") return { ok: false, error: "Profil konnte nicht gelesen werden.", status: 502 };

  const { error: upErr } = await supabase.from("ft_profiles").upsert({
    user_id: userId,
    taste_profile_text: json.zusammenfassung,
    taste_profile_json: json,
    taste_profile_updated_at: new Date().toISOString(),
    taste_profile_swipe_count: list.length,
  });
  if (upErr) return { ok: false, error: upErr.message, status: 500 };
  return { ok: true, costUsd: ai.costUsd };
}
