# Final Touch – Einrichtung (Bauphase ①)

Diese Schritte sind einmalig nötig. Danach läuft alles in der App.

## 1. Datenbank anlegen (Supabase)

1. Öffne das Supabase Studio deiner Instanz und darin den **SQL-Editor**.
2. Kopiere den kompletten Inhalt von [`supabase/001_phase1.sql`](supabase/001_phase1.sql) hinein und führe ihn aus.
   - Das Skript legt 4 Tabellen an: `ft_profiles`, `ft_items`, `ft_swipes`, `ft_ai_usage`. Das Präfix `ft_` sorgt dafür, dass sie sich nicht mit anderen Projekten auf deiner Instanz vermischen.
   - **Schutz:** Jede Zeile gehört genau einem Nutzer, und gelesen werden darf **erst nach bestandener 2FA**. Das prüft die Datenbank selbst, nicht nur die App.
   - Du kannst das Skript gefahrlos mehrfach ausführen.

## 2. Deinen Login anlegen

- Lege im Supabase Studio unter *Authentication* einen Nutzer mit deiner E-Mail und einem starken Passwort an. Bestätige die E-Mail direkt dort, falls das angeboten wird.
- **Empfehlung:** Schalte öffentliche Registrierungen auf deiner Instanz ab. In selbst gehosteten Installationen geht das meist über die Variable `DISABLE_SIGNUP=true` in der Supabase-`.env`, danach Supabase neu starten. Sonst könnte sich jeder, der die URL kennt, ein Konto anlegen. Eure Daten sähe er trotzdem nicht, dafür sorgt die Zeilen-Sicherheit.
- 2FA per Authenticator-App (TOTP) ist bei selbst gehostetem Supabase standardmäßig aktiv. Einrichten musst du dafür nichts.

## 3. Zugangsdaten eintragen

Öffne `.env.local` in diesem Ordner und trage ein:

| Variable | Woher |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Die HTTPS-Adresse deiner Supabase-Instanz (die API, z. B. `https://supabase.deine-domain.de`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Der „anon“-Schlüssel aus der Supabase-`.env` (`ANON_KEY`) |
| `OPENROUTER_API_KEY` | Schon eingetragen (aus dem Machbarkeitstest übernommen) |

Den `service_role`-Schlüssel brauchen wir **nicht**. Er gehört nie in diese App.

## 4. Starten (lokal)

```powershell
npm run dev
```

Dann <http://localhost:3000> öffnen. Beim ersten Login führt dich die App durch die Einrichtung der 2FA (QR-Code scannen).

## Kosten

- Ein Nachladen des Swipe-Stapels besteht aus 3 KI-Suchen parallel. Das kostet etwa $0,30 und bringt etwa 4–8 Karten mit Bild.
- Für das erste Swipen mit 60 Karten rechnen wir mit grob $3–5.
- **Kostenbremse:** Ab `AI_MONTHLY_LIMIT_USD` (Standard: $15) pro Monat stoppt die App alle KI-Aufrufe. Der aktuelle Stand steht auf der Übersichtsseite.

---

# Online-Betrieb auf Vercel (automatische Monatsauswahl)

Damit die Monatsauswahl am Liefertag auch dann bereitliegt, wenn dein PC aus ist, läuft die App auf Vercel. Dort ruft ein Zeitplan-Job jeden Morgen um 6 Uhr deutscher Zeit `/api/zeitplan/monatsauswahl` auf. Der Job startet die Auswahl nur, wenn der Liefertag erreicht ist und es für den Monat noch keine gibt. Ein mehrfaches Auslösen schadet also nicht.

## 1. Datenbank absichern

Führe [`supabase/006_sicherheit_zeitplan.sql`](supabase/006_sicherheit_zeitplan.sql) im SQL-Editor aus. Das Skript macht zwei Dinge:
- Es entzieht der Rolle `anon` (nicht angemeldet) alle Rechte an den `ft_`-Tabellen.
- Es legt die Mini-Rolle `ft_scheduler` für den Zeitplan-Job an. Diese Rolle darf nur die `ft_`-Tabellen lesen, ergänzen und ändern, aber nichts löschen und nichts anderes auf deiner Instanz sehen.

## 2. Schlüssel für den Zeitplan-Job erzeugen

1. Das `JWT_SECRET` steht in der Supabase-`.env` auf deinem Server.
2. Im Ordner `final-touch` ausführen:
   ```powershell
   node scripts/mint-scheduler-token.mjs
   ```
3. Das Skript fragt verdeckt nach dem `JWT_SECRET` und trägt den neuen Schlüssel als `SUPABASE_SCHEDULER_TOKEN` in `.env.local` ein. Außerdem zeigt es den Schlüssel an, damit du ihn bei Vercel eintragen kannst. Das `JWT_SECRET` selbst wird nirgends gespeichert.
4. Prüfen:
   ```powershell
   npm run test:zugang
   ```
   Bei `anon` muss überall „gesperrt“ stehen, bei `ft_scheduler` „lesbar“ und „Löschen verboten“.

## 3. Projekt bei Vercel anlegen

1. Importiere bei Vercel dein GitHub-Repo (z. B. deinen Fork) als neues Projekt. Das Framework (Next.js) erkennt Vercel selbst.
2. Trage diese Umgebungsvariablen ein:

| Variable | Wert |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | wie in `.env.local` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | wie in `.env.local` |
| `OPENROUTER_API_KEY` | wie in `.env.local` |
| `OPENROUTER_MODEL` | wie in `.env.local` |
| `AI_MONTHLY_LIMIT_USD` | `15` |
| `SUPABASE_SCHEDULER_TOKEN` | Ausgabe aus Schritt 2 |
| `CRON_SECRET` | ein neues Zufallsgeheimnis, z. B. von `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

3. Deployen. Der Zeitplan steht in [`vercel.json`](vercel.json) und wird beim Deploy automatisch angelegt.

## 4. Testen

- Melde dich auf der Vercel-Adresse an. Passwort und 2FA sind dieselben wie lokal.
- Im Vercel-Projekt unter **Schedules** kannst du den Job „monatsauswahl“ einmal von Hand starten. Gibt es für den laufenden Monat schon eine Auswahl, antwortet er nur mit „existiert schon“ und es entstehen keine Kosten.
