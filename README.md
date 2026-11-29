# NexaHR

NexaHR është një aplikacion statik HTML/JavaScript me Supabase Auth dhe Postgres. Ndrysho skedarët te `src/`; `npm run build` gjeneron `index.html`. Për server lokal: `npm start` dhe hap `http://localhost:3000`.

## Gjendja e integrimit cloud

Ky branch lidhet me projektin Supabase **Nexa** (`nwnnvsodfyviegoymazi`). Migrimi `supabase/migrations/20261128235559_nexahr_workspace_sync_20261128212000.sql` u aplikua në projektin live me kërkesën tënde. Funksioni `public.nexahr_workspace_load_v1()` dhe tabela e përbashkët u verifikuan pas aplikimit; PostgREST u njoftua të rifreskojë schema cache.

**Backup/PITR, restore point dhe retention nuk u verifikuan përmes connector-it.** Rishikimi i plotë i grants/RLS, Storage, Realtime dhe testet live me role të ndara mbeten të hapura. Mos apliko migrime të tjera ose mos bëj reset derisa administratori të verifikojë backup/PITR dhe të përfundojë testet e pranimit.

`supabase/migrations/20261120000100_nexahr.sql` është migrim lokal i vjetër për tabela/funksione portali. Prania e tij në repository nuk provon se objektet ekzistojnë në projektin live; mos e ekzekuto pa verifikim të veçantë. Nuk fshihen apo kopjohen të dhëna ekzistuese nga këto udhëzime. Për kufijtë dhe kriteret e pranimit të portalit aktual, shih `Portali-Puna-ime.md`.

Deri në përfundimin e rishikimit dhe testeve të pranimit, trajto të dhënat e moduleve si **mjedis demonstrues** dhe mos vendos të dhëna reale konfidenciale.

## Zhvillim dhe verifikim

- Node.js 22 rekomandohet.
- `npm ci`
- `npm run build`
- `npm run test:cloud` — teste Playwright me API të simuluara për hyrjen, kufizimin e leximit te llogaria, portalin e punonjësit/RPC-në e lejes dhe dështim-riprova të ruajtjes së një skede HR. Kërkon Chromium (`npx playwright install chromium`; mund të caktohet `PLAYWRIGHT_EXECUTABLE_PATH`). Testet **nuk** vërtetojnë migrimin, RLS ose sjelljen e projektit live.
- Sintaksa e skripteve mund të kontrollohet me `node --check`.
- Testet e tjera në `tests/` ende presin rrjedhën e vjetër lokale dhe nuk janë provë pranimi për integrimin cloud.

Konfigurimi i browser-it përdor vetëm Supabase URL dhe publishable key; mos përdor kurrë çelës `service_role`, `sb_secret_`, fjalëkalim DB apo token GitHub në frontend.

## Publikimi

GitHub Pages u publikua nga ky branch me workflow manuali; build-i i fundit i suksesshëm ishte commit `f819402` (run `46200978799`). Përditësime të tjera publike duhet të presin verifikimin e backup/PITR dhe testet live të autentikimit/izolimit. Ndiq kufizimet e branch-it aktiv në GitHub/Arena; mos e riemërto branch-in dhe mos publiko një database reset.
