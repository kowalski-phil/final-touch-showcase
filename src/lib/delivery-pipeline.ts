import "server-only";
import { callAi, parseJson, type AiResult } from "./openrouter";
import { dedupe, findForOutfits, replaceSlots, type Chosen, type SearchOpts } from "./delivery-search";
import { noGoList, noGoTerms, planPrompt, requestPlanPrompt, stylePrompt, type DeliveryContext, type FoundItem, type Plan, type PlanOutfit, type RequestInput } from "./delivery-prompts";

export type ItemText = { passt?: boolean; veto_grund?: string; warum?: string; passt_zu?: string; groesse?: string };
export type Style = { intro?: string; outfits?: { titel?: string; beschreibung?: string }[]; teile?: Record<string, ItemText> };
export type Selection = {
  outfits: PlanOutfit[];
  items: { chosen: Chosen; info: FoundItem; text: ItemText }[];
  style: Style;
  vetoed: { name: string; reason: string }[];
  model: string;
};

type Hooks = { onAi: (ai: AiResult, purpose: string, info?: string) => void | Promise<void>; onStep?: (step: string) => void | Promise<void> };

const priceOf = (c: Chosen) => c.product.pagePrice ?? (typeof c.product.price_eur === "number" ? c.product.price_eur : null);
const toInfo = (list: Chosen[]): FoundItem[] =>
  list.map((c, i) => ({
    key: `t${i + 1}`,
    outfitIndex: c.outfitIndex,
    kategorie: c.kategorie,
    name: c.product.name,
    brand: c.product.brand ?? null,
    price: priceOf(c),
    material: c.product.material ?? c.product.pageMaterial ?? null,
    shop: c.product.shop ?? null,
  }));

// Planen → suchen (mit No-Go-Filter) → Stylist prüft (Veto) → Ersatz suchen → nochmal prüfen.
// mode.request gesetzt → Spontananfrage: 1 „Outfit“ mit 4 Varianten statt 3 Outfits.
export async function buildSelection(
  ctx: DeliveryContext,
  avoid: Set<string>,
  hooks: Hooks,
  mode?: { request: RequestInput; owned: string[] },
): Promise<Selection | { error: string }> {
  const minItems = mode ? 1 : 4;
  const purpose = mode ? "anfrage" : "lieferung";
  const noGos = noGoList(ctx);
  const vetoed: Selection["vetoed"] = [];
  const opts: SearchOpts = {
    person: ctx.person,
    noGos,
    terms: noGoTerms(noGos),
    blocked: ctx.blocked || [],
    onAi: (ai, info) => void hooks.onAi(ai, `${purpose}-suche`, info),
    onReject: (name, reason) => vetoed.push({ name, reason: `${reason} (automatischer Filter)` }),
  };

  // 1. Planen
  await hooks.onStep?.(mode ? "Ich überlege, was genau zu deiner Anfrage passt …" : "Ich plane deine Outfits …");
  const planAi = await callAi(mode ? requestPlanPrompt(ctx, mode.request, mode.owned) : planPrompt(ctx), { timeoutMs: 90_000 });
  await hooks.onAi(planAi, `${purpose}-plan`);
  if (planAi.error) return { error: `Planung fehlgeschlagen: ${planAi.error}` };
  const outfits: PlanOutfit[] = (parseJson<Plan>(planAi.text)?.outfits || [])
    .filter((o) => o && Array.isArray(o.teile) && o.teile.length)
    .slice(0, mode ? 1 : 4)
    .map((o) => ({ ...o, teile: o.teile.slice(0, 5) }));
  if (!outfits.length) return { error: "Die Planung hat keine Outfits geliefert." };

  // 2. Suchen
  await hooks.onStep?.("Ich suche passende Teile in deutschen Shops …");
  let found = await findForOutfits(outfits, avoid, opts);
  if (found.length < minItems) return { error: `Es wurden zu wenige passende Teile gefunden (${found.length}). Bitte später erneut versuchen.` };

  // 3. Stylist prüft und schreibt – bei Veto: einmal Ersatz suchen, dann erneut prüfen
  let style: Style = {};
  let model = planAi.model;
  let checked: Chosen[] = found;
  for (let round = 1; round <= 2; round++) {
    await hooks.onStep?.(round === 1 ? "Ich prüfe jedes Teil und schreibe die Begründungen …" : "Ich prüfe die Ersatzteile …");
    checked = found;
    const styleAi = await callAi(stylePrompt(ctx, outfits, toInfo(checked), mode), { timeoutMs: 100_000 });
    await hooks.onAi(styleAi, `${purpose}-texte`, `Runde ${round}`);
    model = styleAi.model;
    style = (styleAi.error ? null : parseJson<Style>(styleAi.text)) || {};
    const rejected = checked.filter((_, i) => style.teile?.[`t${i + 1}`]?.passt === false);
    if (!rejected.length) break;
    for (const r of rejected) {
      const i = checked.indexOf(r);
      vetoed.push({ name: `${r.product.brand ?? ""} ${r.product.name}`.trim(), reason: style.teile?.[`t${i + 1}`]?.veto_grund || "passt nicht zum Profil" });
    }
    if (round === 2) break; // Auch der Ersatz passt nicht → diese Teile fallen weg
    await hooks.onStep?.(`Ich ersetze ${rejected.length} ${rejected.length === 1 ? "Teil, das" : "Teile, die"} nicht zu dir ${rejected.length === 1 ? "passt" : "passen"} …`);
    const used = new Set([...avoid, ...checked.map((c) => c.product.url)]);
    const replacements = await replaceSlots(outfits, rejected, used, opts);
    // Ohne Ersatz fallen die abgelehnten Teile weg; die Texte der übrigen werden in Runde 2 neu geschrieben.
    found = dedupe([...checked.filter((c) => !rejected.includes(c)), ...replacements]);
  }

  // Texte gehören zur zuletzt geprüften Liste (Schlüssel t1, t2, … = Position darin)
  const info = toInfo(checked);
  const items = checked
    .map((chosen, i) => ({ chosen, info: info[i], text: style.teile?.[`t${i + 1}`] || {} }))
    .filter((x) => x.text.passt !== false);
  return { outfits, items, style, vetoed, model };
}
