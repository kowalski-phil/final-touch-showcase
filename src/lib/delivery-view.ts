import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardItem, CardText } from "@/components/ItemCard";

export type DeliveryView = {
  id: string;
  period: string;
  created_at: string;
  query: string | null;
  intro: string | null;
  outfits: { titel: string; beschreibung: string }[] | null;
  total_eur: number | null;
  budget_eur: number | null;
  feedback_text: string | null;
  feedback_at: string | null;
  parts: { item: CardItem; text: CardText; outfitIndex: number | null; vote: "mehr" | "weniger" | null; purchase: { id: string; purchased_on: string } | null }[];
};

type Row = { position: number; outfit_index: number | null; vote: "mehr" | "weniger" | null; why: string | null; pairs_with: string | null; size_tip: string | null; ft_items: CardItem | CardItem[] | null };

// Lädt eine Lieferung bzw. Anfrage mit ihren Teilen und dem Kaufstatus jedes Teils.
export async function loadDeliveryView(supabase: SupabaseClient, id: string): Promise<DeliveryView | null> {
  const [{ data: d }, { data: rows }] = await Promise.all([
    supabase.from("ft_deliveries").select("id, period, created_at, query, intro, outfits, total_eur, budget_eur, feedback_text, feedback_at").eq("id", id).maybeSingle(),
    supabase
      .from("ft_delivery_items")
      .select("position, outfit_index, vote, why, pairs_with, size_tip, ft_items(id, category, name, brand, shop, url, image_url, price_eur, material)")
      .eq("delivery_id", id)
      .order("position"),
  ]);
  if (!d) return null;
  const list = ((rows as Row[]) || [])
    .map((r) => ({ r, item: Array.isArray(r.ft_items) ? r.ft_items[0] : r.ft_items }))
    .filter((x): x is { r: Row; item: CardItem } => !!x.item);
  const ids = list.map((x) => x.item.id);
  const { data: purchases } = ids.length ? await supabase.from("ft_purchases").select("id, item_id, purchased_on").in("item_id", ids) : { data: [] };
  const purchaseOf = new Map(((purchases as { id: string; item_id: string; purchased_on: string }[]) || []).map((p) => [p.item_id, { id: p.id, purchased_on: p.purchased_on }]));
  return {
    ...(d as Omit<DeliveryView, "parts">),
    parts: list.map(({ r, item }) => ({
      item,
      text: { why: r.why, pairs_with: r.pairs_with, size_tip: r.size_tip },
      outfitIndex: r.outfit_index,
      vote: r.vote ?? null,
      purchase: purchaseOf.get(item.id) ?? null,
    })),
  };
}
