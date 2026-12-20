import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/measurements";
import { RATINGS } from "@/lib/blocklist";
import { FeedbackForm } from "./FeedbackForm";
import { Blocklist } from "./Blocklist";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

type Item = { id: string; category: string; name: string; brand: string | null; shop: string | null; url: string; image_url: string | null };
type Purchase = {
  id: string;
  purchased_on: string;
  wash_due_on: string;
  size: string | null;
  price_paid: number | null;
  feedback_at: string | null;
  rating: string | null;
  issues: string[];
  comment: string | null;
  ft_items: Item | Item[] | null;
};

const catLabel = (key: string) => CATEGORIES.find((c) => c.key === key)?.label ?? key;
const date = (d: string) => new Date(d).toLocaleDateString("de-DE");
// Heutiges Datum in deutscher Ortszeit als JJJJ-MM-TT
const todayIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

function Thumb({ it }: { it: Item }) {
  return (
    <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-panel-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {it.image_url && <img src={it.image_url} alt={it.name} className="h-full w-full object-cover" referrerPolicy="no-referrer" />}
    </div>
  );
}

export default async function GekauftPage() {
  const { supabase, user } = await requireUser();
  const [{ data: rows }, { data: blocks }, { data: profile }] = await Promise.all([
    supabase
      .from("ft_purchases")
      .select("id, purchased_on, wash_due_on, size, price_paid, feedback_at, rating, issues, comment, ft_items(id, category, name, brand, shop, url, image_url)")
      .eq("user_id", user.id)
      .order("purchased_on", { ascending: false }),
    supabase.from("ft_blocklist").select("id, brand, category, reason, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("ft_profiles").select("gender").eq("user_id", user.id).maybeSingle(),
  ]);
  const purchases = ((rows as Purchase[]) || []).map((p) => ({ ...p, item: Array.isArray(p.ft_items) ? p.ft_items[0] : p.ft_items })).filter((p) => p.item);
  const today = todayIso();
  const due = purchases.filter((p) => !p.feedback_at && p.wash_due_on <= today);
  const waiting = purchases.filter((p) => !p.feedback_at && p.wash_due_on > today);
  const rated = purchases.filter((p) => p.feedback_at);

  return (
    <div className="space-y-12">
      <section>
        <div className="eyebrow">Gekauft</div>
        <h1 className="mt-2 font-serif text-5xl">Deine Käufe</h1>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Etwa 3–4 Wochen nach dem Kauf frage ich, wie sich ein Teil nach dem Waschen hält. Enttäuscht es, kannst du die Marke für diese Kategorie sperren.
        </p>
      </section>

      {!purchases.length && (
        <div className="rounded-xl border border-line bg-panel p-6 text-sm text-mute">
          Noch nichts gekauft. Markiere in deiner{" "}
          <Link href="/auswahl" className="text-gold hover:underline">
            Auswahl
          </Link>{" "}
          ein Teil mit „Gekauft“, dann taucht es hier auf.
        </div>
      )}

      {due.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-3xl">Wie hält es sich nach dem Waschen?</h2>
          {due.map((p) => (
            <article key={p.id} className="flex gap-5 rounded-xl border border-gold/50 bg-gold-soft p-5">
              <Thumb it={p.item!} />
              <div className="flex-1 space-y-3">
                <div>
                  <div className="eyebrow">
                    {p.item!.brand || "Marke ?"} · {catLabel(p.item!.category)}
                  </div>
                  <div className="font-serif text-xl">{p.item!.name}</div>
                  <div className="text-xs text-mute">
                    Gekauft am {date(p.purchased_on)}
                    {p.size ? ` · Größe ${p.size}` : ""}
                  </div>
                </div>
                <FeedbackForm purchaseId={p.id} brand={p.item!.brand} categoryLabel={catLabel(p.item!.category)} />
              </div>
            </article>
          ))}
        </section>
      )}

      {waiting.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-3xl">In der Tragezeit</h2>
          {waiting.map((p) => (
            <article key={p.id} className="flex gap-5 rounded-xl border border-line bg-panel p-5">
              <Thumb it={p.item!} />
              <div className="flex-1 space-y-2">
                <div className="eyebrow">
                  {p.item!.brand || "Marke ?"} · {catLabel(p.item!.category)}
                </div>
                <div className="font-serif text-xl">{p.item!.name}</div>
                <div className="text-xs text-mute">
                  Gekauft am {date(p.purchased_on)}
                  {p.size ? ` · Größe ${p.size}` : ""} · Nachfrage am {date(p.wash_due_on)}
                </div>
                <FeedbackForm purchaseId={p.id} brand={p.item!.brand} categoryLabel={catLabel(p.item!.category)} collapsed />
              </div>
            </article>
          ))}
        </section>
      )}

      {rated.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-3xl">Bewertet</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {rated.map((p) => {
              const r = RATINGS.find((x) => x.key === p.rating);
              const color = p.rating === "gut" ? "text-ok" : p.rating === "schlecht" ? "text-bad" : "text-gold";
              return (
                <article key={p.id} className="flex gap-4 rounded-xl border border-line bg-panel p-4">
                  <Thumb it={p.item!} />
                  <div className="space-y-1">
                    <div className="eyebrow">
                      {p.item!.brand || "Marke ?"} · {catLabel(p.item!.category)}
                    </div>
                    <div className="font-serif text-lg leading-snug">{p.item!.name}</div>
                    <div className={`text-sm ${color}`}>{r?.label}</div>
                    {p.issues.length > 0 && <div className="text-xs text-mute">{p.issues.join(", ")}</div>}
                    {p.comment && <div className="text-xs text-mute">„{p.comment}“</div>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-serif text-3xl">Sperrliste</h2>
        <p className="max-w-2xl text-sm text-mute">Diese Marken schlage ich in der jeweiligen Kategorie nicht mehr vor – weder in der Auswahl noch beim Swipen.</p>
        <Blocklist entries={blocks || []} gender={profile?.gender === "damen" ? "damen" : "herren"} />
      </section>
    </div>
  );
}
