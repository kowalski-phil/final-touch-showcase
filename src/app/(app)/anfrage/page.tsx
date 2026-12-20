import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { isStillRunning } from "@/lib/delivery";
import { loadDeliveryView } from "@/lib/delivery-view";
import { ItemCard } from "@/components/ItemCard";
import { DeliverySurvey } from "@/components/DeliverySurvey";
import { DeliveryRunner } from "../auswahl/DeliveryRunner";
import { RequestForm } from "./RequestForm";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

export default async function AnfragePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { supabase, user } = await requireUser();
  const { id } = await searchParams;

  const [{ data: profile }, { data: requests }] = await Promise.all([
    supabase.from("ft_profiles").select("onboarding_done, taste_profile_text, gender").eq("user_id", user.id).maybeSingle(),
    supabase.from("ft_deliveries").select("id, status, step, created_at, query, error").eq("user_id", user.id).eq("kind", "anfrage").order("created_at", { ascending: false }).limit(20),
  ]);
  if (!profile?.onboarding_done) redirect("/einrichtung");

  const list = requests || [];
  const selected = id ? list.find((r) => r.id === id) : list[0];
  const running = selected && isStillRunning(selected) ? selected : null;
  const view = selected?.status === "ready" ? await loadDeliveryView(supabase, selected.id) : null;

  return (
    <div className="space-y-10">
      <section>
        <div className="eyebrow">Spontananfrage</div>
        <h1 className="mt-2 font-serif text-5xl">Was darf es sein?</h1>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Beschreib in deinen Worten, was du suchst. Ich beachte dein Stilprofil, deine No-Gos, die Sperrliste und die Jahreszeit und sage dir, wozu es passt.
        </p>
      </section>

      {!profile.taste_profile_text && (
        <div className="rounded-xl border border-line bg-panel p-6 text-sm text-mute">
          Für gute Vorschläge brauche ich dein Stilprofil. Swipe dafür mindestens 20 Teile.{" "}
          <Link href="/swipen" className="text-gold hover:underline">
            Zum Swipen →
          </Link>
        </div>
      )}

      <RequestForm disabled={!!running} gender={profile.gender === "damen" ? "damen" : "herren"} />

      {selected && (
        <section className="space-y-6">
          <div className="border-l-2 border-gold pl-4">
            <div className="text-xs text-mute">
              Deine Anfrage · {new Date(selected.created_at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}
            </div>
            <div className="font-serif text-2xl">„{selected.query}“</div>
          </div>

          {running && <DeliveryRunner runningId={running.id} />}
          {selected.status === "failed" && <div className="rounded-xl border border-bad/40 p-4 text-sm text-bad">Das hat leider nicht geklappt: {selected.error}</div>}
          {selected.status === "generating" && !running && (
            <div className="rounded-xl border border-line p-4 text-sm text-mute">Diese Anfrage wurde abgebrochen. Stell sie einfach noch einmal.</div>
          )}

          {view && (
            <>
              {view.intro && <p className="max-w-3xl font-serif text-2xl leading-relaxed">{view.intro}</p>}
              {view.outfits?.[0]?.beschreibung && <p className="max-w-3xl text-sm text-mute">{view.outfits[0].beschreibung}</p>}
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {view.parts.map((x) => (
                  <ItemCard key={x.item.id} it={x.item} text={x.text} deliveryId={view.id} purchase={x.purchase} />
                ))}
              </div>
              <p className="text-xs text-mute">Preise und Verfügbarkeit können sich ändern – maßgeblich ist der Shop.</p>
              <DeliverySurvey
                deliveryId={view.id}
                items={view.parts.map((x) => ({ id: x.item.id, name: x.item.name, brand: x.item.brand, image_url: x.item.image_url, vote: x.vote }))}
                text={view.feedback_text}
                submittedAt={view.feedback_at}
                title="Wie fandest du diese Vorschläge?"
              />
            </>
          )}
        </section>
      )}

      {list.length > 1 && (
        <section>
          <div className="eyebrow">Frühere Anfragen</div>
          <div className="mt-3 flex flex-wrap gap-3">
            {list.map((r) => (
              <Link
                key={r.id}
                href={`/anfrage?id=${r.id}`}
                className={`max-w-xs truncate rounded-full border px-4 py-1.5 text-sm ${r.id === selected?.id ? "border-gold text-gold" : "border-line text-mute hover:text-gold"}`}
                title={r.query ?? ""}
              >
                {r.query} · {new Date(r.created_at).toLocaleDateString("de-DE")}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
