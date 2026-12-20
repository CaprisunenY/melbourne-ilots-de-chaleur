'use strict';
// A single set of map controls for the report. The full layer selector remains available.
window.Trail=(()=>{
 const $=element,S=City.settings, panel=document.querySelector('aside');
 const views={
  0:[['lst','Surface'],['ndvi','NDVI'],['local','Rural gap']],
  7:[['validite','Pixels'],['couverture_sa2','Areas'],['qa_jan','Jan QA'],['qa_fev','Feb QA']],
  1:[['ranks','Hot ranks'],['coverage','Coverage'],['rural','Rural gap']],
  2:[['contrast','Park vs ring'],['vegetation','NDVI'],['park-lst','Surface']],
  11:[['season','Four summers'],['lst','Two days'],['support','Coverage']],
  3:[['lst','Surface'],['ndvi','NDVI'],['ndmi','NDMI']],
  8:[['vv','VV'],['vh','VH'],['ratio','VV / VH'],['lst','Surface']],
  6:[['repeat','One threshold'],['localrank','By district']]
 };
 const prompts={
  0:'Zoom to the inner west',7:'Inspect West Footscray',1:'Find a cell hot on both days',2:'Check vegetation in the gardens',
  11:'Compare the two districts',3:'Compare A with B',8:'Check the other radar return',4:'Follow the turn onto Swanston',
  9:'Fly to the stadium',5:'Test shade on Swanston',10:'Locate the exception in 3D',6:'Change the threshold'
 };
 function active(n){
  if(Lens.active)return Lens.layer;
  if(n===1)return state.compare==='local'?'rural':layer.value==='validite'?'coverage':layer.value==='points_chauds_sensibilite'?'ranks':'';
  if(n===2)return state.compare==='ndvi'?'vegetation':state.compare==='lst'?'park-lst':'contrast';
  return state.compare||layer.value
 }
 function sync(){
  const n=Journey.page,bar=$('flatBar'),list=views[n]||[],current=active(n);
  if(bar.dataset.group!==String(n)){
   bar.dataset.group=n;
   $('tryView').textContent=prompts[n];
   bar.replaceChildren();
   if(list.length){
    const row=document.createElement('div');row.className='tabs';
    for(const [key,text] of list){
     const b=document.createElement('button');b.textContent=text;b.dataset.surface=key;
     b.onclick=()=>view(n,key);row.append(b)
    }
    bar.append(row)
   }
  }
  for(const b of bar.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.surface===current));
  const urban=[4,5,9,10].includes(n);
  $('mini').classList.toggle('plan',!urban);
  $('mini').querySelector('b').textContent=urban?'Yarra · CBD':'Melbourne';
  $('mini').setAttribute('aria-label',urban?'Reset city camera. Dot marks the current centre.':'Reset map extent. Dot marks the current centre in Greater Melbourne.');
  if(!urban)locate();else $('locatorDot').style.visibility='';
  if(n===3||n===8)$('tryView').textContent=Lens.id===1931?'Fly to B · Botanic Gardens':'Fly to A · Maribyrnong';
  if(n===6)$('tryView').textContent=Lens.layer==='localrank'?'Restore one shared threshold':'Test a local threshold';
 }
 function locate(){
  if(!state.scale||document.body.classList.contains('modelOn'))return;
  const [a,b,c,d]=data.extent,l=$('locatorDot');
  const x=(state.x-a)/(c-a),y=(d-state.y)/(d-b);
  l.style.visibility=(x<0||x>1||y<0||y>1)?'hidden':'';
  l.style.left=100*x+'%';l.style.top=100*y+'%';l.style.transform='translate(-50%,-50%)'
 }
 function view(n,key){
  $('tryResult').textContent='';
  if(Lens.active){
   $('measurement').value=key;$('measurement').dispatchEvent(new Event('change',{bubbles:true}))
  }else if(n===0){
   Journey.switchSurface(key);
  }else if(n===1)document.querySelector('[data-base="'+key+'"]')?.click();
  else if(n===2)$(key).click();
  else if(n===7)document.querySelector('[data-cover="'+key+'"]').click();
  panel.scrollTop=0;sync()
 }
 function west(){
  Study.before();
  $('view').value='west';fit();state.custom=true;
  Study.fly(0,false)
 }
 const lookup=()=>synthesis.sectors.findIndex(f=>f[1].nom==='West Footscray - Tottenham');
 function experiment(){
  const n=Journey.page;
  let result='';
  switch(n){
   case 0:
    if(state.compare!=='lst')Journey.go(0);
    west();updateSwipe(50);
    result='Slide across the same neighbourhoods on both dates. February is cooler overall. Do the warm patches stay in the same places?';break;
   case 7:{
    view(7,'couverture_sa2');const j=lookup();if(j<0)break;
    Study.before();chooseArea(j,false,true);Study.fly(7,false);
    result='This small area has '+fmt(synthesis.sectors[j][1].commun_pct,2)+'% shared coverage. Melbourne–West as a whole has 16.62%. The local comparison has better support.';break}
   case 1:{
    if(layer.value!=='points_chauds_sensibilite')Journey.go(1);
    const [u,v]=project(144.85,-37.80);
    let pick,dist=Infinity;
    for(const row of featureLayers.points_chauds_sensibilite){
     if(+row[1].robustesse!==1)continue;
     const [a,b]=midpoint(row[0]),r=Math.hypot(u-a,v-b);
     if(r<dist){dist=r;pick=row}
    }
    if(!pick)break;
    const t=pick[1];Study.before();
    [state.x,state.y]=midpoint(pick[0]);state.selection=[state.x,state.y];state.polygon=pick[0];state.custom=true;
    state.scale=Math.min(state.w,state.h)/6200;draw();Study.fly(n,false);
    result='Cell '+t.id+' reached '+fmt(t.jan,1)+'°C in January and '+fmt(t.fev,1)+'°C in February. Both readings clear the top 5% threshold for their day.';break}
   case 2:
    if(currentPark!==royal)Journey.go(2);view(2,'vegetation');
    result='In January, mean NDVI was 0.724 inside the gardens and 0.461 in the outer ring. The greener interior was 3.06°C cooler at the surface.';break;
   case 11:
    view(11,'season');Study.before();Lens.fit(Lens.area==='west'?'central':'west');Study.fly(n,false);
    result=Lens.area==='west'?'West · median percentile 69.15. Compare the next district against the same scale.':'Centre · median percentile 30.39. Both medians use hectares observed at least four times.';break;
   case 3:case 8:{
    const i=Lens.id===1931?11363:1931;
    const k=n===3?'lst':'vv';view(n,k);Study.before();Lens.focus(i);Study.fly(n,false);
    const r=Lens.cells.get(i),u=k==='lst'?'°C':' dB';
    result=(i===1931?'A · Maribyrnong':'B · Botanic Gardens')+' measured '+r[k][0].toFixed(2)+u+' in January and '+r[k][1].toFixed(2)+u+' in February. '+(n===3?'The two sites differ by 16.48°C in January.':'The cooler site returned more radar energy on both dates.');break}
   case 4:
    document.querySelector('[data-street="87"]').click();
    result='Only 5.9% of this segment reached the hottest local tenth, compared with 54.8% on Flinders. Use 3D tilt to see the streets in context.';break;
   case 9:{
    const towers=Math.abs(S.x-1900)<10&&S.span<980;
    document.querySelector('[data-mode="lidar"]').click();
    document.querySelector(towers?'[data-scan="core"]':'[data-scan="ground"]').click();
    $('tryView').textContent=towers?'Fly to the stadium':'Fly to the towers';
    result=towers?'Compare the tall blocks with the stadium. Keep the same view and switch to Buildings. A high footprint fraction alone cannot distinguish towers from low roofs.':'Read the ring of stands around the lower playing field. Each column summarises a 25 m square. Compare its height with the tree and building fractions.';break}
   case 5:{
    const without=S.site===87&&S.mode==='form'&&S.month===0&&!S.trees;
    document.querySelector('[data-mode="form"]').click();
    document.querySelector('[data-month="0"]').click();
    if(S.trees!==without)$('crowns').click();
    document.querySelector('[data-street="87"]').click();
    $('tryView').textContent=without?'Remove trees on Swanston':'Restore trees on Swanston';
    result=without?'Trees restored. Simulated shade rises to 88% on the same ground with the same sun.':'Buildings alone shade 32% of this segment. Restore the crowns to test their contribution at 11:03 on 4 January.';break}
   case 10:
    if(!S.raised)$('relief').click();Study.stop();
    document.querySelector('[data-jumpstreet="22"]').click();
    result='Southbank combines 49.4% mapped canopy with 45.2% of pixels in the hottest tenth. The later city geometry cannot establish the cause of the 2012 pattern.';break;
   case 6:
    view(6,Lens.layer==='localrank'?'repeat':'localrank');
    result=Lens.layer==='localrank'?'West 8.4% · Centre 9.2%. Each district now supplies its own hottest tenth.':'West 15.7% · Centre 1.9%. With the same cut-off, recurrent heat is concentrated in the west.';break
  }
  $('tryResult').textContent=result;sync();panel.scrollTop=0
 }
 $('openKey').onclick=()=>{
   const urban=document.body.classList.contains('modelOn');
   $('keyName').textContent=urban?({archive:'Thermal ranks',form:'Simulated shade',heat:'Thermal ranks',moisture:'Moisture index · NDMI'}[S.mode]||'LiDAR · 25 m'):$('subtitle').textContent;
   $('keyCopy').innerHTML=$(urban?'customLegend':'legend').innerHTML;
   $('keySource').textContent=urban?$('chapterTitle').textContent:[...document.querySelectorAll('.dates span')].filter(s=>!s.hidden).map(s=>s.textContent).join('   /   ');
   $('mapKey').showModal()
 };
 document.addEventListener('click',e=>{
   if(e.isTrusted&&!e.target.closest('#tryView,#openKey,#mapKey,#reason,#info,#contents,#share,dialog')&&$('tryResult').textContent){
     $('tryResult').textContent='';$('tryView').textContent=prompts[Journey.page]
   }
 },true);
 $('tryView').onclick=experiment;
 $('mini').onclick=()=>document.body.classList.contains('modelOn')?document.querySelector('[data-tool="reset"]').click():$('home').click();
 for(const ev of ['click','change','keydown'])document.addEventListener(ev,()=>queueMicrotask(sync));
 window.addEventListener('hashchange',()=>queueMicrotask(sync));
 sync();
 return {sync,locate}
})();
