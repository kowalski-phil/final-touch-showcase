import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { SWIPE_REASONS } from "@/lib/measurements";

const VERDICTS = ["dislike", "like", "love"] as const;

export async function POST(req: Request) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;

  const body = await req.json().catch(() => null);
  const itemId = typeof body?.itemId === "string" ? body.itemId : null;
  const verdict = VERDICTS.includes(body?.verdict) ? body.verdict : null;
  if (!itemId || !verdict) return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  const reasons = Array.isArray(body.reasons)
    ? body.reasons.filter((r: unknown) => typeof r === "string" && (SWIPE_REASONS as readonly string[]).includes(r))
    : [];
  const comment = typeof body.comment === "string" && body.comment.trim() ? body.comment.trim().slice(0, 500) : null;

  const { error } = await supabase
    .from("ft_swipes")
    .upsert({ user_id: user.id, item_id: itemId, verdict, reasons, comment }, { onConflict: "user_id,item_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { count } = await supabase.from("ft_swipes").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  return NextResponse.json({ ok: true, swipedCount: count ?? 0 });
}
