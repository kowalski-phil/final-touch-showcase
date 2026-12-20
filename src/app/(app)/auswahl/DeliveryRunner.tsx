"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Startet eine Monatsauswahl (oder beobachtet eine laufende) und zeigt den Fortschritt.
export function DeliveryRunner({
  runningId,
  autoStart = false,
  label = "Auswahl zusammenstellen",
}: {
  runningId?: string | null;
  autoStart?: boolean;
  label?: string;
}) {
  const router = useRouter();
  const [id, setId] = useState<string | null>(runningId ?? null);
  const [step, setStep] = useState<string | null>(runningId ? "Läuft …" : null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  async function start() {
    setError(null);
    setStep("Wird gestartet …");
    const res = await fetch("/api/lieferung", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStep(null);
      return setError(data.error || "Konnte nicht starten");
    }
    setId(data.id);
  }

  // Automatisch starten, wenn die Auswahl fällig ist
  useEffect(() => {
    if (autoStart && !runningId && !started.current) {
      started.current = true;
      void start();
    }
  }, [autoStart, runningId]);

  // Fortschritt abfragen
  useEffect(() => {
    if (!id) return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/lieferung/${id}`);
      const data = await res.json().catch(() => ({}));
      if (data.status === "generating") setStep(data.step || "Läuft …");
      else {
        clearInterval(timer);
        if (data.status === "failed") {
          setStep(null);
          setError(data.error || "Fehlgeschlagen");
        }
        router.refresh();
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [id, router]);

  if (step) {
    return (
      <div className="flex items-center gap-4 rounded-xl border border-gold/40 bg-gold-soft p-6">
        <div className="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-line border-t-gold" />
        <div>
          <div className="font-serif text-xl">{step}</div>
          <div className="text-xs text-mute">Das dauert etwa 2–4 Minuten. Du kannst die Seite offen lassen oder später wiederkommen.</div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <button onClick={start} className="btn-gold">
        {label}
      </button>
      {error && <div className="mt-2 text-sm text-bad">{error}</div>}
    </div>
  );
}
