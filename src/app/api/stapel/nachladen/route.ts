import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/supabase/server";
import { callAi, parseJson } from "@/lib/openrouter";
import { checkProduct, type RawProduct } from "@/lib/products";
import { swipeSearchPrompt, type Refine } from "@/lib/prompts";
import { categoriesFor, personFromProfile, probesFor, type Category, type Probe } from "@/lib/person";
import { INITIAL_SWIPE_TARGET } from "@/lib/measurements";
import { hitsNoGo, noGosFromProfile, noGoTerms } from "@/lib/delivery-prompts";
import { loadFeedback } from "@/lib/feedback";
import { feedbackBlock } from "@/lib/feedback-text";
import { aiSpendThisMonth, LIMIT_MESSAGE, logAiUsage, MONTHLY_AI_LIMIT_USD } from "@/lib/budget";
import { blockedForCategory, isBlocked, type BlockEntry } from "@/lib/blocklist";

export const maxDuration = 300;

const PARALLEL_SEARCHES = 3;

// Sucht neue Swipe-Karten per KI-Websuche und speichert nur Teile mit Bild.
export async function POST() {
  const auth = await getUserForApi();
  if (!auth) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { supabase, user } = auth;

  const spent = await aiSpendThisMonth(supabase, user.id);
  if (spent >= MONTHLY_AI_LIMIT_USD) {
    return NextResponse.json(
      { error: LIMIT_MESSAGE },
      { status: 429 },
    );
  }

  const [{ data: profile }, { data: existing }, { data: blockRows }, { count: swipeCount }] = await Promise.all([
    supabase.from("ft_profiles").select("favorite_brands, style_notes, taste_profile_text, taste_profile_json, gender, age_group, display_name, style_profile").eq("user_id", user.id).maybeSingle(),
    supabase.from("ft_items").select("url, category, style_tag").eq("user_id", user.id).eq("source", "swipe").order("created_at", { ascending: false }).limit(300),
    supabase.from("ft_blocklist").select("brand, category").eq("user_id", user.id),
    supabase.from("ft_swipes").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);

  // Stilrichtungen und Kategorien kommen aus dem Profil der Person (Damen/Herren, gewählte Stile)
  const person = personFromProfile(profile);
  const STYLE_PROBES = probesFor(person);
  const CATEGORIES = categoriesFor(person.gender);

  // Nach dem ersten Swipen wird verfeinert statt erkundet: keine abgelehnten Stilrichtungen mehr,
  // No-Gos und Rückmeldungen (Umfragen, Käufe) lenken die Suche, eine Suche klärt eine offene Frage.
  const profileJson = (profile?.taste_profile_json as Record<string, unknown> | null) ?? null;
  const refining = (swipeCount ?? 0) >= INITIAL_SWIPE_TARGET && !!profileJson;
  const noGos = refining ? noGosFromProfile(profileJson) : [];
  const terms = noGoTerms(noGos);
  const feedback = refining ? feedbackBlock(await loadFeedback(supabase, user.id)) : "";
  const openQuestions = refining && Array.isArray(profileJson?.offene_fragen) ? (profileJson.offene_fragen as unknown[]).filter((q): q is string => typeof q === "string" && !!q.trim()) : [];
  const allowed = (p: Probe) => !refining || (p.tag !== "sportlich" && !hitsNoGo(`${p.tag} ${p.text}`, terms));
  const blocked = (blockRows as BlockEntry[]) || [];
  const items = existing || [];

  // Ausgewogen wählen: am wenigsten vertretene Kategorien, Mix aus Kernstil und Grenztests.
  const count = <K extends string>(keys: readonly K[], get: (i: (typeof items)[number]) => string | null) => {
    const m = new Map<K, number>(keys.map((k) => [k, 0]));
    for (const it of items) {
      const k = get(it) as K;
      if (m.has(k)) m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  };
  const catCounts = count(CATEGORIES.map((c) => c.key) as Category[], (i) => i.category);
  const probeCounts = count(STYLE_PROBES.map((p) => p.tag), (i) => i.style_tag);
  const leastUsed = <K,>(m: Map<K, number>, filter: (k: K) => boolean) =>
    [...m.entries()].filter(([k]) => filter(k)).sort((a, b) => a[1] - b[1] || Math.random() - 0.5)[0][0];

  const jobs: { category: Category; probe: Probe; focus?: string }[] = [];
  for (let i = 0; i < PARALLEL_SEARCHES; i++) {
    const category = leastUsed(catCounts, (k) => !jobs.some((j) => j.category === k));
    // 2 von 3 Suchen im Kernstil; die dritte testet Grenzen (erstes Swipen) bzw. klärt eine offene Frage (laufendes Swipen)
    const wantCore = i < 2 || (refining && openQuestions.length > 0);
    const fits = (k: string) => {
      const p = STYLE_PROBES.find((x) => x.tag === k)!;
      return allowed(p) && p.core === wantCore;
    };
    const tag = [...probeCounts.keys()].some(fits) ? leastUsed(probeCounts, fits) : leastUsed(probeCounts, (k) => STYLE_PROBES.find((x) => x.tag === k)!.core);
    const probe = STYLE_PROBES.find((p) => p.tag === tag)!;
    const focus = refining && i === 2 && openQuestions.length ? openQuestions[Math.floor(Math.random() * openQuestions.length)] : undefined;
    jobs.push({ category, probe, focus });
    catCounts.set(category, (catCounts.get(category) || 0) + 4);
    probeCounts.set(tag, (probeCounts.get(tag) || 0) + 4);
  }

  const profileForPrompt = {
    person,
    favorite_brands: (profile?.favorite_brands as string[]) || [],
    style_notes: (profile?.style_notes as string) || null,
    taste_profile_text: (profile?.taste_profile_text as string) || null,
  };
  const avoidUrls = items.map((i) => i.url as string);

  const results = await Promise.all(
    jobs.map(async (job) => {
      const refine: Refine | undefined = refining ? { noGos, feedback, focus: job.focus } : undefined;
      const ai = await callAi(swipeSearchPrompt(job.category, job.probe, profileForPrompt, avoidUrls, blockedForCategory(job.category, blocked), refine), { webSearch: true });
      await logAiUsage(supabase, user.id, "swipe-stapel", ai.model, ai.costUsd, {
        category: job.category,
        style: job.probe.tag,
        mode: refining ? "verfeinern" : "erkunden",
        focus: job.focus ?? null,
        searches: ai.searches,
        error: ai.error ?? null,
      });
      if (ai.error) return { job, error: ai.error, rows: [] as Record<string, unknown>[], found: 0, cost: ai.costUsd };
      const raw = parseJson<RawProduct[] | { products: RawProduct[] }>(ai.text);
      const list = Array.isArray(raw) ? raw : raw?.products || [];
      const checked = await Promise.all(list.map((p) => checkProduct(p)));
      const rows = checked
        .filter((p) => p && p.imageUrl && !avoidUrls.includes(p.url) && !isBlocked(p.brand, job.category, blocked) && !hitsNoGo(`${p.name} ${p.brand ?? ""}`, terms))
        .map((p) => ({
          user_id: user.id,
          category: job.category,
          name: p!.name,
          brand: p!.brand ?? null,
          shop: p!.shop ?? null,
          url: p!.url,
          image_url: p!.imageUrl,
          price_eur: p!.pagePrice ?? (typeof p!.price_eur === "number" ? p!.price_eur : null),
          material: p!.material ?? p!.pageMaterial ?? null,
          ships_from: p!.ships_from ?? null,
          why: p!.why ?? null,
          style_tag: job.focus ? "offene-frage" : job.probe.tag,
          source: "swipe",
          search_query: job.focus ? `${job.category} / Frage: ${job.focus}`.slice(0, 300) : `${job.category} / ${job.probe.tag}`,
          model: ai.model,
        }));
      return { job, rows, found: list.length, cost: ai.costUsd };
    }),
  );

  const rows = results.flatMap((r) => r.rows);
  let added = 0;
  if (rows.length) {
    const { data, error } = await supabase
      .from("ft_items")
      .upsert(rows, { onConflict: "user_id,url", ignoreDuplicates: true })
      .select("id");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    added = data?.length || 0;
  }

  return NextResponse.json({
    added,
    found: results.reduce((s, r) => s + r.found, 0),
    costUsd: results.reduce((s, r) => s + r.cost, 0),
    errors: results.filter((r) => "error" in r && r.error).map((r) => ("error" in r ? r.error : "")),
  });
}
