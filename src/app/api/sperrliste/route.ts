import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/measurements";

// Marke × Kategorie von Hand sperren.
export async function POST(req: Request) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const brand = typeof body?.brand === "string" ? body.brand.trim().slice(0, 60) : "";
  const category = CATEGORIES.some((c) => c.key === body?.category) ? (body.category as string) : null;
  if (brand.length < 2 || !category) return NextResponse.json({ error: "Bitte Marke und Kategorie angeben" }, { status: 400 });
  const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 300) : null;
  const { error } = await auth.supabase.from("ft_blocklist").insert({ user_id: auth.user.id, brand, category, reason });
  if (error?.code === "23505") return NextResponse.json({ error: "Steht schon auf der Sperrliste" }, { status: 409 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
