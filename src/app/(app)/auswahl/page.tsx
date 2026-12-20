import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { currentPeriod, isStillRunning } from "@/lib/delivery";
import { DeliveryRunner } from "./DeliveryRunner";
import { ItemCard, eur } from "@/components/ItemCard";
import { loadDeliveryView } from "@/lib/delivery-view";
import { DeliverySurvey } from "@/components/DeliverySurvey";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

const monthLabel = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" });
};

export default async function AuswahlPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { supabase, user } = await requireUser();
  const { id } = await searchParams;

  const [{ data: profile }, { data: deliveries, error: listError }] = await Promise.all([
    supabase.from("ft_profiles").select("onboarding_done, delivery_day, budget_monthly_eur, taste_profile_text").eq("user_id", user.id).maybeSingle(),
    supabase.from("ft_deliveries").select("id, period, status, step, created_at, total_eur, error").eq("user_id", user.id).eq("kind", "monat").order("created_at", { ascending: false }).limit(12),
  ]);
  if (!profile?.onboarding_done) redirect("/einrichtung");

  const list = deliveries || [];
  const running = list.find(isStillRunning);
  const ready = list.filter((d) => d.status === "ready");
  const selected = id ? ready.find((d) => d.id === id) : ready[0];
  const lastFailed = list[0]?.status === "failed" ? list[0] : null;

  const period = currentPeriod();
  const today = new Date().getDate();
  // Bei einem Lesefehler (z. B. Datenbank-Erweiterung fehlt) nie automatisch starten – sonst entstünden unnötige KI-Kosten.
  const due = !listError && !ready.some((d) => d.period === period) && today >= (profile.delivery_day ?? 1) && !!profile.taste_profile_text;

  // Ausgewählte Lieferung mit Teilen und Kaufstatus laden
  const delivery = selected ? await loadDeliveryView(supabase, selected.id) : null;

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow">Monatliche Auswahl</div>
          <h1 className="mt-2 font-serif text-5xl">{delivery ? `Deine Auswahl · ${monthLabel(delivery.period)}` : "Deine Auswahl"}</h1>
        </div>
        {!running && !due && profile.taste_profile_text && <DeliveryRunner label="Neue Auswahl zusammenstellen" />}
      </section>

      {!profile.taste_profile_text && (
        <div className="rounded-xl border border-line bg-panel p-6 text-mute">
          Für die erste Auswahl brauche ich dein Stilprofil. Swipe dafür mindestens 20 Teile.{" "}
          <Link href="/swipen" className="text-gold hover:underline">
            Zum Swipen →
          </Link>
        </div>
      )}

      {(running || due) && <DeliveryRunner runningId={running?.id ?? null} autoStart={!running && due} />}

      {lastFailed && !running && (
        <div className="rounded-xl border border-bad/40 p-4 text-sm text-bad">Die letzte Zusammenstellung ist fehlgeschlagen: {lastFailed.error}</div>
      )}

      {delivery && (
        <>
          <section className="rounded-xl border border-line bg-panel p-6">
            {delivery.intro && <p className="max-w-3xl font-serif text-2xl leading-relaxed">{delivery.intro}</p>}
            <div className="mt-4 flex flex-wrap gap-6 text-sm text-mute">
              <span>{delivery.parts.length} Teile</span>
              <span>Gesamtwert {eur(delivery.total_eur)}</span>
              <span>Dein Budget {eur(delivery.budget_eur)} – such dir deine Lieblinge aus</span>
            </div>
          </section>

          {(delivery.outfits || []).map((o, oi) => {
            const parts = delivery.parts.filter((x) => x.outfitIndex === oi);
            if (!parts.length) return null;
            return (
              <section key={oi} className="space-y-5">
                <div>
                  <div className="eyebrow">Outfit {oi + 1}</div>
                  <h2 className="mt-1 font-serif text-3xl">{o.titel}</h2>
                  <p className="mt-1 max-w-3xl text-sm text-mute">{o.beschreibung}</p>
                </div>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {parts.map((x) => (
                    <ItemCard key={x.item.id} it={x.item} text={x.text} deliveryId={delivery.id} purchase={x.purchase} />
                  ))}
                </div>
              </section>
            );
          })}
          <p className="text-xs text-mute">Preise und Verfügbarkeit können sich ändern – maßgeblich ist der Shop.</p>
          <DeliverySurvey
            deliveryId={delivery.id}
            items={delivery.parts.map((x) => ({ id: x.item.id, name: x.item.name, brand: x.item.brand, image_url: x.item.image_url, vote: x.vote }))}
            text={delivery.feedback_text}
            submittedAt={delivery.feedback_at}
          />
        </>
      )}

      {ready.length > 1 && (
        <section>
          <div className="eyebrow">Frühere Auswahlen</div>
          <div className="mt-3 flex flex-wrap gap-3">
            {ready.map((d) => (
              <Link
                key={d.id}
                href={`/auswahl?id=${d.id}`}
                className={`rounded-full border px-4 py-1.5 text-sm ${d.id === selected?.id ? "border-gold text-gold" : "border-line text-mute hover:text-gold"}`}
              >
                {monthLabel(d.period)} · {new Date(d.created_at).toLocaleDateString("de-DE")}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
