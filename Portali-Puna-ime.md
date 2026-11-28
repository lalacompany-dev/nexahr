# Puna ime · aktivizimi institucional

Hap aplikacionin live në `/#puna-ime`. **Portali online** përdor Supabase Auth dhe regjistra me akses të kontrolluar nga databaza. Tre skedat e tjera janë të shënuara **demo lokale**. Mos fut të dhëna personale reale në to. Nuk ka import ose sinkronizim nga demo.

## Caktimi i llogarive (vetëm nga administratori i autorizuar)
1. Te projekti ekzistues `Lala`, fto përdoruesit e autorizuar përmes **Authentication → Users**. Ata vendosin fjalëkalimet e veta. Mos i vendos fjalëkalimet në kod, chat ose udhëzues.
2. Te Table Editor hap `public.nexa_portal_people`. Përdor UUID-në ekzistuese të secilës llogari nga Authentication. Fushat: `uid`, `institution` (identifikues i qëndrueshëm), `unit` (identifikues unik në institucion), `label` (emri), `role`, `boss`, `active`. Mos përdor të njëjtin identifikues institucioni për institucione të ndryshme. Rolet e vjetra të regjistrit të verifikimeve nuk japin rol këtu.
3. Regjistro së pari eprorin (`manager`); pastaj punonjësin (`employee`) me `boss` = UUID e eprorit të tij. Njësia dhe institucioni duhet të përputhen. Regjistro HR (`hr`) dhe financën (`finance`) në të njëjtin institucion. Një person ka një rol. Edhe HR/financa/eprori kanë nevojë për epror të përcaktuar për të kërkuar leje vetë. Mos i cakto vetes role nga aplikacioni. Çaktivizo anëtarësimin kur autorizimi mbaron. Ndryshimi i eprorit nuk ua ridelegon automatikisht kërkesat e hapura; trajtoji para ndryshimit.
4. Hyr nga pamja **live** (jo iframe i skedarit HTML pa rrjet). Tokeni mbahet në kujtesë; rifreskimi i faqes ose skadimi kërkon identifikim të ri. Asnjë çelës privat nuk nevojitet në shfletues.

## Provë pranimi me llogari të ndryshme
- Punonjësi kërkon leje vjetore ose pa pagesë. Nuk ka vetëmiratim; intervalet aktive nuk mbivendosen. Kërkesat e pritjes shihen pa kufizim muaji, vendimet sipas muajit të zgjedhur.
- HR shënon për çdo datë orët e grafikut të miratuar dhe burimin (0 për festat/pushimet). Nuk krijohen orë nga orari demo.
- Vetëm eprori i caktuar i njësisë mund të miratojë ose refuzojë, me referencë. Pa grafik nuk mund të miratojë. Me vendimin ruhen identiteti, koha e serverit dhe zërat e lejes për çdo datë, në një transaksion.
- Eprori i një njësie tjetër nuk duhet ta shohë kërkesën ose ta vendosë. Financa sheh punonjësin, njësinë, datën, minutat, trajtimin paguar/pa pagesë dhe numrin e kërkesës, pa akses te dokumentet personale të njerëzve të tjerë.
- HR regjistron dhe versionon **indeksin** e dokumenteve në institucion, me afat dhe referencë. Punonjësi sheh vetëm indeksin e vet. Nuk është depo elektronike për skedarë konfidencialë. Mos vendos diagnoza, NID apo përmbajtje dokumentesh në referencë.

## Pamjet lokale
- **Radha lokale**: vendime lejeje, skadenca, kërkesa të dosjeve ligjore të nisura, anomalitë e kartelave të nisura dhe dorëzimet në financë. “Trajto” hap rreshtin ose dosjen përkatëse. Nuk përfaqëson gjithë institucionin nëse regjistrat nuk janë të plotë.
- **Mbyllja institucionale**: bazohet te caktimet që prekin muajin. Kërkon muaj të përfunduar dhe për çdo punonjës kartelë të mbyllur me pagë të lidhur me të njëjtin version. Pa këto nuk mbyllet. Rihapja dokumentohet dhe kopjet e mbyllura mbeten të lexueshme. Nuk është bordero zyrtare dhe nuk është miratim online.
- **Organigrama**: gjendja në një datë sipas institucioneve, njësive, vendeve dhe akteve në regjistrin lokal. Një vend pa caktim të regjistruar nuk është provë se është ligjërisht vakant.

Nuk ka lidhje me Thesarin, bilanc ligjor automatik lejeje ose kalim automatik nga regjistrat online në pagat lokale. Para prodhimit institucional kërkohen politika të miratuara për aksesin, kalimet mes njësive, ruajtjen dhe rikuperimin e të dhënave.
