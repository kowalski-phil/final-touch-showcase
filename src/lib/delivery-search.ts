import "server-only";
import { callAi, parseJson, type AiResult } from "./openrouter";
import { checkProduct, type CheckedProduct, type RawProduct } from "./products";
import { hitsNoGo, searchPrompt, type PlanOutfit, type PlanSlot } from "./delivery-prompts";
import type { Person } from "./person";
import { isBlocked, type BlockEntry } from "./blocklist";

export type Chosen = { outfitIndex: number; slotIndex: number; kategorie: string; product: CheckedProduct };
type Candidate = RawProduct & { teil?: number };
export type SearchOpts = { person: Person; noGos: string[]; terms: string[]; blocked: BlockEntry[]; onAi: (ai: AiResult, info: string) => void; onReject?: (name: string, reason: string) => void };

// Sucht für ein Outfit (bzw. für einzelne offene Teile) Produkte und prüft die Links.
async function searchSlots(outfit: PlanOutfit, slots: { slot: PlanSlot; index: number }[], avoid: Set<string>, opts: SearchOpts, label: string) {
  const sub: PlanOutfit = { ...outfit, teile: slots.map((s) => s.slot) };
  const ai = await callAi(searchPrompt(opts.person, sub, [...avoid], opts.noGos, opts.blocked), { webSearch: true, maxToolCalls: 10 });
  opts.onAi(ai, `${label}: ${slots.length} Teile`);
  const raw = parseJson<Candidate[] | { products: Candidate[] }>(ai.text);
  const candidates = Array.isArray(raw) ? raw : raw?.products || [];
  return Promise.all(
    slots.map(async ({ slot, index }, i) => {
      const forSlot = candidates.filter((c) => {
        if (Number(c.teil) !== i + 1 || !c.url || avoid.has(c.url)) return false;
        // Wörtlicher No-Go-Treffer (z. B. „Workwear“ im Namen) → sofort raus
        const hit = hitsNoGo(`${c.name ?? ""} ${c.material ?? ""}`, opts.terms);
        if (hit) opts.onReject?.(c.name ?? c.url, `No-Go „${hit}“`);
        // Marke steht für diese Kategorie auf der Sperrliste → raus
        const blocked = !hit && isBlocked(c.brand, slot.kategorie, opts.blocked);
        if (blocked) opts.onReject?.(`${c.brand} ${c.name ?? ""}`.trim(), "Marke für diese Kategorie gesperrt");
        return !hit && !blocked;
      });
      const checked = (await Promise.all(forSlot.map((c) => checkProduct(c)))).filter(Boolean) as CheckedProduct[];
      // Auch der echte Name von der Shop-Seite kann ein No-Go enthalten
      const clean = checked.filter((c) => !hitsNoGo(`${c.name} ${c.pageMaterial ?? ""}`, opts.terms) && !isBlocked(c.brand, slot.kategorie, opts.blocked));
      const pick = clean.find((c) => c.imageUrl) || clean[0];
      return { index, kategorie: slot.kategorie, pick: pick ?? null };
    }),
  );
}

function toChosen(oi: number, results: Awaited<ReturnType<typeof searchSlots>>): Chosen[] {
  return results.filter((r) => r.pick).map((r) => ({ outfitIndex: oi, slotIndex: r.index, kategorie: r.kategorie, product: r.pick! }));
}

function dedupe(list: Chosen[]) {
  const seen = new Set<string>();
  return list
    .sort((a, b) => a.outfitIndex - b.outfitIndex || a.slotIndex - b.slotIndex)
    .filter((c) => (seen.has(c.product.url) ? false : (seen.add(c.product.url), true)));
}

// Alle Outfits parallel suchen; Teile ohne Treffer bekommen einen zweiten Versuch.
export async function findForOutfits(outfits: PlanOutfit[], avoid: Set<string>, opts: SearchOpts): Promise<Chosen[]> {
  const perOutfit = await Promise.all(
    outfits.map(async (outfit, oi) => {
      const all = outfit.teile.map((slot, index) => ({ slot, index }));
      const first = await searchSlots(outfit, all, avoid, opts, `Outfit ${oi + 1}`);
      const missing = all.filter((s) => !first.find((r) => r.index === s.index)?.pick);
      let second: typeof first = [];
      if (missing.length) {
        const used = new Set([...avoid, ...first.flatMap((r) => (r.pick ? [r.pick.url] : []))]);
        second = await searchSlots(outfit, missing, used, opts, `Outfit ${oi + 1} (2. Versuch)`);
      }
      return toChosen(oi, [...first, ...second]);
    }),
  );
  return dedupe(perOutfit.flat());
}

// Ersatz für abgelehnte Teile (Veto des Stylisten): ein neuer Suchauftrag pro betroffenem Outfit.
export async function replaceSlots(outfits: PlanOutfit[], rejected: Chosen[], avoid: Set<string>, opts: SearchOpts): Promise<Chosen[]> {
  const byOutfit = new Map<number, number[]>();
  for (const r of rejected) byOutfit.set(r.outfitIndex, [...(byOutfit.get(r.outfitIndex) || []), r.slotIndex]);
  const results = await Promise.all(
    [...byOutfit].map(async ([oi, slotIdx]) => {
      const slots = slotIdx.map((index) => ({ slot: outfits[oi].teile[index], index }));
      return toChosen(oi, await searchSlots(outfits[oi], slots, avoid, opts, `Outfit ${oi + 1} (Ersatz nach Veto)`));
    }),
  );
  return results.flat();
}

export { dedupe };
