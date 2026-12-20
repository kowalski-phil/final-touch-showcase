import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser, createClient } from "@/lib/supabase/server";
import { MobileNav } from "@/components/MobileNav";

// Private, personalisierte Seite: wird pro Anfrage gerendert (kein Vorab-Rendern, keine Sofort-Navigation).
export const instant = false;

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const NAV = [
  { href: "/", label: "Übersicht" },
  { href: "/auswahl", label: "Auswahl" },
  { href: "/anfrage", label: "Anfrage" },
  { href: "/gekauft", label: "Gekauft" },
  { href: "/swipen", label: "Swipen" },
  { href: "/profil", label: "Mein Stil" },
  { href: "/einrichtung", label: "Einstellungen" },
];

// Nutzerdaten (Cookies) werden innerhalb von <Suspense> gelesen – so bleibt der Rahmen sofort sichtbar.
async function AuthGate({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <>{children}</>;
}

function Loading() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-gold" />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="relative border-b border-line/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8 sm:py-5">
          <Link href="/" className="font-serif text-xl tracking-[0.12em] sm:text-2xl">
            FINAL <span className="text-gold">TOUCH</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-mute lg:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="transition hover:text-gold">
                {n.label}
              </Link>
            ))}
            <form action={signOut}>
              <button className="transition hover:text-gold">Abmelden</button>
            </form>
          </nav>
          <MobileNav items={NAV} signOut={signOut} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <Suspense fallback={<Loading />}>
          <AuthGate>{children}</AuthGate>
        </Suspense>
      </main>
    </div>
  );
}
