import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { io } from "next/cache";

export async function createClient() {
  // Supabase liest intern die Uhrzeit (Sitzungsablauf) – Next.js soll das pro Anfrage tun, nicht beim Vorab-Rendern.
  await io();
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // In Server Components nicht erlaubt – der Proxy erneuert die Sitzung.
        }
      },
    },
  });
}

// Liefert Client + Nutzer, aber nur mit bestandener 2FA (aal2). Sonst Umleitung.
export async function requireUser() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/login");
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect(aal?.nextLevel === "aal2" ? "/login/code" : "/login/2fa-einrichten");
  return { supabase, user: userData.user };
}

// Für API-Routen: statt Umleitung null zurückgeben.
export async function getUserForApi() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") return null;
  return { supabase, user: userData.user };
}
