-- Final Touch · Bauphase ⑤: Umfrage zur Auswahl
-- Im Supabase SQL-Editor ausführen. Kann gefahrlos mehrfach laufen.

-- Pro Teil: „Künftig mehr davon“ / „Künftig weniger davon“
alter table public.ft_delivery_items add column if not exists vote text;
alter table public.ft_delivery_items drop constraint if exists ft_delivery_items_vote_check;
alter table public.ft_delivery_items add constraint ft_delivery_items_vote_check check (vote in ('mehr', 'weniger'));

-- Pro Auswahl: 2–3 Sätze Freitext und Zeitpunkt der Umfrage
alter table public.ft_deliveries add column if not exists feedback_text text;
alter table public.ft_deliveries add column if not exists feedback_at timestamptz;
