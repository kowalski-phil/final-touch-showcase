"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, ErrorText } from "@/components/AuthCard";

export default function CodePage() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) return setError(error.message);
      const totp = data.totp.find((f) => f.status === "verified");
      if (!totp) return router.replace("/login/2fa-einrichten");
      setFactorId(totp.id);
    })();
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s/g, "") });
    if (error) {
      setError("Der Code stimmt nicht oder ist abgelaufen.");
      setBusy(false);
      return;
    }
    // Volle Seitenladung statt replace + refresh: Der Server sieht so sicher die neue,
    // 2FA-bestätigte Sitzung, und es gibt kein Wettrennen zwischen zwei Navigationen.
    window.location.replace("/");
  }

  return (
    <AuthCard title="Sicherheitscode" subtitle="Den 6-stelligen Code aus deiner Authenticator-App eingeben.">
      <form onSubmit={onSubmit} className="space-y-4">
        <input
          className="field text-center font-mono text-2xl tracking-[0.5em]"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          autoFocus
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <button className="btn-gold w-full" disabled={busy || !factorId || code.replace(/\s/g, "").length !== 6}>
          {busy ? "Prüfe …" : "Bestätigen"}
        </button>
        <ErrorText>{error}</ErrorText>
      </form>
    </AuthCard>
  );
}
