# NexaHR — publikimi te Lala

Frontend statik HTML + Supabase Auth/Postgres. Repository nuk është hosting i databazës. Lidhja opsionale GitHub në panelin e Supabase nuk publikon faqen dhe nuk është e nevojshme për udhëzimet më poshtë.

1. **Backend**: në SQL Editor të projektit **Lala**, kontrollo projektin dhe zbato vetëm një herë `supabase/migrations/20261120000100_nexahr.sql`, nëse skema NexaHR nuk ekziston. Ky bootstrap krijon vetëm objektet NexaHR, me RLS dhe RPC; nuk kopjon përdorues, dokumente, role ose të dhëna. Nëse ndonjë emër ekziston, transaksioni anulohet: mos fshi tabelat, kontrollo skemën. Jepu përdoruesve të autorizuar rol sipas `Portali-Puna-ime.md`. Moduli tjetër i verifikimit ka anëtarësi të veçantë (`nexahr_members_v1`); mos cakto askënd automatikisht.
2. **GitHub**: krijo repo bosh `lalacompany-dev/nexahr`, dega `main`. Ruaje kodin privat nëse nuk duhet të jetë publik. Klono repon në kompjuterin tënd dhe kopjo brenda saj **përmbajtjen e shpaketuar**, përfshirë dosjen e fshehur `.github`. Mos ngarko ZIP-in si skedar të vetëm. Nga dosja e repos:
   ```sh
   git add . && git commit -m "NexaHR: initial release" && git push -u origin main
   ```
3. **Variablat**: GitHub → Settings → Secrets and variables → Actions → **Variables**. Shto `SUPABASE_URL` (Project URL e Lala pa `/` në fund) dhe `SUPABASE_PUBLISHABLE_KEY` (vetëm çelësi i Lala me prefiks `sb_publishable_`). Të dyja shpërndahen publikisht në frontend; **mos përdor** fjalëkalim DB, token GitHub, `service_role` ose `sb_secret_`.
4. **Hostimi**: Settings → Pages → Source: **GitHub Actions** nëse plani i repos e lejon. Pastaj Actions → **Publish NexaHR → Run workflow** në `main`. Adresa e konfirmuar del në rezultat të deploy-it. Nëse Pages nuk ofrohet për repo private, mos e bëj publike vetëm për këtë arsye; përdor një host statik të autorizuar (build: `npm ci && npm run build`; publiko vetëm `index.html`). Mos ekspozo folderin e punës. Privatësia e repos nuk e bën faqen automatikisht private.
5. **Verifikimi**: pas deploy-it hap URL-në e deployment-it me `/#puna-ime`, vendos URL-në e duhur te Supabase Auth → URL Configuration për linket e ftesave/rikuperimit dhe provo me llogari testuese të autorizuara. Login pa anëtarësi nuk jep të drejta. Testo izolimin mes njësive para përdorimit institucional.

Vetëm portali “Puna ime” dhe regjistri i verifikimeve kanë backend të implementuar. Funksionet e shënuara lokale mbeten në shfletues edhe kur faqja hostohet online. Mos fut të dhëna reale konfidenciale në to. Faqja përfshin të dhëna të simuluara, jo eksport të punonjësve realë.
