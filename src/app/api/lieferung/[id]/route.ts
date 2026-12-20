import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";

// Fortschritt einer Monatsauswahl (für die Anzeige während der Erstellung).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { id } = await params;
  const { data, error } = await auth.supabase.from("ft_deliveries").select("id, status, step, error").eq("id", id).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json(data);
}
