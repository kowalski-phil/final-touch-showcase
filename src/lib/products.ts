import "server-only";

// Produktseiten prüfen und Bilder beschaffen (aus dem Machbarkeitstest übernommen).
// Wichtig: Shops, die automatische Abrufe sperren, werden NICHT umgangen.

const USER_AGENT = "Mozilla/5.0 (compatible; FinalTouch/0.1; private use)";

export type RawProduct = {
  name?: string;
  brand?: string | null;
  price_eur?: number | null;
  shop?: string | null;
  url?: string;
  image_url?: string | null;
  material?: string | null;
  ships_from?: string | null;
  why?: string | null;
  style_tag?: string | null;
};

export type CheckedProduct = RawProduct & {
  url: string;
  name: string;
  imageUrl: string | null;
  pagePrice: number | null;
  pageMaterial: string | null;
  linkStatus: number | null;
  blocked: boolean;
};

async function fetchWithTimeout(url: string, ms: number) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "de-DE,de;q=0.9" },
      cache: "no-store",
    });
  } finally {
    clearTimeout(t);
  }
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

function metaTags(html: string) {
  const out: Record<string, string> = {};
  for (const tag of html.match(/<meta\s[^>]*>/gi) || []) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) attrs[m[1].toLowerCase()] = m[3] ?? m[4];
    const key = (attrs.property || attrs.name || attrs.itemprop || "").toLowerCase();
    if (key && attrs.content && !(key in out)) out[key] = decode(attrs.content);
  }
  return out;
}

type Json = Record<string, unknown>;

function jsonLdProduct(html: string) {
  const nodes: Json[] = [];
  for (const b of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const flat = (n: unknown): void => {
        if (Array.isArray(n)) return n.forEach(flat);
        if (n && typeof n === "object") {
          const o = n as Json;
          nodes.push(o);
          if (o["@graph"]) flat(o["@graph"]);
          if (o.hasVariant) flat(o.hasVariant);
        }
      };
      flat(JSON.parse(b[1].trim()));
    } catch {}
  }
  const isType = (n: Json, t: string) => ([] as unknown[]).concat(n["@type"] || []).includes(t);
  const p = nodes.find((n) => isType(n, "Product")) || nodes.find((n) => isType(n, "ProductGroup"));
  if (!p) return null;
  const offers = ([] as Json[]).concat((p.offers as Json) || []).flatMap((o) => (o?.offers ? ([] as Json[]).concat(o.offers as Json) : [o]));
  const o = offers[0] || {};
  const img = ([] as unknown[]).concat(p.image || [])[0] as string | Json | undefined;
  return {
    image: typeof img === "string" ? img : ((img?.url || img?.contentUrl) as string) || null,
    price: Number(o.price ?? o.lowPrice ?? NaN) || null,
    material: typeof p.material === "string" ? p.material : null,
  };
}

async function imageLoads(url: string | null | undefined): Promise<boolean> {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    const res = await fetchWithTimeout(url, 12_000);
    const ok = res.ok && (res.headers.get("content-type") || "").startsWith("image/");
    await res.body?.cancel();
    return ok;
  } catch {
    return false;
  }
}

// Prüft ein Produkt und beschafft ein Bild:
// 1. Bild von der Shopseite, 2. Bild-URL der KI, 3. kein Bild.
export async function checkProduct(p: RawProduct): Promise<CheckedProduct | null> {
  if (!p.url || !/^https?:\/\//i.test(p.url) || !p.name) return null;
  let linkStatus: number | null = null;
  let pageImage: string | null = null;
  let pagePrice: number | null = null;
  let pageMaterial: string | null = null;
  try {
    const res = await fetchWithTimeout(p.url, 15_000);
    linkStatus = res.status;
    if (res.ok && (res.headers.get("content-type") || "").includes("html")) {
      const html = await res.text();
      const meta = metaTags(html);
      const ld = jsonLdProduct(html);
      pageImage = ld?.image || meta["og:image"] || null;
      if (pageImage && pageImage.startsWith("//")) pageImage = "https:" + pageImage;
      pagePrice = ld?.price ?? (Number(meta["product:price:amount"] || meta["og:price:amount"]) || null);
      pageMaterial = ld?.material ?? null;
    } else {
      await res.body?.cancel();
    }
  } catch {
    linkStatus = null;
  }
  const blocked = linkStatus !== null && [401, 403, 429, 503].includes(linkStatus);
  // Echt kaputte Links (404, 410, Umleitung ins Leere) aussortieren
  if (linkStatus !== null && !blocked && linkStatus >= 400) return null;

  let imageUrl: string | null = null;
  if (await imageLoads(pageImage)) imageUrl = pageImage;
  else if (await imageLoads(p.image_url)) imageUrl = p.image_url!;

  return { ...p, url: p.url, name: p.name, imageUrl, pagePrice, pageMaterial, linkStatus, blocked };
}
