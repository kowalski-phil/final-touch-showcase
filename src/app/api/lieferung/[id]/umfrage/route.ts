import { NextResponse, after } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { refreshTasteProfile } from "@/lib/taste-profile";

export const maxDuration = 120;

type Ctx = { params: Promise<{ id: string }> };
type Vote = "mehr" | "weniger" | null;

// Umfrage zu einer Auswahl speichern: pro Teil „mehr / weniger davon“ plus kurzer Freitext.
export async function PUT(req: Request, { params }: Ctx) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;
  const { id } = await params;

  const body = await req.json().catch(() => null);
  const rawVotes = body?.votes && typeof body.votes === "object" ? (body.votes as Record<string, unknown>) : {};
  const votes = Object.entries(rawVotes)
    .map(([itemId, v]) => ({ itemId, vote: (v === "mehr" || v === "weniger" ? v : null) as Vote }))
    .slice(0, 30);
  const text = typeof body?.text === "string" && body.text.trim() ? body.text.trim().slice(0, 1000) : null;
  if (!text && !votes.some((v) => v.vote)) return NextResponse.json({ error: "Bitte mindestens ein Teil bewerten oder ein paar Sätze schreiben." }, { status: 400 });

  const { data: delivery, error } = await supabase
    .from("ft_deliveries")
    .update({ feedback_text: text, feedback_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "ready")
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!delivery) return NextResponse.json({ error: "Auswahl nicht gefunden" }, { status: 404 });

  const results = await Promise.all(
    votes.map((v) => supabase.from("ft_delivery_items").update({ vote: v.vote }).eq("delivery_id", id).eq("item_id", v.itemId).eq("user_id", user.id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return NextResponse.json({ error: failed.error.message }, { status: 500 });

  // Stilprofil im Hintergrund auffrischen, damit die Rückmeldung auch im Swipen und unter „Mein Stil“ ankommt.
  after(() => refreshTasteProfile(supabase, user.id, "umfrage"));
  return NextResponse.json({ ok: true });
}
