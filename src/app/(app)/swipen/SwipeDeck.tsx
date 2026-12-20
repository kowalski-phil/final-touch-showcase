"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { INITIAL_SWIPE_TARGET, SWIPE_REASONS, CATEGORIES } from "@/lib/measurements";

type Item = {
  id: string;
  category: string;
  name: string;
  brand: string | null;
  shop: string | null;
  url: string;
  image_url: string;
  price_eur: number | null;
  material: string | null;
  why: string | null;
  style_tag: string | null;
};
type Verdict = "dislike" | "like" | "love";

const REFILL_BELOW = 5;
const PROFILE_EVERY = 20;
const ROUND_SIZE = 10; // laufendes Swipen: kurze Runden

export function SwipeDeck() {
  const [queue, setQueue] = useState<Item[]>([]);
  const [swiped, setSwiped] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refilling, setRefilling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showReasons, setShowReasons] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [imgFailed, setImgFailed] = useState(false);
  const [flash, setFlash] = useState<Verdict | null>(null);
  const [round, setRound] = useState(0); // Swipes in der aktuellen Runde (nur laufendes Swipen)
  const [profileBusy, setProfileBusy] = useState(false);
  const refillLock = useRef(false);
  const seen = useRef(new Set<string>());
  const roundRef = useRef(0);

  const loadQueue = useCallback(async () => {
    const res = await fetch("/api/stapel", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Laden fehlgeschlagen");
    setSwiped(data.swipedCount);
    setQueue((q) => {
      const fresh = (data.items as Item[]).filter((i) => !seen.current.has(i.id) && !q.some((x) => x.id === i.id));
      return [...q, ...fresh];
    });
  }, []);

  const refill = useCallback(async () => {
    if (refillLock.current) return;
    refillLock.current = true;
    setRefilling(true);
    setError(null);
    try {
      const res = await fetch("/api/stapel/nachladen", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Suche fehlgeschlagen");
      if (data.added === 0) setMessage("Diese Runde hat keine neuen Teile mit Bild gefunden – ich versuche es weiter.");
      await loadQueue();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      refillLock.current = false;
      setRefilling(false);
    }
  }, [loadQueue]);

  useEffect(() => {
    // Erstes Laden beim Öffnen der Seite (setState passiert erst nach dem Netzwerkaufruf)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadQueue()
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false));
  }, [loadQueue]);

  useEffect(() => {
    if (!loading && queue.length < REFILL_BELOW && !refillLock.current && !error) refill();
  }, [loading, queue.length, refill, error]);

  const current = queue[0];
  const ongoing = swiped >= INITIAL_SWIPE_TARGET;
  const roundDone = ongoing && round >= ROUND_SIZE;

  const updateProfile = useCallback(async () => {
    setProfileBusy(true);
    const res = await fetch("/api/profil", { method: "POST" });
    setProfileBusy(false);
    if (res.ok) setMessage("Dein Stilprofil wurde aktualisiert – schau unter „Mein Stil“.");
  }, []);

  const decide = useCallback(
    async (verdict: Verdict) => {
      if (!current || roundDone) return;
      const item = current;
      // Laufendes Swipen: sofort mitzählen, damit nach 10 Karten wirklich Schluss ist
      let lastOfRound = false;
      if (ongoing) {
        roundRef.current += 1;
        lastOfRound = roundRef.current === ROUND_SIZE;
        setRound(roundRef.current);
      }
      seen.current.add(item.id);
      setFlash(verdict);
      setTimeout(() => setFlash(null), 250);
      setQueue((q) => q.slice(1));
      const body = { itemId: item.id, verdict, reasons, comment };
      setReasons([]);
      setComment("");
      setShowReasons(false);
      setImgFailed(false);
      const res = await fetch("/api/swipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || "Speichern fehlgeschlagen");
      setSwiped(data.swipedCount);
      if (lastOfRound) updateProfile(); // Ende einer Runde: Profil auffrischen
      else if (!ongoing && data.swipedCount >= 10 && (data.swipedCount === INITIAL_SWIPE_TARGET || data.swipedCount % PROFILE_EVERY === 0)) updateProfile();
    },
    [current, reasons, comment, updateProfile, roundDone, ongoing],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA" || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowLeft") decide("dislike");
      if (e.key === "ArrowRight") decide("like");
      if (e.key === "ArrowUp") decide("love");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide]);

  const progress = ongoing ? Math.min(100, Math.round((round / ROUND_SIZE) * 100)) : Math.min(100, Math.round((swiped / INITIAL_SWIPE_TARGET) * 100));
  const catLabel = CATEGORIES.find((c) => c.key === current?.category)?.label;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">{ongoing ? "Laufendes Swipen · kurze Runde" : "Erstes Swipen"}</div>
          <h1 className="mt-2 font-serif text-4xl">Gefällt dir das?</h1>
        </div>
        <div className="w-64">
          <div className="flex justify-between text-xs text-mute">
            {ongoing ? (
              <>
                <span>Runde: {Math.min(round, ROUND_SIZE)} von {ROUND_SIZE}</span>
                <span>{swiped} insgesamt</span>
              </>
            ) : (
              <>
                <span>{swiped} geswipt</span>
                <span>Ziel {INITIAL_SWIPE_TARGET}</span>
              </>
            )}
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-panel-2">
            <div className="h-full bg-gold transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {message && (
        <div className="mt-6 flex items-center justify-between rounded-md border border-gold/40 bg-gold-soft px-4 py-2 text-sm">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="text-mute hover:text-text">×</button>
        </div>
      )}
      {error && (
        <div className="mt-6 flex items-center justify-between rounded-md border border-bad/40 px-4 py-2 text-sm text-bad">
          <span>{error}</span>
          <button onClick={() => { setError(null); refill(); }} className="underline">Erneut versuchen</button>
        </div>
      )}

      {roundDone ? (
        <div className="mt-10 flex h-[520px] flex-col items-center justify-center rounded-xl border border-gold/40 bg-panel text-center">
          <div className="eyebrow">Runde geschafft</div>
          <p className="mt-3 font-serif text-4xl">Danke, das schärft dein Profil.</p>
          <p className="mt-3 max-w-md text-sm text-mute">
            {profileBusy ? "Ich aktualisiere gerade dein Stilprofil …" : "Dein Stilprofil ist auf dem neuesten Stand. Die nächste Auswahl berücksichtigt diese Runde."}
          </p>
          <div className="mt-8 flex gap-3">
            <button
              onClick={() => {
                roundRef.current = 0;
                setRound(0);
              }}
              className="btn-gold"
            >
              Noch eine Runde
            </button>
            <Link href="/profil" className="btn-ghost">
              Mein Stil ansehen
            </Link>
          </div>
        </div>
      ) : !current ? (
        <div className="mt-10 flex h-[520px] flex-col items-center justify-center rounded-xl border border-line bg-panel text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-gold" />
          <p className="mt-5 font-serif text-2xl">{loading ? "Lade Karten …" : "Ich suche neue Teile für dich …"}</p>
          <p className="mt-2 max-w-sm text-sm text-mute">Die KI durchsucht deutsche Shops und prüft jedes Teil. Das dauert etwa eine Minute.</p>
        </div>
      ) : (
        <div
          className={`mt-10 grid overflow-hidden rounded-xl border bg-panel transition md:grid-cols-[minmax(0,1fr)_420px] ${
            flash === "love" ? "border-gold" : flash === "like" ? "border-ok" : flash === "dislike" ? "border-bad" : "border-line"
          }`}
        >
          <div className="relative flex aspect-[4/5] max-h-[640px] items-center justify-center bg-[#f4f2ee] md:aspect-auto md:h-[640px]">
            {imgFailed ? (
              <div className="text-center text-sm text-neutral-500">
                Bild lädt nicht.
                <br />
                <a href={current.url} target="_blank" rel="noopener noreferrer" className="underline">Im Shop ansehen</a>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={current.id}
                src={current.image_url}
                alt={current.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-contain"
              />
            )}
            {catLabel && <span className="absolute left-4 top-4 rounded-full bg-black/70 px-3 py-1 text-[11px] uppercase tracking-widest text-white">{catLabel}</span>}
          </div>

          <div className="flex flex-col p-8">
            <div className="eyebrow">{current.brand || "Marke unbekannt"}</div>
            <h2 className="mt-2 font-serif text-3xl leading-tight">{current.name}</h2>
            <div className="mt-3 flex items-baseline gap-3">
              {current.price_eur != null && <span className="font-serif text-2xl text-gold">ca. {Number(current.price_eur).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</span>}
              {current.shop && <span className="text-sm text-mute">bei {current.shop}</span>}
            </div>
            {current.material && <p className="mt-3 text-sm text-mute">Material: {current.material}</p>}
            {current.why && <p className="mt-4 font-serif text-lg italic leading-snug text-text/85">„{current.why}“</p>}
            <a href={current.url} target="_blank" rel="noopener noreferrer" className="mt-3 text-sm text-mute underline-offset-4 hover:text-gold hover:underline">
              Im Shop ansehen ↗
            </a>

            <div className="mt-auto pt-6">
              <button onClick={() => setShowReasons((v) => !v)} className="text-sm text-mute hover:text-gold">
                {showReasons ? "− Begründung ausblenden" : "+ Begründung hinzufügen (optional)"}
              </button>
              {showReasons && (
                <div className="mt-3">
                  <div className="flex flex-wrap gap-2">
                    {SWIPE_REASONS.map((r) => (
                      <button
                        key={r}
                        onClick={() => setReasons((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]))}
                        className={`rounded-full border px-3 py-1 text-xs transition ${reasons.includes(r) ? "border-gold bg-gold-soft text-gold" : "border-line text-mute hover:border-mute"}`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} placeholder="Was genau? (optional)" className="field mt-3 text-sm" />
                </div>
              )}

              <div className="mt-6 grid grid-cols-3 gap-3">
                <button onClick={() => decide("dislike")} className="btn border border-line py-4 hover:border-bad hover:text-bad" title="Pfeil links">
                  <span className="text-xl">✕</span> Nein
                </button>
                <button onClick={() => decide("love")} className="btn border border-gold/50 py-4 text-gold hover:bg-gold-soft" title="Pfeil hoch">
                  <span className="text-xl">★</span> Volltreffer
                </button>
                <button onClick={() => decide("like")} className="btn border border-line py-4 hover:border-ok hover:text-ok" title="Pfeil rechts">
                  <span className="text-xl">♥</span> Ja
                </button>
              </div>
              <p className="mt-3 text-center text-[11px] text-mute/70">Tastatur: ← Nein · ↑ Volltreffer · → Ja</p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-between text-xs text-mute">
        <span>{refilling ? "Suche im Hintergrund neue Teile …" : `${queue.length} Karten bereit`}</span>
        {swiped >= 10 && <Link href="/profil" className="hover:text-gold">Mein Stil ansehen →</Link>}
      </div>
    </div>
  );
}
