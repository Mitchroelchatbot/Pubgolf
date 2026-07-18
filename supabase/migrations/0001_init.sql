-- Pubgolf v1 — initieel schema
-- Organisatoren zitten in Supabase Auth (auth.users). Alle app-tabellen hieronder.
-- Toegang loopt via de Next.js-server (service role); RLS staat aan en blokkeert
-- directe client-toegang volledig.

create extension if not exists "pgcrypto";

-- Tochten -------------------------------------------------------------------
create table tochten (
  id uuid primary key default gen_random_uuid(),
  organisator_id uuid not null references auth.users (id) on delete cascade,
  naam text not null,
  datum date not null,
  aantal_deelnemers int not null check (aantal_deelnemers > 0), -- factuurbasis
  status text not null default 'concept' check (status in ('concept', 'actief', 'afgerond')),
  aangemaakt_op timestamptz not null default now()
);

-- Holes ---------------------------------------------------------------------
create table holes (
  id uuid primary key default gen_random_uuid(),
  tocht_id uuid not null references tochten (id) on delete cascade,
  volgorde int not null,
  kroegnaam text not null,
  drankje text not null,
  par int not null check (par between 1 and 9),
  opdracht_tekst text,
  bonuspunten int check (bonuspunten >= 0),
  unique (tocht_id, volgorde)
);

-- Teams ---------------------------------------------------------------------
create table teams (
  id uuid primary key default gen_random_uuid(),
  tocht_id uuid not null references tochten (id) on delete cascade,
  naam text not null,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  aangemaakt_op timestamptz not null default now()
);

-- Spelers (max 10 per team; ook afgedwongen in API en UI) --------------------
create table spelers (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id) on delete cascade,
  naam text not null
);

create or replace function check_max_spelers() returns trigger as $$
begin
  if (select count(*) from spelers where team_id = new.team_id) >= 10 then
    raise exception 'Maximaal 10 spelers per team';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger spelers_max_10 before insert on spelers
  for each row execute function check_max_spelers();

-- Scores --------------------------------------------------------------------
create table scores (
  id uuid primary key default gen_random_uuid(),
  speler_id uuid not null references spelers (id) on delete cascade,
  hole_id uuid not null references holes (id) on delete cascade,
  slagen int not null check (slagen between 0 and 9),
  status text not null default 'open' check (status in ('open', 'afgerond')),
  bijgewerkt_op timestamptz not null default now(),
  unique (speler_id, hole_id)
);

-- Hole-afrondingen per team --------------------------------------------------
create table hole_afrondingen (
  team_id uuid not null references teams (id) on delete cascade,
  hole_id uuid not null references holes (id) on delete cascade,
  opdracht_voltooid boolean not null default false,
  afgerond_op timestamptz not null default now(),
  primary key (team_id, hole_id)
);

-- Correcties door de organisator worden gelogd (wie, wat, wanneer) -----------
create table correcties (
  id uuid primary key default gen_random_uuid(),
  organisator_id uuid not null references auth.users (id),
  team_id uuid not null references teams (id) on delete cascade,
  hole_id uuid not null references holes (id) on delete cascade,
  speler_id uuid references spelers (id) on delete set null,
  oude_slagen int,
  nieuwe_slagen int,
  toelichting text not null,
  aangemaakt_op timestamptz not null default now()
);

-- Foto's ---------------------------------------------------------------------
create table fotos (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id) on delete cascade,
  hole_id uuid not null references holes (id) on delete cascade,
  storage_pad text not null,
  geupload_op timestamptz not null default now(),
  verloopt_op timestamptz not null default now() + interval '30 days'
);

-- RLS: alles dicht; de app praat met de database via de service role ---------
alter table tochten enable row level security;
alter table holes enable row level security;
alter table teams enable row level security;
alter table spelers enable row level security;
alter table scores enable row level security;
alter table hole_afrondingen enable row level security;
alter table correcties enable row level security;
alter table fotos enable row level security;

-- Storage: privé bucket voor foto's.
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

-- Opruimen van foto's ouder dan 30 dagen kan óf via de app-route
-- /api/cron/cleanup (Vercel Cron, zie vercel.json) óf via pg_cron:
--   select cron.schedule('fotos-opruimen', '0 4 * * *',
--     $$delete from fotos where verloopt_op < now()$$);
-- Let op: storage-objecten worden door de app-route verwijderd; pg_cron
-- verwijdert alleen de databaserij.
