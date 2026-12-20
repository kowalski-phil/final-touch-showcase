import { NextResponse, after } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { currentPeriod, generateDelivery } from "@/lib/delivery";
import { aiSpendThisMonth, LIMIT_MESSAGE, MONTHLY_AI_LIMIT_USD } from "@/lib/budget";

export const maxDuration = 300;

// Startet eine neue Monatsauswahl. Antwortet sofort mit der ID; die Zusammenstellung (ca. 1–2 Minuten) läuft danach weiter.
export async function POST() {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;

  const spent = await aiSpendThisMonth(supabase, user.id);
  if (spent >= MONTHLY_AI_LIMIT_USD) {
    return NextResponse.json({ error: LIMIT_MESSAGE }, { status: 429 });
  }

  // Läuft schon eine? Dann nicht doppelt starten.
  const tenMinAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: running } = await supabase
    .from("ft_deliveries")
    .select("id")
    .eq("user_id", user.id)
    .eq("kind", "monat")
    .eq("status", "generating")
    .gte("created_at", tenMinAgo)
    .limit(1)
    .maybeSingle();
  if (running) return NextResponse.json({ id: running.id, status: "generating" });

  const { data: created, error } = await supabase
    .from("ft_deliveries")
    .insert({ user_id: user.id, period: currentPeriod(), status: "generating", step: "Wird gestartet …" })
    .select("id")
    .single();
  if (error || !created) return NextResponse.json({ error: error?.message || "Konnte nicht starten" }, { status: 500 });

  after(() => generateDelivery(supabase, user.id, created.id));
  return NextResponse.json({ id: created.id, status: "generating" });
}
