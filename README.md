# Final Touch – KI-Stylistin für den eigenen Kleiderschrank

Eine persönliche Web-App, die wie ein Personal Stylist arbeitet: Sie lernt deinen Geschmack per Swipen kennen, stellt einmal im Monat eine Auswahl von rund 10 Teilen aus echten Online-Shops zusammen und beantwortet spontane Wünsche wie „Neuer Pulli, eher dunkel, max. 80 €“. Ohne Abo-Boxen, ohne Rücksendungen: Die App schlägt vor, gekauft wird direkt im Shop.

Gebaut als privates Projekt für zwei Personen, komplett mit [Claude Code](https://claude.com/claude-code) – vom Machbarkeitstest bis zum Deployment.

## Was die App kann

- **Stil-Fragebogen zum Einstieg:** Damen- oder Herrenmode, Altersgruppe, gewünschte Wirkung, Stilrichtungen mit Beispielen, Anlässe, Farben, Lieblingsmarken, Budget. Alles zum Antippen – kein leeres Blatt.
- **Swipen:** Die KI sucht passende Teile im Web (mit Bild, Preis und geprüftem Link). Ja/Nein plus optionaler Grund. Nach 60 Swipes wechselt die Suche vom Erkunden ins Verfeinern.
- **Geschmacksprofil:** Aus allen Swipes, Umfragen und Käufen entsteht ein lesbares Profil – inklusive No-Gos, die danach streng herausgefiltert werden.
- **Monatsauswahl:** 3 Outfits mit 10–12 Teilen, bewusst etwas über dem Budget, damit man auswählen kann. Läuft automatisch per Zeitplan am gewünschten Tag.
- **Spontane Anfragen:** Freitext rein, 4 passende Varianten raus.
- **Feedback-Schleife:** Kurze Umfrage zu jeder Auswahl („mehr davon“ / „weniger davon“), Rückfrage nach der ersten Wäsche gekaufter Teile, Sperrliste für Marken oder Kategorien.
- **Maße & Größen** je Abteilung, damit die Größen passen.

## Wie es unter der Haube funktioniert

```
Profil + Feedback ─▶ Plan (KI) ─▶ Websuche je Outfit (KI) ─▶ No-Go- & Sperrlisten-Filter
                                                                 │
                    Speichern ◀─ Ersatz für verworfene Teile ◀─ Stylisten-Veto (KI)
```

- **Next.js 16** (App Router, Server Actions), **React 19**, **Tailwind 4**
- **Supabase** (selbst gehostet): Postgres, Auth mit **Pflicht-2FA (TOTP)**
- **OpenRouter** (Responses API mit Websuche) als KI-Zugang
- **Vercel** fürs Hosting, **Vercel Schedules** für die automatische Monatsauswahl

## Sicherheit

- **Row Level Security:** Jede Zeile gehört genau einem Nutzer. Gelesen werden darf erst nach bestandener 2FA – das prüft die Datenbank selbst (`aal2`-Policy), nicht nur die App.
- **Kein `service_role`-Schlüssel in der App.** Der Zeitplan-Job nutzt eine eigene Mini-Rolle `ft_scheduler`, die nur die `ft_`-Tabellen lesen, ergänzen und ändern darf – nichts löschen, nichts anderes sehen.
- Der öffentliche `anon`-Zugang ist für alle Tabellen gesperrt (`npm run test:zugang` prüft das).
- Monatliches KI-Kostenlimit pro Person; Kosten sind in der App unsichtbar und nur für den Betreiber per `npm run kosten` abrufbar.

## Selbst aufsetzen

Voraussetzungen: eine Supabase-Instanz, ein OpenRouter-Konto, optional Vercel.

1. Repo klonen, `npm install`
2. `.env.example` nach `.env.local` kopieren und ausfüllen
3. Die SQL-Dateien in `supabase/` der Reihe nach im SQL-Editor ausführen
4. `npm run dev`

Details (Zeitplan-Schlüssel, Vercel, Nutzer anlegen) stehen in [EINRICHTUNG.md](EINRICHTUNG.md).

**Kosten:** Eine Swipe-Suche kostet ca. 0,10–0,15 $, eine Monatsauswahl ca. 1–2 $. Im ersten Monat lagen wir inklusive Entwicklung und Tests bei rund 7 $ pro Person.

## Hinweise

- Privates Hobbyprojekt, keine Verbindung zu den vorgeschlagenen Shops oder Marken. Die App setzt nur Links, sie kauft nichts.
- Dies ist ein bereinigter Schnappschuss des privaten Arbeits-Repos.
- Lizenz: [MIT](LICENSE)
