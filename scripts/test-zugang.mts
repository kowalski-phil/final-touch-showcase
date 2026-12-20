// Prüft die Zugänge zur Datenbank, ohne Schlüssel anzuzeigen:
// 1. „anon“ (nicht angemeldet) darf an keine ft_-Tabelle heran.
// 2. Der Zeitplan-Schlüssel (Rolle ft_scheduler) darf die ft_-Tabellen lesen.
// Aufruf: npm run test:zugang
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const token = process.env.SUPABASE_SCHEDULER_TOKEN;
const TABLES = ["ft_profiles", "ft_items", "ft_swipes", "ft_ai_usage", "ft_deliveries", "ft_delivery_items", "ft_purchases", "ft_blocklist"];
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

let ok = true;
const anon = createClient(url, anonKey, opts);
console.log("1) anon (nicht angemeldet):");
for (const t of TABLES) {
  const { data, error } = await anon.from(t).select("*").limit(1);
  const blocked = !!error && (error.code === "42501" || /permission denied/i.test(error.message));
  if (!blocked) ok = false;
  console.log(`   ${blocked ? "✓ gesperrt" : "✗ NICHT gesperrt"}  ${t}${error && !blocked ? ` (${error.code} ${error.message})` : ""}${!error ? ` (${data?.length ?? 0} Zeilen sichtbar)` : ""}`);
}

console.log("\n2) Zeitplan-Rolle ft_scheduler:");
if (!token) {
  console.log("   – SUPABASE_SCHEDULER_TOKEN fehlt in .env.local (erst scripts/mint-scheduler-token.mjs ausführen)");
  ok = false;
} else {
  const sched = createClient(url, anonKey, { ...opts, global: { headers: { Authorization: `Bearer ${token}` } } });
  for (const t of TABLES) {
    const { count, error } = await sched.from(t).select("*", { count: "exact", head: true });
    if (error) ok = false;
    console.log(`   ${error ? "✗" : "✓"} ${t}${error ? ` (${error.code} ${error.message})` : ` – ${count} Zeilen lesbar`}`);
  }
  const { error: delErr } = await sched.from("ft_ai_usage").delete().eq("purpose", "__test_gibt_es_nicht__");
  const delBlocked = !!delErr;
  if (!delBlocked) ok = false;
  console.log(`   ${delBlocked ? "✓ Löschen verboten" : "✗ Löschen erlaubt"}`);
}

console.log(ok ? "\nAlles in Ordnung." : "\nEs gibt Probleme (siehe ✗).");
process.exit(ok ? 0 : 1);
