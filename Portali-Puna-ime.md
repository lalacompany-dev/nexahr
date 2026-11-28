# Portali “Puna ime” · gjendja e integrimit

Ky dokument përshkruan **gjendjen e branch-it**, jo një portal të aktivizuar për prodhim. Ndërfaqja kërkon autentikim Supabase; rolet `employee` dhe `manager` shohin vetëm portalin personal. Aplikacioni kërkon kartelën `public.employees` të lidhur me përdoruesin e autentikuar përmes `employees.user_id`.

## Çfarë bën ndërfaqja aktuale

- Lexon për llogarinë e vet kartelën e punonjësit, kërkesat e lejes, prezencën, dokumentet dhe fletëpagesat nga tabelat bazë NexaHR. Kufizimi real i rreshtave duhet të vijë nga RLS në Supabase.
- Paraqet kërkesë për leje përmes RPC-së `nexahr_submit_leave_request_v1`; ndërfaqja nuk bën `INSERT` të drejtpërdrejtë në tabelën e lejeve.
- Nuk llogarit bilancin e lejes pa politikë të miratuar. Nuk është ende portal i plotë vetëshërbimi dhe nuk duhet trajtuar si provë që RLS ose rrjedha e lejeve funksionon në projektin live.

## Bllokues para përdorimit online

Migrimi `supabase/migrations/20261128212000_workspace_sync.sql` është **draft lokal, i paplikuar**. Ai përmban RPC-në e kërkesës për leje, lidhjen admin–punonjës dhe sinkronizimin e hapësirës. Kontrolli vetëm-lexim konfirmoi se tabela e re `nexahr_workspace_state_v1` dhe bucket-i `nexahr-workspace-assets` mungojnë në projektin Nexa. Testet Playwright të këtij branch-i përdorin API të simuluara; ato nuk testojnë autentikim, grants, RLS, Storage, Realtime apo RPC-të reale.

Mos e apliko këtë migrim dhe mos publiko aplikacionin derisa administratori të verifikojë në Dashboard planin, PITR/backup-et, restore point-in dhe retention-in; migrimi dhe skema live të rishikohen; dhe testet e pranimit të kalojnë me llogari të ndara për admin/HR/manager/employee. Këto verifikime të backup-it/PITR nuk janë bërë.

Mos krijo ose mbush manualisht tabela `nexa_portal_*` dhe **mos ekzekuto** `supabase/migrations/20261120000100_nexahr.sql`; ai është një model i vjetër, i palidhur me rrjedhën aktuale. Mos bëj reset, mos fshi ose riimporto të dhëna ekzistuese dhe mos vendos të dhëna personale reale në testet lokale.

## Çfarë mbetet për pranim

1. Rishikim i roleve, RLS, grants, funksioneve `SECURITY DEFINER`, Storage privat dhe publikimeve Realtime kundrejt projektit live.
2. Provë me llogari të ndryshme që punonjësi lexon vetëm rreshtat e lidhur me `user_id`; HR nuk mund të ndryshojë profile pa autorizim; kërkesat e lejes verifikohen dhe miratohen vetëm sipas politikës së miratuar.
3. Teste të dokumenteve/fletëpagesave, gabimeve të rrjetit, rifreskimit, konfliktit të revision-it, rikuperimit të sesionit dhe backup/restore.
4. Aktivizim i koordinuar i migrimit dhe publikimit vetëm pas miratimit të administratorit.
