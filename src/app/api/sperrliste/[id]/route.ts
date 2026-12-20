import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";

// Eintrag von der Sperrliste nehmen.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { id } = await params;
  const { error } = await auth.supabase.from("ft_blocklist").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
