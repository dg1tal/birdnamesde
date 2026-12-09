import {isCodeTarget,codeTarget,learningTargets,codeLabel,codeAnswers,validateDdaData,ddaDefinition,reconcileDdaRecords,studySpecies} from './code-targets.js?v=20261209-scicode1';
import {statsContext,statsPracticeSettings,validateSavedSpecies,restoreEndedRound} from './usability-state.js?v=20261209-scicode1';
import {validateScientificNames,renderScientificName} from './scientific-names.js?v=20261209-scicode1';
import {searchLookup} from './lookup-search.js?v=20261209-scicode1';
import {LOOKUP_PAGE_SIZE,lookupSettings,lookupTitle,sortLookup,lookupLanguages,showGermanStatus} from './lookup-settings.js?v=20261209-scicode1';
import {continuationSettings,practiceQueue,dailyLearningPlan} from './practice-queue.js?v=20261209-scicode1';
import {dailyNewNamesText,selectionExplanation} from './learning-selection-copy.js?v=20261209-scicode1';
import {introductionSelectionReason,introductionReasonText} from './introduction-reason.js?v=20261209-scicode1';
import {RULES,lessonBaseLimit,evidence,secure,introduce,pairKnown,beginIntroduction,gradeRecord,statusLabel,evidenceText,scheduleText,family} from './learning-model.js?v=20261209-scicode1';
import {renderLearningMethod} from './learning-method.js?v=20261209-scicode1';
import {loadSeasonal,hybridSelection,seasonLabel,regionalSnapshot,seasonalDatasetText,FREQUENCY_GROUPS,frequencyGroups,frequencyLabel} from './hybrid-learning.js?v=20261209-scicode1';
import {createAnnouncer,setTextIfChanged,focusElement,contentLanguage,queueFocus,activateView} from './accessibility.js?v=20261209-scicode1';
import {persistLearningState,loadLearningState} from './learning-storage.js?v=20261209-scicode1';
import {inspectBackup,backupSummary,backupFilename,backupPanel,backupPreview} from './backup.js?v=20261209-scicode1';
import {encodeBackupFile,decodeBackupFile} from './backup-file.js?v=20261209-scicode1';
import {scientificNameAliases} from './scientific-name-aliases.js?v=20261209-scicode1';
import {lessonProgressText,completionMessage,attemptText,progressDefinitions,questionReason,questionReasonText} from './progress-copy.js?v=20261209-scicode1';
import {studyViewportMetrics,studyScrollDelta} from './study-viewport.js?v=20261209-scicode1';
import {studyPhotoHeight,introductionPhotoHeight} from './study-photo-layout.js?v=20261209-scicode1';
import {renderInformation} from './info-page.js?v=20261209-scicode1';
import {LEARNING_COUNTRIES,LEARNING_REGION_DEFAULTS,loadSharedUI,selectionMessage} from './learning-settings.js?v=20261209-scicode1';
import {NAME_LANGUAGES,isNameLanguage,languageLabel,primaryName,acceptedNames,loadNameData,hasLanguagePair,targetName} from './name-languages.js?v=20261209-scicode1';
import {validateRegions,regionalSelection,regionAllows,regionalDataStale,regionChildren,topRegion} from './regions.js?v=20261209-scicode1';
import {english,localize,t,importErrorMessage} from './i18n.js?v=20261209-scicode1';
const defaultNameTarget=english?'de':'en';
let nameTarget=defaultNameTarget,availableNameLanguages=['de','en'];
import {lessonProgress,recordLessonAnswer} from './study-state.js?v=20261209-scicode1';
import {createPhotoCache} from './photo-cache.js';
import {normalize,matches,accepts,answerSpecies,due} from './logic.js?v=20261209-scicode1';
const mastered=secure;
const $=s=>document.querySelector(s),main=$('#app');
// Compact on phones; larger screens keep language and theme choices visible.
const appearance=$('#appearance-settings'),compactHeader=matchMedia('(max-width:580px)');
$('#appearance-label').textContent=english?'Display':'Anzeige';
appearance.querySelector('summary').setAttribute('aria-label',english?'Language and appearance':'Sprache und Darstellung');
const arrangeAppearance=()=>{
 if(compactHeader.matches&&appearance.contains(document.activeElement))focusElement(appearance.querySelector('summary'));
 appearance.open=!compactHeader.matches;
};
arrangeAppearance();compactHeader.addEventListener('change',arrangeAppearance);
document.addEventListener('click',event=>{if(compactHeader.matches&&!appearance.contains(event.target))appearance.open=false;});
appearance.addEventListener('keydown',event=>{if(event.key==='Escape'&&compactHeader.matches){appearance.open=false;focusElement(appearance.querySelector('summary'));}});
let app=$('#nachschlagen');
let storageState='loading',storageRecovery=null;
$('#app-start-status').setAttribute('role','status');$('#app-start-status').textContent=t('Artenbestand wird geladen …');
const announce=createAnnouncer($('#a11y-status'));
$('#skip-content').onclick=event=>{event.preventDefault();focusElement($('#answer')||$('#search')||$('main h1')||main);};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let birds=[],meta={},records={},db,storageOK=true,session=null,pendingLessons=[],daily=null,freeMode=false,theme='system';
// Loaded separately from the taxonomy so media updates cannot overwrite species data.
let photos={};
let germanNamesMeta={};
let nameOrigins=null;
let ddaMeta=null;
let regionalData=null,seasonalData=null,currentNotable=null;
const defaults={lookup:{query:'',group:'',region:'',regionMode:'all',photos:false,scroll:0},learn:{codeSystem:'ebird',target:nameTarget,nameLanguage:nameTarget,sourceLanguage:english?'en':'de',method:'think',scope:'all',count:'10',groups:null,ids:[],photos:true,...structuredClone(LEARNING_REGION_DEFAULTS)}};
let hasRouted=false,endedRound=null,savedSpecies=[],savedSetup=null;
let ui=structuredClone(defaults);
try{ui=loadSharedUI(defaults,localStorage,english);}catch{}
if(!ui.learn.methodVersion){if(ui.learn.method==='mc')ui.learn.method='think';ui.learn.methodVersion=2;}
function saveUI(){try{localStorage.setItem('birdnames-ui-shared-v1',JSON.stringify(ui));}catch{}}
let lookupPhotos=!!ui.lookup.photos,learnPhotos=!!ui.learn.photos,skipNextRoute=false;
window.addEventListener('pagehide',()=>{rememberLookup();});
window.addEventListener('scroll',()=>{const top=$('#back-top');if(top)top.hidden=window.scrollY<600;},{passive:true});
const studyPhotos=createPhotoCache({baseURL:document.baseURI});
const speciesPhotos=s=>photos[s.id]?[photos[s.id],...(photos[s.id].additional||[])]:[];
function warmStudyPhotos(x){if(x.photos)studyPhotos.warm(x.queue.slice(x.index,x.index+3).flatMap(item=>speciesPhotos(item)));}
function mountStudyPhoto(s){const images=speciesPhotos(s);document.querySelectorAll('#feedback .study-photo-slot').forEach(slot=>{const p=images[+slot.dataset.photoIndex];if(!p)return;studyPhotos.get(p).then(image=>{if(!slot.isConnected)return;image.className='species-photo';image.alt=(english?s.en||s.sci:s.de||s.sci)+(p.label?' – '+t(p.label):'')+' ('+s.sci+')';image.width=p.width;image.height=p.height;slot.replaceWith(image);}).catch(()=>{if(!slot.isConnected)return;const figure=slot.closest('.bird-photo');slot.parentElement.hidden=true;figure.querySelector('.photo-error').hidden=false;});});}
const ebirdLink=s=>`<a class="species-ebird" href="https://ebird.org/species/${encodeURIComponent(s.id)}" target="_blank" rel="noopener noreferrer">Art auf eBird ↗<span class="sr">: ${esc(english?s.en||s.sci:s.de||s.sci)}</span></a>`;
const gallery=s=>`https://media.ebird.org/catalog?mediaType=photo&taxonCode=${encodeURIComponent(s.id)}`;
const photoFallback=s=>`<p class="photo-fallback">Bild derzeit nicht verfügbar. <a href="${gallery(s)}" target="_blank" rel="noopener noreferrer">eBird-Fotogalerie öffnen ↗</a></p>`;
function photoMarkup(s,study=false,expanded=false) {
 const images=speciesPhotos(s);if(!images.length)return photoFallback(s);
 return `<div class="photo-set${images.length>1?' photo-set-multiple':''}${images.some(p=>p.mediaType==='illustration')?' photo-set-illustrated':''}">${images.map((p,index)=>{
  const img=study?`<span class="study-photo-slot" data-photo-index="${index}" aria-hidden="true"></span>`:`<img class="species-photo" src="${esc(p.local)}" alt="${esc(english?s.en||s.sci:s.de||s.sci)}${p.label?' – '+esc(t(p.label)):''} (${esc(s.sci)})" width="${p.width}" height="${p.height}" loading="${expanded?'eager':'lazy'}" decoding="async">`;
  return `<figure class="bird-photo${p.mediaType==='illustration'?' bird-illustration':''}">${p.mediaType==='illustration'?'<div class="media-badge">Historische Illustration</div>':''}${p.label?`<div class="photo-label">${esc(t(p.label))}</div>`:''}${expanded?`<div class="photo-visual">${img}</div>`:`<button type="button" class="photo-visual photo-zoom" data-photo-species="${esc(s.id)}" aria-label="${esc(english?s.en||s.sci:s.de||s.sci)}${p.label?' – '+esc(t(p.label)):''}: Bilder vergrößern">${img}<span class="zoom-hint" aria-hidden="true">⤢ Vergrößern</span></button>`}<div class="photo-error" hidden>${photoFallback(s)}</div><figcaption>${p.comparisonDescription?`<p class="comparison-description">${esc(t(p.comparisonDescription))}</p>`:''}${p.mediaType==='illustration'?'Illustration':'Foto'}: ${esc(p.attribution||p.credit)} · <a data-name-content href="${esc(p.source)}" target="_blank" rel="noopener noreferrer" title="${esc(p.title)}">${esc(p.sourceLabel||'Wikimedia Commons')} ↗</a> · <a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.license)}</a><details class="photo-credit"><summary>Bildnachweis</summary><p><span data-name-content>${esc(p.title)}</span> · ${esc(t(p.transformation||'für die Anzeige verkleinert, Inhalt unverändert'))}${p.verificationUrl?` · <a href="${esc(p.verificationUrl)}" target="_blank" rel="noopener noreferrer">Originallegende ↗</a>`:''}${p.attribution&&p.attribution!==p.credit?' · '+(english?'Creator: ':'Urheber: ')+esc(p.credit):''}.</p></details></figcaption></figure>`;
 }).join('')}</div>${photos[s.id].comparisonMissing?`<p class="photo-fallback">Geschlechtervergleich noch unvollständig. <a href="${gallery(s)}" target="_blank" rel="noopener noreferrer">Weitere Fotos auf eBird ↗</a></p>`:''}`;
}
let photoInvoker=null;
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-photo-species]');if(!button)return;
 const s=birds.find(s=>s.id===button.dataset.photoSpecies);if(!s)return;
 let dialog=$('#photo-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='photo-dialog';dialog.setAttribute('aria-labelledby','photo-dialog-title');document.body.append(dialog);dialog.addEventListener('close',()=>{focusElement(photoInvoker,{preventScroll:true});photoInvoker=null;});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});}
 dialog.innerHTML=`<div class="dialog-header"><h2 id="photo-dialog-title">${esc(english?s.en||s.sci:s.de||s.sci)}</h2><button id="close-photo">Schließen ×</button></div>${photoMarkup(s,false,true)}<p class="muted">Fotos und Illustrationen sind nicht maßstabsgetreu. Bei historischen Abbildungen kann die Farbwiedergabe vom heutigen Foto abweichen.</p>`;
 photoInvoker=button;$('#close-photo').onclick=()=>dialog.close();dialog.showModal();dialog.scrollTop=0;$('#close-photo').focus({preventScroll:true});
});
document.addEventListener('error',event=>{const img=event.target;if(img instanceof HTMLImageElement&&img.classList.contains('species-photo')){const figure=img.closest('.bird-photo');img.parentElement.hidden=true;figure.querySelector('.photo-error').hidden=false;}},true);
document.addEventListener('click',event=>{const button=event.target.closest('[data-copy-names]');if(button)copyLookupNames(button);});
let studyPhotoFrame=0;
const studyPhotoObserver=new ResizeObserver(scheduleStudyPhotoLayout);
function scheduleStudyPhotoLayout(){
  if(studyPhotoFrame)return;
  studyPhotoFrame=requestAnimationFrame(()=>{
    studyPhotoFrame=0;
    if(!document.body.classList.contains('studying'))return;
    const introduction=$('.introduction'),revealed=$('#revealed-answer');
    const set=introduction?$('.introduction .photo-set'):revealed?$('#revealed-answer .photo-set'):$('#feedback .photo-set'),actions=introduction?$('.introduction .study-actions'):revealed?$('#answer-area .study-actions'):$('#feedback .study-actions');
    const visuals=set?[...set.querySelectorAll('.photo-visual')].filter(el=>el.getClientRects().length):[];
    if(!visuals.length||!actions)return;
    // In-card desktop actions follow the content; sizing against their position
    // would make image height feed back into the position of the action row.
    if(getComputedStyle(actions).position!=='fixed'){
      set.style.removeProperty('--intro-photo-height');set.style.removeProperty('--study-photo-height');return;
    }
    const mobile=window.matchMedia('(max-width:580px)').matches;
    if(introduction||mobile){
      const rows=[];
      for(const visual of visuals){
        const top=visual.closest('.bird-photo').getBoundingClientRect().top;
        let row=rows.find(row=>Math.abs(row.top-top)<2);
        if(!row){row={top,height:0};rows.push(row);}
        row.height=Math.max(row.height,visual.getBoundingClientRect().height);
      }
      const box=set.getBoundingClientRect(),card=(introduction||$('.question')).getBoundingClientRect(),viewport=window.visualViewport;
      const overhead=Math.max(0,box.height-rows.reduce((sum,row)=>sum+row.height,0))+Math.max(0,card.bottom-box.bottom);
      const minHeight=mobile?120:160;
      const maxHeight=Math.max(minHeight,Math.min(mobile?180:340,Math.floor(Math.min(...visuals.map(el=>el.getBoundingClientRect().width))*.9)));
      const fitHeight=introduction?introductionPhotoHeight:studyPhotoHeight;
      const height=fitHeight({minHeight,maxHeight,photoTop:box.top+window.scrollY,viewportBottom:viewport?viewport.offsetTop+viewport.height:window.innerHeight,actionsTop:actions.getBoundingClientRect().top,overhead,rows:rows.length});
      const value=height+'px';
      const property=introduction?'--intro-photo-height':'--study-photo-height';
      if(set.style.getPropertyValue(property)!==value)set.style.setProperty(property,value);
      return;
    }
    const rowTop=Math.min(...visuals.map(el=>el.closest('.bird-photo').getBoundingClientRect().top));
    const firstRow=visuals.filter(el=>Math.abs(el.closest('.bird-photo').getBoundingClientRect().top-rowTop)<2);
    const photoTop=Math.max(...firstRow.map(el=>el.getBoundingClientRect().top+window.scrollY));
    const viewport=window.visualViewport;
    // Document coordinates keep image sizing stable while scrolling through the text.
    const height=studyPhotoHeight({photoTop,
      viewportBottom:viewport?viewport.offsetTop+viewport.height:window.innerHeight,
      actionsTop:actions.getBoundingClientRect().top});
    const value=height+'px';
    if(set.style.getPropertyValue('--study-photo-height')!==value)set.style.setProperty('--study-photo-height',value);
  });
}
function observeStudyPhotoLayout(){
  studyPhotoObserver.disconnect();
  const introduction=$('.introduction'),revealed=$('#revealed-answer');
  if(!$(introduction?'.introduction .photo-set':revealed?'#revealed-answer .photo-set':'#feedback .photo-set'))return;
  studyPhotoObserver.observe(introduction||$('.question'));studyPhotoObserver.observe($(introduction?'.introduction .study-actions':revealed?'#answer-area .study-actions':'#feedback .study-actions'));
  scheduleStudyPhotoLayout();
}
let studyVisibilityFrame=0,studyFocusPinned=true;
const studyActionsObserver=new ResizeObserver(()=>updateStudyViewport(true));
function studyMode(active){
  announce.clear();
  studyPhotoObserver.disconnect();studyActionsObserver.disconnect();
  document.body.classList.remove('introducing');
  document.body.classList.toggle('studying',active);updateStudyViewport();
}
function ensureStudyFocusVisible(){
  if(studyVisibilityFrame)return;
  studyVisibilityFrame=requestAnimationFrame(()=>{
    studyVisibilityFrame=0;
    if(!studyFocusPinned||!document.body.classList.contains('studying')||$('#photo-dialog')?.open)return;
    const focused=document.activeElement;
    const input=focused?.id==='answer';
    const feedback=focused?.matches('#feedback h2');
    const flash=focused?.matches('#revealed-answer,#yes,#no');
    if(!input&&!feedback&&!flash)return;
    const bar=$('.study-actions');if(!bar)return;
    const v=window.visualViewport;
    const metrics=studyViewportMetrics({layoutHeight:window.innerHeight,viewportHeight:v?.height,offsetTop:v?.offsetTop});
    const first=input?focused:flash?$('#answer-area').firstElementChild:$('#feedback .feedback-result');
    const last=input?($('#hint-text')?.textContent?$('#hint-text'):focused):flash?$('#answer-area .study-actions').previousElementSibling:$('#feedback .feedback-answer');
    const delta=studyScrollDelta({top:first.getBoundingClientRect().top,bottom:last.getBoundingClientRect().bottom,
      visibleTop:metrics.top,visibleBottom:Math.min(metrics.bottom,bar.getBoundingClientRect().top)});
    if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
  });
}
function updateStudyViewport(reveal=false){
  const root=document.documentElement;
  if(!document.body.classList.contains('studying')){
    root.style.removeProperty('--study-keyboard-inset');root.style.removeProperty('--study-bottom-space');return;
  }
  const v=window.visualViewport,bar=$('.study-actions');
  const metrics=studyViewportMetrics({layoutHeight:window.innerHeight,viewportHeight:v?.height,offsetTop:v?.offsetTop,actionsHeight:bar?.getBoundingClientRect().height});
  root.style.setProperty('--study-keyboard-inset',metrics.inset+'px');
  root.style.setProperty('--study-bottom-space',metrics.padding+'px');
  scheduleStudyPhotoLayout();if(reveal)ensureStudyFocusVisible();
}
function observeStudyActions(){
  studyActionsObserver.disconnect();const bar=$('.study-actions');if(bar)studyActionsObserver.observe(bar);
  updateStudyViewport(true);
}
// Scroll events reposition the bar, but never fight a reader's manual scrolling.
window.visualViewport?.addEventListener('resize',()=>updateStudyViewport(true));
window.visualViewport?.addEventListener('scroll',()=>updateStudyViewport());
window.addEventListener('resize',()=>updateStudyViewport(true));
document.addEventListener('focusin',event=>{
  if(event.target.matches('#answer,#feedback h2,#revealed-answer,#yes,#no')){studyFocusPinned=true;ensureStudyFocusVisible();}
});
// Mobile browser chrome can resize during a swipe. Once the user starts reading,
// those resizes must not pull the page back to the still-focused result heading.
for(const type of ['wheel','touchmove'])document.addEventListener(type,()=>{studyFocusPinned=false;},{passive:true});
document.addEventListener('keydown',event=>{
  if(document.activeElement?.id!=='answer'&&['PageDown','PageUp','Home','End','ArrowDown','ArrowUp'].includes(event.key))studyFocusPinned=false;
});
document.addEventListener('pointerdown',event=>{
  if(document.activeElement?.id==='answer'&&event.target.closest('#hint,#answer-form .input-clear'))event.preventDefault();
});

const key=(s,t)=>s.id+':'+t,progress=(s,t,settings=ui.learn)=>evidence(records[key(s,t)],settings.sourceLanguage,settings.method);
try{const savedTheme=localStorage.getItem('birdnames-theme');if(['system','light','dark'].includes(savedTheme))theme=savedTheme;}catch{}
function applyTheme(){
 document.body.classList.toggle('dark',theme==='dark'||(theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches));
 $('#theme-picker').setAttribute('aria-label',english?'Appearance':'Farbschema');
 const labels=english?{system:'System settings',light:'Day',dark:'Night'}:{system:'Systemeinstellungen',light:'Tag',dark:'Nacht'};
 document.querySelectorAll('[data-theme]').forEach(button=>{
  const selected=button.dataset.theme===theme;
  button.setAttribute('aria-pressed',String(selected));button.title=labels[button.dataset.theme];button.setAttribute('aria-label',labels[button.dataset.theme]);
 });
}
localize();
document.querySelectorAll('[data-ui-language]').forEach(button=>button.onclick=async()=>{if(button.dataset.uiLanguage===(english?'en':'de'))return;rememberLookup();saveUI();await save();try{sessionStorage.setItem('birdnames-interface-reload',JSON.stringify({at:Date.now(),resume:!!session&&!session.paused}));localStorage.setItem('birdnames-language',button.dataset.uiLanguage);}catch{}location.reload();});
applyTheme();matchMedia('(prefers-color-scheme:dark)').addEventListener('change',applyTheme);
document.querySelectorAll('[data-theme]').forEach(button=>button.onclick=()=>{theme=button.dataset.theme;applyTheme();try{localStorage.setItem('birdnames-theme',theme)}catch{}});
async function initDB(){
 let loaded;
 try{loaded=await loadLearningState({indexedDB:globalThis.indexedDB,ids:new Set(birds.map(s=>s.id)),english});}
 catch(error){loaded={status:'unavailable',db:null,raw:null,error};}
 db=loaded.db;storageState=loaded.status;storageRecovery=loaded.status==='ready'?null:loaded;
 storageOK=loaded.status==='ready';
 if(!storageOK)return;
 ({records,daily,session,pending:pendingLessons,savedSpecies}=loaded.state);
 let resume=false;try{const flag=JSON.parse(sessionStorage.getItem('birdnames-interface-reload')||'null');sessionStorage.removeItem('birdnames-interface-reload');resume=flag?.resume&&Date.now()-flag.at>=0&&Date.now()-flag.at<10000;}catch{}
 if(session)session.paused=!resume;
}
async function save(state={records,session,pending:pendingLessons,daily,savedSpecies}){
 if(storageState!=='ready')return false;
 storageOK=await persistLearningState(db,{savedSpecies,...state});return storageOK;
}
function recoveryView(page){
 app=activateView(main,page);studyMode(false);
 app.innerHTML=`<h1>${english?'Recover saved progress':'Gespeicherten Lernstand wiederherstellen'}</h1><div class="local-storage-note"><p>${english?'Your stored data have not been changed. Download a rescue file if available before replacing them with a valid progress backup. If storage is temporarily unavailable, reload and try again.':'Deine gespeicherten Daten wurden nicht verändert. Lade nach Möglichkeit eine Rettungsdatei herunter, bevor du sie durch eine gültige Lernstandsicherung ersetzt. Ist der Speicher vorübergehend nicht verfügbar, lade die Seite erneut.'}</p><button id="reload-storage" type="button">${english?'Reload and try again':'Neu laden und erneut versuchen'}</button></div>${backupPanel(english,false,{recovery:true,readable:!!storageRecovery?.raw})}`;
 $('#reload-storage').onclick=()=>location.reload();bindBackupActions();$('#backup-panel').open=true;
}
function storageNotice(){return storageOK?'':`<p class="notice" role="alert">${english?'Your browser cannot save progress right now. Before closing, download a backup under Statistics → Back up or restore progress.':'Der Browser kann den Lernstand gerade nicht speichern. Lade vor dem Schließen eine Sicherung unter Statistik → Lernstand sichern oder wiederherstellen herunter.'}</p>`;}
const opt=(v,l=v,selected=false)=>`<option value="${esc(v)}"${selected?' selected':''}>${esc(l)}</option>`;
const groups=()=>[...new Set(birds.map(s=>s.group))].sort((a,b)=>t(a).localeCompare(t(b),english?'en':'de'));
function progressPhase(p){
 return p.completed<p.total?(english?`Main questions · ${p.completed}/${p.total}`:`Hauptfragen · ${p.completed}/${p.total}`):p.repeats?(english?`Main questions complete · Extra attempts: ${p.repeats} remaining`:`Hauptfragen fertig · Zusatzversuche: noch ${p.repeats}`):(english?'All questions completed':'Alle Fragen bearbeitet');
}
function feedbackSupport(x,item){
 const added=x.queue.slice(x.index+1).some(i=>i.id===item.id&&i.t===item.t&&i.retry===item.retry+1);
 return `<p id="feedback-support" class="form-note">${x.hint?(english?'Answered with support; no spaced confirmation. ':'Mit Unterstützung beantwortet; keine zeitversetzte Bestätigung. '):''}${added?(english?'An extra attempt has been added later in this round.':'Ein Zusatzversuch wurde für später in dieser Runde hinzugefügt.'):''}</p>`;
}
function viewHeading(title,description,withSaved=false,headingId=''){
 return `<div class="view-heading"><div><h1${headingId?` id="${esc(headingId)}"`:""}>${title}</h1><p class="view-description">${description}</p></div>${withSaved?savedLink():''}</div>`;
}
function savedLink(){return `<p class="saved-link"><a href="#lernen/merkliste" data-saved-link>${english?'Saved species':'Merkliste'} (${savedSpecies.length})</a></p>`;}
function saveSpeciesButton(s){const has=savedSpecies.includes(s.id);return `<button type="button" class="quiet save-species" data-save-species="${esc(s.id)}" aria-pressed="${has}" aria-label="${esc((has?(english?'Remove from saved species':'Aus Merkliste entfernen'):(english?'Save species':'Art merken'))+': '+primaryName(s,english?'en':'de'))}">${has?(english?'Remove from saved species':'Aus Merkliste entfernen'):(english?'Save species':'Art merken')}</button>`;}
let savedWriting=false;
document.addEventListener('click',async event=>{
 const button=event.target.closest('[data-save-species]');if(!button||savedWriting)return;
 if(storageState!=='ready'){if(!$('#saved-write-error'))button.insertAdjacentHTML('afterend',`<p id="saved-write-error" role="alert">${english?'Your list cannot be saved. Restore browser storage under Statistics first.':'Deine Merkliste kann nicht gespeichert werden. Stelle zuerst unter Statistik den Browserspeicher wieder her.'}</p>`);return;}
 const id=button.dataset.saveSpecies,has=savedSpecies.includes(id),next=has?savedSpecies.filter(v=>v!==id):[...savedSpecies,id];
 savedWriting=true;button.disabled=true;
 const ok=await save({records,daily,session,pending:pendingLessons,savedSpecies:next});
 savedWriting=false;button.disabled=false;
 if(!ok){announce(english?'Could not save your list. Try again.':'Merkliste konnte nicht gespeichert werden. Bitte erneut versuchen.');if(!$('#saved-write-error'))button.insertAdjacentHTML('afterend',`<p id="saved-write-error" role="alert">${english?'Could not save your list. Your previous list is unchanged.':'Merkliste konnte nicht gespeichert werden. Deine bisherige Liste bleibt erhalten.'}</p>`);return;}
 savedSpecies=next;
 if(location.hash==='#lernen/merkliste'){savedList();focusElement($('[data-save-species]')||$('#saved-list-title'));}
 else{
  document.querySelectorAll('[data-save-species]').forEach(b=>{if(b.dataset.saveSpecies===id){const bird=birds.find(s=>s.id===id);b.outerHTML=saveSpeciesButton(bird);}});
  document.querySelectorAll('[data-saved-link]').forEach(a=>a.textContent=(english?'Saved species':'Merkliste')+' ('+savedSpecies.length+')');
  focusElement($('[data-save-species="'+id+'"]'));
 }
 announce(english?(has?'Species removed.':'Species saved.'):(has?'Art aus Merkliste entfernt.':'Art gemerkt.'));
});
function arrangeLearningSetup(){
 const basic=$('#shared-settings'),method=$('#method').closest('fieldset'),region=$('#region-country').closest('fieldset'),species=$('.learning-selection');
 basic.append(method);
 basic.insertAdjacentHTML('beforeend',`<button type="button" id="back-from-settings" class="quiet">${english?'Back to daily round':'Zur Tagesrunde'}</button>`);
 $('#back-from-settings').onclick=()=>{basic.open=false;$('#daily-panel').scrollIntoView({block:'start'});focusElement($('#daily-panel button:not([hidden]):not(:disabled)')||$('#daily-title'));};
 // Put the main action first in both reading order and the phone layout.
 $('#setup').prepend($('#daily-panel'));
 $('.shared-learning').insertAdjacentHTML('afterend',`<details id="species-settings" class="panel"><summary>${english?'Change species selection':'Artenauswahl ändern'}</summary><div id="species-settings-content"></div><button type="button" id="back-to-daily">${english?'Back to daily round':'Zur Tagesrunde'}</button></details>`);
 $('#species-settings-content').append(region,species,$('#shared-selection-help'));
 $('#back-to-daily').onclick=()=>{$('#species-settings').open=false;$('#daily-panel').scrollIntoView({block:'start'});focusElement($('#daily-panel button:not([hidden]):not(:disabled)')||$('#daily-title'));};
}
function statsOverview(learned,secureCount,context,target){
 const next=birds.flatMap(s=>[target,codeTarget(context)].map(t=>progress(s,t,context))).filter(p=>Number.isFinite(p?.due)&&p.due>Date.now()).sort((a,b)=>a.due-b.due)[0];
 return `<section class="stats-overview"><p>${!learned?(english?'Start your first round to build your learning progress.':'Starte deine erste Runde, um deinen Lernstand aufzubauen.'):(english?`${learned} species started. ${secureCount} ${secureCount===1?'name':'names'} secure. Names become secure after repeated successful reviews on later days.`:`${learned} ${learned===1?'Art':'Arten'} begonnen. ${secureCount} ${secureCount===1?'Name':'Namen'} sicher. Namen werden durch erfolgreiche Wiederholungen an späteren Tagen sicher.`)}</p>${next?`<p>${english?'Next scheduled review:':'Nächste planmäßige Wiederholung:'} ${esc(new Date(next.due).toLocaleString(english?'en-GB':'de-DE'))}</p>`:''}${!learned?`<button id="first-daily" class="primary">${english?'Start first daily round':'Erste Tagesrunde starten'}</button>`:''}</section>`;
}
function savedList(){
 endedRound=null;if(location.hash!=='#lernen/merkliste'){skipNextRoute=true;location.hash='lernen/merkliste';setActiveNav('lernen');}
 if(storageState!=='ready')return recoveryView('lernen');
 if(session&&!session.paused){session.paused=true;save();}
 app=activateView(main,'lernen');studyMode(false);
 savedSetup??={...structuredClone(ui.learn),region:'',scope:'all',groups:groups(),ids:[],count:'10',savedRound:true};
 const cfg=savedSetup;
 const eligibleBirds=birds.filter(s=>savedSpecies.includes(s.id));
 const targets=learningTargets(cfg);
 const units=eligibleBirds.flatMap(s=>targets.filter(t=>t!==cfg.sourceLanguage&&hasLanguagePair(s,cfg.sourceLanguage,t)).map(t=>({id:s.id,t})));
 const count=Math.min(units.length,cfg.count==='all'?units.length:Number(cfg.count));
 app.innerHTML=`${viewHeading((english?'Saved species':'Merkliste')+' ('+savedSpecies.length+')',english?'Keep birds here and practise them together.':'Merke Arten und übe sie später gemeinsam.',false,'saved-list-title')}${storageNotice()}<div class="saved-list-navigation"><a class="button-link" href="#nachschlagen">${english?'Find more birds':'Weitere Arten nachschlagen'}</a><a class="button-link" href="#lernen">${english?'Daily round':'Tagesrunde'}</a></div><p class="form-note">${english?'Your list is stored in this browser and included in progress backups.':'Die Merkliste liegt in diesem Browser und ist in Lernstandsicherungen enthalten.'}</p>${savedSpecies.length?`<ul class="saved-species-list">${savedSpecies.map(id=>{const bird=birds.find(s=>s.id===id);return `<li>${bird?nameMarkup(bird,english?'en':'de'):esc(id)+(english?' (not in current catalogue)':' (nicht im aktuellen Katalog)')}${saveSpeciesButton(bird||{id,de:id,en:id})}</li>`;}).join('')}</ul>`:`<p>${english?'Your list is empty. Use “Save species” in bird details.':'Deine Merkliste ist leer. Nutze „Art merken“ in den Artendetails.'}</p>`}<section class="panel"><h2>${english?'Practise saved species':'Gemerkte Arten üben'}</h2><form id="saved-practice"><div class="settings"><div class="field"><label for="saved-target">${english?'Learning target':'Lernziel'}</label><select id="saved-target">${opt('names',english?'Bird names':'Vogelnamen',!['code','scientific-code','mixed'].includes(cfg.target))}${opt('code',english?'Bird abbreviations':'Artkürzel',cfg.target==='code')}${opt('scientific-code',english?'Scientific abbreviations':'Wissenschaftliche Kürzel',cfg.target==='scientific-code')}${opt('mixed',english?'Names and codes':'Namen und Codes',cfg.target==='mixed')}</select></div>${codeSystemControl(cfg,'saved-')}<div class="field"><label for="saved-source">${english?'Question':'Frage'}</label><select id="saved-source">${languageOptions(cfg.sourceLanguage)}</select></div>${!['code','scientific-code'].includes(cfg.target)?`<div class="field"><label for="saved-answer">${english?'Answer':'Antwort'}</label><select id="saved-answer">${languageOptions(cfg.nameLanguage)}</select></div>`:''}<div class="field"><label for="saved-method">${english?'Answer method':'Antwortmethode'}</label><select id="saved-method">${[['think',english?'Think first':'Erst überlegen'],['text',english?'Text input':'Texteingabe'],['flash',english?'Flashcards':'Karteikarten'],['mc','Multiple Choice']].map(([v,l])=>opt(v,l,cfg.method===v)).join('')}</select></div><div class="field"><label for="saved-count">${english?'Number of questions':'Anzahl der Fragen'}</label><select id="saved-count">${['10','15','25','all'].map(v=>opt(v,v==='all'?(english?'All':'Alle'):v,cfg.count===v)).join('')}</select></div></div><label class="photo-option"><input id="saved-photos" type="checkbox"${cfg.photos?' checked':''}>${english?'Show pictures':'Bilder anzeigen'}</label><p role="status">${english?`${count} ${count===1?'question':'questions'} available in this round (${eligibleBirds.length} saved species in the catalogue).`:`${count} ${count===1?'Frage':'Fragen'} in dieser Runde verfügbar (${eligibleBirds.length} ${eligibleBirds.length===1?'gemerkte Art':'gemerkte Arten'} im Katalog).`}</p>${!units.length?`<p>${english?'Save eligible species or choose different question and answer languages.':'Merke passende Arten oder wähle andere Frage- und Antwortsprachen.'}</p>`:''}${session?`<p>${english?'A round is paused. Resume or end it before starting this round.':'Eine Runde ist pausiert. Setze sie fort oder beende sie, bevor du diese Runde startest.'}</p><button type="button" id="saved-resume">${english?'Resume paused round':'Pausierte Runde fortsetzen'}</button><button type="button" id="saved-end">${english?'End round early':'Runde vorzeitig beenden'}</button>`:''}<button class="primary" type="submit"${session||!count?' disabled':''}>${english?'Start saved-species round':'Merklistenrunde starten'}</button></form><details class="round-help"><summary>${english?'About this saved-species round':'Hinweise zur Merklistenrunde'}</summary><p>${english?'Voluntary practice using only your saved species. Region, season, species groups and progress filters do not restrict this round. New targets use the usual introductions and count towards today’s introduction budget.':'Freiwilliges Üben ausschließlich mit gemerkten Arten. Region, Saison, Artengruppen und Lernstandsfilter schränken diese Runde nicht ein. Neue Ziele werden wie gewohnt vorgestellt und zählen zum heutigen Einführungsbudget.'}</p></details></section>`;
 const read=()=>{cfg.codeSystem=$('#saved-code-system')?.value||cfg.codeSystem;cfg.sourceLanguage=$('#saved-source').value;cfg.nameLanguage=$('#saved-answer')?.value||cfg.nameLanguage;const target=$('#saved-target').value;cfg.target=target==='names'?cfg.nameLanguage:target;cfg.method=$('#saved-method').value;cfg.count=$('#saved-count').value;cfg.photos=$('#saved-photos').checked;};
 $('#saved-practice').onchange=event=>{const id=event.target.id;read();savedList();focusElement($('#'+id)||$('#saved-target'));};
 $('#saved-practice').onsubmit=e=>{e.preventDefault();if(session||!units.length)return;endedRound=null;const queue=practiceQueue({units,records,source:cfg.sourceLanguage,method:cfg.method,count:cfg.count});startRound(queue,cfg,false,{ids:eligibleBirds.map(s=>s.id)});};
 $('#saved-resume')?.addEventListener('click',()=>{session.paused=false;save();renderQuestion();});
 $('#saved-end')?.addEventListener('click',endLesson);
 window.scrollTo(0,0);focusHeading();
}

function scientificNameMarkup(s,questionLanguage){return renderScientificName(nameOrigins,s,questionLanguage,english?'en':'de');}
function nameMarkup(s,code){return `<span data-name-content${code==='sci'?' lang="la" class="scientific-name"':` lang="${esc(code)}"`}>${esc(primaryName(s,code))}</span>`;}
function nameVariants(s,language,learning=false,variantClass=learning?'answer-main':'name-variant'){
 const accepted=acceptedNames(s,language),label=english?'Other names:':'Weitere Namen:';
 const variants=learning?accepted.filter(n=>n!==primaryName(s,language)):lookupAliases(s,language);
 const gb=language==='en'&&s.enGB&&s.enGB!==s.en;
 const groups=[];
 if(gb)groups.push(`<p class="${variantClass}"><span class="variant-label">GB</span> ${nameMarkup({en:s.enGB},'en')}</p>`);
 const remaining=variants.filter(n=>!gb||n!==s.enGB);
 if(language==='sci'&&scientificNameAliases(s).length)return `<p class="name-variant"><span class="muted">eBird/Clements 2025:</span> <span class="scientific-name" data-name-content lang="la">${esc(s.sci)}</span></p>`;
 if(language==='de'&&learning){
  const editorial=s.germanNames||[];
  const alternatives=remaining.filter(n=>editorial.some(entry=>entry.name===n&&entry.status==='alternative'&&!entry.ambiguous));
  if(alternatives.length)groups.push(`<p class="name-variant study-german-alternatives"><span class="muted">${english?'Alternative German names:':'Alternative deutsche Namen:'}</span> <span data-name-content lang="de">${alternatives.map(name=>{const entry=editorial.find(n=>n.name===name);return esc(name)+(entry.region?' ('+esc(t(entry.region))+')':'');}).join(' · ')}</span></p>`);
  const other=remaining.filter(n=>!alternatives.includes(n));
  if(other.length)groups.push(`<p class="name-variant"><span class="muted">${label}</span> <span data-name-content lang="de">${other.map(esc).join(' · ')}</span></p>`);
 }else if(remaining.length)groups.push(`<p class="name-variant"><span class="muted">${label}</span> <span data-name-content lang="${esc(contentLanguage(language))}">${remaining.map(esc).join(' · ')}</span></p>`);
 return groups.join('');
}
function ddaQuestionScope(s,id=''){
 if(!s.dda||!Object.keys(s.dda.scope).length)return '';
 return `<div class="dda-scope"${id?` id="${id}"`:''} role="note"><p><strong>DDA: <span data-name-content lang="de">${esc(s.dda.name)}</span></strong></p><p>${esc(s.dda.scope[english?'en':'de']||s.dda.scope.de||'')}</p></div>`;
}
function ddaMarkup(s,answer=false){
 if(!s.dda)return '';
 return `<div class="species-codes dda-codes${answer?' answer-main answer-codes':''}" role="group" aria-label="${english?'DDA abbreviation':'DDA-Artkürzel'}"><div class="species-code-items">${ddaCodeMarkup(s,answer)}</div>${codeLegend(s,{ebird:false,dda:true})}${!answer?ddaQuestionScope(s):''}</div>`;
}
function ddaCodeMarkup(s,answer=false){
 if(!s.dda)return '';
 return `<span class="code code-dda${answer?' answer-code':''}" title="${esc('DDA: '+s.dda.name)}"><span class="sr">DDA: </span><span data-name-content lang="de">${esc(s.dda.code)}</span></span>`;
}
function codeSystemControl(cfg,prefix=''){
 const id=prefix+'code-system',show=prefix==='stats-'||['code','mixed'].includes(cfg.target);
 return `<div class="field" id="${id}-field"${show?'':' hidden'}><label for="${id}">${english?'Code system':'Kürzelsystem'}</label><select id="${id}" aria-describedby="${id}-note">${opt('ebird',codeLabel('code',english),cfg.codeSystem!=='dda')}${opt('dda',codeLabel('dda',english),cfg.codeSystem==='dda')}</select><p class="form-note" id="${id}-note">${english?'Each system has its own learning progress.':'Jedes Kürzelsystem hat einen eigenen Lernstand.'}${!ddaMeta?' '+(english?'DDA data is currently unavailable.':'DDA-Daten sind derzeit nicht verfügbar.'):''}</p></div>`;
}
function nameAnswerMarkup(s,target){
 if(target==='dda')return ddaMarkup(s,true);
 if(target==='code')return codeGroups(s,true,true);
 if(target==='scientific-code')return codeGroups({...s,codes:codeAnswers(s,target)},true,true,true);
 return `<p class="answer-main">${target==='en'&&s.enGB?'<span class="variant-label">US</span> ':''}${nameMarkup(s,target)}</p>${nameVariants(s,target,true)}`;
}
function ambiguousGermanStudyNames(s){
 const names=(s.germanNames||[]).filter(n=>n.status==='alternative'&&n.ambiguous);if(!names.length)return '';
 return `<div class="study-german-alternatives study-ambiguous-names"><span class="muted">${english?'Alternative German names:':'Alternative deutsche Namen:'}</span>${names.map(n=>`<span><strong data-name-content lang="de">${esc(n.name)}</strong>${n.region?' <span class="muted">('+esc(t(n.region))+')</span>':''} <span class="name-ambiguity">(${english?'ambiguous':'mehrdeutig'})</span></span>`).join('')}<p class="form-note">${english?'These names can also refer to other species and are not accepted as unambiguous answers.':'Diese Namen können auch andere Arten bezeichnen und gelten nicht als eindeutige Antwort.'}</p></div>`;
}
function studyDetailsMarkup(s,target,sourceLanguage,showCodes=false){
 const reference=target==='sci'||sourceLanguage==='sci'?'':`<p class="reference-name"><span class="card-language-label">${esc(languageLabel('sci',english?'en':'de'))}</span>${nameMarkup(s,'sci')}</p>`;
 const alternatives=(sourceLanguage==='de'&&target!=='de'?nameVariants(s,'de',true):'')+((sourceLanguage==='de'||target==='de')?ambiguousGermanStudyNames(s):'');
 const german=alternatives?`<div class="study-source-aliases">${alternatives}</div>`:'';
 return `<div class="study-reference">${german}${reference}${showCodes&&!isCodeTarget(target)?`<div class="study-reference-codes"><p class="card-language-label">${english?'Bird abbreviations':'Artkürzel'}</p>${codeGroups(s,false,true)}</div>`:''}</div>`;
}
function studyGermanNameNotes(s){
 const names=s.germanNames||[];if(!names.length)return '';
 return `<details class="study-name-notes"><summary>${english?'German names and sources':'Deutsche Namen und Quellen'}</summary><div class="study-note-content"><ul class="study-name-entries">${names.map(n=>{
  const label=n.status==='historical'?(english?'Historical German name':'Historischer deutscher Name'):(english?'Alternative German name':'Alternativer deutscher Name');
  const sources=(n.sources?.length?n.sources:[{title:n.sourceTitle,url:n.source}]).filter(source=>source?.url&&source.title);
  return `<li><div class="study-name-entry-title"><strong data-name-content lang="de">${esc(n.name)}</strong><span class="muted">${label}${n.region?' · '+esc(t(n.region)):''}${n.ambiguous?' · '+(english?'ambiguous':'mehrdeutig'):''}</span></div><p>${esc(t(n.note||''))}</p><p class="study-name-entry-sources">${sources.map(source=>`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)} ↗</a>`).join(' · ')}</p></li>`;
 }).join('')}</ul></div></details>`;
}
function studyMoreMarkup(s,target,sourceLanguage,includeCodes=true,learningContext=''){
 return `<div class="study-notes" aria-label="${english?'About the species':'Wissenswertes zur Art'}">${includeCodes&&!isCodeTarget(target)?`<div class="study-note-codes"><p class="card-language-label">${english?'Bird abbreviations':'Artkürzel'}</p>${codeGroups(s,false,true)}</div>`:''}${scientificNameMarkup(s,sourceLanguage)}${studyGermanNameNotes(s)}${learningContext}<p class="study-note-links">${ebirdLink(s)}</p></div>`;
}
function englishNames(s){return `<p class="english">${s.enGB?'<span class="variant-label">US</span> ':''}${nameMarkup(s,'en')}</p>${nameVariants(s,'en')}`;}

function codeBadge(code,{scientific=false,banding=false,common=false},title,answer=false){
 return `<span class="code${answer?' answer-code':''}${banding?' code-banding':''}${scientific?' code-scientific':''}${common?' code-common':''}" title="${esc(title)}"><span class="sr">${esc(title)}: </span><span data-name-content>${esc(code)}</span></span>`;
}
// A code without a species context can have several origins; do not guess one.
function knownCodeMarkup(value){
 const code=normalize(value).toUpperCase(),matching=birds.filter(b=>b.codes.includes(code));
 if(!matching.length)return esc(value);
 const scientific=matching.some(b=>b.scientificCodes?.includes(code)),banding=matching.some(b=>b.bandingCode===code),common=matching.some(b=>!b.scientificCodes?.includes(code)&&b.bandingCode!==code);
 const label=[scientific?(english?'Scientific code':'Wissenschaftlicher Kurzcode'):'',banding?(english?'Banding code':'Beringungscode'):'',common?(english?'eBird code from English name':'eBird-Code aus englischem Namen'):''].filter(Boolean).join(' · ');
 return codeBadge(value,{scientific,banding,common},label);
}
function codeMarkup(s,code,answer=false){
 const scientific=s.scientificCodes?.includes(code),banding=s.bandingCode===code;
 const labels=[];
 if(scientific)labels.push((english?'Scientific code':'Wissenschaftlicher Kurzcode')+': '+s.scientificCodeName);
 if(banding)labels.push(english?'Banding code':'Beringungscode');
 if(!scientific&&!banding)labels.push(english?'eBird quick code from English name':'eBird-Quick-Code aus englischem Namen');
 const others=birds.filter(b=>b.id!==s.id&&b.codes.includes(code));
 if(others.length)labels.push((english?'Also refers to other species in the catalogue: ':'Bezeichnet auch andere Arten im Katalog: ')+others.map(b=>english?b.en:b.de).join(', '));
 const title=labels.join(' · ');
 return codeBadge(code,{scientific,banding,common:!scientific&&!banding},title,answer);
}
function codeLegend(s,{ebird=true,dda=false,additional=[]}={}){
 const sources=ebird?[s,...additional]:[];
 const origins=[
  ['scientific',english?'Scientific':'Wissenschaftlich',sources.some(b=>b.codes.some(code=>b.scientificCodes?.includes(code))),english?'Sci.':'Wiss.'],
  ['common',english?'eBird (English)':'eBird (Englisch)',sources.some(b=>b.codes.some(code=>!b.scientificCodes?.includes(code)&&code!==b.bandingCode)),'eBird EN'],
  ['banding',english?'Banding':'Beringung',sources.some(b=>b.codes.includes(b.bandingCode)),english?'Banding':'Bering.'],
  ['dda','DDA',dda&&s.dda,'DDA']
 ];
 const items=origins.filter(([, ,present])=>present).map(([type,label,,short])=>`<li><span class="code-swatch code-${type}" aria-hidden="true"></span>${label===short?label:`<span class="code-legend-long">${label}</span><span class="code-legend-short" title="${esc(label)}" aria-hidden="true">${short}</span>`}</li>`).join('');
 if(!items)return '';
 const dual=sources.some(b=>b.codes.some(code=>b.scientificCodes?.includes(code)&&code===b.bandingCode));
 return `<ul class="code-legend" aria-label="${english?'Code colour key':'Farblegende der Kürzel'}">${items}</ul>${dual?`<p class="code-origin-note">${english?'Split colour: scientific and banding code.':'Geteilte Farbe: wissenschaftlicher Kurzcode und Beringungscode.'}</p>`:''}`;
}
function codeGroups(s,answer=false,compact=false,scientificOnly=false){
 // Match the colour key while preserving the source ranking within each origin.
 const originRank=code=>s.scientificCodes?.includes(code)?0:code===s.bandingCode?2:1;
 const displayCodes=[...s.codes].sort((a,b)=>originRank(a)-originRank(b));
 const collisionList=codes=>codes.map(code=>{
  const others=birds.filter(b=>b.id!==s.id&&b.codes.includes(code));
  return others.length?`<li class="code-collision-origin">${codeMarkup(s,code)}<ul>${others.map(b=>`<li class="code-collision-species">${codeMarkup(b,code)} ${nameMarkup(b,english?'en':'de')}</li>`).join('')}</ul></li>`:'';
 }).join('');
 const collisions=codes=>{const list=collisionList(codes);return list?`<details class="code-collisions"><summary>${english?'Also for other species':'Auch für andere Arten'}</summary><ul>${list}</ul></details>`:'';};
 // Reference cards combine all origins; an answer shows only its accepted system.
 const groups=`<div class="species-code-items">${displayCodes.map(code=>codeMarkup(s,code,answer)).join('')}${!answer?ddaCodeMarkup(s):''}</div>`;
 // The key also explains colours shown when the collision list is expanded.
 const additional=birds.filter(b=>b.id!==s.id&&b.codes.some(code=>s.codes.includes(code))).map(b=>({...b,codes:b.codes.filter(code=>s.codes.includes(code))}));
 const alias=scientificNameAliases(s)[0];
 const note=alias?`<p class="muted code-name-note">eBird/Clements 2026: <span class="scientific-name" data-name-content lang="la">${esc(alias.name)}</span><br>eBird/Clements 2025: <span class="scientific-name" data-name-content lang="la">${esc(s.sci)}</span><br>${english?'Same species; both names are accepted as scientific answers.':'Dieselbe Art; beide Namen werden als wissenschaftliche Antwort akzeptiert.'}</p>`:s.codes.some(code=>s.scientificCodes?.includes(code))&&s.scientificCodeName!==s.sci?`<p class="muted code-name-note">${english?'Scientific code for':'Wissenschaftlicher Kurzcode für'} <span class="scientific-name" data-name-content lang="la">${esc(s.scientificCodeName)}</span></p>`:'';
 return `<div class="species-codes${compact?' species-codes-compact':''}${answer?' answer-main answer-codes':''}" role="group" aria-label="${scientificOnly?codeLabel('scientific-code',english):answer?(english?'Accepted eBird entry codes':'Akzeptierte eBird-Kurzcodes'):(english?'Bird abbreviations':'Artkürzel')}">${groups}${codeLegend(s,{dda:!answer,additional})}${!answer?ddaQuestionScope(s):''}${collisions(displayCodes)}${note}<p class="muted code-legend-note">${english?'Codes may refer to more than one species.':'Codes können mehrere Arten bezeichnen.'}</p></div>`;
}

function lookupAliases(s,language){
 const nameKey=name=>name.toLocaleLowerCase(language).replace(/[\s‐‑–—-]/g,'');
 const shown=new Set([s[language],...(language==='en'?[s.enGB]:((s.germanNames||[]).map(n=>n.name)))].filter(Boolean).map(nameKey));
 return (s.aliases[language]||[]).filter(name=>{
  // Keep source-only markers and combined local/English labels out of the name list.
  if(/ x$|-$/.test(name)||name.includes(' - '))return false;
  const key=nameKey(name);if(shown.has(key))return false;shown.add(key);return true;
 });
}
function lookupAliasMarkup(s,language){
 const names=lookupAliases(s,language);if(!names.length)return '';
 return `<p class="lookup-aliases"><span class="muted">${english?'Other names:':'Weitere Namen:'}</span> <span data-name-content lang="${language}">${names.map(esc).join(' · ')}</span></p>`;
}
function germanNames(s,acceptedShown=false){
 const names=s.germanNames||[];if(!names.length)return '';
 const groups=[['alternative','Alternative deutsche Namen'],['historical','Historische deutsche Namen']];
 return `<div class="german-names">${groups.map(([status,label])=>{const a=names.filter(n=>n.status===status&&!(acceptedShown&&status==='alternative'&&!n.ambiguous));return a.length?`<p><span class="muted">${esc(t(label))}:</span> ${a.map(n=>`${nameMarkup({de:n.name},'de')}${n.region?' ('+esc(t(n.region))+')':''}${n.ambiguous?' <span class="muted">(mehrdeutig)</span>':''}`).join(' · ')}</p>`:'';}).join('')}<details class="name-sources"><summary>Quellen zu deutschen Namen</summary><ul>${names.map(n=>`<li><strong data-name-content lang="de">${esc(n.name)}:</strong> ${esc(t(n.note))} <a href="${esc(n.source)}" target="_blank" rel="noopener noreferrer">${esc(n.sourceTitle)} ↗</a></li>`).join('')}</ul></details></div>`;
}

function lookupCopyText(s){
 const lines=[primaryName(s,'sci')];
 for(const language of NAME_LANGUAGES.filter(l=>l.code!=='sci')){
  let name=primaryName(s,language.code);if(!name)continue;
  if(language.code==='de'){
   const key=name=>name.toLocaleLowerCase('de').replace(/[\s‐‑–—-]/g,'');
   const seen=new Set([key(name)]);
   const alternatives=[...lookupAliases(s,'de'),...(s.germanNames||[]).filter(n=>n.status==='alternative').map(n=>n.name)].filter(value=>{const normalized=key(value);if(seen.has(normalized))return false;seen.add(normalized);return true;});
   if(alternatives.length)name+=' ('+alternatives.join(', ')+')';
  }
  if(language.code==='en'){
   lines.push('🇬🇧 '+(s.enGB||name));
   if(s.enGB&&s.enGB!==name)lines.push('🇺🇸 '+name);
  }else lines.push(({de:'🇩🇪',nl:'🇳🇱',fr:'🇫🇷',fi:'🇫🇮'}[language.code])+' '+name);
 }
 return lines.join('\n');
}
function lookupCopyMarkup(s){
 const text=lookupCopyText(s);
 return `<details class="lookup-copy"><summary>${english?'All names for copying':'Alle Namen zum Kopieren'}</summary><textarea readonly data-name-content rows="${text.split('\n').length}" aria-label="${english?'All bird names':'Alle Vogelnamen'}" spellcheck="false">${esc(text)}</textarea><button type="button" data-copy-names>${english?'Copy names':'Namen kopieren'}</button><p class="lookup-copy-status form-note" role="status"></p></details>`;
}
async function copyLookupNames(button){
 const section=button.closest('.lookup-copy'),text=section.querySelector('textarea'),status=section.querySelector('[role="status"]');
 try{
  await navigator.clipboard.writeText(text.value);
  status.textContent=english?'Names copied.':'Namen kopiert.';
 }catch{
  text.focus();text.select();
  status.textContent=english?'Please copy the selected text manually.':'Bitte den markierten Text manuell kopieren.';
 }
}
function lookupNameList(s){
 const rows=lookupLanguages(ui.lookup).filter(language=>language.code!=='sci'||primaryName(s,ui.lookup.mainLanguage)).map(language=>{
  const name=primaryName(s,language.code);
  const value=!name?`<span class="muted">${english?'Name unavailable':'Name nicht verfügbar'}</span>`:language.code==='en'?englishNames(s):nameMarkup(s,language.code);
  return `<div><dt>${esc(languageLabel(language.code,english?'en':'de'))}</dt><dd>${value}${language.code==='de'?lookupAliasMarkup(s,'de')+germanNames(s):''}</dd></div>`;
 }).join('');
 return `<dl class="lookup-name-list">${rows}</dl>${scientificNameMarkup(s,ui.lookup.mainLanguage)}`;
}
function card(s,inHit=false){
 const language=ui.lookup.mainLanguage,hasName=!!primaryName(s,language),germanStatus=showGermanStatus(s,ui.lookup.region);
 return `<article class="card">${saveSpeciesButton(s)}${inHit?'':`<h2><span class="card-language-label">${esc(languageLabel(hasName?language:'sci',english?'en':'de'))}</span>${language==='en'&&s.enGB?'<span class="variant-label">US</span> ':''}${nameMarkup(s,hasName?language:'sci')}</h2>`}${!hasName?`<p class="muted lookup-aliases">${english?'Name unavailable in':'Name nicht verfügbar auf'} ${esc(languageLabel(language,english?'en':'de'))}</p>`:''}${language==='de'?lookupAliasMarkup(s,'de')+germanNames(s):language==='en'?nameVariants(s,'en'):''}${lookupNameList(s)}${codeGroups(s)}<p class="answer-species-link">${ebirdLink(s)}</p><div class="tags lookup-status"><span>${esc(t(s.group))}</span>${germanStatus&&s.status.length?`<span>${english?'In Germany:':'In Deutschland:'} ${s.status.map(v=>esc(t(v))).join(' · ')}</span>`:''}</div>${germanStatus&&s.note?`<p class="lookup-note">${esc(t(s.note))}</p>`:''}${lookupPhotos?photoMarkup(s):''}${lookupCopyMarkup(s)}</article>`;
}
function lookupCountryControl(state){
 const countries=regionalData?.countries||LEARNING_COUNTRIES;
 return `<div class="field lookup-country"><label for="region-country">${english?'Country':'Land'}</label><select id="region-country">${opt('',english?'All supported countries':'Alle unterstützten Länder',!state.region)}${countries.map(c=>opt(c.code,english?c.nameEn:c.nameDe,c.code===state.region.split('-')[0])).join('')}</select></div>`;
}
function lookupNameControls(state){
 return `<section class="lookup-name-options" aria-labelledby="lookup-display-title"><h2 id="lookup-display-title">${english?'Name display':'Namensanzeige'}</h2><label for="lookup-main-language">${english?'Title and sorting':'Titel und Sortierung'}</label><select id="lookup-main-language">${languageOptions(state.mainLanguage)}</select><fieldset><legend>${english?'Additional names':'Weitere Namen'}</legend>${NAME_LANGUAGES.map(l=>`<label><input type="checkbox" data-lookup-language="${l.code}"${state.nameLanguages.includes(l.code)||l.code===state.mainLanguage||l.code==='sci'?' checked':''}${l.code===state.mainLanguage||l.code==='sci'?' disabled':''}>${esc(languageLabel(l.code,english?'en':'de'))}</label>`).join('')}</fieldset><label class="photo-option"><input type="checkbox" id="lookup-photos" ${lookupPhotos?'checked':''}>${english?'Species pictures':'Artenbilder'}</label></section>`;
}

function rememberLookup() {
  if ($('#search')) ui.lookup.scroll = window.scrollY;
  saveUI();
}
function focusHeading(selector='main h1') {queueFocus($(selector));}
// Use the same explicit clear control on search and answer inputs in every browser.
function clearableField(markup,value='') {
  return `<span class="clearable-field">${markup}<button type="button" class="input-clear" aria-label="${english?'Clear input':'Eingabe löschen'}"${value?'':' hidden'}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></span>`;
}
function updateClearButtons(){
  document.querySelectorAll('.clearable-field').forEach(field=>{
    const input=field.querySelector('input');
    field.querySelector('.input-clear').hidden=!input.value||input.disabled||input.readOnly;
  });
}
document.addEventListener('input',event=>{
  if(event.target.matches('.clearable-field input'))updateClearButtons();
});
document.addEventListener('click',event=>{
  const button=event.target.closest('.input-clear');if(!button)return;
  const input=button.closest('.clearable-field').querySelector('input');
  if(input.disabled||input.readOnly)return;
  input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));
  input.focus({preventScroll:true});
  if(input.id==='answer'){studyFocusPinned=true;ensureStudyFocusVisible();}
});
function lookupHitList(hits){
 const headings=english?['Exact matches','Word and code beginnings','Partial matches','Matches across multiple fields']:['Exakte Treffer','Wort- und Codeanfänge','Teiltreffer','Treffer über mehrere Felder'];
 let previous=-1;
 return hits.map((hit,index)=>{
  const s=hit.species,title=lookupTitle(s,ui.lookup.mainLanguage);
  const heading=hit.rank!==previous?`<h2 class="lookup-hit-heading">${headings[hit.rank]}</h2>`:'';previous=hit.rank;
  const seenLanguages=new Set();
  const reasons=hit.matches.filter(match=>{if(match.value===title)return false;if(hit.rank===3)return true;if(seenLanguages.has(match.language))return false;seenLanguages.add(match.language);return true;}).map(match=>{
   const label=match.language==='dda'?'DDA':match.language==='code'?(s.scientificCodes?.includes(match.value)?(english?'Scientific':'Wissenschaftlich'):s.bandingCode===match.value?(english?'Banding':'Beringung'):'eBird'):languageLabel(match.language,english?'en':'de')+(match.source?' · '+match.source:'');
   return `<span class="lookup-hit-reason"><span>${esc(label)}:</span> ${match.language==='dda'?`<strong class="code code-dda" data-name-content lang="de">${esc(match.value)}</strong>`:match.language==='code'?codeMarkup(s,match.value):`<strong data-name-content lang="${match.language==='sci'?'la':match.language}">${esc(match.value)}</strong>`}</span>`;
  }).join('');
  return heading+`<details class="lookup-hit" data-hit-id="${esc(s.id)}" data-hit-index="${index}"><summary><span class="lookup-hit-heading-name"><span class="card-language-label">${esc(languageLabel(primaryName(s,ui.lookup.mainLanguage)?ui.lookup.mainLanguage:'sci',english?'en':'de'))}${ui.lookup.mainLanguage==='en'&&s.enGB?' · US':''}</span><span class="lookup-hit-title" role="heading" aria-level="3" data-name-content lang="${primaryName(s,ui.lookup.mainLanguage)?contentLanguage(ui.lookup.mainLanguage):'la'}">${esc(title)}</span></span>${reasons?`<span class="lookup-hit-reasons">${reasons}</span>`:''}<span class="lookup-hit-action">${english?'Species details':'Artendetails'}</span></summary>${card(s,true)}</details>`;
 }).join('');
}

function lookup() {
  app=activateView(main,'nachschlagen');
  const state=ui.lookup;
  app.innerHTML=`${viewHeading(english?'Find a bird':'Art nachschlagen',english?'Bird names and codes, across languages.':'Vogelnamen und Codes über Sprachgrenzen hinweg.',true)}<div class="lookup-tools"><label class="search-label" for="search">Art suchen</label>${clearableField(`<input type="search" id="search" class="search" aria-controls="results" aria-describedby="search-help" placeholder="${english?'e.g. Blackbird, Turdus merula or EUBL':'z. B. Amsel, Turdus merula oder EUBL'}" autocomplete="off" value="${esc(state.query)}">`,state.query)}<p id="search-help" class="search-help">${english?'Search all name languages and codes. Exact matches come first. Open a result for names, codes and details.':'Durchsucht alle Namenssprachen und Codes. Exakte Treffer stehen zuerst. Öffne einen Treffer für Namen, Codes und Details.'}</p><div class="lookup-options"><details id="lookup-filter-options"><summary><span>${english?'Search area and display':'Suchbereich und Anzeige'}</span><span id="filter-count"></span></summary><div class="lookup-settings-grid"><section aria-labelledby="lookup-scope-title"><h2 id="lookup-scope-title">${english?'Search area':'Suchbereich'}</h2><div class="lookup-filters">${lookupCountryControl(state)}<div class="field"><label for="group">Artengruppe</label><select id="group">${opt('','Alle Artengruppen')+groups().map(g=>opt(g,g,g===state.group)).join('')}</select></div></div>${regionControls(state,true)}<p id="region-status" class="lookup-region-status" role="status"></p></section>${lookupNameControls(state)}</div></details></div><div id="active-filters" class="active-filters" aria-label="Aktive Filter"></div></div><div id="results-meta" class="meta"></div><div id="results" class="grid"></div><button class="back-top quiet" id="back-top" hidden>Zur Suche</button>`;
  const openedHits=new Set();
  let previousQuery=state.query;
  const update=()=>{
    Object.assign(state,{query:$('#search').value,group:$('#group').value,region:$('#local-region-field').hidden?$('#region').value:$('#local-region').value,regionMode:$('#region-mode').value});
    if(previousQuery!==state.query){openedHits.clear();previousQuery=state.query;}
    updateRegionStatus(state,true);
    const pool=birds.filter(s=>regionAllows(regionalData,state.region,state.regionMode,s.id));
    const candidates=pool.filter(s=>!state.group||s.group===state.group);
    const searching=!!state.query.trim();
    const hits=searching?searchLookup(candidates,state.query,state.mainLanguage):[];
    const result=searching?hits.map(hit=>hit.species):sortLookup(candidates,state.mainLanguage);
    const shown=result.slice(0,state.visible);
    $('#lookup-region-settings').hidden=!state.region;
    $('#results-meta').innerHTML=`<span>${english?`${result.length} of ${pool.length} species`:`${result.length} von ${pool.length} Arten`}</span><span class="lookup-sort">${searching?(english?'Exact matches → word beginnings → partial matches':'Exakte Treffer → Wortanfänge → Teiltreffer'):(english?'Sorted by ':'Sortiert nach ')+esc(languageLabel(state.mainLanguage,english?'en':'de'))}</span><button class="quiet" id="clear-lookup"${state.group||state.query||state.region.includes('-')||state.regionMode!=='all'?'':' hidden'}>${english?'Reset search and extra filters':'Suche und Zusatzfilter zurücksetzen'}</button>`;
    $('#active-filters').innerHTML=(state.group?`<button class="filter-chip" data-clear="group">${esc(state.group)} <span aria-hidden="true">×</span><span class="sr">: Filter entfernen</span></button>`:'')+(state.region?`<span class="filter-chip">${esc(regionalData?.regions.find(r=>r.code===state.region)?.[english?'nameEn':'nameDe']||state.region)} · ${english?(state.regionMode==='all'?'All records':'Last 30 days'):(state.regionMode==='all'?'Alle Nachweise':'Letzte 30 Tage')}</span>`:'');
    const lookupFixes=[['group',state.group,english?'Remove species group':'Artengruppe entfernen'],['region',state.region,english?'Search all supported countries':'In allen unterstützten Ländern suchen']].filter(([key,active])=>active&&birds.some(s=>(key==='group'||!state.group||s.group===state.group)&&(key==='region'||regionAllows(regionalData,state.region,state.regionMode,s.id))&&matches(s,state.query)));
    const outside=searching&&!result.length?searchLookup(birds,state.query,state.mainLanguage).length:0;
    $('#results').classList.toggle('lookup-hit-list',searching);
    $('#results').innerHTML=result.length?(searching?lookupHitList(hits.slice(0,state.visible)):shown.map(s=>card(s)).join(''))+`<div class="lookup-pagination"><p>${english?`${shown.length} of ${result.length} matches shown`:`${shown.length} von ${result.length} Treffern angezeigt`}</p>${shown.length<result.length?`<button type="button" id="lookup-more">${english?'Show more species':'Weitere Arten anzeigen'}</button>`:''}</div>`:`<div class="panel empty-state"><h2>Keine passende Art</h2><p>${outside?(english?'Matching species exist outside your filters. Expand the search area.':'Passende Arten liegen außerhalb deiner Filter. Erweitere den Suchbereich.'):(english?'Check the spelling or try a shorter name or a different code.':'Prüfe die Schreibweise oder versuche einen kürzeren Namen oder einen anderen Code.')}</p><div class="toolbar">${lookupFixes.map(([key,,label])=>`<button type="button" data-clear="${key}">${esc(label)}</button>`).join('')}${outside?`<button id="expand-search">${english?'Search the whole catalogue':'Im gesamten Katalog suchen'}</button>`:''}<button id="empty-reset">Suche und Filter zurücksetzen</button></div></div>`;
    document.querySelectorAll('[data-hit-id]').forEach(detail=>{detail.open=openedHits.has(detail.dataset.hitId);detail.ontoggle=()=>{if(detail.open)openedHits.add(detail.dataset.hitId);else openedHits.delete(detail.dataset.hitId);};});
    $('#expand-search')?.addEventListener('click',()=>{state.group='';state.region='';state.regionMode='all';$('#group').value='';$('#region-country').value='';clearRegion();$('#region-mode').value='all';update();focusElement($('#search'));});
    const clearRegion=()=>{const country=$('#region-country').value;$('#region').innerHTML=regionOptions(country,country);$('#region').disabled=!country;configureLocalRegions(country);};
    const clear=()=>{state.scroll=0;state.visible=LOOKUP_PAGE_SIZE;$('#search').value='';$('#group').value='';clearRegion();$('#region-mode').value='all';update();$('#search').focus();};
    $('#clear-lookup')?.addEventListener('click',clear);$('#empty-reset')?.addEventListener('click',clear);
    document.querySelectorAll('[data-clear]').forEach(b=>b.onclick=()=>{if(b.dataset.clear==='region'){$('#region-country').value='';clearRegion();$('#region-mode').value='all';}else $('#'+b.dataset.clear).value='';state.scroll=0;state.visible=LOOKUP_PAGE_SIZE;update();($('#lookup-filter-options').open?$('#'+(b.dataset.clear==='region'?'region-country':b.dataset.clear)):$('#lookup-filter-options > summary')).focus();});
    $('#lookup-more')?.addEventListener('click',()=>{state.visible+=LOOKUP_PAGE_SIZE;update();queueFocus(searching?$('#results [data-hit-index="'+(state.visible-LOOKUP_PAGE_SIZE)+'"] > summary'):$('#results .card:nth-child('+(state.visible-LOOKUP_PAGE_SIZE+1)+') h2'));});
    updateClearButtons();
    $('#filter-count').textContent=[state.group,state.region.includes('-')||state.regionMode==='recent'].filter(Boolean).length?' · '+[state.group,state.region.includes('-')||state.regionMode==='recent'].filter(Boolean).length:'';
    announce(english?`${result.length} of ${pool.length} species match your search and filters.`:`${result.length} von ${pool.length} Arten passen zu Suche und Filtern.`);
    saveUI();
  };
  $('#lookup-filter-options').open=!!state.filtersOpen;
  $('#lookup-filter-options').ontoggle=()=>{state.filtersOpen=$('#lookup-filter-options').open;saveUI();};
  $('#lookup-main-language').onchange=e=>{state.mainLanguage=e.target.value;state.scroll=0;state.visible=LOOKUP_PAGE_SIZE;saveUI();lookup();$('#lookup-main-language').closest('details').open=true;$('#lookup-main-language').focus();};
  document.querySelectorAll('[data-lookup-language]').forEach(input=>input.onchange=()=>{state.nameLanguages=[...document.querySelectorAll('[data-lookup-language]:checked')].map(x=>x.dataset.lookupLanguage);update();});
  ['search','group','local-region','region-mode'].forEach(id=>$('#'+id).addEventListener(id==='search'?'input':'change',()=>{state.scroll=0;state.visible=LOOKUP_PAGE_SIZE;update();}));
  $('#region-country').onchange=e=>{const country=e.target.value;$('#region').innerHTML=regionOptions(country,country);$('#region').disabled=!country;$('#region-label').textContent=country==='GB'?(english?'Constituent country':'Landesteil'):'Region';configureLocalRegions(country);$('#region-mode').value='all';state.scroll=0;state.visible=LOOKUP_PAGE_SIZE;update();};
  $('#region').onchange=e=>{configureLocalRegions(e.target.value);state.scroll=0;state.visible=LOOKUP_PAGE_SIZE;update();};
  $('#lookup-photos').onchange=e=>{lookupPhotos=e.target.checked;state.photos=lookupPhotos;update();};
  $('#back-top').onclick=()=>{window.scrollTo(0,0);$('#search').focus({preventScroll:true});};
  update();requestAnimationFrame(()=>window.scrollTo(0,state.scroll||0));
}
function languageOptions(selected){return NAME_LANGUAGES.map(l=>`<option value="${l.code}"${selected===l.code?' selected':''}${availableNameLanguages.includes(l.code)?'':' disabled'}>${esc(languageLabel(l.code,english?'en':'de'))}${availableNameLanguages.includes(l.code)?'':english?' (unavailable)':' (nicht verfügbar)'}</option>`).join('');}
function nameLanguageControls(cfg){return `<fieldset class="name-language-settings"><legend>${english?'Question and answer names':'Namen für Frage und Antwort'}</legend><div class="settings"><div class="field"><label for="source-language">${english?'Question':'Frage'}</label><select id="source-language" aria-describedby="name-language-status">${languageOptions(cfg.sourceLanguage)}</select></div><div class="field" id="answer-language-field"><label for="answer-language">${english?'Answer':'Antwort'}</label><select id="answer-language" aria-describedby="name-language-status">${languageOptions(cfg.nameLanguage)}</select></div></div><button type="button" id="swap-name-languages" class="quiet">${english?'Swap names':'Namen tauschen'}</button><p id="name-language-status" role="status"></p></fieldset>`;}
function regionOptions(country,selected){
 const available=regionalData?.regions.filter(r=>r.code===country||r.parentCode===country)||LEARNING_COUNTRIES.filter(c=>c.code===country);
 if(!country)return opt('',english?'Choose a country first':'Zuerst ein Land wählen',true);
 const missing=selected&&!available.some(r=>r.code===selected)?opt(selected,english?'Saved region (data unavailable)':'Gespeicherte Region (Daten nicht verfügbar)',true):'';
 return missing+available.map(r=>opt(r.code,(!r.parentCode?(english?'Whole '+(r.code==='GB'?'UK':r.nameEn):r.nameDe+' – gesamt'):(english?r.nameEn:r.nameDe)),r.code===selected)).join('');
}
function localRegionOptions(parent,selected){
 const children=regionChildren(regionalData,parent);
 const missing=selected!==parent&&!children.some(r=>r.code===selected)?opt(selected,english?'Saved local region (unavailable)':'Gespeicherte lokale Region (nicht verfügbar)',true):'';
 const name=regionalData?.regions.find(r=>r.code===parent)?.[english?'nameEn':'nameDe']||parent;
 return opt(parent,english?'All of '+name:name+' – gesamt',selected===parent)+missing+children.map(r=>opt(r.code,english?r.nameEn:r.nameDe,r.code===selected)).join('');
}
function configureLocalRegions(parent,selected=parent){
 const visible=parent.includes('-')&&(regionChildren(regionalData,parent).length>0||selected!==parent);
 $('#local-region-field').hidden=!visible;$('#local-region').disabled=!visible;
 $('#local-region').innerHTML=localRegionOptions(parent,selected);
}
function regionControls(cfg,forLookup=false){
 const country=cfg.region.split('-')[0],parent=topRegion(cfg.region);const countries=regionalData?.countries||LEARNING_COUNTRIES;
 const missing=country&&!countries.some(c=>c.code===country)?opt(country,english?'Saved country (unavailable)':'Gespeichertes Land (nicht verfügbar)',true):'';
 const hasLocal=parent.includes('-')&&(regionChildren(regionalData,parent).length>0||cfg.region!==parent);
 return `<fieldset class="region-settings"${forLookup?' id="lookup-region-settings"':''}><legend>${forLookup?(english?'Filter by region':'Nach Region filtern'):(english?'Which region would you like to study for?':'Für welche Region möchtest du lernen?')}</legend><div class="settings">${forLookup?'':`<div class="field"><label for="region-country">${english?'Country':'Land'}</label><select id="region-country">${forLookup?opt('',english?'All regions':'Alle Regionen',!country):''}${missing}${countries.map(c=>opt(c.code,english?c.nameEn:c.nameDe,c.code===country)).join('')}</select></div>`}<div class="field" id="parent-region-field"><label id="region-label" for="region">${country==='GB'?(english?'Constituent country':'Landesteil'):'Region'}</label><select id="region"${country?'':' disabled'}>${regionOptions(country,parent)}</select></div><div class="field" id="local-region-field"${hasLocal?'':' hidden'}><label for="local-region">${english?'Local region':'Lokale Region'}</label><select id="local-region"${hasLocal?'':' disabled'}>${localRegionOptions(parent,cfg.region)}</select></div><div class="field" id="region-mode-field"${forLookup?'':' hidden'}><label for="region-mode">${english?'Species records':'Artennachweise'}</label><select id="region-mode">${forLookup?'':opt('seasonal',english?'Seasonal frequency groups':'Saisonale Häufigkeitsstufen',cfg.regionMode==='seasonal')}${opt('recent',english?'Last 30 days':'Letzte 30 Tage',cfg.regionMode==='recent')}${opt('all',english?'All records':'Alle Nachweise',cfg.regionMode==='all')}</select></div></div>${forLookup?'':'<p id="region-status" role="status"></p>'}${!forLookup?`<p class="form-note">${english?'Country and region lists use the app’s reviewed catalogue of '+birds.length+' species. Historical rarities may be included; unresolved source taxa are documented in the catalogue review.':'Länder- und Regionslisten verwenden den geprüften Katalog mit '+birds.length+' Arten. Historische Seltenheiten sind möglich; nicht zugeordnete Quelltaxa sind im Katalogbericht dokumentiert.'}</p>`:''}${!regionalData?`<p class="notice">${english?'Regional record lists could not be loaded. Available seasonal data can still be used; unavailable selections are labelled below.':'Regionale Nachweislisten konnten nicht geladen werden. Verfügbare Saisondaten können weiterhin genutzt werden; nicht verfügbare Auswahlen sind unten gekennzeichnet.'}</p>`:''}<details class="region-notes"><summary>${english?'About the species list':'Hinweise zur Artenliste'}</summary>${forLookup?`<p class="muted">${english?'Shows species with eBird records in the selected area and period. All records may include historical rarities; records do not guarantee sightings.':'Zeigt Arten mit eBird-Nachweisen im gewählten Gebiet und Zeitraum. Alle Nachweise können historische Seltenheiten enthalten; Nachweise sind keine Sichtungsgarantie.'}</p>`:''}<p id="region-data-details" class="muted"></p><p class="muted">${english?'Regional lists filter the reviewed country-union catalogue. Recent reports are not a frequency ranking or a promise of sightings. All-time lists can include historical rarities.':'Regionale Listen filtern den geprüften gemeinsamen Länderkatalog. Aktuelle Meldungen sind keine Häufigkeitsrangliste oder Sichtungsgarantie. Gesamtlisten können historische Seltenheiten enthalten.'}</p></details></fieldset>`;
}
function updateRegionStatus(cfg,forLookup=false){
 const el=$('#region-status');const list=regionalSelection(regionalData,cfg.region,cfg.regionMode==='seasonal'?'all':cfg.regionMode);
 $('#region-mode').disabled=!cfg.region;
 $('#parent-region-field').hidden=!cfg.region;$('#region-mode-field').hidden=!cfg.region||!forLookup;
 $('#region-data-details').textContent='';
 if(!cfg.region){setTextIfChanged(el,forLookup?(regionalData?(english?'All species are searchable. Choose a country and region to filter by eBird records.':'Alle Arten sind durchsuchbar. Wähle Land und Region, um nach eBird-Nachweisen zu filtern.'):(english?'Regional lists could not be loaded. You can still search all species.':'Regionale Listen konnten nicht geladen werden. Du kannst weiterhin alle Arten durchsuchen.')):regionalData?(english?'Choose a country and region to study.':'Wähle ein Land und eine Region zum Lernen.'):(english?'Regional lists could not be loaded. Choose an available regional selection or try reloading.':'Regionale Listen konnten nicht geladen werden. Wähle eine verfügbare regionale Auswahl oder lade die Seite erneut.'));return;}
 if(!list){setTextIfChanged(el,english?'This regional list is unavailable. Choose another list or region, or remove the regional filter.':'Diese regionale Liste ist nicht verfügbar. Wähle eine andere Liste oder Region oder entferne den Regionsfilter.');return;}
 const date=new Date(list.updatedAt).toLocaleDateString(english?'en-GB':'de-DE');
 const fullDate=new Date(list.updatedAt).toLocaleString(english?'en-GB':'de-DE');
 $('#region-data-details').textContent=english?`${list.ids.length} species available in our learning data · Updated: ${fullDate}. eBird reports ${list.reportedTaxa} taxa in this list; additional taxa may be unresolved, non-species taxa or outside the reviewed catalogue.`:`${list.ids.length} Arten in unserem Lernbestand verfügbar · Datenstand: ${fullDate}. eBird meldet ${list.reportedTaxa} Taxa in dieser Liste; weitere Taxa sind gegebenenfalls nicht zugeordnet, keine eigenständigen Arten oder außerhalb des geprüften Katalogs.`;
 let message=forLookup?(english?`${list.ids.length} species in the regional list · Updated: ${date}`:`${list.ids.length} Arten in der Regionsliste · Stand: ${date}`):(english?`${list.ids.length} study species · Updated: ${date}`:`${list.ids.length} Lernarten · Stand: ${date}`);
 if(regionalDataStale(list))message+=' '+(english?'Warning: this snapshot is more than three days old; the last successful list is being used.':'Achtung: Dieser Datenstand ist älter als drei Tage; verwendet wird die letzte erfolgreiche Liste.');
 setTextIfChanged(el,message);
}
function regionalFrequencyControls(){
 return `<fieldset id="frequency-options" hidden><legend>${english?'Combine frequency groups':'Häufigkeitsstufen kombinieren'}</legend><div class="frequency-options-grid">${FREQUENCY_GROUPS.map(g=>`<div class="frequency-option"><label class="check-row"><input type="checkbox" name="frequency-groups" value="${g}" aria-describedby="frequency-help-${g}"><span>${frequencyLabel(g,english)}</span><strong id="frequency-count-${g}"></strong></label><p class="form-note" id="frequency-help-${g}">${({frequent:english?'At least 10% of lists.':'Mindestens 10 % der Listen.',medium:english?'1% to less than 10% of lists.':'1 bis unter 10 % der Listen.',rare:english?'Above 0% but less than 1% of lists.':'Über 0 bis unter 1 % der Listen.'})[g]}</p><details class="preview-species"><summary>${english?'Preview':'Vorschau'}<span class="sr">: ${frequencyLabel(g,english)}</span></summary><p id="frequency-species-${g}" tabindex="0" role="region" aria-label="${english?'Matching species':'Passende Arten'}: ${frequencyLabel(g,english)}"></p></details></div>`).join('')}</div><details class="frequency-explanation"><summary>${english?'What do these groups mean?':'Was bedeuten die Stufen?'}</summary><p class="form-note">${english?'Reporting rates on complete eBird checklists in this region and season (2021–2025). They describe reporting frequency, not population size or learning difficulty. Rarely reported species can also be hard to detect; missing or zero reports are not classified as rare. The numbers show species matching your other filters.':'Meldeanteile auf vollständigen eBird-Listen in dieser Region und Jahreszeit (2021–2025). Sie beschreiben Meldehäufigkeit, weder Bestandsgröße noch Lernschwierigkeit. Selten gemeldete Arten können auch schwer beobachtbar sein; fehlende Nachweise oder Nullwerte werden nicht als selten eingestuft. Die Zahlen zeigen passende Arten nach deinen weiteren Filtern.'}</p></details></fieldset>`;
}
function regionalPreviewControls(){
 return `<section id="regional-preview" class="regional-preview" aria-labelledby="regional-preview-title" hidden><h3 id="regional-preview-title">${english?'Compare regional selection':'Regionale Auswahl vergleichen'}</h3><p class="form-note">${english?'Choose one base selection. The seasonal selection offers three combinable frequency groups. Counts include your other species and name-language filters. The progress filter below applies only to custom rounds.':'Wähle eine Grundauswahl. In der saisonalen Auswahl kannst du drei Häufigkeitsstufen kombinieren. Die Zahlen berücksichtigen deine übrigen Arten- und Namenssprachenfilter. Der Lernstandsfilter unten gilt nur für eigene Runden.'}</p><table class="filter-preview"><caption class="sr">${english?'Preview and choose regional filters':'Regionale Filter in der Vorschau vergleichen und auswählen'}</caption><thead><tr><th scope="col">${english?'Use selection':'Auswahl verwenden'}</th><th scope="col">${english?'Matching species':'Passende Arten'}</th></tr></thead><tbody>${[['all',english?'All regional records':'Alle regionalen Nachweise'],['seasonal',english?'Seasonal frequency groups':'Saisonale Häufigkeitsstufen'],['recent',english?'Reported in the last 30 days':'In den letzten 30 Tagen gemeldet']].map(([mode,label])=>`<tr id="preview-row-${mode}"><th scope="row"><label class="check-row"><input type="radio" name="regional-mode" value="${mode}" aria-describedby="preview-help-${mode}"><span>${label}</span></label><p id="preview-help-${mode}" class="form-note"></p><details class="preview-species"><summary>${english?'Preview selected species':'Ausgewählte Arten ansehen'}</summary><p id="preview-species-${mode}" tabindex="0" role="region" aria-label="${english?'Matching species':'Passende Arten'}"></p></details></th><td id="preview-count-${mode}"></td></tr>${mode==='seasonal'?`<tr id="frequency-row" class="selected" hidden><td colspan="2">${regionalFrequencyControls()}</td></tr>`:''}`).join('')}</tbody></table><p id="preview-help-current" class="form-note"></p><p id="regional-preview-result" role="status" class="preview-result"></p></section>`;
}
function hybridSummary(h){
 if(h.seasonalReady)return (english?'Seasonal frequency groups: ':'Saisonale Häufigkeitsstufen: ')+seasonLabel(h.season,english)+(h.selectedGroups? ' · '+(h.selectedGroups.length?h.selectedGroups.map(g=>frequencyLabel(g,english)).join(' + '):(english?'No frequency group selected':'Keine Häufigkeitsstufe gewählt')):'')+(english?' · historical data 2021–2025':' · historische Daten 2021–2025');
 if(h.seasonalRequested)return english?'Regional list · no sufficiently supported seasonal data':'Regionale Artenliste · keine ausreichend belegten Saisondaten';
 return english?'Regional list without seasonal restriction':'Regionale Artenliste ohne saisonale Eingrenzung';
}
function updateHybridStatus(cfg,h){
 $('#hybrid-settings').hidden=!cfg.region;
 $('#region-status').hidden=!!cfg.region&&cfg.regionMode==='seasonal';
 if(!cfg.region)return;
 let message=hybridSummary(h);
 if(h.seasonalDataset)message+=' · '+seasonalDatasetText(h.seasonalDataset,english);
 if(h.seasonalReady)message+=english?` · ${h.sample} lists; ${h.years} years with at least 100 lists each.`:` · ${h.sample} Listen; ${h.years} Jahre mit jeweils mindestens 100 Listen.`;
 message+=' '+(h.currentFresh?(english?`${h.additions.length} current ${h.additions.length===1?'addition':'additions'} before other filters. Updated: ${new Date(h.currentUpdatedAt).toLocaleString('en-GB')}.`:`${h.additions.length} ${h.additions.length===1?'aktuelle Ergänzung':'aktuelle Ergänzungen'} vor weiteren Filtern. Datenstand: ${new Date(h.currentUpdatedAt).toLocaleString('de-DE')}.`):(english?'Current reports unavailable or snapshot more than three days old; no current additions.':'Aktuelle Meldungen nicht verfügbar oder Datenstand älter als drei Tage; keine aktuellen Ergänzungen.'));
 setTextIfChanged($('#hybrid-status'),message);
 $('#hybrid-current-details').hidden=!h.additions.length;
 $('#hybrid-current-list').innerHTML=h.additions.map(r=>`<li>${nameMarkup(birds.find(s=>s.id===r.id),english?'en':'de')} · ${english?'reported':'gemeldet'} ${esc(r.observedOn)} · ${english?'valid until (exclusive)':'gültig bis (ausschließlich)'} ${esc(r.expiresOn)} (UTC)</li>`).join('');
}
function regionalQuestionNote(x,id,details=false){
 const h=x.regionalContext,extra=h?.additions.find(r=>r.id===id);
 if(!details)return extra?`<p class="regional-question-note" role="note">${Date.parse(extra.expiresOn+'T00:00:00Z')>Date.now()?(english?'Currently reported':'Aktuell gemeldet'):(english?'Addition when the round started':'Ergänzung beim Rundenstart')}</p>`:'';
 const area=lessonRegionLabel(x);
 if(!h&&!area)return '';
 return `<div class="question-selection-context"><p><strong>${english?'Species selection when the round started':'Artenauswahl beim Start der Runde'}</strong></p>${area?`<p>Region: ${esc(area)}</p>`:''}${h?`<p>${esc(hybridSummary(h))}</p>${h.seasonalRequested?`<p>${esc(seasonalDatasetText(h.seasonalDataset,english))}</p>`:''}`:''}${extra?`<p>${english?'Current addition when the round started':'Aktuelle Ergänzung beim Start der Runde'} · ${english?'reported':'gemeldet'} ${esc(extra.observedOn)} · ${english?'valid until (exclusive)':'gültig bis (ausschließlich)'} ${esc(extra.expiresOn)} (UTC)</p>`:''}</div>`;
}

function regionMetadata(code){return regionalData?.regions.find(r=>r.code===code)||LEARNING_COUNTRIES.find(r=>r.code===code);}
function lessonRegionLabel(x){const r=regionalData?.regions.find(r=>r.code===x.regionCode||r.nameDe===x.regionLabel||r.nameEn===x.regionLabel)||LEARNING_COUNTRIES.find(r=>r.code===x.regionCode||r.nameDe===x.regionLabel||r.nameEn===x.regionLabel);return r?(english?r.nameEn:r.nameDe):x.regionLabel||'';}
function canResumeLesson(x){return !!x&&x.queue.slice(x.index).every(i=>{const s=studySpecies(birds,i);return s&&hasLanguagePair(s,x.sourceLanguage,i.t);});}
function learningSelection(settings,baseOnly=false){
    const ts=learningTargets(settings);
    const eligible=(s,t)=>t!==settings.sourceLanguage&&hasLanguagePair(s,settings.sourceLanguage,t)&&(settings.scope==='all'||settings.scope==='unmastered'&&!mastered(progress(s,t,settings))||settings.scope==='due'&&due(progress(s,t,settings))||settings.scope==='wrong'&&progress(s,t,settings)?.lastWrong);
    const hybrid=hybridSelection(regionalData,seasonalData,currentNotable,settings,new Set(birds.map(s=>s.id)),new Date(),!baseOnly);
    const pool=birds.filter(s=>hybrid.ids.includes(s.id)&&settings.groups.includes(s.group)&&(!settings.ids.length||settings.ids.includes(s.id))&&ts.some(t=>eligible(s,t)));
    return {pool:settings.sourceLanguage===settings.nameLanguage&&!['code','scientific-code','mixed'].includes(settings.target)?[]:pool,eligible,target:settings.target,hybrid};
}
function practiceSelection(settings){
 const selected=learningSelection(settings),targets=learningTargets(settings);
 const units=selected.pool.flatMap(s=>targets.filter(t=>selected.eligible(s,t)).map(t=>({id:s.id,t})));
 return {...selected,queue:practiceQueue({units,records,source:settings.sourceLanguage,method:settings.method,count:settings.count})};
}
function startPractice(quick=true){
 if(session)return false;
 const settings=quick?continuationSettings(ui.learn):{...ui.learn};
 const selected=practiceSelection(settings);if(!selected.queue.length)return false;
 startRound(selected.queue,settings,false,selected.hybrid);return true;
}
function learn(preset) {
  if(storageState!=='ready')return recoveryView('lernen');
  app=activateView(main,'lernen');
  if (preset) {
    if(session)session.paused=true;
    ui.learn={...ui.learn,scope:preset.scope||'all',groups:groups(),ids:preset.ids||[],target:preset.target||'mixed'};
    saveUI();save();
  }
  if(session&&!session.paused){renderQuestion();return;}
  studyMode(false);
  const cfg=ui.learn;
  if(preset)freeMode=true;
  const methodDescriptions={
    think:english?'First try to recall the name or code yourself. Then reveal the answer options and choose the matching answer — without having to type.':'Überlege zuerst selbst, wie der gesuchte Name oder Code lautet. Blende dann die Antwortmöglichkeiten ein und wähle die passende Antwort – ohne etwas eintippen zu müssen.',
    text:english?'Type the name or code from memory. The app checks your answer and then shows the solution.':'Tippe den gesuchten Namen oder Code aus dem Gedächtnis ein. Die App prüft deine Antwort und zeigt dir anschließend die Lösung.',
    flash:english?'Recall the name or code, then reveal the answer. Decide for yourself whether you knew it.':'Erinnere dich an den gesuchten Namen oder Code und decke dann die Antwort auf. Schätze anschließend selbst ein, ob du sie gewusst hast.',
    mc:english?'Choose the matching answer from the options shown immediately. You do not need to type anything.':'Wähle die passende Antwort aus den sofort sichtbaren Antwortmöglichkeiten. Du musst nichts eintippen.'
  };
  app.innerHTML=`${viewHeading(english?'Learn':'Lernen',english?'A few names each day. A little more familiar every time.':'Jeden Tag ein paar Namen. Mit jeder Runde vertrauter.',true)}${storageNotice()}${cfg.regionMigrationNotice?`<div id="region-migration-notice" class="notice"><p>${english?'Your previous selection without a region has been switched to Germany — whole country, using the seasonal frequent and medium groups. Your learning progress and paused sessions are preserved.':'Deine bisherige Auswahl ohne Region wurde auf „Deutschland – gesamt“ mit den saisonalen Stufen „Häufig“ und „Mittel“ umgestellt. Dein Lernstand und pausierte Runden bleiben erhalten.'}</p><button type="button" id="dismiss-region-migration">${english?'Got it':'Verstanden'}</button></div>`:''}${session?`<section class="panel resume-panel" aria-labelledby="resume-title"><h2 id="resume-title">Pausierte Runde</h2><p class="muted">${esc(languageLabel(session.sourceLanguage,english?'en':'de'))} → ${esc(session.queue.every(i=>isCodeTarget(i.t))?codeLabel(session.queue[0].t,english):languageLabel(session.nameLanguage,english?'en':'de'))}${lessonRegionLabel(session)?' · '+esc(lessonRegionLabel(session)):''}</p>${pendingLessons.length?`<p class="notice">${english?'Another earlier paused session is preserved and will be available after finishing this one.':'Eine weitere frühere Runde ist gesichert und wird nach dem Abschließen dieser Runde verfügbar.'}</p>`:''}<p>${lessonProgressMarkup(session)}</p><div class="toolbar"><button id="resume" class="primary" ${canResumeLesson(session)?'':'disabled'}>Runde fortsetzen</button><button id="finish-paused">${english?'End round early':'Runde vorzeitig beenden'}</button></div>${!canResumeLesson(session)?`<p class="notice">${english?'Required name data is unavailable. The paused session is preserved; please reload before resuming.':'Benötigte Namensdaten sind nicht verfügbar. Die pausierte Runde bleibt erhalten; bitte vor dem Fortsetzen erneut laden.'}</p>`:''}${progressHelp()}<p id="start-lesson-hint" class="muted">Deine bisherigen Antworten sind gespeichert. Schließe diese Runde ab, bevor du eine neue beginnst.</p></section>`:''}${session?`<details class="new-session-options"><summary>${english?'Prepare a new session':'Neue Runde vorbereiten'}</summary>`:''}<div id="setup"><section class="panel shared-learning" aria-labelledby="learning-selection-title"><h2 id="learning-selection-title">${english?'Your learning settings':'Deine Lerneinstellungen'}</h2><p id="learning-direction-summary"></p><p id="learning-species-summary"></p><p id="learning-selection-status" class="notice" role="status" hidden></p><details id="shared-settings"><summary>${english?'Change settings':'Einstellungen ändern'}</summary><fieldset id="lesson-basics" class="learning-settings-group"><legend>${english?'What would you like to learn?':'Was möchtest du lernen?'}</legend><div class="settings primary-target"><div class="field"><label for="target">Lernziel</label><select id="target">${opt(nameTarget,english?'Bird names':'Vogelnamen',cfg.target===nameTarget)+opt('code',english?'Bird abbreviations':'Artkürzel',cfg.target==='code')+opt('scientific-code',english?'Scientific abbreviations':'Wissenschaftliche Kürzel',cfg.target==='scientific-code')+opt('mixed',english?'Names and codes':'Namen und Codes',cfg.target==='mixed')}</select></div></div>${codeSystemControl(cfg)}${nameLanguageControls(cfg)}<p class="form-note">${english?'Answers accept documented name alternatives. Learning direction and answer method have separate progress.':'Antworten akzeptieren belegte Namensvarianten. Lernrichtung und Antwortmethode haben eigene Lernstände.'}</p></fieldset>${regionControls(cfg)}<fieldset class="learning-settings-group learning-selection"><legend>${english?'Which species would you like to learn?':'Welche Arten möchtest du lernen?'}</legend>${regionalPreviewControls()}<section id="hybrid-settings" aria-label="${english?'Regional learning selection':'Regionale Lernauswahl'}"><details><summary>${english?'Data sources and validity':'Datengrundlage und Gültigkeit'}</summary><p class="form-note" id="hybrid-help">${english?'Automatically adds species recently reported as notable by eBird, even outside the selected frequency groups. These are reports, not evidence of increased frequency. Valid for at most 14 days after observation; updates checked daily. Other species filters still apply.':'Ergänzt automatisch von eBird als bemerkenswert gemeldete Arten, auch außerhalb der gewählten Häufigkeitsstufen. Das sind Nachweise, kein Beleg für erhöhte Häufigkeit. Höchstens 14 Tage ab Beobachtung gültig; Aktualisierung wird täglich geprüft. Weitere Artenfilter gelten weiterhin.'}</p><p id="hybrid-status" role="status"></p><details id="hybrid-current-details"><summary>${english?'Current additions and validity':'Aktuelle Ergänzungen und Gültigkeit'}</summary><ul id="hybrid-current-list"></ul></details><p class="form-note">${english?'Seasonal selection: eBird Basic Dataset, restricted to 2021–2025. September 2026 release for Germany, the Netherlands and the UK; October 2026 release for Finland and France. Shared complete checklists count once. Frequency groups: at least 10%, 1% to less than 10%, and above 0% but less than 1% of complete checklists. Frequent and medium are selected by default. At least 300 lists overall and three years with at least 100 lists each are required. Missing or insufficient seasonal data use the regional list, labelled in the preview. Current notable reports are added separately and do not change these groups.':'Saisonale Auswahl: eBird Basic Dataset, beschränkt auf 2021–2025. Ausgabe September 2026 für Deutschland, die Niederlande und das Vereinigte Königreich; Ausgabe Oktober 2026 für Finnland und Frankreich. Geteilte vollständige Listen zählen einmal. Häufigkeitsstufen: ab 10 %, 1 bis unter 10 % und über 0 bis unter 1 % der vollständigen Listen. Standardmäßig sind häufig und mittel ausgewählt. Erforderlich sind mindestens 300 Listen insgesamt und drei Jahre mit je mindestens 100 Listen. Bei fehlenden oder unzureichenden Saisondaten gilt die regionale Artenliste, in der Vorschau benannt. Aktuelle bemerkenswerte Meldungen werden separat ergänzt und ändern diese Gruppen nicht.'} <a href="seasonal-data.html" target="_blank" rel="noopener">${english?'Sources, method and terms':'Quellen, Methode und Nutzungsbedingungen'}</a></p></details></section><p class="form-note">${english?'Species groups further narrow the selected regional list.':'Artengruppen schränken die gewählte regionale Liste zusätzlich ein.'}</p><details id="group-selection"><summary>Artengruppen <span id="group-summary"></span></summary><div class="group-picker"><label for="group-search">Gruppen suchen</label>${clearableField(`<input type="search" id="group-search" aria-controls="group-list" placeholder="Zum Beispiel Enten oder Spechte">`)}<div class="toolbar"><button type="button" id="all-groups">Alle Gruppen</button><button type="button" id="no-groups">Auswahl löschen</button></div><div id="selected-groups" class="active-filters"></div><fieldset><legend>Eine oder mehrere Gruppen</legend><div class="group-list" id="group-list">${groups().map(g=>`<label class="check-row" data-group-label="${esc(g)}"><input type="checkbox" name="groups" value="${esc(g)}" ${cfg.groups.includes(g)?'checked':''}>${esc(g)} <span class="muted">(${birds.filter(s=>s.group===g).length})</span></label>`).join('')}</div><p id="group-empty" hidden>Keine passende Gruppe.</p></fieldset></div></details>${cfg.ids.length?`<div class="notice" id="species-selection"><p>${cfg.ids.length} gezielt ${cfg.ids.length===1?'ausgewählte Art':'ausgewählte Arten'} aus der Statistik.</p><button type="button" id="clear-species">Artenauswahl aufheben</button></div>`:''}<p id="species-autosave-note" class="form-note">${english?'Changes to your species selection are applied automatically. No separate save step is needed.':'Änderungen an deiner Artenauswahl werden automatisch übernommen. Ein zusätzlicher Speicherschritt ist nicht nötig.'}</p><p id="species-defaults-help" class="form-note">${english?'Resetting restores the defaults: Germany — whole country, seasonal frequent and medium groups, all species groups and no individually selected species.':'Zurücksetzen stellt die Standardeinstellungen wieder her: „Deutschland – gesamt“, saisonale Stufen „Häufig“ und „Mittel“, alle Artengruppen und keine gezielt ausgewählten Arten.'}</p><div id="species-reset-actions" class="toolbar"></div></fieldset><fieldset class="learning-settings-group"><legend>${english?'How would you like to learn?':'Wie möchtest du lernen?'}</legend><div class="settings primary-settings"><div class="field"><label for="method">Antwortmethode</label><select id="method" aria-describedby="method-description">${opt('think',english?'Think first':'Erst überlegen',cfg.method==='think')+opt('text','Texteingabe',cfg.method==='text')+opt('flash','Karteikarten',cfg.method==='flash')+opt('mc','Multiple Choice',cfg.method==='mc')}</select><p id="method-description" class="form-note" role="status">${esc(methodDescriptions[cfg.method])}</p></div></div><label class="photo-option learn-photo-option"><input type="checkbox" id="learn-photos" ${cfg.photos?'checked':''}>Artenbilder nach der Antwort anzeigen</label>${progressHelp()}</fieldset></details><div id="shared-selection-help" class="toolbar" aria-label="${english?'Adjust shared species selection':'Gemeinsame Artenauswahl anpassen'}"></div></section><section id="daily-panel" class="panel daily-panel" aria-labelledby="daily-title"></section><details id="free-setup" class="panel setup-start" ${freeMode?'open':''}><summary>${english?'Build another round yourself':'Weitere Runde selbst zusammenstellen'}</summary><p>${english?'Practise using your current species selection. Here you can choose the number of questions and, for example, practise only questions you last answered incorrectly.':'Übe mit deiner aktuellen Artenauswahl. Hier kannst du die Anzahl der Fragen festlegen und beispielsweise nur zuletzt falsch beantwortete Fragen auswählen.'}</p><form id="custom-round" aria-label="${english?'Build another round yourself':'Weitere Runde selbst zusammenstellen'}"><details id="lesson-options" open><summary>${english?'Choose questions':'Fragen eingrenzen'} <span id="extra-filter-summary" class="muted"></span></summary><div class="settings"><div class="field"><label for="scope">Nach Lernstand filtern</label><p class="form-note" id="scope-help">${english?'Due means the scheduled review time has arrived. Not yet secure also includes learning targets you have not started.':'Fällig heißt: Der geplante Wiederholungszeitpunkt ist erreicht. Noch nicht sicher umfasst auch unbegonnene Lernziele.'}</p><select id="scope" aria-describedby="scope-help">${opt('all',english?'All progress states':'Alle Lernstände',cfg.scope==='all')+opt('unmastered',english?'Not yet secure':'Noch nicht sicher',cfg.scope==='unmastered')+opt('due','Nur fällige Wiederholungen',cfg.scope==='due')+opt('wrong','Zuletzt falsch beantwortet',cfg.scope==='wrong')}</select></div></div></details><div class="settings"><div class="field"><label for="count">${english?'Number of questions':'Anzahl der Fragen'}</label><select id="count">${[10,15,25].map(n=>opt(n,n+' Fragen',cfg.count===String(n))).join('')+opt('all',english?'All':'Alle',cfg.count==='all')}</select></div></div><p class="selection-count" id="selection-count" role="status"></p><div id="setup-summary" class="muted"></div><div id="selection-help" class="toolbar" aria-label="${english?'Adjust selection':'Auswahl anpassen'}"></div><div class="actions"><button id="start-lesson" class="primary" type="submit" aria-describedby="selection-count setup-summary"${session?' aria-details="start-lesson-hint"':''}>${english?'Start custom round':'Eigene Runde starten'}</button></div></form></details></div>${session?'</details>':''}`;
  arrangeLearningSetup();
  document.querySelectorAll('[name=frequency-groups]').forEach(input=>input.checked=cfg.frequencyGroups.includes(input.value));
  document.querySelectorAll('[name=regional-mode]').forEach(input=>{input.checked=input.value===cfg.regionMode;input.onchange=()=>{$('#region-mode').value=input.value;};});
  const readSettings=()=>{
    nameTarget=$('#answer-language').value;
    Object.assign(cfg,{codeSystem:$('#code-system').value,nameLanguage:nameTarget,sourceLanguage:$('#source-language').value});
    if(!['mixed','code','scientific-code'].includes($('#target').value))$('#target').options[0].value=nameTarget;
    Object.assign(cfg,{region:$('#local-region-field').hidden?$('#region').value:$('#local-region').value,regionMode:$('#region-mode').value,frequencyGroups:[...document.querySelectorAll('[name=frequency-groups]:checked')].map(x=>x.value),target:$('#target').value,method:$('#method').value,scope:$('#scope').value,count:$('#count').value,groups:[...document.querySelectorAll('[name=groups]:checked')].map(x=>x.value),photos:$('#learn-photos').checked});
    learnPhotos=cfg.photos;saveUI();
  };
  const selection=(settings=cfg,baseOnly=false)=>learningSelection(settings,baseOnly);
  const dailyOrder=new Map();
  const dailySelection=()=>dailyLearningPlan({birds,settings:cfg,selection:selection({...cfg,scope:'all'}),records,ledger:daily,order:dailyOrder});
  const renderDaily=()=>{
    const plan=dailySelection(),panel=$('#daily-panel');
    const selected=selection({...cfg,scope:'all'}),hybrid=selected.hybrid;
    const lineage=languageLabel(cfg.sourceLanguage,english?'en':'de')+' → '+(isCodeTarget(cfg.target)?codeLabel(cfg.target==='code'?codeTarget(cfg):cfg.target,english):languageLabel(cfg.nameLanguage,english?'en':'de')+(cfg.target==='mixed'?' + '+codeLabel(codeTarget(cfg),english):''));
    setTextIfChanged($('#learning-direction-summary'),lineage+' · '+t($('#method').selectedOptions[0].textContent)+' · '+(cfg.photos?(english?'Pictures on':'Bilder an'):(english?'Pictures off':'Bilder aus')));
    const area=cfg.region?(regionMetadata(cfg.region)?.[english?'nameEn':'nameDe']||cfg.region):'';
    const selectedGroups=cfg.groups.length===groups().length?(english?'All species groups':'Alle Artengruppen'):!cfg.groups.length?(english?'No species groups selected':'Keine Artengruppe ausgewählt'):cfg.groups.length<=3?cfg.groups.map(g=>t(g)).join(', '):(english?`${cfg.groups.length} species groups selected`:`${cfg.groups.length} Artengruppen ausgewählt`);
    const speciesSummary=[area, cfg.region?(!hybrid.available?(english?'Regional list unavailable':'Regionale Artenliste nicht verfügbar'):cfg.regionMode==='seasonal'?[seasonLabel(hybrid.season,english),hybrid.seasonalReady?cfg.frequencyGroups.map(g=>frequencyLabel(g,english)).join(' + '):(english?'Regional list; insufficient seasonal data':'Regionale Artenliste; unzureichende Saisondaten')].join(' · '):cfg.regionMode==='recent'?(english?'Reported in the last 30 days':'In den letzten 30 Tagen gemeldet'):(english?'All regional records':'Alle regionalen Nachweise')):(english?'Choose a region':'Region wählen'),selectedGroups,cfg.ids.length?(english?`${cfg.ids.length} specifically selected species`:`${cfg.ids.length} gezielt ${cfg.ids.length===1?'ausgewählte Art':'ausgewählte Arten'}`):''].filter(Boolean).join(' · ');
    setTextIfChanged($('#learning-species-summary'),(english?'Species selection: ':'Artenauswahl: ')+speciesSummary+' · '+(english?`${selected.pool.length} matching species`:`${selected.pool.length} ${selected.pool.length===1?'passende Art':'passende Arten'}`));
    const reviews=plan.queue.filter(u=>u.reason!=='new').length,fresh=plan.queue.filter(u=>u.introduce),canPractice=!!selected.pool.length;
    const historical=Object.values(records).some(p=>p.legacy&&!p.legacyClaimed);
    panel.innerHTML=`<h2 id="daily-title">${english?'Your daily round':'Deine Tagesrunde'}</h2>${fresh.length?`<p class="daily-count" role="status">${english?'Today: ':'Heute: '}${esc(dailyNewNamesText(fresh,cfg.nameLanguage,english))}</p>`:''}<p${!fresh.length?' class="daily-count" role="status"':' class="muted"'}>${reviews?(english?`${reviews} scheduled ${reviews===1?'review':'reviews'} in this round.`:`${reviews} ${reviews===1?'fällige Wiederholung':'fällige Wiederholungen'} in dieser Runde.`):(english?'No reviews are due right now.':'Zurzeit sind keine Wiederholungen fällig.')}</p>${plan.practiceCount?`<p>${english?`${plan.practiceCount} first attempts with this method for names or codes you have already started.`:`${plan.practiceCount} erste Abfragen mit dieser Methode für bereits begonnene Namen oder Codes.`}</p>`:''}${plan.more?`<p class="muted">${english?`${plan.more} further due reviews remain for another round.`:`${plan.more} weitere fällige Wiederholungen bleiben für eine nächste Runde.`}</p>`:''}<p class="muted">${english?`Daily rounds introduce up to ${RULES.newPerDay} new names or codes per day; ${plan.remaining} remaining today.`:`Neue Namen oder Codes in der Tagesrunde: höchstens ${RULES.newPerDay} pro Tag; heute noch ${plan.remaining}.`}</p><div class="actions"><button id="start-daily" type="button" class="primary" ${!plan.queue.length?'hidden':''} ${!plan.queue.length||session?'disabled':''}>${english?'Start daily round':'Tagesrunde starten'}</button><button id="quick-practice" type="button" class="primary" ${plan.queue.length?'hidden':''} ${!canPractice||session?'disabled':''}>${english?'Keep learning':'Weiterlernen'}</button></div>${!plan.queue.length&&canPractice?`<p class="form-note">${english?`Start another round of up to ${RULES.round} questions using your current species selection and answer method. More new names or codes may be included.`:`Starte mit deiner aktuellen Artenauswahl und Antwortmethode eine weitere Runde mit bis zu ${RULES.round} Fragen. Dabei können weitere neue Namen oder Codes hinzukommen.`}</p>`:''}<details class="daily-help"><summary>${english?'About your daily round':'Hinweise zur Tagesrunde'}</summary><p class="form-note">${esc(selectionExplanation(english))}</p>${historical?`<details class="migration-explanation"><summary>${english?'What happens to my earlier progress?':'Was passiert mit meinem bisherigen Lernstand?'}</summary><p>${english?'Your answers and review dates are preserved. Names and codes previously marked as mastered will be confirmed through spaced reviews. Evidence for the question language and answer method is collected from now on.':'Deine Antworten und Wiederholungstermine bleiben erhalten. Früher als beherrscht markierte Namen und Codes werden durch zeitversetzte Wiederholungen neu bestätigt. Nachweise für Fragesprache und Antwortmethode sammeln wir ab jetzt.'}</p></details>`:''}<p><a href="#lernmethode">${english?'How learning works':'So funktioniert das Lernen'}</a></p></details>`;
    $('#quick-practice').onclick=()=>{readSettings();startPractice();};
    $('#start-daily').onclick=()=>{readSettings();const next=dailySelection();if(!session&&next.queue.length)startRound(next.queue,cfg,true,selection({...cfg,scope:'all'}).hybrid);};

  };
  const update=()=>{
    readSettings();setTextIfChanged($('#method-description'),methodDescriptions[cfg.method]);queueMicrotask(()=>{if($('#daily-panel')&&$('#setup'))renderDaily();});updateRegionStatus(cfg);const selected=selection({...cfg,scope:'all'}),freeSelected=selection(),hybrid=selected.hybrid,n=freeSelected.pool.length,sharedCount=selected.pool.length;updateHybridStatus(cfg,hybrid);
    $('#regional-preview').hidden=!cfg.region;
    if(cfg.region){
      const previews=Object.fromEntries(['all','seasonal','recent'].map(mode=>[mode,selection({...cfg,regionMode:mode,scope:'all'},true)]));
      const withCurrent=selected;
      const extras=withCurrent.pool.filter(s=>withCurrent.hybrid.additions.some(r=>r.id===s.id));
      $('#frequency-options').hidden=cfg.regionMode!=='seasonal'||!hybrid.frequencyGroups;
      $('#frequency-row').hidden=$('#frequency-options').hidden;
      for(const g of FREQUENCY_GROUPS){
        const preview=selection({...cfg,regionMode:'seasonal',frequencyGroups:[g],scope:'all'},true);
        setTextIfChanged($('#frequency-count-'+g),`${preview.pool.length} ${english?'species':preview.pool.length===1?'Art':'Arten'}`);
        setTextIfChanged($('#frequency-species-'+g),preview.pool.length?preview.pool.map(s=>primaryName(s,english?'en':'de')).join(' · '):(english?'No matching species.':'Keine passenden Arten.'));
      }
      const baseCount=sharedCount-selected.pool.filter(s=>hybrid.additions.some(r=>r.id===s.id)).length;
      const area=regionMetadata(cfg.region)?.[english?'nameEn':'nameDe']||cfg.region;
      setTextIfChanged($('#regional-preview-title'),english?`Your selection for ${area}`:`Deine Auswahl für ${area}`);
      for(const mode of ['all','seasonal','recent']){
        const preview=previews[mode];
        setTextIfChanged($('#preview-count-'+mode),preview.hybrid.available?`${preview.pool.length}`:(english?'Unavailable':'Nicht verfügbar'));
        setTextIfChanged($('#preview-species-'+mode),preview.pool.length?preview.pool.map(s=>primaryName(s,english?'en':'de')).join(' · '):(english?'No matching species.':'Keine passenden Arten.'));
        $('#preview-row-'+mode).classList.toggle('selected',cfg.regionMode===mode);
        document.querySelector(`[name=regional-mode][value="${mode}"]`).checked=cfg.regionMode===mode;
        const help=mode==='all'?(english?'The broadest list, including historical rarities.':'Die breiteste Liste, einschließlich historischer Seltenheiten.'):mode==='recent'?(english?'Species reported here recently; not a frequency ranking.':'Arten mit jüngeren Meldungen aus der Region; keine Häufigkeitsrangliste.'):preview.hybrid.seasonalReady?(english?`${seasonLabel(hybrid.season,true)}: selection based on historical reports from 2021–2025.`:`${seasonLabel(hybrid.season)}: Auswahl anhand historischer Meldungen 2021–2025.`):(english?`Insufficient seasonal data${preview.hybrid.sample?` (${preview.hybrid.sample} lists; ${preview.hybrid.years} ${preview.hybrid.years===1?'year':'years'} with at least 100 lists)`:''}. Uses all regional records, so this currently adds no seasonal restriction.`:`Keine ausreichenden Saisondaten${preview.hybrid.sample?` (${preview.hybrid.sample} Listen; ${preview.hybrid.years} ${preview.hybrid.years===1?'Jahr':'Jahre'} mit mindestens 100 Listen)`:''}. Verwendet alle regionalen Nachweise – derzeit also keine saisonale Eingrenzung.`);
        setTextIfChanged($('#preview-help-'+mode),help);
      }
      const currentNames=extras.map(s=>primaryName(s,english?'en':'de')).join(', ');
      setTextIfChanged($('#preview-help-current'),!withCurrent.hybrid.currentFresh?(english?'No fresh data available; no species are added.':'Keine frischen Meldungsdaten verfügbar; es werden keine Arten ergänzt.'):extras.length?(english?`${extras.length} current ${extras.length===1?'addition is':'additions are'} automatically included: ${currentNames}. Expires at most 14 days after observation; historical frequency groups stay unchanged.`:`${extras.length} ${extras.length===1?'aktuelle Ergänzung wird':'aktuelle Ergänzungen werden'} automatisch einbezogen: ${currentNames}. Höchstens 14 Tage ab Beobachtung gültig; die historischen Häufigkeitsstufen bleiben unverändert.`):(english?'No additional matching species right now. The current reports are already in your base selection or excluded by other filters.':'Derzeit keine zusätzlichen passenden Arten. Die aktuellen Meldungen sind bereits in deiner Grundauswahl enthalten oder durch andere Filter ausgeschlossen.'));
      setTextIfChanged($('#regional-preview-result'),english?`${baseCount} base species + ${sharedCount-baseCount} current ${sharedCount-baseCount===1?'addition':'additions'} = ${sharedCount} species to draw your round from.`:`${baseCount} ${baseCount===1?'Art':'Arten'} in der Grundauswahl + ${sharedCount-baseCount} ${sharedCount-baseCount===1?'aktuelle Ergänzung':'aktuelle Ergänzungen'} = ${sharedCount} ${sharedCount===1?'Art':'Arten'}, aus denen deine Runde zusammengestellt wird.`);
    }
    const same=cfg.sourceLanguage===cfg.nameLanguage&&!isCodeTarget(cfg.target);
    const coverage=birds.filter(s=>hasLanguagePair(s,cfg.sourceLanguage,isCodeTarget(cfg.target)?(cfg.target==='code'?codeTarget(cfg):cfg.target):cfg.nameLanguage)).length;
    const codeOnly=isCodeTarget(cfg.target);
    $('#code-system-field').hidden=!['code','mixed'].includes(cfg.target);
    $('#answer-language').disabled=codeOnly;$('#answer-language-field').hidden=codeOnly;
    $('#swap-name-languages').disabled=codeOnly;$('#swap-name-languages').hidden=codeOnly;
    setTextIfChanged($('#name-language-status'),same?(english?'Choose different names for the question and answer.':'Wähle unterschiedliche Namen für Frage und Antwort.'):codeOnly?(english?`${coverage} species have a name in the question language and an abbreviation for the selected system. Each system has separate progress.`:`${coverage} Arten haben einen Namen in der Fragesprache und ein Kürzel des gewählten Systems. Die Kürzelsysteme haben getrennte Lernstände.`):(english?`${coverage} of ${birds.length} species have both selected names.`:`${coverage} von ${birds.length} Arten haben beide gewählten Namen.`));
    $('#name-language-status').hidden=!same&&coverage===birds.length;
    $('#source-language').setAttribute('aria-invalid',String(same));$('#answer-language').setAttribute('aria-invalid',String(same));
    const selectionIssues={same,unavailable:!hybrid.available,noGroups:!cfg.groups.length,noFrequency:!sharedCount&&cfg.regionMode==='seasonal'&&!!hybrid.frequencyGroups&&!cfg.frequencyGroups.length};
    setTextIfChanged($('#selection-count'),selectionMessage({...selectionIssues,count:n,scope:cfg.scope},english));
    const sharedIssue=same||!sharedCount;
    $('#learning-selection-status').hidden=!sharedIssue;
    setTextIfChanged($('#learning-selection-status'),sharedIssue?selectionMessage({...selectionIssues,count:sharedCount},english):'');
    $('#start-lesson').disabled=!n||!!session;
    const selectedText=id=>$('#'+id).selectedOptions[0]?.textContent||'';
    const region=cfg.region?(regionMetadata(cfg.region)?.[english?'nameEn':'nameDe']||cfg.region)+' · '+selectedText('region-mode'):'';
    const groupText=cfg.groups.length===groups().length?'':cfg.groups.length>0&&cfg.groups.length<=3?cfg.groups.map(g=>t(g)).join(', '):(english?`${cfg.groups.length} species ${cfg.groups.length===1?'group':'groups'}`:`${cfg.groups.length} ${cfg.groups.length===1?'Artengruppe':'Artengruppen'}`);
    const freeTargets=learningTargets(cfg);
    const freeUnits=freeSelected.pool.reduce((sum,s)=>sum+freeTargets.filter(t=>freeSelected.eligible(s,t)).length,0);
    const actualCount=Math.min(+cfg.count||freeUnits,freeUnits);
    const currentCount=freeSelected.pool.filter(s=>hybrid.additions.some(r=>r.id===s.id)).length;
    const questionLabel=english?`${actualCount} round ${actualCount===1?'question':'questions'}`:`${actualCount} ${actualCount===1?'Rundenfrage':'Rundenfragen'}`;
    const lines=[`${languageLabel(cfg.sourceLanguage,english?'en':'de')} → ${codeOnly?codeLabel(cfg.target==='code'?codeTarget(cfg):cfg.target,english):languageLabel(cfg.nameLanguage,english?'en':'de')}${cfg.target==='mixed'?' + '+codeLabel(codeTarget(cfg),english):''}`,
      [cfg.count==='all'?questionLabel+(english?' (all matching questions)':' (alle passenden Fragen)'):questionLabel,t(selectedText('method'))].join(' · '),region,
      [cfg.region?hybridSummary(hybrid):'',cfg.region?(hybrid.currentFresh?(english?`${currentCount} current ${currentCount===1?'addition':'additions'} automatically included`:`${currentCount} ${currentCount===1?'aktuelle Ergänzung':'aktuelle Ergänzungen'} automatisch einbezogen`):(english?'Current additions unavailable':'Aktuelle Ergänzungen derzeit nicht verfügbar')):'',cfg.scope==='all'?'':t(selectedText('scope')),groupText,cfg.ids.length?(english?`${cfg.ids.length} selected species`:`${cfg.ids.length} gezielt ${cfg.ids.length===1?'ausgewählte Art':'ausgewählte Arten'}`):''].filter(Boolean).join(' · '),
      cfg.photos?'':(english?'Without pictures':'Ohne Bilder'),
      english?'Errors add extra attempts to the round.':'Bei Fehlern kommen Zusatzversuche hinzu.'].filter(Boolean);
    $('#setup-summary').innerHTML=lines.map(line=>`<p>${esc(line)}</p>`).join('');
    const speciesDefaults={region:defaults.learn.region,regionMode:defaults.learn.regionMode,frequencyGroups:[...defaults.learn.frequencyGroups],groups:groups(),ids:[]};
    const changedSpecies=Object.entries(speciesDefaults).some(([key,value])=>Array.isArray(value)?cfg[key].length!==value.length||value.some(v=>!cfg[key].includes(v)):cfg[key]!==value);
    const actions=[];
    if(!n&&!same){
      const fixes=[
        [cfg.regionMode==='seasonal'&&hybrid.frequencyGroups&&!cfg.frequencyGroups.length,{frequencyGroups:['frequent','medium']},english?'Select frequent and medium groups':'Häufig und mittel auswählen'],
        [cfg.region&&cfg.regionMode!=='all',{regionMode:'all'},english?'Use all records':'Alle Nachweise verwenden'],
        [cfg.region.includes('-'),{region:cfg.region.split('-')[0]},english?'Use the whole country':'Gesamtes Land verwenden'],
        [cfg.scope!=='all',{scope:'all'},english?'Include all progress':'Alle Lernstände einbeziehen'],
        [cfg.groups.length!==groups().length,{groups:groups()},english?'Include all species groups':'Alle Artengruppen einbeziehen'],
        [cfg.ids.length,{ids:[]},english?'Remove selected species':'Gezielte Artenauswahl aufheben']
      ];
      for(const [active,patch,label] of fixes){
        if(!active)continue;
        const count=selection({...cfg,...patch}).pool.length;
        if(count)actions.push({patch,shared:Object.keys(patch).some(key=>key!=='scope'),label:label+(english?` (${count} species)`:` (${count} Arten)`)});
      }
    }
    if(same)actions.push({basics:true,shared:true,label:english?'Change name languages':'Namenssprachen ändern'});
    $('#species-defaults-help').hidden=!changedSpecies;
    if(changedSpecies)actions.push({patch:speciesDefaults,shared:true,reset:true,label:english?'Reset species selection to defaults':'Artenauswahl auf Standard zurücksetzen'});
    for(const [id,shared,reset]of [['species-reset-actions',true,true],['shared-selection-help',true,false],['selection-help',false,false]]){
      const matching=actions.map((action,i)=>({action,i})).filter(({action})=>!!action.shared===shared&&!!action.reset===reset);
      $('#'+id).innerHTML=matching.map(({action,i})=>`<button type="button" class="quiet" data-selection-action="${i}"${action.reset?' aria-describedby="species-autosave-note species-defaults-help"':''}>${esc(action.label)}</button>`).join('');
      $('#'+id).hidden=!matching.length;
    }
    document.querySelectorAll('[data-selection-action]').forEach(button=>button.onclick=()=>{
      const action=actions[+button.dataset.selectionAction];
      if(action.basics){$('#shared-settings').open=true;$('#source-language').focus();return;}
      const preparationOpen=$('.new-session-options')?.open,settingsOpen=$('#shared-settings').open;Object.assign(cfg,action.patch);saveUI();learn();$('#shared-settings').open=settingsOpen;if(preparationOpen&&$('.new-session-options'))$('.new-session-options').open=true;focusElement(action.shared?$('#learning-species-summary'):$('#start-lesson').disabled?$('#selection-count'):$('#start-lesson'));
    });
    const extraFilters=[cfg.scope!=='all'?t(selectedText('scope')):''].filter(Boolean);
    setTextIfChanged($('#extra-filter-summary'),extraFilters.length?'· '+extraFilters.join(' · '):(english?'· none':'· keine'));
    $('#group-summary').textContent=cfg.groups.length===groups().length?'· alle':`· ${cfg.groups.length} ausgewählt`;
    $('#selected-groups').innerHTML=cfg.groups.length===groups().length?'<span class="muted">Alle Gruppen ausgewählt</span>':cfg.groups.length?cfg.groups.map(g=>`<button type="button" class="filter-chip" data-unselect="${esc(g)}">${esc(t(g))} ×<span class="sr">: Gruppe entfernen</span></button>`).join(''):'<span class="muted">Keine Gruppe ausgewählt</span>';
    document.querySelectorAll('[data-unselect]').forEach(b=>b.onclick=()=>{const field=[...document.querySelectorAll('[name=groups]')].find(x=>x.value===b.dataset.unselect);field.checked=false;update();focusElement($('#selected-groups [data-unselect]')||$('#group-selection > summary'));});
  };
  $('#setup').onchange=update;
  $('#swap-name-languages').onclick=()=>{if(isCodeTarget(cfg.target))return;const source=$('#source-language').value;$('#source-language').value=$('#answer-language').value;$('#answer-language').value=source;update();};
  $('#region-country').onchange=e=>{e.stopPropagation();const country=e.target.value;$('#region').innerHTML=regionOptions(country,country);$('#region').disabled=!country;$('#region-label').textContent=country==='GB'?(english?'Constituent country':'Landesteil'):'Region';configureLocalRegions(country);update();};
  $('#region').onchange=e=>{e.stopPropagation();configureLocalRegions(e.target.value);update();};
  $('#group-search').oninput=()=>{const q=normalize($('#group-search').value);let visible=0;document.querySelectorAll('[data-group-label]').forEach(l=>{l.hidden=!normalize(t(l.dataset.groupLabel)).includes(q);visible+=+!l.hidden;});$('#group-empty').hidden=!!visible;announce(english?`${visible} matching species groups.`:`${visible} passende Artengruppen.`);};
  $('#all-groups').onclick=()=>{document.querySelectorAll('[name=groups]').forEach(x=>x.checked=true);update();};
  $('#no-groups').onclick=()=>{document.querySelectorAll('[name=groups]').forEach(x=>x.checked=false);update();};
  $('#clear-species')?.addEventListener('click',()=>{cfg.ids=[];$('#species-selection').remove();update();focusElement($('#shared-settings > summary'));});
  $('#dismiss-region-migration')?.addEventListener('click',()=>{cfg.regionMigrationNotice=false;saveUI();$('#region-migration-notice').remove();focusHeading();});
  $('#resume')?.addEventListener('click',()=>{session.paused=false;save();renderQuestion();});
  $('#finish-paused')?.addEventListener('click',endLesson);
  update();
  $('#free-setup').ontoggle=()=>{freeMode=$('#free-setup')?.open||false;};
  $('#custom-round').onsubmit=e=>{
    e.preventDefault();readSettings();if(session)return;
    startPractice(false);
  };
}
function startRound(queue,cfg,isDaily,hybrid){
 endedRound=null;
 if(storageState!=='ready')return recoveryView('lernen');
 if(!queue.length||queue.length>lessonBaseLimit(birds.length))throw Error('Invalid round size');
 const region=regionMetadata(cfg.region);
 const id=crypto.randomUUID();
 session={version:2,id,savedRound:!!cfg.savedRound,daily:isDaily,sourceLanguage:cfg.sourceLanguage,nameLanguage:cfg.nameLanguage,regionCode:cfg.region,regionIds:isDaily?null:(cfg.region?[...hybrid.ids]:null),regionalContext:cfg.region?regionalSnapshot(hybrid):null,regionLabel:region?(english?region.nameEn:region.nameDe):'',queue:queue.map((u,i)=>({...u,selectionReason:introductionSelectionReason(u.id,cfg,hybrid),...(u.t==='dda'?{dda:structuredClone(birds.find(s=>s.id===u.id).dda)}:{}),retry:0,uid:id+':'+i})),index:0,correct:0,answered:0,firstAnswered:0,firstCorrect:0,supported:0,method:cfg.method,photos:cfg.photos,paused:false,done:false,hint:false,result:null,draft:'',introductions:queue.map((u,i)=>u.introduce?i:-1).filter(i=>i>=0),introIndex:0};
 save();renderQuestion();
}
function renderIntroduction(x){
 const item=x.queue[x.introductions[x.introIndex]],s=studySpecies(birds,item),unit=x.sourceLanguage+':'+item.id+':'+item.t;
 if(!item.introduced){daily=introduce(daily,unit);records[key(s,item.t)]=beginIntroduction(records[key(s,item.t)],x.sourceLanguage,x.method);if(item.t==='dda'){records[key(s,item.t)].ddaDefinition=ddaDefinition(s.dda);reconcileDdaRecords(records,birds);}item.introduced=true;save();}
 studyMode(true);document.body.classList.add('introducing');
 const reason=esc(introductionReasonText(item,x,lessonRegionLabel(x),english));
 const season=x.regionalContext?seasonLabel(x.regionalContext.season,english):'';
 const reasonMarkup=season?reason.replace(esc(season),`<span class="intro-season">${esc(season)}</span>`):reason;
 const instruction=isCodeTarget(item.t)?(isCodeTarget(item.t)&&codeAnswers(s,item.t).length>1?(english?'Remember one of these codes. Any of them is accepted.':'Merke dir einen dieser Codes. Jede Variante wird akzeptiert.'):(english?'Remember the code. You will be asked for it shortly.':'Merke dir den Code. Er wird gleich abgefragt.')):(english?'Remember the translation. You will be asked for it shortly.':'Merke dir die Übersetzung. Sie wird gleich abgefragt.');
 app.innerHTML=`<div class="panel introduction"><p id="intro-instruction" class="intro-instruction">${instruction}</p><p class="eyebrow">${english?'New learning target':'Neues Lernziel'} · ${x.introIndex+1}/${x.introductions.length}</p><h1 aria-describedby="intro-instruction intro-reason">${nameMarkup(s,x.sourceLanguage)}</h1>${item.t==='dda'?ddaQuestionScope(s,'question-dda-scope'):''}<p class="intro-answer-language">${esc(isCodeTarget(item.t)?codeLabel(item.t,english):languageLabel(item.t,english?'en':'de'))}</p>${nameAnswerMarkup(s,item.t)}<p id="intro-reason" class="intro-reason">${reasonMarkup}</p>${studyDetailsMarkup(s,item.t,x.sourceLanguage)}${x.photos?photoMarkup(s):''}${studyMoreMarkup(s,item.t,x.sourceLanguage)}${storageNotice()}<div class="actions study-actions"><button id="intro-next" class="primary">${english?'Continue':'Weiter'}</button><button id="intro-pause">${english?'Pause':'Pausieren'}</button></div></div>`;
 $('#intro-next').onclick=()=>{x.introIndex++;save();renderQuestion();};$('#intro-pause').onclick=()=>{x.paused=true;save();learn();focusHeading();};focusElement($('.introduction h1'),{preventScroll:true});window.scrollTo(0,0);observeStudyActions();observeStudyPhotoLayout();
}
function lessonProgressMarkup(x,compact=false){
  const p=lessonProgress(x),copy=lessonProgressText(p,english);
  const full=`${esc(copy.primary)} <span class="repeat-count">${esc(copy.pending)}</span>`;
  if(!compact)return full;
  const primary=p.completed<p.total?`${english?'Questions':'Fragen'} ${p.completed}/${p.total}`:p.repeats?`${english?'Extra attempts':'Zusatzversuche'} ${p.repeats}`:(english?'Complete':'Abgeschlossen');
  const pending=p.completed<p.total?`${english?'Left':'Offen'} ${p.total-p.completed} · Extra ${p.repeats}`:`${english?'Questions':'Fragen'} ${p.completed}/${p.total}`;
  return `<span class="study-header-long">${full}</span><span class="study-header-short" aria-hidden="true"><strong>${esc(primary)}</strong><span>${esc(pending)}</span></span>`;
}
function progressHelp(roundOnly=false){
  return `<details class="progress-help"><summary>${english?'How progress is counted':'So wird dein Fortschritt gezählt'}</summary><dl class="progress-definitions">${progressDefinitions(english).slice(roundOnly?2:0).map(([term,description])=>`<dt>${esc(term)}</dt><dd>${esc(description)}</dd>`).join('')}</dl></details>`;
}
async function endLesson() {
 const ended=session;if(!ended)return;
 const p=lessonProgress(ended),early=p.completed<p.total||p.repeats>0;
 const prior={session:structuredClone(ended),pending:structuredClone(pendingLessons)};
 const next=pendingLessons[0]||null,pending=pendingLessons.slice(1);
 if(!await save({records,daily,savedSpecies,session:next,pending})){announce(english?'Could not save. Your round remains open.':'Speichern fehlgeschlagen. Deine Runde bleibt geöffnet.');return;}
 endedRound=early?prior:null;session=next;pendingLessons=pending;showSummary(ended);
}
function showSummary(x) {
  app=activateView(main,'lernen');
  studyMode(false);const p=lessonProgress(x),repeats=x.answered-x.firstAnswered;
  const scheduled=birds.flatMap(s=>[...new Set(x.queue.map(i=>i.t))].filter(t=>hasLanguagePair(s,x.sourceLanguage,t)&&t!==x.sourceLanguage).map(t=>progress(s,t,x))).filter(Boolean);
  const dueCount=scheduled.filter(v=>due(v)).length,next=scheduled.filter(v=>v.due>Date.now()).sort((a,b)=>a.due-b.due)[0];
  const canPractice=x.savedRound?savedSpecies.some(id=>birds.some(b=>b.id===id)):!!learningSelection(continuationSettings(ui.learn)).pool.length;
  const targets=[...new Set(x.queue.map(i=>i.t))];
  const summarySettings={...ui.learn,sourceLanguage:x.sourceLanguage,nameLanguage:x.nameLanguage,method:x.method,target:targets.length>1?'mixed':targets[0]==='scientific-code'?'scientific-code':isCodeTarget(targets[0])?'code':targets[0],codeSystem:targets.includes('dda')?'dda':'ebird',scope:'all'};
  const pendingDaily=x.daily&&dailyLearningPlan({birds,settings:summarySettings,selection:learningSelection(summarySettings),records,ledger:daily}).queue.length>0;
  const completedMessage=completionMessage(p,{daily:x.daily,dueCount,nextDue:next?.due,pendingDaily},english);
  app.innerHTML=`<div class="session panel summary"><h1>${p.completed<p.total||p.repeats?(english?'Round ended early':'Runde vorzeitig beendet'):(english?'Round complete':'Runde abgeschlossen')}</h1>${endedRound?`<button id="undo-end">${english?'Undo ending this round':'Beenden rückgängig machen'}</button><p class="form-note">${english?'Available until you leave this summary or reload.':'Verfügbar, bis du diese Zusammenfassung verlässt oder neu lädst.'}</p>`:''}<p class="summary-score">${english?`First attempts: ${x.firstCorrect} of ${x.firstAnswered} correct`:`Erste Versuche: ${x.firstCorrect} von ${x.firstAnswered} richtig`}</p><p>${esc(lessonProgressText(p,english).primary)}</p><p>${english?`Extra attempts after errors or hints: ${repeats} completed · ${x.correct-x.firstCorrect} correct`:`Zusatzversuche nach Fehlern oder Hinweisen: ${repeats} bearbeitet · ${x.correct-x.firstCorrect} richtig`}</p>${p.completed<p.total||p.repeats?`<p class="muted">${english?'Finished early. '+lessonProgressText(p,true).pending+'. Graded answers remain saved.':'Vorzeitig beendet. '+lessonProgressText(p,false).pending+'. Bewertete Antworten bleiben gespeichert.'}</p>`:''}<p>${english?`Correct answers with support: ${x.supported||0}`:`Richtige Antworten mit Unterstützung: ${x.supported||0}`}</p>${completedMessage?`<p class="good">${esc(completedMessage)}</p>`:''}<div class="actions summary-next">${dueCount?`<button id="more-due" class="primary">${english?'Review more due targets':'Weitere fällige wiederholen'} (${dueCount})</button>`:''}<button id="continue-practice" class="${dueCount?'quiet':'primary'}" ${!canPractice||session?'disabled':''}>${x.savedRound?(english?'Back to saved species':'Zur Merkliste'):(english?'Keep learning':'Weiterlernen')}</button></div><p><a href="#lernmethode">${english?'How learning works':'So funktioniert das Lernen'}</a></p><p class="form-note">${x.savedRound?(english?'Return to your saved species to prepare another round.':'Kehre zur Merkliste zurück, um eine weitere Runde vorzubereiten.'):english?`Keep learning starts up to ${RULES.round} questions with your current species selection and answer method, including more new names or codes if available.`:`Mit „Weiterlernen“ startest du bis zu ${RULES.round} Fragen mit deiner aktuellen Artenauswahl und Antwortmethode – bei Bedarf auch weitere neue Namen oder Codes.`}</p>${progressHelp()}${storageNotice()}<div class="actions"><button id="free-summary">${english?'Build another round':'Weitere Runde zusammenstellen'}</button><button id="restart">${english?'Back to learning settings':'Zur Lernvorbereitung'}</button>${session?`<button id="continue-saved">${english?'Resume saved session':'Gespeicherte Runde fortsetzen'}</button>`:''}<a class="button-link" href="#statistik">Fortschritt ansehen</a></div></div>`;
  $('#undo-end')?.addEventListener('click',async()=>{const restored=restoreEndedRound(endedRound);if(!restored)return;if(!await save({records,daily,savedSpecies,...restored})){announce(english?'Could not save. Try again.':'Speichern fehlgeschlagen. Bitte erneut versuchen.');return;}session=restored.session;pendingLessons=restored.pending;endedRound=null;renderQuestion();});
  $('#continue-practice').onclick=()=>{endedRound=null;if(x.savedRound)savedList();else startPractice();};
  $('#restart').onclick=()=>{freeMode=false;showLearningSetup();};
  $('#free-summary').onclick=()=>{endedRound=null;freeMode=true;showLearningSetup();};
  $('#more-due')?.addEventListener('click',()=>{endedRound=null;freeMode=false;showLearningSetup();queueMicrotask(()=>$('#start-daily')?.click());});
  $('#continue-saved')?.addEventListener('click',()=>{endedRound=null;session.paused=false;save();renderQuestion();});
  window.scrollTo(0,0);focusHeading();
}
function showLearningSetup(){
  endedRound=null;
  if(session&&!session.paused){session.paused=true;save();}
  learn();
  const preparation=$('.new-session-options');
  if(preparation){preparation.open=true;focusElement($('#region-country'));}
  else{window.scrollTo(0,0);focusHeading();}
}
function renderQuestion() {
  if(location.hash!=='#lernen'){skipNextRoute=true;location.hash='lernen';setActiveNav('lernen');}
  if(storageState!=='ready')return recoveryView('lernen');
  app=activateView(main,'lernen');
  const x=session;if(!x)return learn();if(x.index>=x.queue.length){endLesson();return;}
  if(!canResumeLesson(x)){x.paused=true;save();learn();return;}
  if(x.introIndex<(x.introductions?.length||0))return renderIntroduction(x);
  studyMode(true);window.scrollTo(0,0);warmStudyPhotos(x);
  const item=x.queue[x.index],s=studySpecies(birds,item),p=lessonProgress(x),target=isCodeTarget(item.t)?codeLabel(item.t,english):languageLabel(item.t,english?'en':'de');
  const early=p.completed<p.total||p.repeats,stopLabel=early?(english?'End round early':'Runde vorzeitig beenden'):(english?'Finish round':'Runde abschließen'),stopShort=early?(english?'End':'Beenden'):(english?'Finish':'Fertig');
  if(!x.done&&(!item.reason||item.retry))item.reason=questionReason({retry:item.retry,progress:progress(s,item.t,x)});
  app.innerHTML=`<div class="session"><div class="meta"><span id="lesson-progress">${lessonProgressMarkup(x,true)}</span><div class="lesson-controls"><button id="pause" class="quiet" aria-label="${english?'Pause':'Pausieren'}" title="${english?'Pause':'Pausieren'}"><span class="study-control-long">${english?'Pause':'Pausieren'}</span><span class="study-control-short" aria-hidden="true">Pause</span></button><button id="stop" class="quiet" aria-label="${esc(stopLabel)}" title="${esc(stopLabel)}"><span class="study-control-long">${esc(stopLabel)}</span><span class="study-control-short" aria-hidden="true">${esc(stopShort)}</span></button></div></div><p id="progress-phase" class="progress-phase">${progressPhase(p)}</p><progress value="${p.completed}" max="${p.total}" aria-label="${esc(lessonProgressText(p,english).barLabel)}" aria-valuetext="${esc(lessonProgressText(p,english).primary+'. '+lessonProgressText(p,english).pending)}"></progress><div class="panel question"><div id="question-context" class="eyebrow">${esc(languageLabel(x.sourceLanguage,english?'en':'de'))} → ${esc(target)}</div>${regionalQuestionNote(x,s.id)}<p id="question-attempt" class="question-attempt"${item.retry?'':' hidden'}>${item.retry?(english?'Repeat':'Wiederholung'):''}</p><h1 id="question-name" aria-describedby="question-context question-attempt${item.t==='dda'&&Object.keys(s.dda.scope).length?' question-dda-scope':''}">${nameMarkup(s,x.sourceLanguage)}</h1>${item.t==='dda'?ddaQuestionScope(s,'question-dda-scope'):''}<div id="answer-area"></div><div id="feedback"></div></div>${storageNotice()}</div>`;
  $('#pause').onclick=()=>{x.paused=true;save();learn();window.scrollTo(0,0);focusHeading();};$('#stop').onclick=endLesson;
  if(x.done){renderFeedback(s,item);return;}
  const area=$('#answer-area');
  if(x.method==='text') {
    area.innerHTML=`<form id="answer-form"><label class="sr" for="answer">${english?'Your answer:':'Deine Antwort:'} ${target}</label>${clearableField(`<input id="answer" placeholder="${item.t==='dda'?(english?'One to three letters':'Ein bis drei Buchstaben'):['code','scientific-code'].includes(item.t)?(english?'Four letters':'Vier Buchstaben'):item.t==='sci'?(english?'Enter the scientific name':'Wissenschaftlichen Namen eingeben'):english?'Enter the bird name':'Vogelnamen eingeben'}" value="${esc(x.draft||'')}" ${item.t==='dda'?'maxlength="6" autocapitalize="off"':['code','scientific-code'].includes(item.t)?'maxlength="4" autocapitalize="characters"':'maxlength="300" autocapitalize="off"'} autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-describedby="question-context question-name question-attempt${item.t==='dda'&&Object.keys(s.dda.scope).length?' question-dda-scope':''} hint-text">`,x.draft)}<div class="actions study-actions"><button id="check-answer" type="submit" class="primary"${x.draft?.trim()?'':' disabled'}>Prüfen</button><button type="button" id="hint" class="quiet" aria-describedby="hint-consequence">Hinweis</button><button type="button" id="unknown">${english?"I don’t know":"Weiß ich nicht"}</button></div><p id="hint-consequence" class="form-note">${english?'A hint does not earn a spaced confirmation; the question may return in this round.':'Mit Hinweis erhältst du keine zeitversetzte Bestätigung; die Frage kann in dieser Runde erneut kommen.'}</p><p id="hint-text" class="muted">${x.hint?'Beginnt mit „'+esc(targetName(s,item.t)[0])+'“.':''}</p></form>`;
    $('#answer').oninput=()=>{x.draft=$('#answer').value;$('#check-answer').disabled=!x.draft.trim();save();};
    $('#answer-form').onsubmit=e=>{e.preventDefault();const answer=$('#answer').value.trim();if(answer)finish(accepts(s,item.t,answer),s,item,answer);};
    $('#hint').onclick=()=>{const input=$('#answer'),alreadyFocused=document.activeElement===input;const message=english?'Starts with “'+targetName(s,item.t)[0]+'”.':'Beginnt mit „'+targetName(s,item.t)[0]+'“.';x.hint=true;$('#hint-text').textContent=message;save();input.focus({preventScroll:true});if(alreadyFocused)announce(message);studyFocusPinned=true;ensureStudyFocusVisible();};
    queueFocus($('#answer'));
  }
  if(x.method==='flash') {
    const reveal=()=>{x.revealed=true;save();area.innerHTML=`<div id="revealed-answer" tabindex="-1" role="group" aria-describedby="revealed-answer-content" aria-label="${english?'Revealed answer':'Aufgedeckte Antwort'}"><div id="revealed-answer-content">${nameAnswerMarkup(s,item.t)}${studyDetailsMarkup(s,item.t,x.sourceLanguage,true)}${x.photos?photoMarkup(s):''}${studyMoreMarkup(s,item.t,x.sourceLanguage,false)}</div></div><div class="actions study-actions"><button id="no">Nicht gewusst</button><button id="yes" class="primary">Gewusst</button></div>`;$('#no').onclick=()=>finish(false,s,item,'Nicht gewusst');$('#yes').onclick=()=>finish(true,s,item,'Gewusst');focusElement($('#revealed-answer'),{preventScroll:true});observeStudyActions();if(x.photos)observeStudyPhotoLayout();};
    if(x.revealed)reveal();else{area.innerHTML='<div class="study-actions"><button id="reveal" class="primary">Antwort aufdecken</button></div>';$('#reveal').onclick=reveal;queueFocus($('#reveal'));}
  }
  if(x.method==='mc'||x.method==='think') {
    if(!item.choices){
      const value=b=>targetName(b,item.t),correct=value(s);
      const pool=birds.filter(b=>(!x.regionIds||x.regionIds.includes(b.id))&&hasLanguagePair(b,x.sourceLanguage,item.t)&&b.id!==s.id&&!accepts(s,item.t,value(b))).map(b=>({b,r:Math.random()})).sort((a,b)=>+(b.b.group===s.group)-+(a.b.group===s.group)||a.r-b.r);
      const answers=[correct],seen=new Set([normalize(correct)]);for(const {b}of pool)if(!seen.has(normalize(value(b)))&&answers.length<4){answers.push(value(b));seen.add(normalize(value(b)));}
      item.choices=answers.map(v=>({v,r:Math.random()})).sort((a,b)=>a.r-b.r).map(x=>x.v);save();
    }
    const showChoices=async()=>{
      item.optionsVisible=true;await save();
      if(session!==x||x.done||x.queue[x.index]!==item||!area.isConnected)return;
      area.innerHTML='<div class="choices" role="group" aria-label="'+(english?'Choose an answer':'Antwort auswählen')+'" aria-describedby="question-name question-context question-attempt">'+item.choices.map((v,i)=>`<button data-choice="${i}" data-name-content lang="${esc(contentLanguage(item.t))}">${isCodeTarget(item.t)&&item.t!=='dda'?knownCodeMarkup(v):esc(v)}</button>`).join('')+'</div><div class="study-actions"><button id="unknown">'+(english?'I don’t know':'Weiß ich nicht')+'</button></div>';
      document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>finish(accepts(s,item.t,item.choices[+b.dataset.choice]),s,item,item.choices[+b.dataset.choice]));
      $('#unknown').onclick=()=>finish(false,s,item,english?'I don’t know':'Weiß ich nicht');
      focusElement(area.querySelector('[data-choice]'));observeStudyActions();
    };
    if(x.method==='mc'||item.optionsVisible)showChoices();else{
      area.innerHTML=`<p class="muted"><span class="study-hint-long">${english?'Try to remember, then reveal the choices when ready.':'Versuche dich zu erinnern. Zeige dann die Auswahl an, wenn du bereit bist.'}</span><span class="study-hint-short" aria-hidden="true">${english?'Recall first, then show choices.':'Erst erinnern, dann Auswahl anzeigen.'}</span></p><div class="study-actions"><button id="show-choices" class="primary" aria-label="${english?'Show answer options':'Antwortmöglichkeiten anzeigen'}" title="${english?'Show answer options':'Antwortmöglichkeiten anzeigen'}" aria-describedby="question-name question-context"><span class="study-control-long">${english?'Show answer options':'Antwortmöglichkeiten anzeigen'}</span><span class="study-control-short" aria-hidden="true">${english?'Show choices':'Auswahl anzeigen'}</span></button><button id="unknown">${english?'I don’t know':'Weiß ich nicht'}</button></div>`;
      $('#show-choices').onclick=showChoices;queueFocus($('#show-choices'));
    }
  }
  if($('#unknown'))$('#unknown').onclick=()=>finish(false,s,item,english?'I don’t know':'Weiß ich nicht');
  observeStudyActions();
}
async function finish(correct,s,item,answer) {
  const x=session;if(!x||!recordLessonAnswer(x,correct,answer))return;
  x.id??=crypto.randomUUID();item.uid??=x.id+':'+x.index;
  records[key(s,item.t)]=gradeRecord(records[key(s,item.t)],x.sourceLanguage,x.method,{correct,hint:x.hint,retry:item.retry,now:Date.now(),gradeId:item.uid});
  if(item.t==='dda'){records[key(s,item.t)].ddaDefinition=ddaDefinition(s.dda);reconcileDdaRecords(records,birds);}
  document.activeElement?.blur();$('#answer-area').replaceChildren();window.scrollTo(0,0);
  await save();if(session!==x||!$('#feedback')||x.paused)return;renderFeedback(s,item);if(!storageOK&&!$('#feedback .notice'))$('#feedback').insertAdjacentHTML('beforeend',storageNotice());
}
function renderFeedback(s,item) {
  const x=session,{correct,answer}=x.result,p=lessonProgress(x);
  const early=p.completed<p.total||p.repeats,stopLabel=early?(english?'End round early':'Runde vorzeitig beenden'):(english?'Finish round':'Runde abschließen'),stopShort=early?(english?'End':'Beenden'):(english?'Finish':'Fertig');
  const explainAnswer=!correct&&x.method!=='flash'&&!['Weiß ich nicht',"I don’t know"].includes(answer);
  const answerNames=explainAnswer?[...new Set(answerSpecies(birds,item.t,answer,x.sourceLanguage).map(b=>nameMarkup(b,x.sourceLanguage)))]:[];
  const answerMeaning=explainAnswer?`<p class="your-answer" id="feedback-answer-meaning"><span class="muted">${english?'Your answer would be:':'Deine Antwort wäre:'}</span> ${answerNames.length?answerNames.join(' / '):english?'No matching species found.':'Keine passende Art gefunden.'}</p>`:'';
  $('#lesson-progress').innerHTML=lessonProgressMarkup(x,true);
  $('#stop').innerHTML=`<span class="study-control-long">${esc(stopLabel)}</span><span class="study-control-short" aria-hidden="true">${esc(stopShort)}</span>`;$('#stop').setAttribute('aria-label',stopLabel);$('#stop').setAttribute('title',stopLabel);$('#progress-phase').textContent=progressPhase(p);const bar=$('progress');bar.value=p.completed;bar.setAttribute('aria-valuetext',lessonProgressText(p,english).primary+'. '+lessonProgressText(p,english).pending);
  const learningContext=`<details class="question-explanation" id="feedback-learning"><summary>${english?'Why am I seeing this bird?':'Warum sehe ich diesen Vogel?'}</summary><div class="learning-feedback"><p>${esc(questionReasonText(item,english))}</p>${regionalQuestionNote(x,s.id,true)}${item.retry?`<p class="muted">${esc(attemptText(item.retry,english))}</p>`:''}<p>${esc(evidenceText(progress(s,item.t,x),x.method,english))}</p><p class="muted review-schedule">${esc(scheduleText(progress(s,item.t,x),Date.now(),english)+(x.hint?(english?' Answered with support.':' Mit Unterstützung beantwortet.'):''))}</p><p><a href="#lernmethode">${english?'How learning works':'So funktioniert das Lernen'}</a></p></div></details>`;
  $('#feedback').innerHTML=`<div class="feedback"><div class="feedback-result"><h2 class="${correct?'good':'bad'}" tabindex="-1" aria-describedby="${x.method!=='flash'?'feedback-your-answer ':''}${explainAnswer?'feedback-answer-meaning ':''}feedback-accepted feedback-support">${correct?(x.hint?(english?'✓ Correct with a hint.':'✓ Richtig mit Hinweis.'):'✓ Richtig.'):'Noch nicht richtig.'}</h2>${x.method!=='flash'?`<p class="your-answer" id="feedback-your-answer"><span class="muted">Deine Antwort:</span> <span data-name-content lang="${esc(contentLanguage(item.t))}">${isCodeTarget(item.t)&&item.t!=='dda'?knownCodeMarkup(answer):esc(answer)}</span></p>`:''}${answerMeaning}</div>${feedbackSupport(x,item)}<div class="feedback-answer" id="feedback-accepted"><p class="answer-label">${item.t==='dda'?codeLabel('dda',english):item.t==='scientific-code'?codeLabel(item.t,english):item.t==='code'?(english?(s.codes.length>1?'Accepted eBird entry codes':'Accepted eBird entry code'):(s.codes.length>1?'Akzeptierte eBird-Kurzcodes':'Akzeptierter eBird-Kurzcode')):item.t==='sci'?(english?'Scientific name':'Wissenschaftlicher Name'):'Akzeptierte Namen'}</p> ${nameAnswerMarkup(s,item.t)}</div><div class="feedback-details">${studyDetailsMarkup(s,item.t,x.sourceLanguage,true)}</div>${x.photos?photoMarkup(s,true):''}${studyMoreMarkup(s,item.t,x.sourceLanguage,false,learningContext)}<div class="study-actions"><button id="next" class="primary">Weiter</button></div></div>`;
  if(x.photos){mountStudyPhoto(s);observeStudyPhotoLayout();}
  $('#next').onclick=()=>{if(!x.done||session!==x)return;x.index++;x.done=false;x.hint=false;x.result=null;x.draft='';x.revealed=false;if(x.index>=x.queue.length)endLesson();else{save();renderQuestion();}};
  observeStudyActions();focusHeading('#feedback h2');
}
function stats() {
  if(storageState!=='ready')return recoveryView('statistik');
  app=activateView(main,'statistik');
  ui.stats=statsContext(ui.stats,ui.learn);const context=ui.stats,statsTarget=context.nameLanguage,statsCode=codeTarget(context);saveUI();
  const statProgress=(bird,target)=>isCodeTarget(target)&&!hasLanguagePair(bird,context.sourceLanguage,target)?undefined:progress(bird,target,context);
  if(session&&!session.paused){session.paused=true;save();}
  const ps=Object.entries(records).filter(([k])=>k.endsWith(':'+statsTarget)||k.endsWith(':'+statsCode)).map(([,p])=>p),attempts=ps.reduce((a,p)=>a+p.attempts,0),correct=ps.reduce((a,p)=>a+p.correct,0),learned=birds.filter(s=>pairKnown(records[key(s,statsTarget)],context.sourceLanguage)||pairKnown(records[key(s,statsCode)],context.sourceLanguage)).length,counts=t=>birds.filter(s=>mastered(statProgress(s,t))).length;
  const dueNames=birds.filter(s=>due(statProgress(s,statsTarget))).length,dueCodes=birds.filter(s=>due(statProgress(s,statsCode))).length;
  const hard=birds.map(s=>({s,n:[statsTarget,statsCode].reduce((n,t)=>n+(records[key(s,t)]?.lapses||0),0)})).filter(x=>x.n).sort((a,b)=>b.n-a.n).slice(0,10);
  const historical=ps.filter(p=>p.legacy?.streak>=3).length;
  const first=ps.reduce((a,p)=>a+(p.lessonFirstAttempts||0),0),firstCorrect=ps.reduce((a,p)=>a+(p.lessonFirstCorrect||0),0),repeats=ps.reduce((a,p)=>a+(p.lessonRepeatAttempts||0),0);
  app.innerHTML=`${viewHeading(english?'Learning progress':'Lernstand',english?'Your practice, your progress, your next step.':'Deine Übung, dein Fortschritt, dein nächster Schritt.')}<p class="stats-context">${esc(languageLabel(context.sourceLanguage,english?'en':'de'))} → ${esc(languageLabel(statsTarget,english?'en':'de'))} · ${esc(codeLabel(statsCode,english))} · ${esc(statusLabel(context.method,english))}</p><div class="stats-settings panel"><div class="field"><label for="stats-source">${english?'Question name':'Fragesprache'}</label><select id="stats-source">${languageOptions(context.sourceLanguage)}</select></div><div class="field stats-language"><label for="stats-language">${english?'Answer name':'Antwortname'}</label><select id="stats-language">${languageOptions(statsTarget)}</select></div>${codeSystemControl(context,'stats-')}<div class="field"><label for="stats-method">${english?'Evidence method':'Methode des Nachweises'}</label><select id="stats-method">${[['think',english?'Recognition':'Wiedererkennen'],['text',english?'Recall':'Freier Abruf'],['flash',english?'Self-assessment':'Selbsteinschätzung']].map(([m,label])=>opt(m,label,family(m)===family(context.method))).join('')}</select></div></div>${storageNotice()}${statsOverview(learned,counts(statsTarget),context,statsTarget)}${historical?`<p class="notice">${english?`${historical} ${historical===1?"target was":"targets were"} historically marked as mastered. New method-specific evidence is counted separately.`:`${historical} ${historical===1?"Ziel war":"Ziele waren"} früher als beherrscht markiert. Neue methodenspezifische Nachweise werden getrennt gezählt.`}</p>`:''}<div class="stats">${[[learned,'Arten begonnen'],[counts(statsTarget),statsTarget==='sci'?(english?'Scientific names — '+statusLabel(context.method,true):'Wissenschaftliche Namen — '+statusLabel(context.method,false)):languageLabel(statsTarget,english?'en':'de')+(english?' — '+statusLabel(context.method,true):' – '+statusLabel(context.method,false))],[counts(statsCode),(codeLabel(statsCode,english)+': ')+statusLabel(context.method,english)],[dueNames+dueCodes,english?'Scheduled reviews due':'Geplante Wiederholungen fällig']].map(([n,l])=>`<div class="panel"><div class="number">${n}</div><span class="muted">${l}</span></div>`).join('')}</div><div class="local-storage-note"><p>${!storageOK?(english?'The browser cannot save your progress right now. Download a backup before closing.':'Der Browser kann deinen Lernstand gerade nicht speichern. Lade vor dem Schließen eine Sicherung herunter.'):(english?'Your progress is stored in this browser on this device. There is no automatic sync.':'Dein Lernstand liegt in diesem Browser auf diesem Gerät. Es gibt keine automatische Synchronisierung.')}</p><button type="button" id="open-backup" class="quiet">${english?'Back up or restore progress':'Lernstand sichern oder wiederherstellen'}</button></div><details class="stats-definition-details"><summary>${english?'What do these figures mean?':'Was bedeuten diese Werte?'}</summary><dl class="progress-definitions stats-definitions">${progressDefinitions(english).slice(0,2).map(([term,description])=>`<dt>${esc(term)}</dt><dd>${esc(description)}</dd>`).join('')}</dl></details><p class="muted">${english?'These figures cover the current learning direction and method across the whole catalogue. Answer totals include historical answers and all methods; species filters do not apply.':'Die Nachweise gelten für die aktuelle Lernrichtung und Methode im gesamten Artenbestand. Antwortzahlen enthalten historische Antworten und alle Methoden; Artenfilter gelten hier nicht.'}</p><section class="panel practice-panel"><h2>Jetzt weiterlernen</h2><p>${english?`${dueNames} names and ${dueCodes} codes are due for scheduled review.`:`${dueNames} Namen und ${dueCodes} Codes sind zur geplanten Wiederholung fällig.`}</p><div class="toolbar"><button id="practice-due" class="primary" ${dueNames+dueCodes?'':'disabled'}>Fällige wiederholen</button><button id="practice-new">${english?'Practise uncertain targets':'Noch unsichere Ziele üben'}</button>${session?`<button id="stats-resume" ${canResumeLesson(session)?'':'disabled'}>Pausierte Runde fortsetzen</button>`:''}</div>${!dueNames&&!dueCodes?'<p class="muted">Gerade ist keine Wiederholung fällig. Du kannst neue oder noch unsichere Ziele üben.</p>':''}</section><p>${attempts?(english?`${Math.round(correct/attempts*100)}% correct across ${attempts} answers including extra attempts.`:`${Math.round(correct/attempts*100)} % richtig bei ${attempts} Antworten einschließlich Zusatzversuchen.`):'Noch keine Antworten. Starte eine erste Lerneinheit.'}</p>${first?`<p>${english?`${Math.round(firstCorrect/first*100)}% correct on the first attempt in each round (${firstCorrect} of ${first}). Extra attempts after errors or hints: ${repeats}.`:`${Math.round(firstCorrect/first*100)} % beim ersten Versuch je Runde richtig (${firstCorrect} von ${first}). Zusatzversuche nach Fehlern oder Hinweisen: ${repeats}.`}<br><span class="muted">Getrennte Zählung seit dem 21.10.2026; ältere Antworten sind nur in der Gesamtquote enthalten.</span></p>`:''}<p><a href="#lernmethode">${english?'How learning works':'So funktioniert das Lernen'}</a></p>${progressHelp(true)}<details class="panel group-details"><summary>Fortschritt nach Artengruppe</summary><p class="muted">${english?'Secure targets in the current learning direction and method / species in group':'Sichere Ziele der aktuellen Lernrichtung und Methode / Arten der Gruppe'}</p><div class="table-scroll"><table><thead><tr><th scope="col">Gruppe</th><th scope="col">Namen</th><th scope="col">${esc(codeLabel(statsCode,english))}</th></tr></thead><tbody>${groups().map(g=>{const a=birds.filter(s=>s.group===g),coded=a.filter(s=>hasLanguagePair(s,context.sourceLanguage,statsCode));return `<tr><th scope="row">${esc(g)}</th><td>${a.filter(s=>mastered(statProgress(s,statsTarget))).length} / ${a.length}</td><td>${coded.filter(s=>mastered(statProgress(s,statsCode))).length} / ${coded.length}</td></tr>`;}).join('')}</tbody></table></div></details>${hard.length?`<section class="panel practice-panel"><h2>Häufig falsch beantwortet</h2>${hard.map(({s,n})=>`<div class="difficult-species"><span>${nameMarkup(s,'de')} <span class="muted">· ${esc(t(n+' Fehler insgesamt'))}</span></span><button data-practice="${esc(s.id)}">Art üben<span class="sr">: ${nameMarkup(s,'de')}</span></button></div>`).join('')}<button id="practice-hard">Diese ${hard.length} Arten üben</button></section>`:''}${backupPanel(english,storageOK)}`;
  $('#stats-code-system').onchange=()=>{context.codeSystem=$('#stats-code-system').value;saveUI();stats();focusElement($('#stats-code-system'));};
  $('#stats-method').onchange=()=>{context.method=$('#stats-method').value;saveUI();stats();focusElement($('#stats-method'));};
  $('#stats-language').onchange=()=>{context.nameLanguage=$('#stats-language').value;saveUI();stats();focusElement($('#stats-language'));};
  $('#stats-source').onchange=()=>{context.sourceLanguage=$('#stats-source').value;saveUI();stats();focusElement($('#stats-source'));};
  const launch=preset=>{endedRound=null;const settings=statsPracticeSettings(ui.learn,context);settings.target=preset.target||'mixed';Object.assign(ui.learn,settings);nameTarget=settings.nameLanguage;saveUI();learn({...preset,target:settings.target});if(location.hash!=='#lernen'){skipNextRoute=true;location.hash='lernen';}setActiveNav('lernen');window.scrollTo(0,0);focusHeading();};
  $('#practice-due').onclick=()=>launch({scope:'due'});$('#practice-new').onclick=()=>launch({scope:'unmastered'});
  $('#first-daily')?.addEventListener('click',()=>{Object.assign(ui.learn,statsPracticeSettings(ui.learn,context));nameTarget=ui.learn.nameLanguage;saveUI();learn();if(location.hash!=='#lernen'){skipNextRoute=true;location.hash='lernen';}setActiveNav('lernen');if(!session)$('#start-daily')?.click();});
  $('#stats-resume')?.addEventListener('click',()=>{session.paused=false;save();setActiveNav('lernen');skipNextRoute=true;location.hash='lernen';renderQuestion();});
  document.querySelectorAll('[data-practice]').forEach(b=>b.onclick=()=>launch({ids:[b.dataset.practice]}));
  $('#practice-hard')?.addEventListener('click',()=>launch({ids:hard.map(x=>x.s.id)}));
  const practice=$('.practice-panel');$('.stats-overview').after(practice);
  bindBackupActions();
}
function bindBackupActions(){
  const recovering=storageState!=='ready';
  const openBackup=()=>{const panel=$('#backup-panel');panel.open=true;panel.querySelector('summary').focus({preventScroll:true});panel.scrollIntoView({block:'start'});};
  if($('#open-backup'))$('#open-backup').onclick=openBackup;
  const downloadBackup=async()=>{
    const stamp=new Date().toISOString();
    const status=$('#export-status'),button=$('#export');button.disabled=true;
    status.textContent=english?'Preparing backup…':'Sicherung wird vorbereitet …';
    try{
      const value=recovering?{app:'BirdNames DE rescue',version:1,exported:stamp,state:storageRecovery.raw}:{app:'BirdNames DE',version:3,taxonomy:meta.taxonomy,exported:stamp,records,daily,savedSpecies};
      const output=recovering?{blob:new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),filename:backupFilename(stamp).replace('lernstand','rettungsdatei')}:await encodeBackupFile(value,backupFilename(stamp));
      const url=URL.createObjectURL(output.blob),link=document.createElement('a');
      link.href=url;link.download=output.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      status.textContent=(english?'Download started. Keep the backup somewhere you can find it; your browser controls where it is saved.':'Download gestartet. Bewahre die Sicherung gut auffindbar auf; den Speicherort bestimmt dein Browser.')+(output.compressed?(english?' Large backup saved as compressed JSON (.json.gz); you can select it directly when restoring.':' Große Sicherung als komprimiertes JSON (.json.gz) gespeichert; du kannst sie beim Wiederherstellen direkt auswählen.'):'');
      return true;
    }catch(error){
      status.textContent=english?'The backup could not be downloaded. Your progress is unchanged.':'Die Sicherung konnte nicht heruntergeladen werden. Dein Lernstand bleibt unverändert.';
      if(error?.message==='Die Sicherung ist zu groß (entpackt maximal 128 MiB).')status.textContent+=' '+t(error.message);
      return false;
    }finally{button.disabled=recovering&&!storageRecovery?.raw;}
  };
  $('#export').onclick=downloadBackup;
  const input=$('#import');let request=0;
  input.onchange=async()=>{
    const token=++request,file=input.files[0],preview=$('#import-preview'),status=$('#import-status');
    preview.replaceChildren();preview.hidden=true;status.textContent='';if(!file)return;
    try{
      const value=await decodeBackupFile(file);
      if(token!==request||!input.isConnected)return;
      const candidate=inspectBackup(value,new Set(birds.map(s=>s.id)));
      const preservedSaved=candidate.savedSpecies===null&&recovering?validateSavedSpecies(storageRecovery?.raw?.['saved-species-v1']===undefined?[]:storageRecovery.raw['saved-species-v1'],new Set(birds.map(s=>s.id))).ids:savedSpecies;
      preview.innerHTML=backupPreview({currentSavedSpecies:savedSpecies,candidate,current:records,filename:file.name,hasSession:recovering||!!session||!!pendingLessons.length,english,recovery:recovering,readable:!!storageRecovery?.raw});preview.hidden=false;
      status.textContent=english?'Backup checked. Your current progress has not been changed.':'Sicherung geprüft. Dein bisheriger Lernstand wurde noch nicht geändert.';
      $('#import-preview-title').focus({preventScroll:true});preview.scrollIntoView({block:'start'});
      $('#export-before-import').onclick=async()=>{if(await downloadBackup())status.textContent=recovering?(english?'Rescue file download requested. The selected backup has not been imported.':'Download der Rettungsdatei angefordert. Die ausgewählte Sicherung wurde noch nicht importiert.'):(english?'Download of your current progress started. The selected backup has not been imported.':'Download deines bisherigen Lernstands gestartet. Die ausgewählte Sicherung wurde noch nicht importiert.');};
      $('#cancel-import').onclick=()=>{request++;input.value='';preview.replaceChildren();preview.hidden=true;status.textContent=english?'Restore cancelled. Your progress is unchanged.':'Wiederherstellen abgebrochen. Dein Lernstand bleibt unverändert.';input.focus();};
      $('#confirm-import').onclick=async()=>{
        input.disabled=true;preview.querySelectorAll('button').forEach(button=>button.disabled=true);
        const nextSaved=candidate.savedSpecies===null?preservedSaved:candidate.savedSpecies;
        endedRound=null;reconcileDdaRecords(candidate.records,birds);const ok=await persistLearningState(db,{records:candidate.records,session:null,pending:[],daily:candidate.daily,savedSpecies:nextSaved});
        storageOK=ok;
        if(!ok){
          input.disabled=false;preview.querySelectorAll('button').forEach(button=>button.disabled=false);
          $('#export-before-import').disabled=recovering&&!storageRecovery?.raw;
          const warning=recovering?(english?'The original stored data have been kept. Learning remains paused. Keep the rescue file and try restoring again.':'Die gespeicherten Originaldaten bleiben erhalten. Lernen bleibt gesperrt. Bewahre die Rettungsdatei auf und versuche die Wiederherstellung erneut.'):(english?'The browser cannot save changes right now. Keep a backup of your current progress.':'Der Browser kann Änderungen gerade nicht speichern. Bewahre eine Sicherung deines bisherigen Lernstands auf.');
          $('.local-storage-note p').textContent=warning;$('#backup-storage-description').textContent=warning;
          status.tabIndex=-1;status.focus();
          status.textContent=english?'Restore failed: the browser could not save the backup. Your previous progress and paused sessions have been kept. Keep the backup and try again.':'Wiederherstellen fehlgeschlagen: Der Browser konnte die Sicherung nicht speichern. Dein bisheriger Lernstand und pausierte Runden bleiben erhalten. Behalte die Datei und versuche es erneut.';return;
        }
        storageState='ready';storageRecovery=null;savedSpecies=nextSaved;records=candidate.records;daily=candidate.daily;session=null;pendingLessons=[];setActiveNav('statistik');if(location.hash!=='#statistik'){skipNextRoute=true;location.hash='statistik';}stats();openBackup();
        $('#import-status').textContent=english?`Restored: ${backupSummary(records,true)}. Previous progress was replaced and paused rounds were ended. Saved species: ${savedSpecies.length}.`:`Wiederhergestellt: ${backupSummary(records)}. Der bisherige Lernstand wurde ersetzt und pausierte Runden wurden beendet. Merkliste: ${savedSpecies.length} Arten.`;
        $('#import-status').tabIndex=-1;$('#import-status').focus();
      };
    }catch(error){if(token!==request||!input.isConnected)return;status.textContent=importErrorMessage(error)+(english?' Your existing progress is unchanged.':' Dein bisheriger Lernstand bleibt unverändert.');input.value='';}
  };
  if($('#reset'))$('#reset').onclick=async()=>{if(confirm(t('Alle Lernwerte und die laufende Runde in diesem Browser löschen?'))){endedRound=null;const ok=await save({records:{},session:null,pending:[],daily:null,savedSpecies});if(ok){records={};daily=null;session=null;pendingLessons=[];}stats();focusHeading();}};
}
function learningMethod(){app=activateView(main,'lernmethode');app.innerHTML=renderLearningMethod(english);}
function info(){app=activateView(main,'info');app.innerHTML=renderInformation({english,birds,meta,ddaMeta,germanNamesMeta,photos,regions:regionalData,seasonal:seasonalData});}

// Clicking the active Learn tab must also leave an in-page completion summary.
document.querySelector('nav a[href="#lernen"]').addEventListener('click',event=>{
 if(!hasRouted||location.hash!=='#lernen'||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();showLearningSetup();
});
function setActiveNav(page){document.querySelectorAll('nav a').forEach(a=>{const active=a.hash==='#'+page;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}
function route(){
  endedRound=null;
 if(skipNextRoute){skipNextRoute=false;return;}
 announce.clear();const initial=!hasRouted;hasRouted=true;
 $('#photo-dialog')?.close();rememberLookup();const [page='nachschlagen',anchor]=location.hash.slice(1).split('/');setActiveNav(page);
 if(page!=='lernen'&&session&&!session.paused){session.paused=true;save();}
  if(page==='lernen'&&anchor==='merkliste'){savedList();return;}
  savedSetup=null;studyMode(false);({nachschlagen:lookup,lernen:learn,statistik:stats,info,lernmethode:learningMethod}[page||'nachschlagen']||lookup)();
 if(page!=='nachschlagen')window.scrollTo(0,0);
 if((page==='info'&&anchor?.match(/^info-[a-z]+$/))||(page==='lernmethode'&&anchor?.match(/^method-(?:[a-z]+|source-[1-7])$/))){const target=document.getElementById(anchor);if(target&&app.contains(target)){focusElement(target);target.scrollIntoView({block:'start'});return;}}
 if(!initial&&(page!=='lernen'||!session||session.paused)){if(page==='nachschlagen')queueFocus($('#search'),{preventScroll:false});else focusHeading();}
}
try{let data=await(await fetch('species.json?v=20261123-countries1')).json();birds=data.species.sort((a,b)=>(a.de||a.sci).localeCompare(b.de||b.sci,'de'));meta=data.meta;
try{const names=await(await fetch('german-names.json')).json();germanNamesMeta=names.meta;for(const s of birds)s.germanNames=names.species[s.id]?.names||[];}catch(err){console.warn('Deutsche Alternativnamen nicht geladen',err)}
try{const response=await fetch('dda-codes.json',{cache:'no-cache'});if(!response.ok)throw Error('DDA unavailable');const dda=validateDdaData(await response.json(),new Set(birds.map(s=>s.id)));ddaMeta=dda.meta;for(const bird of birds)bird.dda=dda.species[bird.id];}catch{console.warn('DDA abbreviations unavailable');}
availableNameLanguages=await loadNameData(birds);
try{const response=await fetch('scientific-names.json?v=20261123-countries1');if(response.ok)nameOrigins=validateScientificNames(await response.json(),birds);}catch{console.warn('Scientific-name explanations unavailable');}
ui.learn.nameLanguage=isNameLanguage(ui.learn.nameLanguage)?ui.learn.nameLanguage:isNameLanguage(ui.learn.target)?ui.learn.target:defaultNameTarget;
nameTarget=ui.learn.nameLanguage;
ui.learn.codeSystem=ui.learn.codeSystem==='dda'?'dda':'ebird';
ui.learn.sourceLanguage=isNameLanguage(ui.learn.sourceLanguage)?ui.learn.sourceLanguage:english?'en':'de';
if(!['code','scientific-code','mixed'].includes(ui.learn.target))ui.learn.target=nameTarget;
ui.lookup=lookupSettings(ui.lookup,ui.learn.region,english);
const allGroups=groups(),ids=new Set(birds.map(s=>s.id));
ui.lookup.query=typeof ui.lookup.query==='string'?ui.lookup.query:'';ui.lookup.group=allGroups.includes(ui.lookup.group)?ui.lookup.group:'';delete ui.lookup.level;ui.lookup.region=typeof ui.lookup.region==='string'&&/^[A-Z]{2}(?:-[A-Z0-9]{1,4}){0,2}$/.test(ui.lookup.region)?ui.lookup.region:'';ui.lookup.regionMode=['all','recent'].includes(ui.lookup.regionMode)?ui.lookup.regionMode:'all';ui.lookup.scroll=Number.isFinite(ui.lookup.scroll)?Math.max(0,ui.lookup.scroll):0;
ui.learn.groups=Array.isArray(ui.learn.groups)?ui.learn.groups.filter(g=>allGroups.includes(g)):allGroups;
ui.learn.ids=Array.isArray(ui.learn.ids)?ui.learn.ids.filter(id=>ids.has(id)):[];
ui.learn.region=typeof ui.learn.region==='string'&&/^[A-Z]{2}(?:-[A-Z0-9]{1,4}){0,2}$/.test(ui.learn.region)?ui.learn.region:defaults.learn.region;
ui.learn.hybridVersion=1;ui.learn.regionMode=['all','recent','seasonal'].includes(ui.learn.regionMode)?ui.learn.regionMode:'seasonal';ui.learn.frequencyGroups=frequencyGroups(ui.learn.frequencyGroups);delete ui.learn.includeCurrent;
delete ui.learn.levels;
for(const [field,options]of Object.entries({target:[nameTarget,'code','scientific-code','mixed'],method:['text','flash','mc','think'],scope:['all','unmastered','due','wrong'],count:['10','15','25','all']}))if(!options.includes(ui.learn[field]))ui.learn[field]=defaults.learn[field];
try{const response=await fetch('regions.json?format=hierarchy',{cache:'no-cache'});if(response.ok)regionalData=validateRegions(await response.json(),ids,meta.catalog?.fingerprint);}catch{console.warn('Regional lists unavailable');}
try{seasonalData=await loadSeasonal(()=>fetch('seasonal-species.json?v=20261209-scicode1'),ids,meta.catalog?.fingerprint);}catch{seasonalData=null;console.warn('Seasonal data unavailable');}
try{const data=await(await fetch('current-notable.json',{cache:'no-cache'})).json();if(data?.version===1&&Array.isArray(data.regions)&&(!meta.catalog||data.catalogFingerprint===meta.catalog.fingerprint))currentNotable=data;}catch{console.warn('Current reports unavailable');}
try{photos=(await(await fetch('photos.json?v=20261123-countries1')).json()).photos}catch(err){console.warn('Artenbilder nicht geladen',err)}saveUI();await initDB();if(storageState==='ready'){reconcileDdaRecords(records,birds);await save();}window.addEventListener('hashchange',route);route();}catch(err){app.innerHTML='<h1>Daten konnten nicht geladen werden.</h1><p>Bitte Seite erneut laden.</p>';console.error(err)}
