# Final Touch – Backlog

Wünsche und Ideen, die (noch) nicht umgesetzt sind. Der Betreiber entscheidet, was wann drankommt.

## Offen

- [ ] **No-Go-Kommentare sofort berücksichtigen:** die letzten Nein-Gründe und Kommentare direkt an die Swipe-Suche übergeben, statt erst nach dem nächsten Profil-Update (alle 20 Swipes). *(19.12.2026, „später“)*
- [ ] **E-Mail, wenn die Monatsauswahl fertig ist:** Der Zeitplan-Job auf Vercel stellt die Auswahl schon automatisch zusammen. Für eine Benachrichtigung bräuchte es einen Mail-Dienst wie Resend mit eigenem Konto und Schlüssel. *(19.12.2026, Backlog)*
- [ ] **Qualität der Monatsauswahl schärfen:** Im Test tauchten neben guten Marken (Selected Homme, Camel Active) auch einfachere auf (Next, GALERIA-Eigenmarke). Man könnte eine Marken-Whitelist bzw. -Blacklist führen oder die Mindestpreise je Kategorie anheben. *(19.12.2026)*
## Erledigt

- [x] **Jahreszeit beachten** bei der Suche: im Winter keine kurzen Hosen, im August keine dicken Jacken. *(umgesetzt am 19.12.2026)*
- [x] **Zugriff für „anon“ entziehen:** per `006_sicherheit_zeitplan.sql`. *(umgesetzt am 19.12.2026)*
- [x] **Monatsauswahl ganz automatisch:** Zeitplan-Job auf Vercel (täglich 6 Uhr), eigene Mini-Rolle `ft_scheduler` statt `service_role`. *(umgesetzt am 19.12.2026)*
- [x] **Sprechender Name in Google Authenticator:** `issuer: "Final Touch"` beim Einrichten der 2FA. Gilt für neu eingerichtete 2FA. *(umgesetzt am 20.12.2026)*
- [x] **Weitere Nutzer, Damen- und Herrenmode:** Stil-Fragebogen zum Einstieg, Prompts und Swipe-Suche aus dem Profil statt fest im Code, Damenmaße, Kategorie „Kleider & Röcke“, Kosten nicht mehr in der App (Skript `npm run kosten`). *(umgesetzt am 20.12.2026)*
