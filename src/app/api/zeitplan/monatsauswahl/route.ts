import { NextResponse } from "next/server";
import { createSchedulerClient } from "@/lib/supabase/scheduler";
import { currentPeriod, generateDelivery, isStillRunning } from "@/lib/delivery";
import { aiSpendThisMonth, MONTHLY_AI_LIMIT_USD } from "@/lib/budget";

export const maxDuration = 300;

// Täglicher Zeitplan-Job (Vercel Schedules, 6 Uhr deutscher Zeit): Ist der Liefertag erreicht und gibt es
// für diesen Monat noch keine Auswahl, wird sie jetzt zusammengestellt – auch wenn niemand die App öffnet.
// Mehrfaches Auslösen ist harmlos: Es wird nur gestartet, wenn wirklich etwas fällig ist.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Nicht berechtigt" }, { status: 401 });
  }
  const supabase = createSchedulerClient();
  if (!supabase) return NextResponse.json({ error: "SUPABASE_SCHEDULER_TOKEN fehlt" }, { status: 500 });

  const now = new Date();
  const berlin = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Berlin" }));
  const period = currentPeriod(berlin);
  const day = berlin.getDate();

  const { data: profiles, error } = await supabase
    .from("ft_profiles")
    .select("user_id, delivery_day")
    .eq("onboarding_done", true)
    .not("taste_profile_text", "is", null);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const results: Record<string, unknown>[] = [];
  for (const p of profiles || []) {
    const userId = p.user_id as string;
    if (day < (p.delivery_day ?? 1)) {
      results.push({ userId, skipped: "Liefertag noch nicht erreicht" });
      continue;
    }
    // Schon eine fertige oder gerade laufende Auswahl in diesem Monat? Dann nichts tun.
    const { data: existing, error: exErr } = await supabase
      .from("ft_deliveries")
      .select("status, created_at")
      .eq("user_id", userId)
      .eq("kind", "monat")
      .eq("period", period);
    if (exErr) {
      results.push({ userId, error: exErr.message });
      continue;
    }
    if ((existing || []).some((d) => d.status === "ready" || isStillRunning(d))) {
      results.push({ userId, skipped: "Auswahl für diesen Monat existiert schon" });
      continue;
    }
    const spent = await aiSpendThisMonth(supabase, userId);
    if (spent >= MONTHLY_AI_LIMIT_USD) {
      results.push({ userId, skipped: `KI-Kostenlimit erreicht ($${spent.toFixed(2)})` });
      continue;
    }

    const { data: created, error: insErr } = await supabase
      .from("ft_deliveries")
      .insert({ user_id: userId, period, status: "generating", step: "Automatisch gestartet …" })
      .select("id")
      .single();
    if (insErr || !created) {
      results.push({ userId, error: insErr?.message || "Konnte nicht starten" });
      continue;
    }
    const r = await generateDelivery(supabase, userId, created.id);
    results.push({ userId, deliveryId: created.id, ...r });
  }

  const failed = results.some((r) => "error" in r && r.error);
  return NextResponse.json({ period, day, results }, { status: failed ? 500 : 200 });
}
