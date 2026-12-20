import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";

// Teil als gekauft markieren. Die Wasch-Nachfrage wird automatisch auf ca. 3–4 Wochen später gelegt.
export async function POST(req: Request) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;

  const body = await req.json().catch(() => null);
  const itemId = typeof body?.itemId === "string" ? body.itemId : null;
  if (!itemId) return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  const deliveryId = typeof body.deliveryId === "string" ? body.deliveryId : null;
  const size = typeof body.size === "string" && body.size.trim() ? body.size.trim().slice(0, 20) : null;
  const price = Number(body.pricePaid);
  const pricePaid = Number.isFinite(price) && price > 0 && price < 10000 ? Math.round(price * 100) / 100 : null;

  const { data, error } = await supabase
    .from("ft_purchases")
    .upsert({ user_id: user.id, item_id: itemId, delivery_id: deliveryId, size, price_paid: pricePaid }, { onConflict: "user_id,item_id" })
    .select("id, purchased_on, wash_due_on")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
