'use strict';
// Chapter and camera fields adapted from Mapbox Storytelling (BSD-3-Clause).
// No external map services. Every scene uses a local rendering of the study data.
window.Journey=(()=>{
const $=element,S=City.settings,map=$('model'),aside=document.querySelector('aside');
const config={title:'Melbourne in Heat',chapters:[
 {id:'surface',name:'Heat',title:'Where does heat return?',description:'Move the divider across Greater Melbourne. Landsat 9 measured the surface around 11 am. Air temperature can be very different.',location:{center:[144.96,-37.81],zoom:9},onChapterEnter:'metro',next:'Find recurring hotspots'},
 {id:'ranks',name:'Hotspots',title:'Look west. Check the gaps.',description:'A hotspot has to reach the warmest 10% of urban cells on each day. The cutoffs change with the weather. The western gaps are missing observations.',onChapterEnter:'hotspots',next:'Visit a cooler park'},
 {id:'park',name:'Parks',title:'How far does a cool patch reach?',description:'Start inside the Royal Botanic Gardens. Compare the surface with the ring 100–300 m beyond the garden boundary.',location:{center:[144.98,-37.83]},onChapterEnter:'garden',next:'Compare two neighbourhoods'},
 {id:'sensors',name:'Satellites',title:'Can radar spot the heat?',description:'Compare two 100 m squares. The cooler site is greener, yet returns a stronger VV radar signal. See how the three sensors differ.',onChapterEnter:'pilot',next:'Zoom to the street'},
 {id:'streets',name:'Streets',title:'One turn, two streets.',description:'At Flinders Street Station, turn north onto Swanston Street. How much of each street falls in the hottest tenth of this 2012 thermal image?',location:{center:[144.967,-37.817],pitch:0},onChapterEnter:'archive',next:'See the streets in 3D'},
 {id:'city',name:'3D city',title:'What casts the shade?',description:'Switch off Trees. How much shade do buildings alone provide on each street at 11:03 am?',location:{center:[144.971,-37.818],pitch:52,bearing:13},onChapterEnter:'model',next:'Test the explanation'},
 {id:'verdict',name:'Findings',title:'Heat recurs. Can we explain it?',description:'The west had more recurring hotspots. Greenness helped predict surface heat. At street scale shade is plausible, but even leafy Southbank had 45% of its pixels in the hottest tenth in 2012.',onChapterEnter:'summer',next:'Start again'}
]};
const chapters=config.chapters;
let page=0,changing=false,timer,custom=false,showCity=false,frame=0,assetToken=0;
const nums=n=>String(n).padStart(2,'0');
const button=(txt,attr='')=>'<'+'button '+attr+'>'+txt+'</button>';
const tabs=(a,key)=>'<div class="tabs">'+a.map(([v,t])=>button(t,'data-'+key+'="'+v+'"')).join('')+'</div>';
function toast(t){
 const b=$('readout');b.textContent=t;b.hidden=false;clearTimeout(timer);timer=setTimeout(()=>b.hidden=true,3200)
}
function note(t){$('takeaway').textContent=t}
const quick=(num,caption,accent='')=>`<div class="stat ${accent}"><strong>${num}</strong><span>${caption}</span></div>`;
const story=(title,copy)=>`<div class="call"><b>${title}</b><p>${copy}</p></div>`;
function rail(n){
 page=n;const q=chapters[n];document.body.dataset.chapter=q.id;
 $('question').textContent=q.title;$('premise').textContent=q.description;
 $('counter').textContent='FIELD NOTE   '+nums(n+1)+'   /   07';
 $('proof').innerHTML='';$('takeaway').textContent='';$('extra').replaceChildren();$('customLegend').replaceChildren();
 $('inspector').hidden=true;$('readout').hidden=true;
 $('prev').disabled=n===0;$('next').innerHTML='<span>'+q.next+'</span><b>→</b>';
 for(const b of $('chapters').children)b.setAttribute('aria-current',+b.dataset.go===page?'step':'false');
 $('chapterTitle').textContent=nums(page+1)+' / 07  ·  '+q.name;
 $('contents').textContent=nums(page+1)+' / 07  ▾';
 aside.scrollTop=0;document.title=q.name+' · Melbourne in Heat'
}
function reset(){
 ++assetToken;cancelAnimationFrame(frame);frame=0;Lens.off();custom=false;showCity=false;
 for(const c of ['modelOn','lensOn','atBase'])document.body.classList.remove(c);
 for(const id of ['model','cityBar','lensTools','loading','readout'])$(id).hidden=true;
 $('canvas').hidden=false;$('map-message').hidden=true;$('handle').hidden=false;
 $('key').hidden=false;$('intro').hidden=false;
 state.selection=null;state.polygon=null;hit=null;currentPark=null;currentSector=null;
 $('opacity').value=100;$('places').checked=true;$('view').value='metro';state.custom=false;
 for(const id of ['scenes','transects','parks','satellite'])$(id).checked=false;
 state.swipe=50;resize();
}
function go(n,params=null){
 if(!chapters[n])return;
 const prev=page;
 changing=true;reset();rail(n);
 const proof=$('proof'),extra=$('extra');
 switch(chapters[n].onChapterEnter){
 case 'metro':
  if(document.readyState==='complete'||!state.scale||!activePair()||state.compare!=='lst'||prev!==0||location.hash||state.selection||state.custom){change('lst','lst_jan');fit()}else {updateSwipe(50);draw()}
  proof.innerHTML=`<div class="stats">${quick('41.99°','4 January','warm')}${quick('30.64°','21 February','cool')}</div><p class="fine">Median surface temperature in °C on land seen twice.</p>`;
  extra.innerHTML=`<button class="teaser" data-go="5"><span>Street scale <b>Explore the city in 3D →</b></span></button>`;
  break;
 case 'hotspots':
  change('','points_chauds_sensibilite');fit();
  proof.innerHTML=`<div class="stats">${quick('646','of 10,113 cells','warm')}${quick('59.54%','of land seen twice')}</div>`;
  extra.innerHTML=tabs([['ranks','Hot ranks'],['coverage','Coverage'],['rural','Rural gap']],'base');
  note('At P95, 295 cells remain. In the west only 16.62% of land in Melbourne–West SA4 has paired observations. Test the coverage before interpreting the map.');
  break;
 case 'garden':
  change('','parcs_contrastes');chooseArea(royal,true,true);
  proof.innerHTML=`<div class="stats">${quick('−3.06°','4 Jan · garden gap','cool')}${quick('−3.22°','21 Feb · garden gap','cool')}</div>`;
  note('The median gap among 509 parks was −1.37 and −1.39 °C. These differences also reflect the streets and buildings around each park.');break;
 case 'pilot':case 'summer':
  custom=true;document.body.classList.add('lensOn');$('satellite').checked=true;
  if(n===3)proof.innerHTML=`<div class="sites"><button data-cell="1931"><i>A</i><span>Maribyrnong<small>50.83°C · 37.37°C</small></span><b>8/8</b></button><button data-cell="11363"><i>B</i><span>Botanic Gardens<small>34.35°C · 22.93°C</small></span><b>0/8</b></button></div><p class="fine">Jan / Feb 2025 · hot dates out of eight. These are selected extremes.</p>`;
  else proof.innerHTML=`<div class="stats">${quick('15.7%','West · 550 of 3,507','warm')}${quick('1.9%','Centre · 71 of 3,724','cool')}</div><p class="fine">In the top tenth on at least half the observed dates. Six or more dates required.</p>`;
  extra.innerHTML=`<label class="sr" for="measurement">Satellite measurement</label><select id="measurement">${['lst','repeat','ndvi','ndmi','vv','vh','ratio','change','support','hot','city'].map(k=>'<option value="'+k+'">'+({lst:'Landsat 9',repeat:'Landsat 9',ndvi:'Sentinel-2',ndmi:'Sentinel-2',vv:'Sentinel-1',vh:'Sentinel-1',ratio:'Sentinel-1',change:'Sentinel-1',city:'Municipal inventory'}[k]||'Landsat 9')+' · '+Lens.metrics[k][5]+'</option>').join('')}</select>`+tabs([['both','Both areas'],['west','West'],['central','Centre']],'area');
  $('measurement').onchange=e=>Lens.select(e.target.value,'preserve',Lens.id);
  const k=params?.get('layer')||(n===6?'repeat':'lst'),area=params?.get('area')||'both';
  Lens.select(k,area,+(params?.get('cell')||-1));$('measurement').value=Lens.layer;
  if(n===6)proof.innerHTML+=story('The test on 5,884 squares','Random forest error fell 0.30°C in January and 0.33°C in February with optical indices. Adding radar raised it 0.01°C in January and lowered it 0.11°C in February. The street examples show an association, not a causal effect.');
  break;
 case 'archive':case 'model':
  showCity=custom=true;document.body.classList.add('modelOn');
  const fromPair=(prev===4||prev===5),is3=n===5,prior={...S};
  Object.assign(S,{x:458,y:793,span:750,bearing:0,pitch:0,site:11,spot:null,month:0,trees:true,labels:true,mode:'archive'});
  if(is3)Object.assign(S,{x:800,y:812,span:1280,pitch:53,bearing:13,mode:'form',site:11});
  if(fromPair&&!params&&prev!==n){
   Object.assign(S,{x:prior.x,y:prior.y,site:prior.site,span:Math.min(1900,Math.max(is3?810:380,prior.span)),bearing:is3?12:0});
  }
  if(params){
   function num(k,d,a,b){const x=Number(params.get(k));return params.has(k)&&Number.isFinite(x)?Math.max(a,Math.min(x,b)):d}
   S.x=num('x',S.x,0,2400);S.y=num('y',S.y,0,1600);S.span=num('span',S.span,95,3200);S.bearing=num('bearing',S.bearing,-360,360);S.pitch=num('pitch',S.pitch,0,68);
   S.month=+!!(+params.get('month'));S.trees=params.get('trees')!=='0';S.labels=params.get('labels')!=='0';
   S.spot=params.has('spot')?Math.floor(num('spot',0,0,3839999)):null;
   if(is3&&['form','heat','moisture'].includes(params.get('mode')))S.mode=params.get('mode');
   if(params.has('site'))S.site=City.roads[+params.get('site')]?+params.get('site'):0
  }
  extra.innerHTML=`<div class="sites streetpair"><button data-street="11"><i>A</i><span>Flinders Street<small>0% canopy</small></span><b>54.8%</b></button><button data-street="87"><i>B</i><span>Swanston Street<small>39% canopy</small></span><b>5.9%</b></button></div><p class="fine">Share in the hottest local decile · 24 Feb 2012</p><select aria-label="Visit another street" id="streetSite"><option value="">More street comparisons…</option>${[11,87,46,82,120,76,22].map((id,i)=>'<option value="'+id+'">'+['A · Flinders Street','B · Swanston Street','C · Batman Avenue','D · Lansdowne Street','E · Princes Bridge','F · Swanston by Bourke','Exception · Southbank Promenade'][i]+'</option>').join('')}</select>`;
  $('streetSite').onchange=e=>{if(e.target.value)target(+e.target.value)};
  if(!is3)note('Across 181 street corridors, canopy cover and median thermal signal had a rank correlation of −0.40. Southbank Promenade shows why canopy alone cannot predict a street’s rank. The archive has no confirmed temperature unit.');
  else note('Historical reconstruction on level ground. Building footprints date from 2018–23 and tree dimensions from 2019. The 2017 laser survey provides a separate check. Shade is simulated. Hiding crowns leaves the thermal observations unchanged.');
  cityTools(is3);openCity();break;
 }
 if(custom){
  for(const key of ['dates','gardens','coverage','settings'])press($(key),false);
  $('percent').value='100%';
  $('scene-key').hidden=true;
  $('compare').value='';layer.selectedIndex=-1;
 }
 if(params&&custom&&!showCity){
  $('satellite').checked=params.get('sat')!=='0';$('places').checked=params.get('places')!=='0';
  if(params.has('opacity'))$('opacity').value=params.get('opacity');
  $('percent').value=$('opacity').value+'%';
  const px=+params.get('cx'),py=+params.get('cy'),z=+params.get('zoom');
  if(Math.abs(px-16140000)<100000&&Math.abs(py+4550000)<100000&&z>0){
   state.x=px;state.y=py;state.scale=Math.max(state.floor,Math.min(z,1.7))
  }
  if(params.has('swipe')&&Number.isFinite(+params.get('swipe')))updateSwipe(+params.get('swipe'));
  draw()
 }
 changing=false;aside.scrollTop=0;
 if(!params)saveAddress();
}
function cityTools(is3){
 $('cityBar').hidden=false;$('lensTools').hidden=false;
 $('cityBar').innerHTML=is3?tabs([['form','Shade'],['heat','Heat · 2012'],['moisture','NDMI']],'mode'):'<span class="stamp">24 Feb 2012 · 0.75 m grid</span>';
 $('lensTools').innerHTML=button('+','data-tool="in" aria-label="Zoom in"')+button('−','data-tool="out" aria-label="Zoom out"')+(is3?button('↶','data-tool="left" aria-label="Rotate left"')+button('↷','data-tool="right" aria-label="Rotate right"'):'')+button('⌂','data-tool="reset" aria-label="Reset camera"');
 if(is3){
  $('extra').insertAdjacentHTML('beforeend',`<div id="sunset">${tabs([['0','4 Jan'],['1','21 Feb']],'month')}<label><input id="crowns" type="checkbox" ${S.trees?'checked':''}> Trees</label></div><div class="angle"><label for="tilt">Tilt</label><input type="range" min="0" max="68" value="${S.pitch}" id="tilt"><output id="tiltVal"></output></div>`);
  $('tilt').oninput=e=>{S.pitch=+e.target.value;queue(true)};$('tilt').onchange=()=>queue();
  $('crowns').onchange=e=>{S.trees=e.target.checked;queue()};
 }
 $('extra').insertAdjacentHTML('beforeend','<label class="names"><input type="checkbox" id="names" '+(S.labels?'checked':'')+'> Place names</label>');
 $('names').onchange=e=>{S.labels=e.target.checked;queue()}
}
async function openCity(){
 const token=++assetToken;
 $('loading').textContent='Building the central Melbourne scene…';$('loading').hidden=City.loaded;
 map.hidden=false;$('canvas').hidden=true;
 try{
  await City.start();if(!showCity||token!==assetToken)return;
  $('loading').hidden=true;refresh()
 }catch(err){
  if(token===assetToken){$('loading').textContent='Scene unavailable. Use a current browser and keep all atlas files together.';$('loading').hidden=false}
  console.error(err)
 }
}
function refresh(fast=false){
 if(!showCity||!City.loaded)return;
 City.frame(map,fast);
 const is3=page===5,scale=City.camera?.scale;
 if(scale){
  const dist=[500,200,100,50,20,10,5].find(m=>scale*m<94)||5;
  $('scale').innerHTML=`${dist} m<span style="width:${Math.round(dist*scale)}px"></span>`
 }
 if(is3){$('tiltVal').textContent=S.pitch+'°';$('tilt').value=S.pitch}
 if(fast)return;
 const road=City.roads[S.site],spot=S.spot!==null?City.info(S.spot):null;
 $('streetSite').value=S.site||'';
 for(const key of ['street','month','mode'])for(const b of document.querySelectorAll('[data-'+key+']'))b.setAttribute('aria-pressed',String(b.dataset[key]===String(key==='street'?S.site:S[key])));
 let k=S.mode==='form',m=S.mode==='moisture';
 const time=S.month?'21 Feb':'4 Jan';
 if(is3){
  const pair=[$('extra').querySelector('[data-street="11"]'),$('extra').querySelector('[data-street="87"]')];
  for(const [i,id] of [11,87].entries()){
   const r=City.roads[id],value=r.moist[S.month],b=pair[i];
   b.querySelector('b').textContent=k?City.stats[id]+'%':m?value==null?'No data':value.toFixed(2):r.h+'%';
   b.querySelector('small').textContent=k?r.v+'% canopy · 2021':m?'Sentinel-2 · 20 m':r.c+'% canopy · 2011'
  }
  $('extra').querySelector('.fine').textContent=k?'Simulated ground shade · '+time+' · '+(S.trees?'with trees':'buildings only'):m?'Mean NDMI · '+(S.month?'18 Feb':'4 Jan')+' 2025 · ≥80% valid':'Share in hottest local decile · 24 Feb 2012';
  $('sunset').hidden=S.mode==='heat';
  $('sunset').querySelector('label').hidden=!k;
  $('sunset').querySelector('[data-month="1"]').textContent=m?'18 Feb':'21 Feb';
  $('premise').textContent=k?chapters[5].description:m?'Higher NDMI can indicate water in vegetation. Materials and mixed pixels also affect it. Try 18 February for coverage on both streets.':'The colours show the 2012 thermal image on a later city model. Read the rank at ground level. Wall colours show geometry only.';
 }
 $('customLegend').innerHTML=k?`<div class="swatches"><b><i></i>Sunlit</b><b><i></i>Shadow</b><b><i></i>Crown</b></div><p class="fine">${time} 2025 · 11:03 AEDT · modelled, clear sky</p>`:
 `<div class="legend-scale" style="background:linear-gradient(to right,${(m?City.tint:City.palette.slice(1)).join(',')})"></div><div class="ends"><span>${m?'≤ −0.4':'Coolest 10%'}</span><span class="nodata">No data</span><span>${m?'≥ +0.4':'Hottest 10%'}</span></div><p class="fine">${m?'Sentinel-2 · '+(S.month?'18 Feb':'4 Jan')+' 2025 · 20 m. Moisture index, sensitive to plants and materials.':'Local thermal ranks · 24 Feb 2012 · unit unconfirmed.'}</p>`;
 const e=$('inspector');e.hidden=false;
 let html=road?`<b>${escapeName(road.n)}</b><p>${road.c}% canopy in the 2011 inventory · ${road.h}% in the hottest tenth of the 2012 image.</p>`:'';
 if(is3&&m&&road)html+='<p>Mean NDMI over the corridor · '+(road.moist[S.month]??'Insufficient coverage')+'. Grid cells may also include roofs and pavements.</p>';
 if(is3&&k&&road&&[11,87,22].includes(S.site))html+='<p>'+({11:'Few crowns cross this open corridor. Building shadows reach farther in February.',87:'At the January sun angle, buildings alone shade 32% of this segment. Including crowns brings the estimate to 88%.',22:'This leafy promenade still has many high-ranked pixels. Canopy cover alone misses the contrast.'})[S.site]+'</p>';
 if(is3&&k&&road&&City.stats[S.site]!=null)html+=`<p><b>${City.stats[S.site]}% simulated shade</b> on open ground in this corridor · ${time} · ${S.trees?'with crowns':'buildings only'}.</p>`;
 if(spot){
  const h=spot.tree?'Tree · '+spot.tree+' m':spot.roof?'Building · '+spot.roof+' m':'Ground';
  const temp=spot.rank?'Thermal decile '+spot.rank+'/10':'Thermal data unavailable';
  const orig=Lens.cells.get(spot.id);
  html+=`<p>${is3?h+' · ':''}${temp}<br>NDMI ${S.month?'18 Feb':'4 Jan'} · ${spot.ndmi??'No data'}<br>Landsat 2025 · 100 m · ${orig?.lst[0]!=null?orig.lst.map(x=>x.toFixed(2)+'°C').join(' / '):'No paired data'}</p>`;
  if(is3)html+=spot.laser?`<p>2017 LiDAR · 100 m<br>Building P90 ${spot.laser[0]} m · tree P90 ${spot.laser[1]} m · sky view ${spot.laser[4]}</p>`:'<p>Outside the 2017 LiDAR analysis cells.</p>'
 }
 e.innerHTML=html||'Select a street, roof or tree to inspect its location.';
 if(is3){
  $('chapterTitle').textContent=`${Math.round(S.bearing)}° · ${k?time+' · 11:03':m?(S.month?'18 Feb':'4 Jan')+' · 20 m':'2012 · deciles'}`;
  $('crowns').disabled=!k;
 }
}
function escapeName(t){const e=document.createElement('span');e.textContent=t;return e.innerHTML}
function queue(fast=false){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>refresh(fast))}
function target(id){
 if(!City.loaded){toast('The scene is still loading.');return}
 City.zoomTo(id);refresh();
 const r=City.roads[id];toast(r.n.split(' between ')[0]+' · '+(S.mode==='form'?City.stats[id]+'% shade':S.mode==='moisture'?'NDMI '+(r.moist[S.month]??'unavailable'):r.h+'% in hottest tenth'))
}
function tool(k){
 if(!City.loaded)return;
 if(k==='in'||k==='out')S.span=Math.max(95,Math.min(3200,S.span*(k==='in'?.75:1.33333)));
 if(k==='left'||k==='right')S.bearing=(S.bearing+(k==='left'?-15:15))%360;
 if(k==='reset'){Object.assign(S,page===5?{x:800,y:812,span:1280,pitch:53,bearing:13}:{x:458,y:793,span:750,bearing:0});S.spot=null;S.site=11}
 queue()
}
function select(x,y){
 if(!City.loaded)return;
 let i=City.point(x,y,map.clientWidth,map.clientHeight,map);
 if(i===null){toast('Outside the central study area');return}
 refresh();const p=City.info(i),r=City.roads[S.site];
 const j=p.tree?'Crown '+p.tree+' m':p.roof?'Roof '+p.roof+' m':p.shade?'Shaded ground':'Sunlit ground';
 toast((r?r.n.split(' between ')[0].slice(0,20)+' · ':'')+(S.mode==='moisture'?'NDMI '+(p.ndmi??'unavailable'):S.mode==='form'?j:'Decile '+(p.rank||'unavailable')+' / 10'))
}
const fingers=new Map();let moved=false,distance=0;
const gap=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
map.onpointerdown=e=>{
 if(!City.loaded)return;
 map.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);
 if(fingers.size>1){distance=gap();moved=true}else moved=false
};
map.onpointermove=e=>{
 const a=fingers.get(e.pointerId);if(!a||!City.camera)return;
 let dx=e.clientX-a[0],dy=e.clientY-a[1];
 if(!moved&&Math.hypot(dx,dy)<4)return;moved=true;
 fingers.set(e.pointerId,[e.clientX,e.clientY]);
 if(fingers.size>1){const next=gap();if(next>0)S.span=Math.max(95,Math.min(3200,S.span*distance/next));distance=next}
 else if(e.shiftKey&&page===5)S.bearing=Math.round((S.bearing+dx*.5)%360);
 else City.shift(dx,dy);
 queue(true)
};
map.onpointerup=e=>{
 if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);
 if(!moved){const b=map.getBoundingClientRect();select(e.clientX-b.left,e.clientY-b.top)}
 if(!fingers.size)queue()
};
map.onpointercancel=map.onlostpointercapture=e=>{if(fingers.delete(e.pointerId))queue()};
map.onwheel=e=>{e.preventDefault();tool(e.deltaY<0?'in':'out')};
map.onkeydown=e=>{
 const k=e.key,dir={ArrowUp:[0,48],ArrowDown:[0,-48],ArrowLeft:[48,0],ArrowRight:[-48,0]};
 if(!City.camera)return;
 if(dir[k]){City.shift(...dir[k]);queue()}
 else if(k==='Enter')select(map.clientWidth/2,map.clientHeight/2);
 else if(['+','=','-','q','e','Home'].includes(k))tool(({q:'left',e:'right','-':'out',Home:'reset'})[k]||'in');else return;e.preventDefault()
};
new ResizeObserver(()=>{if(showCity)queue()}).observe(map);


function url(){
 const u=new URLSearchParams({chapter:chapters[page].id});
 if(showCity){for(const k of ['x','y','span','pitch','bearing','mode','month','site','trees','labels','spot']){
  const v=S[k];if(v!==null)u.set(k,typeof v==='number'?String(+v.toFixed(2)):typeof v==='boolean'?+v:v)
 }}else if(Lens.active){
  u.set('sat',+$('satellite').checked);u.set('places',+$('places').checked);u.set('opacity',$('opacity').value);u.set('layer',Lens.layer);u.set('area',Lens.area);if(Lens.id!==null)u.set('cell',Lens.id);
  u.set('cx',state.x.toFixed(2));u.set('cy',state.y.toFixed(2));u.set('zoom',state.scale.toFixed(7));u.set('swipe',state.swipe.toFixed(2))
 }
 return location.href.split('#')[0]+'#'+u
}
function saveAddress(){try{history.replaceState(null,'',custom?url():location.href.split('#')[0]+'#chapter='+chapters[page].id)}catch{}}
function restore(raw){
 const p=new URLSearchParams(raw.replace(/^.*?#/,''));let n=chapters.findIndex(q=>q.id===p.get('chapter'));
 if(n<0&&p.has('area')&&Object.hasOwn(Lens.metrics,p.get('layer')))n=3;
 if(n<0)return false;go(n,p);return true
}
function beforeBase(pair,key,keep){
 if(changing)return;
 if(custom){reset();changing=true;fit();changing=false}
 const old=page;
 const n=key==='parcs_contrastes'||(keep&&currentPark!==null)?2:pair==='local'||['points_chauds','points_chauds_sensibilite','validite','couverture_sa2','qa_jan','qa_fev'].includes(key)?1:0;
 if(n!==old||custom||document.body.classList.contains('lensOn')||document.body.classList.contains('modelOn'))rail(n);
 if(n===0&&!['lst',''].includes(pair)||n===1||n===2||!pair){
  $('proof').replaceChildren();$('takeaway').textContent='';
  const t=pair?comparisons[pair].label:options.get(key)?.label;
  $('question').textContent=n===2?'Compare park surfaces':isCoverageKey(key)?'Where are the gaps?':t||'Explore Melbourne';
  $('premise').textContent=n===2?'Compare each park with the land 100–300 m beyond its edge.':isCoverageKey(key)?'Check which observations survived the quality mask before comparing neighbourhoods.':'Select a location on the map to inspect the available measurements.';
 }
 if(n===1)$('extra').innerHTML=tabs([['ranks','Hot ranks'],['coverage','Coverage'],['rural','Rural gap']],'base');
 if(n===0&&pair==='lst'){rail(0);$('proof').innerHTML=`<div class="stats">${quick('41.99°','4 January','warm')}${quick('30.64°','21 February','cool')}</div><p class="fine">Median surface temperature in °C on land seen twice.</p>`}
 document.body.classList.toggle('atBase',n===0&&pair!=='lst');
}
function isCoverageKey(k){return ['validite','couverture_sa2','qa_jan','qa_fev'].includes(k)}
function showRanks(k){
 if(k==='ranks'){go(1);return}
 changing=true;change(k==='rural'?'local':'',k==='rural'?'local_jan':'validite');$('view').value='metro';fit();changing=false;
 $('question').textContent=k==='rural'?'Warmer than what?':'Where are the gaps?';
 $('premise').textContent=k==='rural'?'Compare artificial urban land with vegetated rural areas matched by elevation and distance to the coast.':'Hatching marks gaps in the observations. Gaps carry no evidence of cooler surfaces.';
 $('proof').innerHTML=k==='rural'?`<div class="stats">${quick('+2.79°','Jan · mixed rural','warm')}${quick('+1.16°','Feb · mixed rural','warm')}</div>`:quick('59.54%','of land seen on both dates');
 note(k==='rural'?'Using only cropland changes the February gap to +0.24°C. The choice of reference matters.':'Melbourne–West SA4 has 16.62% paired coverage. West Footscray–Tottenham SA2 reaches 63.39%.');
}
$('chapters').innerHTML=chapters.map((c,i)=>button('<i>'+nums(i+1)+'</i>'+c.name,'data-go="'+i+'"')).join('');
$('indexList').innerHTML=chapters.map((c,i)=>button('<span>'+nums(i+1)+'</span>'+c.title,'data-go="'+i+'"')).join('');
$('contents').onclick=()=>$('indexDialog').showModal();
$('threeD').onclick=()=>go(5);
$('prev').onclick=()=>go(page-1);$('next').onclick=()=>go((page+1)%chapters.length);$('start').onclick=()=>go(0);
$('dates').onclick=()=>go(0);$('gardens').onclick=()=>go(2);
$('coverage').onclick=$('common').onclick=()=>{go(1);showRanks('coverage')};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.go!=null){b.closest('dialog')?.close();go(+d.go)}
 if(d.base)showRanks(d.base);
 if(d.area)Lens.fit(d.area);
 if(d.cell)Lens.focus(+d.cell);
 if(d.street)target(+d.street);
 if(d.mode){S.mode=d.mode;if(d.mode==='moisture')S.month=1;refresh()}
 if(d.month){S.month=+d.month;refresh()}
 if(d.tool)tool(d.tool);
});
document.addEventListener('keydown',e=>{
 if(e.target.closest('dialog,input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.key==='PageDown'||e.key==='PageUp'){e.preventDefault();go(page+(e.key==='PageDown'?1:-1))}
});
function parkProof(p,diffs){
 if(page!==2)return;
 $('premise').textContent='Compare '+p.nom.split(' - ')[0]+' with the ring 100–300 m beyond the boundary.';
 $('proof').innerHTML=p.classe===0?'<p class="fine">Insufficient coverage for a paired comparison.</p>':'<div class="stats">'+diffs.map((v,i)=>quick(v.toFixed(2).replace('-','−')+'°C',(i?'21 Feb':'4 Jan')+' · park minus ring',v<0?'cool':'warm')).join('')+'</div>';
}
function clearPark(){
 if(page!==2)return;
 $('premise').textContent='Select a park to compare it with the land 100–300 m beyond its boundary.';
 $('proof').replaceChildren()
}
return {go,parkProof,clearPark,get page(){return page},get activeView(){return custom},beforeBase,restore,url,toast}
})();
if(!Journey.restore(location.hash)){
 if(location.hash.includes('layer=')){Journey.go(0,new URLSearchParams());linkState(location.hash)}
 else Journey.go(0)
}

