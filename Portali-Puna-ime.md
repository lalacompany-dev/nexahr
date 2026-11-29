# Portali “Puna ime” · gjendja e integrimit

Ky dokument përshkruan **gjendjen e branch-it**, jo një portal të aktivizuar për prodhim. Ndërfaqja kërkon autentikim Supabase; rolet `employee` dhe `manager` shohin vetëm portalin personal. Aplikacioni kërkon kartelën `public.employees` të lidhur me përdoruesin e autentikuar përmes `employees.user_id`.

## Çfarë bën ndërfaqja aktuale

- Lexon për llogarinë e vet kartelën e punonjësit, kërkesat e lejes, prezencën, dokumentet dhe fletëpagesat nga tabelat bazë NexaHR. Kufizimi real i rreshtave duhet të vijë nga RLS në Supabase.
- Paraqet kërkesë për leje përmes RPC-së `nexahr_submit_leave_request_v1`; ndërfaqja nuk bën `INSERT` të drejtpërdrejtë në tabelën e lejeve.
- Nuk llogarit bilancin e lejes pa politikë të miratuar. Nuk është ende portal i plotë vetëshërbimi dhe nuk duhet trajtuar si provë që RLS ose rrjedha e lejeve funksionon në projektin live.

## Gjendja live dhe bllokuesit e mbetur

Migrimi `supabase/migrations/20261128235559_nexahr_workspace_sync_20261128212000.sql` u aplikua në projektin Nexa me kërkesën e përdoruesit. Migration history regjistron versionin `20261128235559`; pas aplikimit u verifikuan funksioni `public.nexahr_workspace_load_v1()` dhe tabela `public.nexahr_workspace_state_v1`, dhe PostgREST u njoftua të rifreskojë schema cache. Kjo duhet të zgjidhë gabimin konkret “Could not find the function ... in the schema cache”; rifresko faqen dhe provo hyrjen përsëri.

Testet Playwright të këtij branch-i përdorin API të simuluara; ato nuk testojnë autentikim, grants, RLS, Storage, Realtime apo RPC-të reale. Backup/PITR, restore point dhe retention **nuk u verifikuan** përmes connector-it. Para përdorimit me të dhëna reale, administratori duhet t’i verifikojë në Dashboard dhe duhen kryer testet e pranimit me llogari të ndara për admin/HR/manager/employee.

Mos krijo ose mbush manualisht tabela `nexa_portal_*` dhe **mos ekzekuto** `supabase/migrations/20261120000100_nexahr.sql`; ai është një model i vjetër, i palidhur me rrjedhën aktuale. Mos bëj reset, mos fshi ose riimporto të dhëna ekzistuese dhe mos vendos të dhëna personale reale në testet lokale.

## Çfarë mbetet për pranim

1. Rishikim i roleve, RLS, grants, funksioneve `SECURITY DEFINER`, Storage privat dhe publikimeve Realtime kundrejt projektit live.
2. Provë me llogari të ndryshme që punonjësi lexon vetëm rreshtat e lidhur me `user_id`; HR nuk mund të ndryshojë profile pa autorizim; kërkesat e lejes verifikohen dhe miratohen vetëm sipas politikës së miratuar.
3. Teste të dokumenteve/fletëpagesave, gabimeve të rrjetit, rifreskimit, konfliktit të revision-it, rikuperimit të sesionit dhe backup/restore.
4. Verifikimi i backup/PITR dhe përfundimi i testeve të pranimit pas migrimit/publikimit; ndaloni të dhënat reale deri atëherë.
