-- Adressbuch & Kontakte-Karte. Geburtstage sind mit dem Kalender verknüpft (event_id).
create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  vorname text not null,
  nachname text,
  spitzname text,
  gruppe text,
  item text,                 -- Figur auf der Karte: rtw, dlrg, feuerwehr, uni, familie, klinik
  rd_kreis text,             -- Rettungsdienst: Kreis, in dem die Person fährt
  rd_wache text,
  rd_funktion text,
  strasse text,
  plz text,
  ort text,
  lat double precision,
  lon double precision,
  telefon text,
  email text,
  geburtstag date,
  jahr_bekannt boolean not null default true,
  event_id uuid references events on delete set null,
  notiz text,
  created_at timestamptz default now()
);
alter table contacts enable row level security;
drop policy if exists "eigene Daten" on contacts;
create policy "eigene Daten" on contacts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on contacts to authenticated;
grant all on contacts to service_role;
