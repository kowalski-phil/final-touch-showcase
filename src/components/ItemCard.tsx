import { BuyButton } from "./BuyButton";

export type CardItem = {
  id: string;
  category: string;
  name: string;
  brand: string | null;
  shop: string | null;
  url: string;
  image_url: string | null;
  price_eur: number | null;
  material: string | null;
};
export type CardText = { why: string | null; pairs_with: string | null; size_tip: string | null };

export const eur = (n: number | null | undefined) =>
  n == null ? "–" : `${Number(n).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

// Produktkarte für Auswahl und Spontananfrage: Bild, Marke, Preis, Begründung, „Passt zu“, Größe, Shop-Link, „Gekauft“.
export function ItemCard({ it, text, deliveryId, purchase }: { it: CardItem; text: CardText; deliveryId: string; purchase: { id: string; purchased_on: string } | null }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel">
      <div className="aspect-[4/5] bg-panel-2">
        {it.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={it.image_url} alt={it.name} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-mute">Kein Bild – im Shop ansehen</div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <div className="eyebrow">{it.brand || "Marke ?"}</div>
          <h3 className="mt-1 font-serif text-xl leading-snug">{it.name}</h3>
          <div className="mt-1 flex justify-between text-sm">
            <span className="text-gold">{eur(it.price_eur)}</span>
            <span className="text-mute">{it.shop}</span>
          </div>
          {it.material && <div className="mt-1 text-xs text-mute">{it.material}</div>}
        </div>
        {text.why && <p className="text-sm">{text.why}</p>}
        {text.pairs_with && (
          <p className="text-sm text-mute">
            <span className="text-text">Passt zu:</span> {text.pairs_with}
          </p>
        )}
        {text.size_tip && (
          <p className="text-sm text-mute">
            <span className="text-text">Größe:</span> {text.size_tip}
          </p>
        )}
        <div className="mt-auto space-y-2">
          <a href={it.url} target="_blank" rel="noopener noreferrer" className="btn-ghost block text-center">
            Im Shop ansehen ↗
          </a>
          <BuyButton itemId={it.id} deliveryId={deliveryId} defaultPrice={it.price_eur} purchase={purchase} />
        </div>
      </div>
    </article>
  );
}
