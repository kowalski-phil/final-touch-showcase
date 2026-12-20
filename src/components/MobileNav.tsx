"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string };

// Menü fürs Handy: ein Knopf mit drei Strichen klappt die Liste der Seiten auf.
export function MobileNav({ items, signOut }: { items: NavItem[]; signOut: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const pathname = usePathname();
  // Nach einem Seitenwechsel ist das Menü automatisch wieder zu
  const isOpen = open && openedOn === pathname;

  return (
    <div className="lg:hidden">
      <button
        onClick={() => {
          setOpen(!isOpen);
          setOpenedOn(pathname);
        }}
        aria-label={isOpen ? "Menü schließen" : "Menü öffnen"}
        aria-expanded={isOpen}
        className="flex h-10 w-10 items-center justify-center rounded-md border border-line text-mute transition hover:text-gold"
      >
        {isOpen ? (
          <span className="text-2xl leading-none">×</span>
        ) : (
          <span className="flex flex-col gap-[5px]">
            <span className="block h-px w-5 bg-current" />
            <span className="block h-px w-5 bg-current" />
            <span className="block h-px w-5 bg-current" />
          </span>
        )}
      </button>

      {isOpen && (
        <nav className="absolute inset-x-0 top-full z-50 border-b border-line bg-bg/95 px-5 pb-5 pt-2 backdrop-blur">
          <ul className="divide-y divide-line/60">
            {items.map((n) => {
              const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setOpen(false)} className={`block py-3.5 text-lg ${active ? "text-gold" : "text-text"}`}>
                    {n.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <form action={signOut}>
                <button className="block w-full py-3.5 text-left text-lg text-mute">Abmelden</button>
              </form>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
