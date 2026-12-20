-- Final Touch · Sicherheit & Zeitplan
-- Im Supabase SQL-Editor ausführen. Kann gefahrlos mehrfach laufen.
-- Betrifft nur Tabellen mit dem Präfix ft_ – andere Projekte auf der Instanz bleiben unberührt.

-- ---------- 1. Rolle „anon“ (nicht angemeldet) komplett aussperren ----------
-- RLS lässt anon schon heute nichts sehen. Das hier ist die zweite Absicherung: anon hat gar keine Rechte mehr.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'ft\_%' loop
    execute format('revoke all on table public.%I from anon', t);
  end loop;
end $$;

-- ---------- 2. Mini-Rolle für den monatlichen Zeitplan-Job ----------
-- Der Job auf Vercel läuft ohne Login. Er bekommt eine eigene Rolle, die NUR die ft_-Tabellen
-- lesen, ergänzen und ändern darf (nicht löschen) und sonst nichts auf der Instanz.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'ft_scheduler') then
    create role ft_scheduler nologin noinherit;
  end if;
end $$;

-- Die API (PostgREST) darf in diese Rolle wechseln, wenn ein passender Schlüssel kommt.
grant ft_scheduler to authenticator;
grant usage on schema public to ft_scheduler;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'ft\_%' loop
    execute format('grant select, insert, update on table public.%I to ft_scheduler', t);
    execute format('drop policy if exists scheduler_rows on public.%I', t);
    execute format('create policy scheduler_rows on public.%I for all to ft_scheduler using (true) with check (true)', t);
  end loop;
end $$;

-- API-Schema-Cache neu laden
notify pgrst, 'reload schema';
