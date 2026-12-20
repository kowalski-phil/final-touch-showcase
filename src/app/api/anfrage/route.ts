import { NextResponse, after } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { currentPeriod, generateDelivery } from "@/lib/delivery";
import { aiSpendThisMonth, LIMIT_MESSAGE, MONTHLY_AI_LIMIT_USD } from "@/lib/budget";
import { CATEGORIES } from "@/lib/measurements";

export const maxDuration = 300;

const GENERIC: Record<string, string> = {
  oberteil: "Ein neues Oberteil, das zu mir passt",
  hose: "Eine neue Hose, die zu mir passt",
  jacke: "Eine neue Jacke, die zu mir passt",
  schuhe: "Neue Schuhe, die zu mir passen",
  accessoire: "Ein Accessoire, das mein Outfit aufwertet",
};

// Spontananfrage starten. Antwortet sofort mit der ID; die Suche (ca. 2–3 Minuten) läuft danach weiter.
export async function POST(req: Request) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;

  const body = await req.json().catch(() => null);
  const kategorie = CATEGORIES.some((c) => c.key === body?.kategorie) ? (body.kategorie as string) : null;
  const typed = typeof body?.query === "string" ? body.query.trim().slice(0, 300) : "";
  const query = typed || (kategorie ? GENERIC[kategorie] : "");
  if (query.length < 3) return NextResponse.json({ error: "Was suchst du? Schreib ein paar Worte oder wähle eine Kategorie." }, { status: 400 });
  const price = Number(body?.maxPreis);
  const maxPreis = Number.isFinite(price) && price >= 5 && price <= 2000 ? Math.round(price) : null;

  const spent = await aiSpendThisMonth(supabase, user.id);
  if (spent >= MONTHLY_AI_LIMIT_USD) {
    return NextResponse.json({ error: LIMIT_MESSAGE }, { status: 429 });
  }

  const { data: created, error } = await supabase
    .from("ft_deliveries")
    .insert({ user_id: user.id, kind: "anfrage", period: currentPeriod(), status: "generating", step: "Wird gestartet …", query, request: { kategorie, max_preis: maxPreis } })
    .select("id")
    .single();
  if (error || !created) return NextResponse.json({ error: error?.message || "Konnte nicht starten" }, { status: 500 });

  after(() => generateDelivery(supabase, user.id, created.id, { query, kategorie, maxPreis }));
  return NextResponse.json({ id: created.id, status: "generating" });
}
