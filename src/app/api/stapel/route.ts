import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";

// Nächste noch nicht geswipte Karten (nur mit Bild).
export async function GET() {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;

  const { data: swiped } = await supabase.from("ft_swipes").select("item_id").eq("user_id", user.id);
  const swipedIds = (swiped || []).map((s) => s.item_id as string);

  const base = supabase
    .from("ft_items")
    .select("id, category, name, brand, shop, url, image_url, price_eur, material, why, style_tag")
    .eq("user_id", user.id)
    .eq("source", "swipe")
    .not("image_url", "is", null);
  const filtered = swipedIds.length ? base.not("id", "in", `(${swipedIds.join(",")})`) : base;
  const { data: items, error } = await filtered.order("created_at", { ascending: true }).limit(30);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ items: shuffleByCategory(items || []), swipedCount: swipedIds.length });
}

// Karten so mischen, dass nicht fünf Hosen hintereinander kommen.
function shuffleByCategory<T extends { category: string }>(items: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const it of items) groups.set(it.category, [...(groups.get(it.category) || []), it]);
  const out: T[] = [];
  while (groups.size) {
    for (const [k, list] of groups) {
      out.push(list.shift()!);
      if (!list.length) groups.delete(k);
    }
  }
  return out;
}
