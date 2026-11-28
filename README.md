# NexaHR

NexaHR është një aplikacion HR i lehtë për ekipet: drejtoria e punonjësve, departamentet, kërkesat për leje, regjistrimi i pranisë dhe njoftimet e brendshme. Ndërfaqja është në shqip dhe të dhënat ruhen në Supabase.

## Funksionalitetet

- Regjistrim dhe hyrje me email/fjalëkalim, rivendosje fjalëkalimi dhe sesion të ruajtur.
- Llogaria e parë bëhet administratore; llogaritë pasuese nisin si punonjës.
- Role `admin`, `hr`, `manager` dhe `employee`; vetëm administratori ndryshon rolet.
- Drejtori punonjësish, departamente, kërkesa për leje dhe miratim/refuzim nga HR/admin.
- Regjistrim hyrje/dalje për praninë dhe njoftime për ekipin.
- RLS në Supabase: punonjësit shohin vetëm të dhënat e tyre; HR/admin kanë akses të menaxhimit.

## Zhvillimi lokal

```bash
npm install
cp .env.example .env.local
# Vendos URL-në e Nexa dhe publishable key në .env.local
npm run dev
```

Aplikacioni përdor vetëm `VITE_SUPABASE_URL` dhe `VITE_SUPABASE_PUBLISHABLE_KEY` në browser. **Mos vendos kurrë service-role/secret key në frontend ose në Git.**

## Supabase

Skema ndodhet te `supabase/migrations/`. Migrimet fillestare janë aplikuar në projektin Nexa:

- `20261128170000_initial_nexahr_schema.sql`
- `20261128170500_first_account_admin.sql`

Për projekte të tjera, apliko migrimet sipas rendit me Supabase CLI ose SQL Editor. Konfirmimi i emailit është aktiv; për email të besueshëm për përdoruesit publikë konfiguro SMTP të organizatës në Supabase.

## Publikimi

Workflow-i i GitHub Pages është gati për URL-në:

`https://lalacompany-dev.github.io/nexahr/`

Për ta aktivizuar për herë të parë, administratori i repository-t duhet të hapë **Settings → Pages** dhe të zgjedhë **GitHub Actions** si burim publikimi. Arena GitHub integration nuk kishte leje për ta ndryshuar këtë setting (HTTP 403), prandaj workflow-i nuk mund të bëjë publikimin e parë derisa Pages të aktivizohet nga administratori. Pas aktivizimit, workflow-i nis me një `push` në branch-in aktual ose manualisht nga **Actions → Publish NexaHR**.

Për login, konfirmim emaili dhe rikuperim fjalëkalimi, URL-ja është e lejuar në Supabase **Authentication → URL Configuration**. Për zhvillim lokal lejo edhe `http://localhost:5173/**`; Preview URL-të Arena përdorin `https://*.e2b.app/**`.

### Bootstrap i administratorit

Regjistro administratorin e kompanisë së pari, përpara se të ndash URL-në publike. Vetëm llogaria e parë merr rolin `admin`; përdoruesit pasues marrin rolin `employee`. Pas hyrjes, administratori mund të ndryshojë rolet nga faqja **Ekipi**.
