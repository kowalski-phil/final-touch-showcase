import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { refreshTasteProfile } from "@/lib/taste-profile";

export const maxDuration = 120;

// Erzeugt das lesbare Geschmacksprofil aus Swipes, Umfragen und Käufen.
export async function POST() {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const result = await refreshTasteProfile(auth.supabase, auth.user.id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, costUsd: result.costUsd });
}
