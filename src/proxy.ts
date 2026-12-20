import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Erneuert bei jedem Aufruf die Supabase-Sitzung und schickt Nicht-Angemeldete zum Login.
// Die eigentliche 2FA-Prüfung (aal2) passiert in requireUser() und per Row Level Security.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Noch nicht eingerichtet → nur die Login-Seite (mit Hinweis) zeigen
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    if (request.nextUrl.pathname.startsWith("/login")) return response;
    if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Supabase nicht eingerichtet" }, { status: 503 });
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const path = request.nextUrl.pathname;
  // Zeitplan-Job von Vercel: kommt ohne Login, prüft sein eigenes Geheimnis (CRON_SECRET) selbst.
  if (path.startsWith("/api/zeitplan/")) return response;

  const { data } = await supabase.auth.getUser();
  const isPublic = path.startsWith("/login");

  if (!data.user && !isPublic) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
