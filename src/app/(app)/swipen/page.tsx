import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { SwipeDeck } from "./SwipeDeck";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

export default async function SwipenPage() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("ft_profiles").select("onboarding_done").eq("user_id", user.id).maybeSingle();
  if (!profile?.onboarding_done) redirect("/einrichtung");
  return <SwipeDeck />;
}
