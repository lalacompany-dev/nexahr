# NexaHR

NexaHR është një aplikacion statik HTML/JavaScript me Supabase Auth dhe Postgres. Ndrysho skedarët te `src/`; `npm run build` gjeneron `index.html`. Për server lokal: `npm start` dhe hap `http://localhost:3000`.

## Gjendja e integrimit cloud

Ky branch lidhet me projektin Supabase **Nexa** (`nwnnvsodfyviegoymazi`). Skema bazë përmban të dhëna HR ekzistuese; migrimi i hapësirës së përbashkët `supabase/migrations/20261128212000_workspace_sync.sql` është ende **draft dhe nuk është aplikuar**. Pa të, pjesa e re e hapësirës HR nuk është gati për përdorim online.

**Mos apliko migrime, mos bëj reset dhe mos publiko aplikacionin** derisa administratori i projektit të verifikojë në Supabase Dashboard planin, PITR/backup-et, timestamp-in e restore point-it më të fundit dhe retention-in. Pastaj duhen rishikuar migrimi, kufizimet e lejeve, grants/RLS, Storage dhe Realtime kundrejt skemës live. Verifikimi i backup/PITR nuk është i disponueshëm përmes connector-it.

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

Nuk është kryer deploy nga ky branch. Mos nis workflow-n e publikimit derisa verifikimi i backup-it, rishikimi i skemës/RLS dhe testet e autentikimit/izolimit të jenë kaluar. Ndiq kufizimet e branch-it aktiv në GitHub/Arena; mos e riemërto branch-in dhe mos publiko një database reset.
