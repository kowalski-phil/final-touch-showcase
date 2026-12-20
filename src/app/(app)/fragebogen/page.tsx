import { requireUser } from "@/lib/supabase/server";
import { personFromProfile } from "@/lib/person";
import { Interview } from "./Interview";
import type { InterviewAnswers } from "./actions";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

export default async function FragebogenPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("ft_profiles").select("*").eq("user_id", user.id).maybeSingle();
  const done = !!data?.interview_done;
  const p = personFromProfile(data);

  const initial: InterviewAnswers = {
    name: p.name ?? "",
    gender: data?.gender === "damen" || data?.gender === "herren" ? data.gender : null,
    ageGroup: p.ageGroup,
    wirkung: p.style.wirkung,
    stile: p.style.stile,
    raus: p.style.raus,
    anlaesse: p.style.anlaesse,
    farben: p.style.farben,
    farbenNein: p.style.farbenNein,
    marken: (data?.favorite_brands as string[] | undefined) ?? [],
    budget: Number(data?.budget_monthly_eur ?? 200),
    deliveryDay: Number(data?.delivery_day ?? 1),
    notiz: p.style.notiz ?? "",
  };

  return <Interview initial={initial} editing={done} />;
}
