/* Formulari i shtimit: një skedë e përbashkët për të gjitha tab-et. */
const cvSections=[['Personale','contact','Të dhënat personale','Identiteti, kontakti dhe një përmbledhje e shkurtër profesionale.'],['Punësimi','briefcase-business','Punësimi aktual','Përcakto pozicionin dhe kushtet bazë të punësimit.'],['Përvoja','history','Përvoja profesionale','Shto punët e mëparshme. Për secilën, përshkruaj përgjegjësitë kryesore.'],['Arsimi','graduation-cap','Arsimi dhe kualifikimet','Regjistro diplomë, kurs ose certifikim profesional.'],['Aftësitë','languages','Aftësitë dhe gjuhët','Përfshi kompetencat profesionale dhe nivelin e gjuhëve të huaja.'],['Dokumentet','folder-open','Dokumentet shoqëruese','Bashkëngjit CV, certifikata ose dëshmi në PDF.']];let cvDraft=null,cvStep=0,cvDirty=false,cvOpen=false,cvSaving=false,cvPending=null;
function emptyCV(){return {first:'',last:'',email:'',phone:'',city:'',address:'',summary:'',role:'',dep:'',start:'',type:'Me kohë të plotë',skills:'',jobs:[],education:[],langs:[],files:[]}}
function startCV(){if(!cvDraft)cvDraft=emptyCV();if(current!==sections[1])route(sections[1]);cvOpen=true;cvStep=0;drawEditor();window.scrollTo(0,0)}
function closeCV(next=sections[1]){if(cvSaving)return;if(cvDirty){modal(`<h2>Të mbyllet skeda pa u ruajtur?</h2><p>Të dhënat që ke plotësuar për këtë punonjës do të hiqen.</p><div class="detailactions">${wkBtn('Vazhdo plotësimin','pencil',"$('#dialog').close()")}${wkBtn('Mbyll pa ruajtur','x',`discardCV('${next}')`,'outline')}</div>`)}else discardCV(next)}function cvPendingHasCloudSideEffects(){return !!cvPending?.person?.dbId||[...(cvPending?.files?.values()||[])].some(d=>d.dbId||window.NexaCloud?.isAsset(d.file))}function discardCV(next){if(cvPendingHasCloudSideEffects())return toast('Një pjesë e të dhënave mund të jetë ruajtur në cloud. Provo ta ruash sërish para se ta mbyllësh.');if(cvPending){let i=people.indexOf(cvPending.person),pendingDocs=[...cvPending.files.values()];if(i>=0)people.splice(i,1);staff.splice(0,staff.length,...people.map(p=>[p.name,p.role,p.dep]));docs=docs.filter(d=>!pendingDocs.includes(d));extra.people=(extra.people||[]).filter(p=>p!==cvPending.person);extra.docs=(extra.docs||[]).filter(d=>!pendingDocs.includes(d));work.logs=(work.logs||[]).filter(x=>!(x.emp===i&&x.action==='Skedë e re e plotësuar në format CV'));cvPending=null}$('#dialog').close();cvDirty=cvOpen=false;cvDraft=null;route(next)}
function cvInput(label,key,opts={}){let {type='text',ph='',req=false,list,wide=false}=opts,id='cv-'+key,v=cvDraft[key];return `<label class="cvfield ${wide?'cvwide':''}" for="${id}"><span>${label}${req?' <b>*</b>':''}</span>${list?`<select id="${id}" data-key="${key}" ${req?'required':''}>${list.map(x=>`<option value="${esc(x)}" ${v===x?'selected':''}>${esc(x||'Zgjidh departamentin')}</option>`).join('')}</select>`:type==='textarea'?`<textarea id="${id}" data-key="${key}" maxlength="1600" rows="3" placeholder="${ph}">${esc(v)}</textarea>`:`<input id="${id}" data-key="${key}" value="${esc(v)}" type="${type}" maxlength="160" placeholder="${ph}" ${req?'required':''}>`}</label>`}
const jobFields=[['Pozicioni','role'],['Punëdhënësi','org'],['Nga','a','month'],['Deri më','b','month'],['Detyra dhe arritje','notes','textarea']],eduFields=[['Diploma / kualifikimi','title'],['Institucioni','org'],['Nga','a','month'],['Deri më','b','month']];function cvRepeat(kind,fields,title){return cvDraft[kind].map((r,i)=>`<div class="cventry"><div class="cventrytitle"><strong>${title} ${i+1}</strong><button type="button" aria-label="Hiq ${title.toLowerCase()} ${i+1}" onclick="cvRemove('${kind}',${i})">${I('trash-2')}</button></div><div class="cvfields">${fields.map(([label,key,type='text'])=>`<label class="cvfield ${type==='textarea'?'cvwide':''}"><span>${label}${key==='a'?' (muaj/vit)':''}${key==='b'?' · bosh nëse vazhdon':''}</span>${type==='textarea'?`<textarea rows="2" data-arr="${kind}" data-idx="${i}" data-prop="${key}" maxlength="800">${esc(r[key])}</textarea>`:`<input aria-label="${esc(label)} ${i+1}" type="${type}" value="${esc(r[key])}" data-arr="${kind}" data-idx="${i}" data-prop="${key}" maxlength="160">`}</label>`).join('')}</div></div>`).join('')}
function cvAdd(kind){if(cvDraft[kind].length>=30)return cvError('Mund të shtosh deri në 30 regjistrime në këtë seksion.');cvDraft[kind].push(kind==='langs'?{name:'',level:'B1'}:{});cvDirty=true;drawEditor();const r=$('#cvbody').querySelectorAll(`[data-arr="${kind}"]`);if(r.length)r[r.length-(kind==='jobs'?5:kind==='education'?4:2)].focus()}function cvRemove(kind,i){cvDraft[kind].splice(i,1);cvDirty=true;drawEditor()}function cvEmpty(ic,title,desc){return `<div class="cvempty"><span>${I(ic)}</span><strong>${title}</strong><p>${desc}</p></div>`}function cvPlus(text,k){return `<button type="button" class="cvplus" onclick="cvAdd('${k}')">${I('plus')} ${text}</button>`}
function panelCV(){let d=cvDraft;if(cvStep===0)return `<div class="cvfields">${cvInput('Emri','first',{req:true,ph:'Emri i punonjësit'})}${cvInput('Mbiemri','last',{req:true,ph:'Mbiemri i punonjësit'})}${cvInput('Email','email',{type:'email',req:true,ph:'emer.mbiemer@example.com'})}${cvInput('Telefoni','phone',{type:'tel',ph:'+355 …'})}${cvInput('Qyteti','city',{req:true,ph:'p.sh. Tiranë'})}${cvInput('Adresa','address',{ph:'Rruga dhe numri'})}${cvInput('Profili profesional','summary',{type:'textarea',wide:true,ph:'Përmblidh profilin, specializimin ose interesat profesionale…'})}</div>`;if(cvStep===1)return `<div class="cvfields">${cvInput('Pozicioni','role',{req:true,ph:'p.sh. Specialiste finance'})}${cvInput('Departamenti','dep',{req:true,list:['',...deps]})}${cvInput('Data e fillimit','start',{req:true,type:'date'})}${cvInput('Lloji i punësimit','type',{list:['Me kohë të plotë','Me kohë të pjesshme','Praktikë']})}</div>`;if(cvStep===2||cvStep===3){let j=cvStep===2,k=j?'jobs':'education';return (d[k].length?cvRepeat(k,j?jobFields:eduFields,j?'Përvoja':'Kualifikimi'):cvEmpty(j?'briefcase-business':'graduation-cap',j?'Nuk ka ende përvoja të regjistruara.':'Nuk ka ende kualifikime.',j?'Ky seksion mund të lihet bosh për një punonjës pa përvojë.':'Përfshi arsimin formal, kurset ose certifikimet.'))+cvPlus(j?'Shto përvojë pune':'Shto kualifikim',k)}if(cvStep===4)return `<div class="cvfields">${cvInput('Aftësi profesionale dhe digjitale','skills',{type:'textarea',wide:true,ph:'p.sh. Excel, kontabilitet, menaxhim projektesh'})}</div><h4 class="cvsubhead">Gjuhët e huaja</h4>${d.langs.map((x,i)=>`<div class="cvlang"><label class="cvfield"><span>Gjuha</span><input data-arr="langs" data-idx="${i}" data-prop="name" value="${esc(x.name)}" maxlength="60" placeholder="p.sh. Anglisht"></label><label class="cvfield"><span>Niveli</span><select data-arr="langs" data-idx="${i}" data-prop="level">${['A1','A2','B1','B2','C1','C2','Gjuhë amtare'].map(v=>`<option ${v===x.level?'selected':''}>${v}</option>`).join('')}</select></label><button aria-label="Hiq gjuhën ${i+1}" onclick="cvRemove('langs',${i})">${I('trash-2')}</button></div>`).join('')}${cvPlus('Shto gjuhë','langs')}`;return `<div class="cvupload">${I('upload')}<strong>Zgjidh dokumentet e punonjësit</strong><p>PDF · deri në 5 MB për skedar · deri në 10 skedarë</p><label class="outline">Zgjidh skedarë<input type="file" aria-label="Zgjidh skedarë PDF" accept="application/pdf,.pdf" multiple onchange="cvFiles(this)"></label></div>${d.files.map((f,i)=>`<div class="row"><div><strong>${esc(f.file.name)}</strong><small>${Math.ceil(f.file.size/1024)} KB</small></div><div class="tools"><select class="filtsel" aria-label="Kategoria e dokumentit" data-arr="files" data-idx="${i}" data-prop="cat">${['CV','Certifikatë','Dëshmi','Kontratë','Tjetër'].map(v=>`<option ${f.cat===v?'selected':''}>${v}</option>`).join('')}</select><button aria-label="Hiq dokumentin" onclick="cvRemove('files',${i})">${I('x')}</button></div></div>`).join('')}`}
let cvLoading=false;async function cvFiles(input){if(cvLoading)return;let fs=Array.from(input.files),draft=cvDraft;cvLoading=true;try{if(fs.length+draft.files.length>10)return cvError('Mund të bashkëngjitësh maksimumi 10 skedarë.');for(let file of fs)if(file.size>5*1024*1024||!(await file.slice(0,5).text()).startsWith('%PDF-'))return cvError('Skedari “'+file.name+'” nuk është PDF i vlefshëm ose tejkalon 5 MB.');if(cvDraft!==draft||!cvOpen)return;draft.files.push(...fs.map(f=>({file:f,cat:/cv/i.test(f.name)?'CV':'Tjetër'})));cvDirty=true;drawEditor()}catch{cvError('Skedari nuk u lexua. Provo sërish.')}finally{cvLoading=false;input.value=''}}function cvError(msg){let el=$('#cverr');if(el){el.hidden=false;el.textContent=msg;el.scrollIntoView({block:'nearest'})}}
function cvTab(j,focus=false){if(j<0||j>5)return;cvStep=j;drawEditor();let t=$('#cvtab'+j);if(focus)t.focus();t.scrollIntoView({block:'nearest',inline:'nearest'})}function cvKey(e){let k=e.key,j=cvStep;if(k==='ArrowRight')j=(j+1)%6;else if(k==='ArrowLeft')j=(j+5)%6;else if(k==='Home')j=0;else if(k==='End')j=5;else return;e.preventDefault();cvTab(j,true)}function cvStatus(){let d=cvDraft;return [[d.first,d.last,d.email,d.city].every(x=>x.trim()),[d.role,d.dep,d.start].every(x=>x.trim()),d.jobs.some(r=>r.role&&r.org),d.education.some(r=>r.title&&r.org),!!(d.skills.trim()||d.langs.some(r=>r.name)),!!d.files.length]}
function previewCV(){let d=cvDraft,s=cvStatus(),v=s.filter(Boolean).length;$('#cvpreview').innerHTML=`<div class="cvpreviewtop"><div class="cvsmall">${I('eye')} PAMJE PARAPRAKE</div><span class="cvdraft">Draft</span></div><div class="cvavatar picture">${d.photo?`<img src="${d.photo}" alt="Foto e punonjësit">`:d.first||d.last?esc(((d.first.trim()[0]||'')+(d.last.trim()[0]||'')).toUpperCase()):I('user-round')}</div>${photoTools(-1,0,d.photo)}<h3>${esc([d.first,d.last].filter(Boolean).join(' ')||'Emri i punonjësit')}</h3><p>${esc(d.role||'Pozicioni i punës')}</p><div class="cvfacts"><div>${I('mail')}<span>${esc(d.email||'Emaili i punonjësit')}</span></div><div>${I('map-pin')}<span>${esc(d.city||'Qyteti')}</span></div><div>${I('building-2')}<span>${esc(d.dep||'Departamenti')}</span></div></div><div class="cvprogress"><strong>Seksione me të dhëna</strong><b>${v} / 6</b></div><div class="cvmeter"><i style="width:${v/6*100}%"></i></div><p class="cvhint">Përvoja, arsimi, aftësitë dhe dokumentet janë opsionale.</p>`}
function cvUpdate(e){let t=e.target;if(!t.dataset.key&&!t.dataset.arr)return;cvDirty=true;if(t.dataset.key)cvDraft[t.dataset.key]=t.value;else cvDraft[t.dataset.arr][Number(t.dataset.idx)][t.dataset.prop]=t.value;$('#cverr').hidden=true;t.removeAttribute('aria-invalid');previewCV()}
function drawEditor(){let [label,ic,title,subtitle]=cvSections[cvStep];$('#module').innerHTML=`<div class="dir-eyebrow"><button onclick="closeCV()">Drejtoria e punonjësve</button>${I('chevron-right')}<b>Skedë e re</b></div><div class="wkhead"><div><h1>Shto punonjës</h1><p>Ndërto skedën e punonjësit në format CV, seksion pas seksioni.</p></div><button class="outline" onclick="closeCV()">${I('arrow-left')} Kthehu te regjistri</button></div><section class="card cveditor"><div class="cvtabbar" role="tablist" aria-label="Seksionet e CV-së" onkeydown="cvKey(event)">${cvSections.map(([n,icon],j)=>`<button role="tab" id="cvtab${j}" aria-controls="cvbody" aria-selected="${cvStep===j}" tabindex="${j===cvStep?0:-1}" class="${j===cvStep?'chosen':''}" onclick="cvTab(${j})">${I(icon)}${n}</button>`).join('')}</div><div class="cvsplit"><div role="tabpanel" id="cvbody" aria-labelledby="cvtab${cvStep}"><div class="cvsmall">SKEDA E PUNONJËSIT <i></i> ${String(cvStep+1).padStart(2,'0')} / 06</div><h2>${title}</h2><p class="cvlead">${subtitle}</p><div id="cverr" role="alert" hidden></div><div id="cvinputs" oninput="cvUpdate(event)" onchange="cvUpdate(event)">${panelCV()}</div></div><div class="cvside"><section id="cvpreview" aria-label="Përmbledhja e skedës"></section><p class="cvlocal">${I('shield-check')} Përdor vetëm të dhëna testuese.</p></div></div><div class="cvactions"><small>* Fushë e detyrueshme</small><div>${cvStep?`<button class="outline" onclick="cvTab(${cvStep-1},true)">${I('arrow-left')} Prapa</button>`:''}${cvStep<5?`<button class="outline" onclick="cvTab(${cvStep+1},true)">Vazhdo ${I('arrow-right')}</button>`:''}<button id="cvsave" class="primary" onclick="saveCV()">${I('check')} Ruaj punonjësin</button></div></div></section>`;previewCV()}
function failCV(tab,msg,selector){cvTab(tab);cvError(msg);let t=selector&&$('#cvbody').querySelector(selector);if(t){t.setAttribute('aria-invalid','true');t.focus()}return false}async function saveCV(){
  if(cvSaving||cvLoading||picBusy)return cvError('Prit derisa të përfundojë ngarkimi.');
  let d=cvDraft;
  if(!d)return;
  for(let [k,title,j] of [['first','emrin',0],['last','mbiemrin',0],['email','emailin',0],['city','qytetin',0],['role','pozicionin',1],['dep','departamentin',1],['start','datën e fillimit',1]])if(!d[k].trim())return failCV(j,'Plotëso '+title+' për të ruajtur skedën.','#cv-'+k);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()))return failCV(0,'Vendos një adresë emaili të vlefshme.','#cv-email');
  for(let [kind,key,j] of [['jobs','role',2],['education','title',3],['langs','name',4]])for(let [n,r] of d[kind].entries()){
    let needed=kind==='langs'?[key]:[key,'org'];
    for(let a of needed)if(!r[a]?.trim())return failCV(j,'Plotëso regjistrimin '+(n+1)+' ose hiqe nëse nuk të nevojitet.',`[data-idx="${n}"][data-prop="${a}"]`);
    if(r.a&&r.b&&r.b<r.a)return failCV(j,'Periudha e përfundimit nuk mund të jetë para fillimit.',`[data-idx="${n}"][data-prop="b"]`)
  }

  const emailKey=d.email.trim().toLocaleLowerCase('en-US');
  let p=cvPending?.person||null,id=p?people.indexOf(p):-1;
  if(id<0&&p?.dbId)id=people.findIndex(x=>x.dbId===p.dbId);
  if(id<0&&cvPending?.emailKey)id=people.findIndex(x=>String(x.email||'').trim().toLocaleLowerCase('en-US')===cvPending.emailKey);
  const duplicate=people.findIndex((x,n)=>n!==id&&String(x.email||'').trim().toLocaleLowerCase('en-US')===emailKey);
  if(duplicate>=0)return failCV(0,'Ekziston tashmë një punonjës me këtë email.','#cv-email');
  if(!cvPending&&duplicate<0&&people.some(x=>String(x.email||'').trim().toLocaleLowerCase('en-US')===emailKey))return failCV(0,'Ekziston tashmë një punonjës me këtë email.','#cv-email');

  cvSaving=true;
  $('#cvsave').disabled=true;
  if(!cvPending){
    p={};
    id=people.length;
    cvPending={person:p,emailKey,files:new Map()};
  }else if(id<0){
    id=people.length;
  }else{
    p=people[id];
    cvPending.person=p;
  }
  if(!people.includes(p))people.push(p);
  cvPending.emailKey=emailKey;
  Object.assign(p,{
    photo:d.photo||'',
    name:d.first.trim()+' '+d.last.trim(),
    email:d.email.trim(),
    city:d.city.trim(),
    role:d.role.trim(),
    dep:d.dep,
    type:d.type,
    start:d.start,
    cv:{phone:d.phone.trim(),address:d.address.trim(),summary:d.summary.trim(),skills:d.skills.trim(),jobs:d.jobs,education:d.education,langs:d.langs},
  });
  cvPending.person=p;
  staff.splice(0,staff.length,...people.map(x=>[x.name,x.role,x.dep]));
  if(!extra.people.includes(p))extra.people.push(p);
  cvPending.files||=new Map();
  for(let x of d.files){
    let f=cvPending.files.get(x.file);
    if(f?.dbId){const current=docs.find(z=>z.dbId===f.dbId);if(current)f=current}
    if(!f)f={emp:id,name:x.file.name.replace(/\.pdf$/i,''),cat:x.cat,file:x.file,filename:x.file.name,date:today};
    Object.assign(f,{emp:id,name:x.file.name.replace(/\.pdf$/i,''),cat:x.cat,file:f.dbId?f.file:x.file,filename:x.file.name,date:today});
    cvPending.files.set(x.file,f);
    if(!docs.includes(f))docs.push(f);
    if(!extra.docs.includes(f))extra.docs.push(f);
  }
  const action='Skedë e re e plotësuar në format CV';
  work.logs||=[];
  if(!work.logs.some(x=>x.emp===id&&x.action===action))log(id,action);

  try{
    await persist();
  }catch(error){
    cvSaving=false;
    cvDirty=true;
    cvOpen=true;
    const button=$('#cvsave');
    if(button)button.disabled=false;
    cvError('Ruajtja në cloud dështoi: '+(error?.message||'provo përsëri.'));
    return;
  }

  cvPending=null;
  cvDirty=cvOpen=cvSaving=false;
  cvDraft=null;
  tab=0;
  fil=q='';
  pg=Math.ceil(people.length/limit);
  directory();
  profile(id,7);
  toast('Punonjësi dhe CV-ja u ruajtën në NexaHR.');
}
function cvRead(i){let p=people[i],c=p.cv||{},hr=(s,html)=>`<section class="cvreadpart"><h3>${s}</h3>${html}</section>`,items=(a,key)=>a.map(r=>`<div class="cvreaditem"><strong>${esc(r[key])}</strong><p>${esc(r.org)}${r.a||r.b?' · '+esc(r.a||'—')+' – '+esc(r.b||'në vazhdim'):''}</p>${r.notes?`<p>${esc(r.notes)}</p>`:''}</div>`).join('');return (c.summary?hr('Profili profesional',`<p>${esc(c.summary)}</p>`):'')+hr('Kontakti',details([['Email',p.email],['Qyteti',p.city],...(c.phone?[['Telefoni',c.phone]]:[]),...(c.address?[['Adresa',c.address]]:[])]))+hr('Punësimi aktual',details([['Pozicioni',p.role],['Departamenti',p.dep],['Data e fillimit',fmt(p.start)],['Lloji i punësimit',p.type]]))+(c.jobs?.length?hr('Përvoja profesionale',items(c.jobs,'role')):'')+(c.education?.length?hr('Arsimi dhe kualifikimet',items(c.education,'title')):'')+(c.skills?hr('Aftësitë',`<p>${esc(c.skills)}</p>`):'')+(c.langs?.length?hr('Gjuhët',c.langs.map(l=>`<span class="cvlanguage">${esc(l.name)} · ${esc(l.level)}</span>`).join('')):'')+hr('Dokumentet',wkBtn('Shiko dokumentet e punonjësit','folder-open',`profile(${i},2)`,'outline'))}
