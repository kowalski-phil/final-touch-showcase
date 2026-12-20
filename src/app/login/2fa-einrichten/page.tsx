"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, ErrorText } from "@/components/AuthCard";

export default function EnrollPage() {
  const router = useRouter();
  const started = useRef(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return router.replace("/login");
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp.some((f) => f.status === "verified")) return router.replace("/login/code");
      // Abgebrochene, unbestätigte Versuche aufräumen
      for (const f of factors?.all.filter((f) => f.status === "unverified") || []) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      // issuer = Name, den die Authenticator-App anzeigt (sonst stünde dort die Internetadresse)
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Final Touch", issuer: "Final Touch" });
      if (error) return setError(error.message);
      setFactorId(data.id);
      setQr(data.totp.qr_code);
      setSecret(data.totp.secret);
      setUri(data.totp.uri);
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
      setError("Der Code stimmt nicht. Bitte den aktuellen Code aus der App eingeben.");
      setBusy(false);
      return;
    }
    // Volle Seitenladung statt replace + refresh: Der Server sieht so sicher die neue,
    // 2FA-bestätigte Sitzung, und es gibt kein Wettrennen zwischen zwei Navigationen.
    window.location.replace("/");
  }

  return (
    <AuthCard title="Zweiter Schutz für dein Konto" subtitle="Einmalig einrichten: Danach fragt Final Touch bei jeder Anmeldung zusätzlich nach einem 6-stelligen Code aus einer App auf deinem Handy.">
      <ol className="mb-5 space-y-3 text-sm leading-relaxed">
        <li>
          <span className="text-gold">1.</span> Installiere auf deinem Handy die kostenlose App <strong>Google Authenticator</strong>:{" "}
          <a href="https://apps.apple.com/app/google-authenticator/id388497605" target="_blank" rel="noopener noreferrer" className="text-gold underline">
            iPhone
          </a>{" "}
          ·{" "}
          <a href="https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2" target="_blank" rel="noopener noreferrer" className="text-gold underline">
            Android
          </a>
        </li>
        <li>
          <span className="text-gold">2.</span> Öffne die App, tippe auf <strong>+</strong> und scanne den QR-Code unten.
          <span className="block text-xs text-mute">Du bist gerade selbst am Handy? Dann tippe auf „In Authenticator öffnen“ oder kopiere den Schlüssel und füge ihn in der App von Hand ein.</span>
        </li>
        <li>
          <span className="text-gold">3.</span> In der App erscheint „Final Touch“ mit einem 6-stelligen Code. Gib ihn unten ein – fertig.
        </li>
      </ol>
      <div className="flex justify-center rounded-lg bg-white p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr ? <img src={qr} alt="QR-Code für die Authenticator-App" className="h-48 w-48" /> : <div className="h-48 w-48 animate-pulse bg-neutral-200" />}
      </div>
      {secret && (
        <div className="mt-3 space-y-2 text-center text-xs text-mute">
          {uri && (
            <a href={uri} className="btn-ghost w-full">
              In Authenticator öffnen
            </a>
          )}
          <p className="break-all">
            Schlüssel zum Eingeben von Hand: <span className="font-mono text-text">{secret}</span>{" "}
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(secret).catch(() => {});
                setCopied(true);
              }}
              className="text-gold underline"
            >
              {copied ? "kopiert ✓" : "kopieren"}
            </button>
          </p>
        </div>
      )}
      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <label className="block">
          <span className="eyebrow">Code aus der App</span>
          <input
            className="field mt-1.5 text-center font-mono text-2xl tracking-[0.5em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <button className="btn-gold w-full" disabled={busy || !factorId || code.replace(/\s/g, "").length !== 6}>
          {busy ? "Prüfe …" : "Aktivieren"}
        </button>
        <ErrorText>{error}</ErrorText>
      </form>
    </AuthCard>
  );
}
