// KI-Kosten pro Person und Monat – nur für den Betreiber, nicht in der App sichtbar.
// Aufruf: npm run kosten            (laufender und letzter Monat)
//         npm run kosten -- 6       (die letzten 6 Monate)
// Nutzt den Zeitplan-Schlüssel (Rolle ft_scheduler), der alle ft_-Tabellen lesen darf.
import { createClient } from "@supabase/supabase-js";

const token = process.env.SUPABASE_SCHEDULER_TOKEN;
if (!token) {
  console.error("SUPABASE_SCHEDULER_TOKEN fehlt in .env.local.");
  process.exit(1);
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { headers: { Authorization: `Bearer ${token}` } },
});

const months = Math.max(1, Math.min(24, Number(process.argv[2]) || 2));
const start = new Date();
start.setUTCDate(1);
start.setUTCHours(0, 0, 0, 0);
start.setUTCMonth(start.getUTCMonth() - (months - 1));

const [{ data: profiles, error: pErr }, usage] = await Promise.all([db.from("ft_profiles").select("user_id, display_name"), loadUsage()]);
if (pErr) {
  console.error(pErr.message);
  process.exit(1);
}
const nameOf = new Map((profiles || []).map((p) => [p.user_id as string, (p.display_name as string) || "(ohne Namen)"]));

// Zweck → verständliche Gruppe
const group = (purpose: string) =>
  purpose.startsWith("swipe") ? "Swipen" : purpose.startsWith("anfrage") ? "Anfrage" : purpose.startsWith("lieferung") ? "Monatsauswahl" : purpose === "profil" ? "Stilprofil" : purpose;

type Row = { user_id: string; purpose: string; cost_usd: number; created_at: string };
async function loadUsage(): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("ft_ai_usage")
      .select("user_id, purpose, cost_usd, created_at")
      .gte("created_at", start.toISOString())
      .order("created_at")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data as Row[]) || []));
    if (!data || data.length < 1000) return out;
  }
}

const table = new Map<string, Map<string, Map<string, number>>>(); // Monat → Person → Gruppe → $
for (const r of usage) {
  const month = r.created_at.slice(0, 7);
  const person = nameOf.get(r.user_id) ?? r.user_id.slice(0, 8);
  const m = table.get(month) ?? new Map();
  const p = m.get(person) ?? new Map();
  p.set(group(r.purpose), (p.get(group(r.purpose)) ?? 0) + Number(r.cost_usd || 0));
  m.set(person, p);
  table.set(month, m);
}

const usd = (n: number) => `$${n.toFixed(2)}`;
let grand = 0;
for (const month of [...table.keys()].sort()) {
  const m = table.get(month)!;
  let monthTotal = 0;
  console.log(`\n${month}`);
  for (const [person, groups] of m) {
    const total = [...groups.values()].reduce((s, v) => s + v, 0);
    monthTotal += total;
    const parts = [...groups.entries()].sort((a, b) => b[1] - a[1]).map(([g, v]) => `${g} ${usd(v)}`).join(" · ");
    console.log(`  ${person.padEnd(14)} ${usd(total).padStart(8)}   (${parts})`);
  }
  console.log(`  ${"Summe".padEnd(14)} ${usd(monthTotal).padStart(8)}`);
  grand += monthTotal;
}
if (!table.size) console.log("Keine KI-Kosten im gewählten Zeitraum.");
else console.log(`\nGesamt seit ${start.toISOString().slice(0, 7)}: ${usd(grand)}`);
