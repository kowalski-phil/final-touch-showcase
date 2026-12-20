import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { RATINGS, WASH_ISSUES } from "@/lib/blocklist";

type Ctx = { params: Promise<{ id: string }> };

// Wasch-Feedback speichern; bei „Enttäuscht“ optional Marke × Kategorie sperren.
export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;
  const { id } = await params;

  const body = await req.json().catch(() => null);
  const rating = RATINGS.some((r) => r.key === body?.rating) ? (body.rating as string) : null;
  if (!rating) return NextResponse.json({ error: "Bitte eine Bewertung wählen" }, { status: 400 });
  const issues = Array.isArray(body.issues) ? body.issues.filter((x: unknown) => typeof x === "string" && (WASH_ISSUES as readonly string[]).includes(x)) : [];
  const comment = typeof body.comment === "string" && body.comment.trim() ? body.comment.trim().slice(0, 500) : null;

  const { data: purchase, error } = await supabase
    .from("ft_purchases")
    .update({ rating, issues, comment, feedback_at: new Date().toISOString() })
    .eq("id", id)
    .select("id, ft_items(brand, category)")
    .single();
  if (error || !purchase) return NextResponse.json({ error: error?.message || "Nicht gefunden" }, { status: 404 });

  let blocked: { brand: string; category: string } | null = null;
  if (body.block === true && rating === "schlecht") {
    const it = (Array.isArray(purchase.ft_items) ? purchase.ft_items[0] : purchase.ft_items) as { brand: string | null; category: string } | null;
    if (it?.brand) {
      const reason = [issues.join(", "), comment].filter(Boolean).join(" – ") || "Schlechte Qualität nach dem Waschen";
      const { error: bErr } = await supabase.from("ft_blocklist").insert({ user_id: user.id, brand: it.brand, category: it.category, reason, purchase_id: id });
      // 23505 = schon gesperrt → kein Fehler
      if (bErr && bErr.code !== "23505") return NextResponse.json({ error: bErr.message }, { status: 500 });
      blocked = { brand: it.brand, category: it.category };
    }
  }
  return NextResponse.json({ ok: true, blocked });
}

// „Gekauft“ zurücknehmen (z. B. versehentlich geklickt oder zurückgeschickt).
export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { id } = await params;
  const { error } = await auth.supabase.from("ft_purchases").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
