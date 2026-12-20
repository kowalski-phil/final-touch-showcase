"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Purchase = { id: string; purchased_on: string } | null;

// „Gekauft“ markieren – mit optionaler Größe und bezahltem Preis. Wieder rücknehmbar.
export function BuyButton({ itemId, deliveryId, defaultPrice, purchase }: { itemId: string; deliveryId: string; defaultPrice: number | null; purchase: Purchase }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState("");
  const [price, setPrice] = useState(defaultPrice != null ? String(defaultPrice).replace(".", ",") : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/gekauft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, deliveryId, size, pricePaid: Number(price.replace(",", ".")) }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Fehlgeschlagen");
    setOpen(false);
    router.refresh();
  }

  async function undo() {
    if (!purchase) return;
    setBusy(true);
    await fetch(`/api/gekauft/${purchase.id}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  if (purchase) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-ok/40 px-3 py-2 text-sm">
        <span className="text-ok">✓ Gekauft am {new Date(purchase.purchased_on).toLocaleDateString("de-DE")}</span>
        <button onClick={undo} disabled={busy} className="text-xs text-mute hover:text-bad">
          rückgängig
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn-ghost w-full">
        Gekauft
      </button>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-line p-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-mute">
          Größe (optional)
          <input value={size} onChange={(e) => setSize(e.target.value)} placeholder="z. B. L" className="field mt-1" />
        </label>
        <label className="text-xs text-mute">
          Bezahlt (€)
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className="field mt-1" />
        </label>
      </div>
      <p className="text-xs text-mute">In ca. 3–4 Wochen frage ich dich, wie es nach dem Waschen aussieht.</p>
      <div className="flex gap-2">
        <button onClick={save} disabled={busy} className="btn-gold flex-1">
          {busy ? "Speichere …" : "Speichern"}
        </button>
        <button onClick={() => setOpen(false)} className="btn-ghost">
          Abbrechen
        </button>
      </div>
      {error && <div className="text-xs text-bad">{error}</div>}
    </div>
  );
}
