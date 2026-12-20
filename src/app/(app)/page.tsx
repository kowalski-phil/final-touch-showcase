import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { INITIAL_SWIPE_TARGET } from "@/lib/measurements";
import { currentPeriod } from "@/lib/delivery";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

export default async function Home() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase
    .from("ft_profiles")
    .select("onboarding_done, budget_monthly_eur, delivery_day, taste_profile_text, taste_profile_updated_at, taste_profile_swipe_count")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile?.onboarding_done) redirect("/einrichtung");

  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const [{ count: swipeCount }, { data: lastDelivery, error: deliveryError }, { count: washDue }, { data: surveyOpen }] = await Promise.all([
    supabase.from("ft_swipes").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("ft_deliveries").select("period, total_eur, created_at").eq("user_id", user.id).eq("kind", "monat").eq("status", "ready").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("ft_purchases").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("feedback_at", null).lte("wash_due_on", today),
    // Eigene Abfrage, damit ein Fehler hier (z. B. Spalte fehlt) die übrige Übersicht nicht stört
    supabase.from("ft_deliveries").select("id, feedback_at").eq("user_id", user.id).eq("kind", "monat").eq("status", "ready").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const surveyDue = !!surveyOpen && !surveyOpen.feedback_at;
  const hasCurrent = lastDelivery?.period === currentPeriod();
  const deliveryDay = profile.delivery_day ?? 1;
  const due = !deliveryError && !hasCurrent && new Date().getDate() >= deliveryDay && !!profile.taste_profile_text;
  const swiped = swipeCount ?? 0;
  const progress = Math.min(100, Math.round((swiped / INITIAL_SWIPE_TARGET) * 100));
  const initialDone = swiped >= INITIAL_SWIPE_TARGET;

  return (
    <div className="space-y-12">
      <section>
        <div className="eyebrow">Willkommen zurück</div>
        <h1 className="mt-2 font-serif text-5xl">Dein Stil, verfeinert.</h1>
      </section>

      {(washDue ?? 0) > 0 && (
        <Link href="/gekauft" className="flex items-center justify-between gap-6 rounded-xl border border-gold/50 bg-gold-soft p-5 transition hover:border-gold">
          <div>
            <div className="eyebrow">Wasch-Feedback</div>
            <div className="mt-1 font-serif text-2xl">
              {washDue === 1 ? "1 Teil wartet auf dein Urteil" : `${washDue} Teile warten auf dein Urteil`}
            </div>
            <div className="text-sm text-mute">Wie sehen deine Käufe nach ein paar Wäschen aus? Dauert 10 Sekunden pro Teil.</div>
          </div>
          <span className="text-gold">Bewerten →</span>
        </Link>
      )}

      {surveyDue && (
        <Link href={`/auswahl?id=${surveyOpen!.id}`} className="flex items-center justify-between gap-6 rounded-xl border border-line bg-panel p-5 transition hover:border-gold">
          <div>
            <div className="eyebrow">Umfrage</div>
            <div className="mt-1 font-serif text-2xl">Wie fandest du deine letzte Auswahl?</div>
            <div className="text-sm text-mute">Pro Teil „mehr“ oder „weniger davon“ und zwei, drei Sätze – das macht die nächste Auswahl treffsicherer.</div>
          </div>
          <span className="text-gold">Zur Umfrage →</span>
        </Link>
      )}

      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-line bg-panel p-6 md:col-span-2">
          <div className="eyebrow">{initialDone ? "Laufendes Swipen" : "Schritt 1 · Geschmack kennenlernen"}</div>
          <h2 className="mt-2 font-serif text-3xl">{initialDone ? "Profil weiter schärfen" : "Erstes Swipen"}</h2>
          <p className="mt-2 max-w-xl text-sm text-mute">
            {initialDone
              ? "Eine kurze Runde sind 10 Teile, passend zu deinem Stil und zu deinem Feedback. Danach frische ich dein Stilprofil auf."
              : `Wische durch etwa ${INITIAL_SWIPE_TARGET} Teile – bewusst auch außerhalb deiner Komfortzone. So finden wir heraus, was dir steht und wo deine Grenzen liegen.`}
          </p>
          {initialDone ? (
            <div className="mt-6 text-xs text-mute">{swiped} Swipes bisher</div>
          ) : (
            <>
              <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-panel-2">
                <div className="h-full bg-gold transition-all" style={{ width: `${progress}%` }} />
              </div>
              <div className="mt-2 text-xs text-mute">
                {swiped} von {INITIAL_SWIPE_TARGET} Swipes
              </div>
            </>
          )}
          <Link href="/swipen" className="btn-gold mt-6">
            {initialDone ? "Kurze Runde swipen" : swiped ? "Weiter swipen" : "Los geht’s"}
          </Link>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-panel p-6">
            <div className="eyebrow">Budget</div>
            <div className="mt-2 font-serif text-3xl">{Number(profile.budget_monthly_eur).toLocaleString("de-DE")} €</div>
            <div className="text-xs text-mute">pro Monat (weiche Grenze)</div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-panel p-6">
        <div className="eyebrow">Mein Stil</div>
        {profile.taste_profile_text ? (
          <>
            <p className="mt-3 max-w-3xl font-serif text-xl leading-relaxed">{profile.taste_profile_text}</p>
            <Link href="/profil" className="mt-4 inline-block text-sm text-gold hover:underline">
              Ganzes Profil ansehen →
            </Link>
          </>
        ) : (
          <p className="mt-3 text-sm text-mute">Sobald du ein paar Teile geswipt hast, beschreibt die App hier deinen Stil in Worten.</p>
        )}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className={`rounded-xl border p-6 ${due ? "border-gold/50 bg-gold-soft" : "border-line bg-panel"}`}>
          <div className="eyebrow">Monatliche Auswahl</div>
          <div className="mt-2 font-serif text-2xl">
            {hasCurrent ? "Deine Auswahl ist da" : due ? "Deine Auswahl ist fällig" : profile.taste_profile_text ? `Nächste Auswahl am ${deliveryDay}.` : "Erst ein paar Teile swipen"}
          </div>
          <p className="mt-1 text-sm text-mute">
            {hasCurrent
              ? `Outfits mit „passt zu …“, Begründung und Größentipp${lastDelivery?.total_eur ? ` · Gesamtwert ${Number(lastDelivery.total_eur).toLocaleString("de-DE")} €` : ""}.`
              : due
                ? "Etwa 10 Teile als Outfits – wird beim Öffnen zusammengestellt (ca. 1–2 Minuten)."
                : "Etwa 10 Teile als Outfits, jeden Monat an deinem Liefertag."}
          </p>
          {(hasCurrent || due || lastDelivery) && (
            <Link href="/auswahl" className="btn-gold mt-4">
              {hasCurrent ? "Ansehen" : due ? "Jetzt zusammenstellen" : "Letzte Auswahl"}
            </Link>
          )}
        </div>
        <Link href="/anfrage" className="block rounded-xl border border-line bg-panel p-6 transition hover:border-gold/60">
          <div className="eyebrow">Spontananfrage</div>
          <div className="mt-2 font-serif text-2xl">Gerade etwas Bestimmtes gesucht?</div>
          <p className="mt-1 text-sm text-mute">„Neuer Pulli, eher dunkel, max. 80 €“ – in deinen Worten, Vorschläge in 2–3 Minuten.</p>
          <span className="mt-4 inline-block text-sm text-gold">Anfrage stellen →</span>
        </Link>
      </section>
    </div>
  );
}
