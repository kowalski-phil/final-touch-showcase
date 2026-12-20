import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Kostenbremse: KI-Ausgaben im laufenden Monat (US-Dollar).
export const MONTHLY_AI_LIMIT_USD = Number(process.env.AI_MONTHLY_LIMIT_USD || 15);

// Was Nutzer sehen, wenn das Limit erreicht ist – bewusst ohne Beträge (Kosten werden in der App nicht gezeigt).
export const LIMIT_MESSAGE = "Für diesen Monat sind keine neuen Vorschläge mehr möglich – ab dem 1. geht es weiter.";

export async function aiSpendThisMonth(supabase: SupabaseClient, userId: string) {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const { data } = await supabase
    .from("ft_ai_usage")
    .select("cost_usd")
    .eq("user_id", userId)
    .gte("created_at", start.toISOString());
  return (data || []).reduce((s, r) => s + Number(r.cost_usd || 0), 0);
}

export async function logAiUsage(
  supabase: SupabaseClient,
  userId: string,
  purpose: string,
  model: string,
  costUsd: number,
  detail?: Record<string, unknown>,
) {
  await supabase.from("ft_ai_usage").insert({ user_id: userId, purpose, model, cost_usd: costUsd, detail: detail ?? null });
}
