# NexaHR

NexaHR është një hapësirë HR në shqip, e ndërtuar sipas prototipit **“NexaHR — Paneli Kryesor”**. Aplikacioni përdor Supabase Auth, Postgres RLS dhe Storage privat; nuk i ruan ndryshimet e prodhimit në `localStorage` ose IndexedDB.

## Funksionalitetet

- Paneli kryesor me katër tregues HR, prezencën mujore, aktivitetet e fundit dhe portalin e vetëshërbimit.
- Drejtoria e punonjësve me regjistrin, dokumentet private dhe CV-të e aplikuara.
- Kërkesa për leje, bilanci vjetor, miratimi/refuzimi dhe regjistrimi i hyrje-daljeve.
- Rekrutimi me pozicione, faza aplikimi dhe rrjedhë punësimi që krijon dosjen e punonjësit.
- Listëpagesa për periudhë, me ruajtje në databazë, hyrje të kufizuar për punonjësin dhe fletëpagesë të printueshme/PDF.
- Raporte HR dhe eksport CSV nga të dhënat aktuale.
- RLS për rolet `admin`, `hr`, `manager`, `employee`; dokumentet dhe CV-të ruhen në bucket privat PDF.

## Zhvillimi lokal

```bash
npm install
cp .env.example .env.local
# Vendos URL-në e Nexa dhe publishable key në .env.local
npm run dev
```

Aplikacioni përdor vetëm `VITE_SUPABASE_URL` dhe `VITE_SUPABASE_PUBLISHABLE_KEY` në browser. **Mos vendos kurrë service-role/secret key në frontend ose në Git.**

## Supabase

Migrimet ndodhen te `supabase/migrations/` dhe janë aplikuar në projektin Nexa (`nwnnvsodfyviegoymazi`):

- `20261128170000_initial_nexahr_schema.sql`
- `20261128170500_first_account_admin.sql`
- `20261128195000_prototype_modules.sql`
- `20261128200500_prototype_records_and_storage.sql`

Konfirmimi i emailit është aktiv. Për email të besueshëm për përdoruesit publikë, konfiguro SMTP-në e organizatës në Supabase.

Regjistro administratorin e kompanisë së pari, përpara se të ndash URL-në publike. Vetëm llogaria e parë merr rolin `admin`; përdoruesit pasues nisin si `employee`. Administratori mund të ndryshojë rolet në Drejtorinë e Punonjësve.

## Publikimi

GitHub Pages publikohet te <https://lalacompany-dev.github.io/nexahr/> nga workflow-i `.github/workflows/deploy-pages.yml`, i lidhur me branch-in aktual të Arena-s. Pas një push-i, kontrollo **Actions → Publish NexaHR** për rezultatin e build-it dhe deploy-it.

Në Supabase Authentication → URL Configuration janë lejuar URL-ja publike, `localhost:5173`/`4173` dhe preview-të `*.e2b.app`.
