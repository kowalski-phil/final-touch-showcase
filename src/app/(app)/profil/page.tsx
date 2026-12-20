import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { RefreshProfileButton } from "./RefreshProfileButton";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

type YesNo = { ja?: string[]; nein?: string[] };
type Profile = {
  zusammenfassung?: string;
  mag?: string[];
  mag_nicht?: string[];
  farben?: YesNo;
  schnitte?: YesNo;
  materialien?: YesNo;
  marken?: YesNo;
  stilrichtungen?: YesNo;
  grenzen?: string[];
  ueberraschungen?: string[];
  offene_fragen?: string[];
};

function Chips({ items, tone }: { items?: string[]; tone: "ja" | "nein" | "neutral" }) {
  if (!items?.length) return <span className="text-sm text-mute/60">–</span>;
  const cls = tone === "ja" ? "border-ok/40 text-ok" : tone === "nein" ? "border-bad/40 text-bad" : "border-line text-text/80";
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <span key={i} className={`rounded-full border px-3 py-1 text-xs ${cls}`}>{i}</span>
      ))}
    </div>
  );
}

function YesNoRow({ label, v }: { label: string; v?: YesNo }) {
  return (
    <div className="grid gap-3 border-t border-line py-5 md:grid-cols-[160px_1fr_1fr]">
      <div className="eyebrow pt-1">{label}</div>
      <Chips items={v?.ja} tone="ja" />
      <Chips items={v?.nein} tone="nein" />
    </div>
  );
}

export default async function ProfilPage() {
  const { supabase, user } = await requireUser();
  const [{ data }, { data: swipes }] = await Promise.all([
    supabase.from("ft_profiles").select("taste_profile_json, taste_profile_updated_at, taste_profile_swipe_count").eq("user_id", user.id).maybeSingle(),
    supabase.from("ft_swipes").select("verdict").eq("user_id", user.id),
  ]);
  const p = (data?.taste_profile_json || null) as Profile | null;
  const counts = { dislike: 0, like: 0, love: 0 } as Record<string, number>;
  for (const s of swipes || []) counts[s.verdict as string]++;
  const total = swipes?.length ?? 0;
  const newSince = total - (data?.taste_profile_swipe_count ?? 0);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Mein Stil</div>
          <h1 className="mt-2 font-serif text-5xl">So sieht die App dich</h1>
          <p className="mt-2 text-sm text-mute">
            {total} Swipes · {counts.love} Volltreffer · {counts.like} Ja · {counts.dislike} Nein
            {data?.taste_profile_updated_at && ` · aktualisiert ${new Date(data.taste_profile_updated_at).toLocaleDateString("de-DE")}`}
          </p>
        </div>
        <RefreshProfileButton disabled={total < 10} hint={newSince > 0 && p ? `${newSince} neue Swipes seit dem letzten Update` : null} />
      </div>

      {!p ? (
        <div className="mt-10 rounded-xl border border-line bg-panel p-10 text-center">
          <p className="font-serif text-2xl">Noch kein Profil.</p>
          <p className="mt-2 text-sm text-mute">Ab 10 Swipes kann die App deinen Stil beschreiben. Nach 20 und 60 Swipes passiert das automatisch.</p>
          <Link href="/swipen" className="btn-gold mt-6">Zum Swipen</Link>
        </div>
      ) : (
        <>
          <blockquote className="mt-10 border-l-2 border-gold pl-6 font-serif text-2xl leading-relaxed">{p.zusammenfassung}</blockquote>

          <div className="mt-12 grid gap-8 md:grid-cols-2">
            <div className="rounded-xl border border-line bg-panel p-6">
              <div className="eyebrow mb-4">Zieht dich an</div>
              <Chips items={p.mag} tone="ja" />
            </div>
            <div className="rounded-xl border border-line bg-panel p-6">
              <div className="eyebrow mb-4">Eher nicht</div>
              <Chips items={p.mag_nicht} tone="nein" />
            </div>
          </div>

          <div className="mt-10">
            <div className="grid gap-3 pb-2 text-xs text-mute md:grid-cols-[160px_1fr_1fr]">
              <span />
              <span>Ja</span>
              <span>Nein</span>
            </div>
            <YesNoRow label="Farben" v={p.farben} />
            <YesNoRow label="Schnitte" v={p.schnitte} />
            <YesNoRow label="Materialien" v={p.materialien} />
            <YesNoRow label="Marken" v={p.marken} />
            <YesNoRow label="Stilrichtungen" v={p.stilrichtungen} />
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            <div>
              <div className="eyebrow mb-3">Klare Grenzen</div>
              <Chips items={p.grenzen} tone="nein" />
            </div>
            <div>
              <div className="eyebrow mb-3">Überraschungen</div>
              <Chips items={p.ueberraschungen} tone="neutral" />
            </div>
            <div>
              <div className="eyebrow mb-3">Noch offen</div>
              <Chips items={p.offene_fragen} tone="neutral" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
