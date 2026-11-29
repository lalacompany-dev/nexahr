# NexaHR · Fletë ritestimi për HR dhe financën

**Qëllimi:** të kontrollohet nëse një veprim i vetëm ndiqet nga dosja e punonjësit deri te kartela, paga dhe raporti. Kjo fletë është propozim testimi, jo certifikim ose udhëzim ligjor. Përdorni punonjës fiktivë dhe dokumente të anonimizuara.

## Dy referencat e krahasimit
- **HRBIS** — kartela sipas profilit orar, anomalitë, banka e orëve, miratimi i lejeve nga mbikëqyrësi, paga dhe raportet. [1](https://hrbis.al/al/funksionet)
- **RQP/HRMIS i DAP** — institucion, strukturë, organikë, pozicion, skemë page; listëpagesë institucionale, urdhërshpenzim dhe ndërveprim me Thesarin. [4](https://dap.gov.al/departamenti/regjistri-i-personelit/)

## Skenar kryesor · një punonjës, një muaj, një leje

**Përgatitja:** një institucion testues, një vend pune, një punonjës me orar ditor prej 8 orësh për këtë test, një përgjegjës njësie dhe një kontrollues finance. Zgjidhni një ditë pune që nuk është festë. Përdorni një listëpagesë referencë të anonimizuar kur kontrolloni shumat financiare.

| Hapi | Veprimi | Kur quhet i kaluar | Ku qëndron NexaHR tani |
|---|---|---|---|
| 1 | HR cakton punonjësin në pozicion me akt dhe datë fillimi. | Dosja dhe kontrolli i pagës tregojnë të njëjtin pozicion; muaji para fillimit nuk trajtohet si muaj i plotë. | Caktim me akt dhe kontrolle për pagën standarde në modulin lokal të administratës. |
| 2 | Punonjësi kërkon një ditë leje vjetore. | Kërkesa mbetet në pritje; vetëm mbikëqyrësi i autorizuar e miraton. | Ekziston rrjedha lokale e kërkesës dhe vendimit; nuk është portal i autentikuar i punonjësit dhe mbikëqyrësit. |
| 3 | Pas miratimit hapet kartela ditore dhe mujore. | Dita paraqitet një herë si leje; nuk paraqitet edhe si 8 orë të punuara. Gjendet referenca e kërkesës. | Kartela ditore merr parasysh lejen e miratuar. Rakordimi mujor dhe gjurma mes dy regjistrimeve duhen plotësuar. |
| 4 | Në një ditë tjetër lëreni daljen pa regjistruar. | Shfaqet “Dalje e paregjistruar”, jo mungesë automatike. Muaji nuk mbyllet pa korrigjim ose vendim me arsye. | Mungon fluksi i plotë: anomali → përgjegjës → zgjidhje → mbyllje mujore. |
| 5 | Financa kontrollon dhe mbyll muajin. | Ndahen orët e punuara, lejet e paguara/papaguara dhe shtesat. Çdo zë page ka burim. Rasti i pambështetur bllokohet, nuk plotësohet me zero. | Ka projektpagë për rastin standard. Nuk ka përpunim të plotë të të gjitha rasteve ose mbyllje mujore me autorizime. |
| 6 | HR hap kronologjinë; financa hap raportin e të njëjtit muaj. | Duken kërkesa, vendimi, kartela dhe versioni i pagës. Detajet e punonjësit rakordohen me totalin. | Ka kronologji dhe eksporte PDF/XLSX; lidhja e të gjitha hapave me një periudhë të mbyllur mbetet për zhvillim. |
| 7 | Pas mbylljes tentohet ndryshimi i një dite. | Ndryshimi kërkon rihapje të autorizuar dhe arsye; raporti i mëparshëm mbetet i riprodhueshëm. | Kriter për zhvillim, jo aftësi e deklaruar aktuale. |

## Dy prova të tjera me prioritet
- **Transferim në mes të muajit:** akti i ri nuk duhet të ndryshojë departamentin dhe klasën në raportet historike. Nëse ndarja e pagës nuk mbështetet, kërkohet shqyrtim nga financa.
- **Regjistër i paplotë:** nëse mungojnë orari i planifikuar, kalendari ose hyrje-dalja, sistemi duhet të dallojë “e panjohur” nga “mungesë”. Asnjë e dhënë e simuluar nuk duhet të bëhet pagë e verifikuar.

## Si të kthehet rezultati
Për çdo hap shënoni **Kaloi / Dështoi / Nuk mbështetet ende**, rolin e përdoruesit, periudhën, rezultatin e pritur dhe rezultatin e marrë. Jepni numrin e hapit të parë ku nuk mund të vazhdoni. Një dallim në shifra shoqërojeni me zërin përkatës, jo me listëpagesë që përmban të dhëna personale.
