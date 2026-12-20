import "server-only";
import { createClient } from "@supabase/supabase-js";

// Datenbank-Zugang für den Zeitplan-Job (ohne Login): Rolle ft_scheduler, darf nur die ft_-Tabellen
// lesen, ergänzen und ändern. Der Schlüssel liegt nur auf dem Server (SUPABASE_SCHEDULER_TOKEN).
export function createSchedulerClient() {
  const token = process.env.SUPABASE_SCHEDULER_TOKEN;
  if (!token) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}
