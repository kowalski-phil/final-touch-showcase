import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORIES } from "./measurements";
import { RATINGS } from "./blocklist";
import type { Feedback } from "./feedback-text";

type It = { category: string; name: string; brand: string | null };
const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? x[0] ?? null : x ?? null);
const label = (it: It | null) => {
  if (!it) return null;
  const cat = CATEGORIES.find((c) => c.key === it.category)?.label ?? it.category;
  return `${`${it.brand ?? ""} ${it.name}`.trim()} (${cat})`;
};

// Fehlt eine Spalte (SQL noch nicht ausgeführt), bleibt der jeweilige Teil einfach leer.
export async function loadFeedback(supabase: SupabaseClient, userId: string): Promise<Feedback> {
  const [{ data: votes }, { data: texts }, { data: purchases }] = await Promise.all([
    supabase.from("ft_delivery_items").select("vote, ft_items(category, name, brand)").eq("user_id", userId).not("vote", "is", null).limit(80),
    supabase.from("ft_deliveries").select("feedback_text, kind, query").eq("user_id", userId).not("feedback_text", "is", null).order("feedback_at", { ascending: false }).limit(6),
    supabase.from("ft_purchases").select("rating, issues, comment, ft_items(category, name, brand)").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
  ]);

  const fb: Feedback = { mehr: [], weniger: [], texte: [], gekauft: [] };
  for (const v of votes || []) {
    const l = label(one(v.ft_items as It | It[] | null));
    if (!l) continue;
    (v.vote === "mehr" ? fb.mehr : fb.weniger).push(l);
  }
  for (const t of texts || []) {
    const where = t.kind === "anfrage" ? `zur Anfrage „${t.query}“` : "zur Monatsauswahl";
    fb.texte.push(`${where}: „${t.feedback_text}“`);
  }
  for (const p of purchases || []) {
    const l = label(one(p.ft_items as It | It[] | null));
    if (!l) continue;
    const r = RATINGS.find((x) => x.key === p.rating);
    const issues = Array.isArray(p.issues) && p.issues.length ? `, Probleme: ${p.issues.join(", ")}` : "";
    const comment = p.comment ? `, Kommentar: „${p.comment}“` : "";
    fb.gekauft.push(r ? `${l} – nach dem Waschen: ${r.label}${issues}${comment}` : `${l} – noch nicht bewertet`);
  }
  return fb;
}
