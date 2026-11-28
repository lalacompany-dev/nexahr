from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
import re
for fixed in [False,True]:
 d=Document(); sec=d.sections[0];sec.page_width=Cm(21);sec.page_height=Cm(29.7);sec.left_margin=sec.right_margin=Cm(2.3);sec.top_margin=Cm(2.1);sec.bottom_margin=Cm(2);sec.header_distance=sec.footer_distance=Cm(1.1)
 sty=d.styles['Normal'];sty.font.name='Calibri';sty.font.size=Pt(11);sty.font.color.rgb=RGBColor.from_string('243647');sty.paragraph_format.space_after=Pt(6);sty.paragraph_format.line_spacing=1.12
 def r(p,text,size=None,color=None,b=False):
  v=p.add_run(text);v.bold=b
  if size:v.font.size=Pt(size)
  if color:v.font.color.rgb=RGBColor.from_string(color)
  return v
 def val(p,s):
  for a in re.split(r'(\[[^\]]+\])',s):r(p,a,color='21669A' if a.startswith('[') else None)
 def para(s):p=d.add_paragraph();val(p,s);return p
 def head(k,s):
  p=d.add_paragraph();pf=p.paragraph_format;pf.keep_with_next=True;pf.space_before=Pt(8);pf.space_after=Pt(4);r(p,'Neni '+str(k)+'   ·   '+s,13,'193B57',True)
 def title(k,s):
  p=d.add_paragraph();r(p,k,9,'267A86',True);p.paragraph_format.space_after=Pt(1);p=d.add_paragraph();r(p,s,25,'193B57',True);p.paragraph_format.space_after=Pt(9)
 def tb(rows):
  t=d.add_table(rows=0,cols=2);t.autofit=False;t.columns[0].width=Cm(4.2);t.columns[1].width=Cm(12.2)
  for a,b in rows:
   cells=t.add_row().cells
   for j,w in enumerate([4.2,12.2]):cells[j].width=Cm(w)
   for j,cell in enumerate(cells):
    sh=OxmlElement('w:shd');sh.set(qn('w:fill'),'E7EFF4' if j==0 else 'F5F8FA');cell._tc.get_or_add_tcPr().append(sh);p=cell.paragraphs[0];p.paragraph_format.space_before=Pt(4);p.paragraph_format.space_after=Pt(4)
    if j==0:r(p,a,10,'254B62',True)
    else:val(p,b)
 header=sec.header.paragraphs[0];r(header,'PERSONELI   /   KONTRATA INDIVIDUALE E PUNËS',9,'457082',True)
 foot=sec.footer.paragraphs[0];foot.alignment=WD_ALIGN_PARAGRAPH.RIGHT;r(foot,'KONTRATË PUNE     /     ',8,'63808B');f=OxmlElement('w:fldSimple');f.set(qn('w:instr'),'PAGE');foot._p.append(f)
 title('MARRËDHËNIE PUNE   /   '+('ME AFAT TË CAKTUAR' if fixed else 'PA AFAT'),'Kontratë individuale pune')
 para('Nr. [Numri i kontratës]   •   Lidhur në [Vendi i lidhjes], më [Data e lidhjes].')
 para('Në mbështetje të ligjit nr. 7961, datë 12.07.1995, “Kodi i Punës i Republikës së Shqipërisë”, të ndryshuar, palët lidhin këtë kontratë me shkrim.')
 head(1,'Palët')
 tb([('Punëdhënësi','[Emri ligjor i punëdhënësit], NUIS/NIPT [NUIS], me seli në [Adresa e selisë], përfaqësuar nga [Emri i përfaqësuesit], në cilësinë e [Funksioni i përfaqësuesit].'),('Punëmarrësi','[Emri i punëmarrësit], identifikuar me [Lloji dhe nr. i dokumentit], me vendbanim në [Adresa e punëmarrësit].')])
 head(2,'Pozicioni, vendi dhe përmbajtja e punës')
 tb([('Pozicioni','[Pozicioni] · [Departamenti]'),('Vendi i punës','[Adresa e vendit të punës]'),('Raporton te','[Funksioni i eprorit]')]);para('Punëmarrësi merr përsipër këto detyra kryesore: [Përshkrimi konkret i detyrave dhe përgjegjësive]. Ndryshimet e kushteve të kontratës bëhen me marrëveshje me shkrim të palëve.')
 head(3,'Fillimi, kohëzgjatja dhe prova')
 para('Puna fillon më [Data e fillimit]. '+('Kontrata lidhet deri më [Data e përfundimit]. Detyra ka natyrë të përkohshme për këtë arsye objektive: [Arsyeja konkrete e afatit].' if fixed else 'Kontrata lidhet për një kohëzgjatje të pacaktuar.'))
 para('Periudha e provës: [Pa provë ose kohëzgjatja, deri në 3 muaj]. Nuk caktohet provë e re kur palët kanë lidhur më parë kontratë për të njëjtën punë. Gjatë provës secila palë mund ta zgjidhë kontratën duke njoftuar tjetrën të paktën 5 ditë përpara. Zbatohet neni '+('150' if fixed else '142')+' i Kodit të Punës.')
 d.add_page_break();title('KUSHTET E PUNËS   /   SHPËRBLIMI','Orari, paga dhe pushimet')
 head(4,'Koha e punës dhe pushimet gjatë javës')
 tb([('Regjimi','[Kohë e plotë ose e pjesshme] · [Orë javore] orë normale në javë.'),('Shpërndarja','[Ditët e punës]; nga ora [Ora e fillimit] deri në [Ora e mbarimit].'),('Pushimi','Pauza ditore: [Kohëzgjatja dhe orari i pauzës]. Pushimi javor: [Ditët / intervali i pushimit].')]);para('Punëdhënësi regjistron orët e punës. Kohëzgjatja normale, puna me turne dhe pushimet ditore e javore respektojnë kufijtë ligjorë të zbatueshëm. Puna e natës, orët shtesë, puna gjatë pushimit javor dhe në festa zyrtare evidentohen veçmas dhe kompensohen sipas Kodit të Punës, përfshirë nenet 81, 87 dhe 91, dhe kushteve kolektive më të favorshme.')
 head(5,'Paga dhe mënyra e pagesës')
 tb([('Paga bazë bruto','[Paga bruto mujore] lekë në muaj.'),('Shtesa dhe përfitime','[Lloji, shuma ose formula, kushtet dhe periodiciteti; në mungesë, shënoni “nuk ka shtesa kontraktuale”].'),('Data dhe mënyra','Në fund të çdo muaji, me transfertë në llogarinë bankare të punëmarrësit.')]);para('Paga nuk mund të jetë më e ulët se minimumi i zbatueshëm për kohën dhe kategorinë e punës. Punëdhënësi llogarit e deklaron kontributet dhe tatimet sipas legjislacionit në fuqi, kryen vetëm zbritjet e lejuara dhe i vë punëmarrësit në dispozicion pasqyrën e pagës me zërat përbërës.')
 head(6,'Pushimet vjetore dhe lejet e tjera')
 para('Punëmarrësi ka të drejtë për 22 ditë pune pushim vjetor të paguar për një vit pune të plotë, ose më shumë kur këtë e parashikon ligji apo kontrata kolektive. Ditë shtesë të dakordësuara: [Numri i ditëve shtesë; 0 nëse nuk ka]. Për një vit pune jo të plotë, pushimi llogaritet në përpjesëtim me kohëzgjatjen e marrëdhënies së punës.')
 para('Festat zyrtare nuk përfshihen në pushimin vjetor. Punëdhënësi merr parasysh dëshirën e punëmarrësit gjatë caktimit të datës së pushimit dhe ia njofton atë të paktën 30 ditë përpara. Lejet e tjera, përfshirë ato familjare, lejet e lindjes dhe mungesat për sëmundje, trajtohen sipas legjislacionit në fuqi.')
 d.add_page_break();title('GARANCITË   /   PËRFUNDIMI','Të drejtat dhe nënshkrimet')
 head(7,'Siguria, trajtimi i barabartë dhe konfidencialiteti');para('Punëdhënësi siguron kushte të sigurta pune, udhëzimet, trajnimin dhe pajisjet mbrojtëse të nevojshme. Ai respekton dinjitetin, barazinë dhe privatësinë e punëmarrësit. Punëmarrësi zbaton udhëzimet e ligjshme, përdor pajisjet sipas destinacionit dhe njofton për rreziqet. Palët mbrojnë të dhënat personale dhe informacionin konfidencial; ky detyrim nuk pengon raportimet e ligjshme te autoritetet apo ushtrimin e të drejtave të punëmarrësit.')
 head(8,'Kontrata kolektive dhe disiplina');para('Kontrata kolektive e zbatueshme: [Titulli, palët dhe data; ose “nuk zbatohet”]. Akti i brendshëm për disiplinën: [Titulli, versioni dhe data; ose “nuk ka”]. Punëdhënësi i vë punëmarrësit në dispozicion aktet që zbatohen.')
 para('Kur nuk ka kontratë kolektive, për shkelje të detyrimeve mund të jepet vërejtje me shkrim ose paralajmërim me shkrim, në përpjesëtim me shkeljen. Përpara vendimit punëmarrësi njoftohet për faktet dhe i lihet afat i arsyeshëm për t’u dëgjuar, për t’u mbrojtur dhe për të paraqitur prova. Vendimi i arsyetuar i komunikohet me shkrim. Këto masa nuk zëvendësojnë procedurën ligjore të zgjidhjes së kontratës.')
 head(9,'Përfundimi i marrëdhënies së punës')
 if fixed:para('Kontrata përfundon në datën e përcaktuar në nenin 3, pa zgjidhje paraprake. Vazhdimi në heshtje pas afatit trajtohet sipas nenit 149. Për zgjidhjen para afatit respektohen shkaqet, procedura dhe pasojat ligjore, përfshirë nenin 144 kur zgjidhja bëhet nga punëdhënësi. Për kontratat e njëpasnjëshme ose afatgjata zbatohen rregullat e posaçme të nenit 151.')
 else:para('Pas provës, afati i zakonshëm i njoftimit varet nga kohëzgjatja e punësimit: deri në 6 muaj — 2 javë; mbi 6 muaj deri në 2 vjet — 1 muaj; mbi 2 deri në 5 vjet — 2 muaj; mbi 5 vjet — 3 muaj. Afati zgjatet deri në fund të javës ose muajit, sipas rastit (neni 143). Kur njoftimin e jep punëdhënësi, punëmarrësi gëzon të paktën 20 orë leje të paguar në javë për të kërkuar punë. Ai i njofton eprorit shpërndarjen e këtyre orëve, pa cenuar të drejtën për t’i përdorur.')
 para('Për zgjidhjen nga punëdhënësi pas provës, kur zbatohet neni 144, punëmarrësi njoftohet me shkrim të paktën 72 orë para takimit, dëgjohet dhe merr njoftimin me shkrim me arsyet e zgjidhjes nga 48 orë deri në një javë pas takimit. Ruhen mbrojtjet ligjore, rregullat për zgjidhjen e menjëhershme për shkaqe të justifikuara dhe të drejtat për pagesat përfundimtare.')
 head(10,'Dispozitat përfundimtare');para('Zbatohet legjislacioni shqiptar. Palët mund të kërkojnë zgjidhje me mirëkuptim, pa cenuar të drejtën për t’iu drejtuar gjykatës kompetente brenda afateve ligjore. Kontrata nënshkruhet në dy ekzemplarë me përmbajtje të njëjtë, një për secilën palë.')
 t=d.add_table(rows=1,cols=2)
 for c,title1,name in zip(t.rows[0].cells,['PUNËDHËNËSI','PUNËMARRËSI'],['[Emri i përfaqësuesit]','[Emri i punëmarrësit]']):
  p=c.paragraphs[0];r(p,title1,9,'267A86',True);val(c.add_paragraph(),name);r(c.add_paragraph(),'________________________',11,'627887')
 d.core_properties.title='Kontratë individuale pune – '+('me afat të caktuar' if fixed else 'pa afat');d.core_properties.author='NexaHR';d.save('kontrata/Kontrate-pune-'+('me-afat' if fixed else 'pa-afat')+'.docx')
