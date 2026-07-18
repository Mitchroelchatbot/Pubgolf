# Pubgolf

Pubgolf organiseren en spelen. Organisatoren maken tochten met holes (kroeg +
drankje + par + optionele opdracht), teams krijgen een geheime link, en de
scorekeeper van elk team houdt op één mobiel scherm de scores en foto's bij —
ook bij slecht bereik.

Gebouwd volgens de bouwspec v1: Next.js (App Router, TypeScript) + Supabase
(Postgres, Auth voor organisatoren, Storage voor foto's), hosting op Vercel.
Geen realtime websockets: dashboard en ranglijst verversen via polling.

## Rollen

- **Organisator** — logt in, maakt tochten, kijkt live mee, corrigeert
  afgeronde holes (gelogd), downloadt foto's en de eindstand-CSV.
- **Scorekeeper** — één per team, opent de team-link (geheim token in de URL),
  geen account. Vult spelers, scores en foto's in.
- **Deelnemers** — staan als naam in de app, gebruiken de app zelf niet in v1.

## Lokaal draaien

1. Maak een Supabase-project aan en voer `supabase/migrations/0001_init.sql`
   uit (SQL Editor of `supabase db push`). Dit maakt ook de privé
   storage-bucket `fotos` aan.
2. Maak in Supabase Auth minstens één organisator-gebruiker aan
   (Authentication → Users → Add user, met e-mail + wachtwoord).
3. Kopieer `.env.example` naar `.env.local` en vul de waarden in.
4. `npm install && npm run dev`

## Structuur

- `src/app/tochten/**` — organisator (desktop-first): tocht aanmaken, holes
  instellen (sleepbaar), teams + QR/links, live dashboard + slideshow,
  correctiescherm met verplicht log, export (CSV + foto-zip).
- `src/app/team/[token]/**` — scorekeeper (mobiel, één scherm): join met
  spelersnamen (max 10) en foto-akkoord, scorecard met plus/min-knoppen
  (≥56 px), opdrachtkaart met fotobewijs, hole afronden met dubbele
  bevestiging, alleen-lezen ranglijst, eindstand met eigen fotoalbum.
- `src/app/api/team/[token]/**` — scorekeeper-API (autorisatie via het geheime
  token): state, join, score-sync, afronden, foto-upload.
- `src/lib/offline.ts` — offline-buffer: alle mutaties gaan in een wachtrij in
  localStorage en syncen op de achtergrond. Laatste schrijfactie wint binnen
  een open hole; afgeronde holes weigeren sync-updates.
- `src/lib/scoring.ts` — spelregels: kleurcodering t.o.v. par, bonuspunten
  (opdracht voltooid + foto), winnaar = laagste totaal minus bonus, gelijkspel
  beslist op de laatste hole.
- `src/app/api/cron/cleanup` — verwijdert foto's 30 dagen na upload
  (Vercel Cron, dagelijks 04:00; beveiligd met `CRON_SECRET`).

## Facturatie (v1)

Geen betaalintegratie. De CSV-export is de factuurbasis: per team het aantal
spelers, de eindstand en of het team gefactureerd wordt (teams met 0 afgeronde
holes niet). Extra teams aanmaken kan altijd, ook tijdens de avond.

## Bewust niet in v1

Geen chat, kaart/routing, deelnemer-accounts, realtime websockets, white-label
branding, kroegen-portaal, betaalintegratie of native app.
