import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildSelection } from "./delivery-pipeline";
import { logAiUsage } from "./budget";
import { ALL_MEASUREMENT_KEYS, CATEGORIES } from "./measurements";
import { personFromProfile } from "./person";
import type { DeliveryContext, RequestInput } from "./delivery-prompts";
import { loadFeedback } from "./feedback";

const VALID_CATEGORIES = CATEGORIES.map((c) => c.key) as string[];

export function currentPeriod(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// Eine Zusammenstellung, die länger als 10 Minuten „läuft“, gilt als abgebrochen.
export function isStillRunning(d: { status: string; created_at: string }) {
  return d.status === "generating" && Date.now() - new Date(d.created_at).getTime() < 10 * 60_000;
}

// Stellt eine Monatsauswahl (oder mit request: eine Spontananfrage) zusammen: planen → suchen → prüfen → speichern.
export async function generateDelivery(supabase: SupabaseClient, userId: string, deliveryId: string, request?: RequestInput) {
  let cost = 0;
  const setStep = (step: string) => supabase.from("ft_deliveries").update({ step }).eq("id", deliveryId);
  const fail = async (error: string) => {
    await supabase.from("ft_deliveries").update({ status: "failed", error, step: null, cost_usd: cost, finished_at: new Date().toISOString() }).eq("id", deliveryId);
    return { ok: false as const, error };
  };

  try {
    // ---------- Kontext laden ----------
    await setStep("Ich lese dein Profil …");
    const [{ data: profile }, { data: swipes }, { data: knownItems }, { data: blocks }, feedback] = await Promise.all([
      supabase.from("ft_profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("ft_swipes").select("verdict, ft_items(name, brand, url)").eq("user_id", userId),
      supabase.from("ft_delivery_items").select("ft_items(url)").eq("user_id", userId),
      supabase.from("ft_blocklist").select("brand, category").eq("user_id", userId),
      loadFeedback(supabase, userId),
    ]);
    if (!profile) return fail("Kein Profil gefunden – bitte zuerst die Einstellungen ausfüllen.");

    type Joined = { name: string; brand: string | null; url: string };
    const one = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? x[0] ?? null : x);
    const loved: string[] = [];
    const avoid = new Set<string>();
    for (const s of swipes || []) {
      const it = one(s.ft_items as Joined | Joined[] | null);
      if (!it) continue;
      if (s.verdict === "love") loved.push(`${it.brand ?? ""} ${it.name}`.trim());
      if (s.verdict === "dislike") avoid.add(it.url);
    }
    for (const d of knownItems || []) {
      const it = one(d.ft_items as { url: string } | { url: string }[] | null);
      if (it) avoid.add(it.url);
    }

    const ctx: DeliveryContext = {
      person: personFromProfile(profile),
      budgetEur: Number(profile.budget_monthly_eur) || 200,
      tasteProfileText: profile.taste_profile_text,
      tasteProfileJson: profile.taste_profile_json,
      favoriteBrands: profile.favorite_brands || [],
      styleNotes: profile.style_notes,
      loved,
      measurements: Object.fromEntries(ALL_MEASUREMENT_KEYS.map((k) => [k, profile[k] ?? null])),
      sizes: { top: profile.size_top, pants: profile.size_pants, shoe: profile.size_shoe },
      blocked: (blocks as { brand: string; category: string }[]) || [],
      feedback,
    };

    // Für Anfragen: was er schon hat bzw. kürzlich bekam – damit „passt zu“ konkret wird
    let mode: { request: RequestInput; owned: string[] } | undefined;
    if (request) {
      const [{ data: bought }, { data: lastMonth }] = await Promise.all([
        supabase.from("ft_purchases").select("ft_items(name, brand)").eq("user_id", userId).order("created_at", { ascending: false }).limit(15),
        supabase.from("ft_deliveries").select("ft_delivery_items(ft_items(name, brand))").eq("user_id", userId).eq("kind", "monat").eq("status", "ready").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      type NB = { name: string; brand: string | null };
      const label = (x: NB | NB[] | null, suffix: string) => {
        const it = one(x);
        return it ? `${`${it.brand ?? ""} ${it.name}`.trim()} (${suffix})` : null;
      };
      const fromLast = ((lastMonth?.ft_delivery_items as { ft_items: NB | NB[] | null }[] | undefined) || []).map((d) => label(d.ft_items, "aus seiner letzten Auswahl"));
      const owned = [...(bought || []).map((b) => label(b.ft_items as NB | NB[] | null, "gekauft")), ...fromLast].filter(Boolean) as string[];
      mode = { request, owned };
    }

    // ---------- 1.–3. Planen, suchen, prüfen (mit Veto) ----------
    const usage: Promise<unknown>[] = [];
    const sel = await buildSelection(ctx, avoid, {
      onAi: (ai, purpose, info) => {
        cost += ai.costUsd;
        usage.push(logAiUsage(supabase, userId, purpose, ai.model, ai.costUsd, { deliveryId, info: info ?? null, searches: ai.searches, error: ai.error ?? null }));
      },
      onStep: async (step) => void (await setStep(step)),
    }, mode);
    // Aussortierte Teile protokollieren (nachvollziehbar in ft_ai_usage, Zweck „lieferung-veto“)
    if (!("error" in sel) && sel.vetoed.length) usage.push(logAiUsage(supabase, userId, "lieferung-veto", sel.model, 0, { deliveryId, aussortiert: sel.vetoed }));
    await Promise.all(usage);
    if ("error" in sel) return fail(sel.error);
    if (sel.items.length < (request ? 1 : 4)) return fail(`Nach der Prüfung blieben zu wenige passende Teile übrig (${sel.items.length}). Bitte erneut versuchen.`);
    const { outfits, style, items: selItems } = sel;
    const found = selItems.map((x) => x.chosen);

    // ---------- 4. Speichern ----------
    await setStep("Fast fertig …");
    const urls = found.map((c) => c.product.url);
    const { data: existing } = await supabase.from("ft_items").select("id, url").eq("user_id", userId).in("url", urls);
    const idByUrl = new Map((existing || []).map((e) => [e.url as string, e.id as string]));
    const toInsert = found
      .filter((c) => !idByUrl.has(c.product.url))
      .map((c, i) => ({
        user_id: userId,
        category: VALID_CATEGORIES.includes(c.kategorie) ? c.kategorie : "accessoire",
        name: c.product.name,
        brand: c.product.brand ?? null,
        shop: c.product.shop ?? null,
        url: c.product.url,
        image_url: c.product.imageUrl,
        price_eur: selItems[found.indexOf(c)].info.price,
        material: c.product.material ?? c.product.pageMaterial ?? null,
        ships_from: c.product.ships_from ?? null,
        source: "lieferung",
        search_query: `lieferung ${deliveryId} #${i}`,
        model: sel.model,
      }));
    if (toInsert.length) {
      const { data: inserted, error } = await supabase.from("ft_items").insert(toInsert).select("id, url");
      if (error) return fail(`Speichern fehlgeschlagen: ${error.message}`);
      for (const r of inserted || []) idByUrl.set(r.url as string, r.id as string);
    }
    const links = found.map((c, i) => {
      const t = selItems[i].text;
      return {
        delivery_id: deliveryId,
        item_id: idByUrl.get(c.product.url)!,
        user_id: userId,
        position: i,
        outfit_index: c.outfitIndex,
        why: t.warum ?? null,
        pairs_with: t.passt_zu ?? null,
        size_tip: t.groesse ?? null,
      };
    });
    const { error: linkErr } = await supabase.from("ft_delivery_items").insert(links);
    if (linkErr) return fail(`Speichern fehlgeschlagen: ${linkErr.message}`);

    const total = selItems.reduce((s, x) => s + (x.info.price || 0), 0);
    await supabase
      .from("ft_deliveries")
      .update({
        status: "ready",
        step: null,
        intro: style.intro ?? null,
        outfits: outfits.map((o, i) => ({ titel: style.outfits?.[i]?.titel || o.titel, beschreibung: style.outfits?.[i]?.beschreibung || o.idee })),
        total_eur: Math.round(total * 100) / 100,
        budget_eur: ctx.budgetEur,
        cost_usd: cost,
        finished_at: new Date().toISOString(),
      })
      .eq("id", deliveryId);
    return { ok: true as const, items: found.length, cost };
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
}
