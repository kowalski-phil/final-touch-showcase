import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { ALL_MEASUREMENT_KEYS } from "@/lib/measurements";
import { personFromProfile } from "@/lib/person";
import { ProfileForm, type ProfileValues } from "./ProfileForm";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

export default async function EinrichtungPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("ft_profiles").select("*").eq("user_id", user.id).maybeSingle();
  // Neue Nutzer beginnen mit dem Fragebogen – erst danach kommen Maße und Größen.
  if (!data?.interview_done) redirect("/fragebogen");
  const first = !data?.onboarding_done;
  const person = personFromProfile(data);

  const values = {
    ...Object.fromEntries(ALL_MEASUREMENT_KEYS.map((k) => [k, data?.[k] ?? null])),
    size_top: data?.size_top ?? "",
    size_pants: data?.size_pants ?? "",
    size_shoe: data?.size_shoe ?? "",
    budget_monthly_eur: data?.budget_monthly_eur ?? 200,
    delivery_day: data?.delivery_day ?? 1,
    favorite_brands: (data?.favorite_brands as string[] | undefined)?.join(", ") ?? "",
    style_notes: data?.style_notes ?? "",
  } as ProfileValues;

  return (
    <div>
      <div className="eyebrow">{first ? "Fast geschafft · Maße & Größen" : "Einstellungen"}</div>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl">{first ? `Noch ein paar Angaben${person.name ? `, ${person.name}` : ""}` : "Profil & Maße"}</h1>
      <p className="mt-3 max-w-2xl text-mute">
        {first
          ? "Damit die Größen passen. Maße kannst du auch später ergänzen – leere Felder sind okay."
          : "Alles hier kannst du jederzeit ändern."}
      </p>
      {!first && (
        <p className="mt-3 text-sm">
          <Link href="/fragebogen" className="text-gold hover:underline">
            Stil-Fragebogen ansehen oder ändern →
          </Link>
        </p>
      )}
      <ProfileForm values={values} first={first} gender={person.gender} />
    </div>
  );
}
