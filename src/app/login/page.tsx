"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, ErrorText } from "@/components/AuthCard";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError("Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.");
      setBusy(false);
      return;
    }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") router.replace("/login/code");
    else if (aal?.currentLevel === "aal2") router.replace("/");
    else router.replace("/login/2fa-einrichten");
    router.refresh();
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return (
      <AuthCard title="Fast geschafft" subtitle="Die Verbindung zur Datenbank fehlt noch.">
        <p className="text-sm leading-relaxed text-mute">
          Trage <span className="font-mono text-text">NEXT_PUBLIC_SUPABASE_URL</span> und{" "}
          <span className="font-mono text-text">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> in die Datei <span className="font-mono text-text">.env.local</span> ein und
          starte die App neu. Details stehen in <span className="font-mono text-text">EINRICHTUNG.md</span>.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Anmelden">
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block">
          <span className="eyebrow">E-Mail</span>
          <input className="field mt-1.5" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="eyebrow">Passwort</span>
          <input className="field mt-1.5" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn-gold w-full" disabled={busy}>
          {busy ? "Einen Moment …" : "Weiter"}
        </button>
        <ErrorText>{error}</ErrorText>
      </form>
    </AuthCard>
  );
}
