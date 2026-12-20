"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RefreshProfileButton({ disabled, hint }: { disabled: boolean; hint: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/profil", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Fehlgeschlagen");
    router.refresh();
  }

  return (
    <div className="text-right">
      <button onClick={run} disabled={disabled || busy} className="btn-ghost">
        {busy ? "Analysiere …" : "Profil aktualisieren"}
      </button>
      {hint && <div className="mt-1 text-xs text-mute">{hint}</div>}
      {error && <div className="mt-1 text-xs text-bad">{error}</div>}
    </div>
  );
}
