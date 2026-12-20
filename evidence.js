'use strict';
window.Lens=(()=>{
const radar=['#132c42','#235172','#338a92','#92c5a2','#f8dd88','#f79856'];
const thermal=['#324679','#51aaba','#cee5b9','#ffe194','#e96334','#8d2040'];
const green=['#a26440','#e6ce93','#f1f0ce','#93c58e','#3a887b','#104d48'];
const diverge=['#264479','#569bb6','#eef1e6','#e29a5a','#aa3527'];
const pct=['#f5edd6','#ebbe7e','#d27748','#9d3e2e','#541e36'];
const s1=['13 Jan 2025','18 Feb 2025','Sentinel-1A'],ls=['4 Jan 2025','21 Feb 2025','Landsat 9'],s2=['4 Jan 2025','18 Feb 2025','Sentinel-2'];
const metrics={
 vv:[s1,radar,-12,10,'dB','VV backscatter','Brighter cells returned more radar energy in vertical polarisation. Tall structures can produce strong returns. Both maps use the same orbit and scale. The radar dates differ from the Landsat dates.'],
 vh:[s1,radar,-20,2,'dB','VH backscatter','VH records the horizontally polarised return. Vegetation and complex built surfaces can both scatter the radar signal. Compare it with greenness and built cover.'],
 ratio:[s1,radar,0,16,'dB','VV / VH ratio','The ratio in decibels equals VV minus VH in dB. Higher values mean a stronger vertical return relative to the horizontal return.'],
 change:[['VV change','VH change','Feb − Jan'],diverge,-4,4,'dB','Radar change','18 February minus 13 January 2025. Blue indicates a weaker return in February, orange a stronger one. Moisture and viewing geometry complicate interpretation.'],
 lst:[ls,thermal,22,50,'°C','Surface temperature','Landsat 9 records surface temperature around 11:03 AEDT. The paired maps show only common valid land. Air temperatures can differ. The finer radar grid adds no thermal detail.'],
 ndvi:[s2,green,-.1,.8,'','Greenness','Sentinel-2 red and near-infrared reflectance indicate green vegetation. Both maps use the common Landsat footprint with sufficient clear optical observations.'],
 ndmi:[s2,green,-.4,.6,'','Moisture index','Near-infrared and shortwave infrared reflectance respond to vegetation water content and surface materials. This index cannot directly measure soil moisture.'],
 support:[['Land fraction','Paired coverage','Landsat 9'],radar,0,100,'%','Observation coverage','Left shows land as a share of each square. Right shows the share of land observed on both Landsat dates. A measured 0% coverage differs from an undefined percentage.'],
 hot:[['Valid dates','Hot dates','2022–26'],pct,0,8,'','Summer sample','Eight selected summer overpasses across four summers. A hot date means a cell reached the warmest 10% of available cells in the two areas combined. Counts are shown for at least six observations.'],
 city:[['Canopy · 2021','Buildings · 2023','City survey'],green,0,100,'%','Surface cover','Canopy and built footprint are separate layers and can overlap. The 2023 inventory includes captures from 2018 to 2023. Only cells at least 90% inside the municipality are shown.']
};
function read(str){
 const codes=atob(str),map=new Map();
 for(let i=0;i<codes.length;i+=24){
  const u=n=>codes.charCodeAt(i+n),w=n=>u(n)+256*u(n+1),t=n=>w(n)===65535?null:(w(n)-4000)/100,b=n=>u(n)===255?null:u(n),o=n=>b(n)===null?null:(b(n)-100)/100;
  const id=w(0),vv=[t(2),t(4)],vh=[t(6),t(8)],lst=[t(10),t(12)],valid=vv[0]!==null;
  map.set(id,{id,vv,vh,lst,ratio:valid?vv.map((v,k)=>v-vh[k]):[null,null],change:valid?[vv[1]-vv[0],vh[1]-vh[0]]:[null,null],ndvi:[o(14),o(15)],ndmi:[o(16),o(17)],support:[b(18),b(19)],city:[b(20),b(21)],hot:b(22)>=6?[b(22),b(23)]:[null,null]});
 }
 return map;
}
function colour(v){
 const [,r,a,b]=metrics[layer],f=Math.max(0,Math.min(1,(v-a)/(b-a)))*(r.length-1),k=Math.min(Math.floor(f),r.length-2);
 const rgb=n=>r[n].slice(1).match(/../g).map(i=>parseInt(i,16));
 const x=rgb(k),y=rgb(k+1);
 return 'rgb('+x.map((a,i)=>Math.round(a+(y[i]-a)*(f-k))).join(',')+')';
}

let cells;
const gaps=(()=>{const t=document.createElement('canvas');t.width=t.height=8;
 const z=t.getContext('2d');z.fillStyle='#fdffff36';z.fillRect(0,0,8,8);
 z.fillStyle='#19273baf';z.fillRect(2,2,2,2);z.fillStyle='#fff';z.fillRect(2,2,1.3,1.3);
 return ctx.createPattern(t,'repeat')})();
metrics.season=[['Eight dates','2022–26','Landsat 9'],['#154669','#338a9c','#a0ccc3','#fae6ab','#ef9958','#d24a29','#84182b'],0,100,'','Median daily percentile','Each day is ranked separately across the two windows. At least four clear dates are needed. A high percentile means a relatively warm surface.'];
metrics.repeat=[['Four summers','2022–26','Landsat 9'],['#e3eee9','#f9d991','#e37836','#ad3424','#681634'],0,100,'%','Hot-date frequency','The percentage of observed dates in the warmest 10% of the two areas combined. At least six valid dates out of eight are required.'];
metrics.localrank=[['Four summers','2022–26','Landsat 9'],metrics.repeat[1],0,100,'%','Hot dates · local threshold','A hot date means a place was in its own district’s hottest 10%. Six or more observations are required. The same hectares enter both tests.'];
const corners=StudyAreas[2].map(p=>project(...p));
const A=new Float64Array(171*101),B=new Float64Array(A.length);
function prepare(){
 if(cells)return;
 cells=new Map([...read(window.centralGrid),...read(window.westGrid)]);
 for(let j=0;j<=100;j++)for(let i=0;i<=170;i++){
 const u=i/170,v=j/100;
 for(const [k,d] of [A,B].entries())d[j*171+i]=corners[0][k]*(1-u)*(1-v)+corners[1][k]*u*(1-v)+corners[2][k]*(1-u)*v+corners[3][k]*u*v
}
for(const [id,r] of cells){
 r.ix=(id%170)+171*Math.floor(id/170);
 r.xy=[(A[r.ix]+A[r.ix+172])/2,(B[r.ix]+B[r.ix+172])/2];
 const freq=r.hot[0]?r.hot[1]*100/r.hot[0]:null;r.repeat=[freq,freq];
 const v=Study.bin[id*3+1];r.season=v===255?[null,null]:[v,v];r.count=Study.bin[id*3];r.localCount=Study.bin[127800+id];
 const share=r.localCount===255?null:r.localCount*100/r.count;r.localrank=[share,share];
}
}
let active=false,layer='vv',id=null,where='both',paired=true,sw=50;
const areaNames={both:'Both windows',central:'Central Melbourne',west:'Inner west'};
const fmtv=(v,u)=>v===null?'No data':v.toFixed(u==='%'||layer==='hot'?0:u==='dB'?1:2)+(u==='%'?'%':u?' '+u:'');
function updateDivider(){
 const t=metrics[layer][0],left=element('swipe-left-label'),right=element('swipe-right-label');
 left.textContent=paired?t[0]:'8 Landsat dates · 2022–26';right.textContent=t[1];
 right.hidden=!paired;left.parentElement.classList.toggle('single',!paired);
 element('swipe').setAttribute('aria-valuetext',t[0]+' on the left '+Math.round(state.swipe)+'%, '+t[1]+' on the right');
}
function fit(area){
 where=areaNames[area]?area:area==='centre'?'central':'both';
 if(id!=null&&where!=="both"&&((where==="west")!==(id%170<90)))id=null;
 const [i,j,ww,hh]=where==='west'?[38,43,78,70]:where==='central'?[133,60,74,75]:[85,53,174,94];
 state.x=A[j*171+i];state.y=B[j*171+i];state.custom=true;
 state.scale=Math.min(state.w/ww,(state.h-68)/hh)*.00705;
 state.floor=Math.min(state.scale,.009);
 update();render()
}
function select(k,area,chosen=null){
 prepare();active=true;layer=Object.hasOwn(metrics,k)?k:'vv';paired=!['repeat','season','localrank'].includes(layer);id=cells.has(chosen)?chosen:null;
 for(const r of cells.values())r.paint=r[layer].map(v=>v==null?gaps:colour(v));
 if(area!=='preserve')state.swipe=50;updateSwipe(state.swipe);
 element('handle').hidden=!paired;
 element('swipe').setAttribute('aria-label','Share of the map showing '+metrics[layer][0][0]);
 element('show-jan').setAttribute('aria-label','Show '+metrics[layer][0][0]+' only');
 element('show-feb').setAttribute('aria-label','Show '+metrics[layer][0][1]+' only');element('compare-controls').hidden=!paired;
 element('routes').hidden=true;element('subtitle').textContent=metrics[layer][5];
 const [t,p,l,h,u]=metrics[layer];
 element('legend').innerHTML=`<div class="legend-scale" style="background:linear-gradient(to right,${p.join(',')})"></div><div class="ends"><span>≤ ${l}${u}</span><span class="nodata">No observation</span><span>≥ ${h}${u}</span></div>`;
 if(area==='preserve'){update();render()}else fit(area);
}
function label(x,y,t,col){
 if(x<-10||y<-10||x>state.w+10||y>state.h+10)return;
 const small=state.w<620;
 ctx.save();ctx.font='bold '+(small?11:13)+'px Arial';const w=ctx.measureText(t).width+14;
 const l=Math.max(3,Math.min(state.w-w-(small?54:3),x-w/2)),top=y>96?y-47:y+21;
 ctx.strokeStyle='#143735';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(l+w/2,top+12);ctx.stroke();
 ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(l,top,w,24,4);ctx.fill();
 ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText(t,l+w/2,top+16);
 ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();ctx.restore()
}
function context(){
 const bg=image('district','jpg');
 if(!bg)return;
 const [x0,y0]=screen(...corners[0]),[x1,y1]=screen(...corners[1]),[x2,y2]=screen(...corners[2]);
 ctx.save();ctx.globalAlpha=.72;ctx.transform(x1-x0,y1-y0,x2-x0,y2-y0,x0,y0);ctx.drawImage(bg,-5/17,-.6,27/17,2.2);ctx.restore()
}
function render(){
 if(!active)return;
 const w=state.w,h=state.h,scale=state.scale,split=state.swipe*w/100;
 ctx.fillStyle='#c9d8da';ctx.fillRect(0,0,w,h);
 const relief=image('terrain','jpg');
 if(relief){ const [a,b,c,d]=data.extent;ctx.drawImage(relief,...screen(a,d),(c-a)*scale,(d-b)*scale)}
 window.Trail?.locate();
 const bg=image('district','jpg');
 if(bg&&element('satellite').checked){
  const [west,south,east,north]=data.extent,regional=image('satellite','jpg');
  if(regional){ctx.save();ctx.globalAlpha=.36;ctx.drawImage(regional,...screen(west,north),(east-west)*scale,(north-south)*scale);ctx.restore()}
  context()
 }
 const x0=w/2-state.x*scale,y0=h/2+state.y*scale;
 ctx.globalAlpha=Number(element('opacity').value)/100*.92;
 for(let side=0;side<(paired?2:1);side++){
  ctx.save();
  if(paired){ctx.beginPath();ctx.rect(side?split:0,0,side?w-split:split,h);ctx.clip()}
  for(const r of cells.values()){
   const i=r.ix,x=A[i]*scale+x0,y=y0-B[i]*scale;
   if(x>w+5||x<-135*scale||y>h+5||y<-135*scale)continue;
   ctx.fillStyle=r.paint[side];ctx.beginPath();ctx.moveTo(x-.46,y-.46);
   ctx.lineTo(A[i+1]*scale+x0+.46,y0-B[i+1]*scale-.46);ctx.lineTo(A[i+172]*scale+x0+.46,y0-B[i+172]*scale+.46);
   ctx.lineTo(A[i+171]*scale+x0-.46,y0-B[i+171]*scale+.46);ctx.fill()
  }
  ctx.restore()
 }
 ctx.globalAlpha=1;
 if(element('places').checked){
  if(where==='both'&&state.w>620){
   for(const [j,l] of [[13036,'INNER WEST'],[6630,'CENTRAL MELBOURNE']]){
    const [x,y]=screen(A[j],B[j]);ctx.save();ctx.fillStyle='#143137d9';ctx.font='700 11px Manrope,Arial';ctx.textAlign='center';const w=ctx.measureText(l).width+14;ctx.beginPath();ctx.roundRect(x-w/2,y-14,w,22,5);ctx.fill();ctx.fillStyle='white';ctx.fillText(l,x,y);ctx.restore()
   }
  }
  for(const [i,t,c] of [[1931,'A  Maribyrnong','#aa3a22'],[11363,'B  Botanic Gardens','#106157']]){
   const [x,y]=screen(...cells.get(i).xy);label(x,y,t,c)
  }
 }
 if(id!==null){
  const [x,y]=screen(...cells.get(id).xy),r=Math.max(8,scale*74);
  ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.lineWidth=5;ctx.strokeStyle='white';ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#0c3034';ctx.stroke()
 }
 const len=[10000,5000,2000,1000,500,200,100,50,20].find(z=>z*scale/.79<95)||10;
 element('scale').innerHTML=`${len>=1000?len/1000+' km':len+' m'}<span style="width:${len*scale/.79}px"></span>`
}
function pick(x,y){
 let d=Infinity,key=null;
 for(const [k,r] of cells){const z=(r.xy[0]-x)**2+(r.xy[1]-y)**2;if(z<d){key=k;d=z}}
 id=d<8400?key:null;update();render()
 if(id===null)Journey.toast('Outside the two study windows')
}
function update(){
 const el=element('inspector'),t=metrics[layer],r=cells.get(id);
 el.hidden=false;
 const count=where==='both'?10055:where==='west'?4980:5075;
 const rows=[...cells.values()].filter(r=>where==='both'||(where==='west'?r.id%170<90:r.id%170>90));
 const cols=[0,1].map(j=>rows.map(v=>v[layer][j]).filter(a=>a!==null).sort((a,b)=>a-b));
 const median=a=>!a.length?null:(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
 const values=r?r[layer]:cols.map(median);
 el.innerHTML=`<div class="over">${r?'Cell '+id+' · 100 m':areaNames[where]+' · medians'}</div><div class="two"><div>${t[0][0]}<b>${fmtv(values[0],t[4])}</b></div>${paired?'<'+'div>'+t[0][1]+'<b>'+fmtv(values[1],t[4])+'</b></div>':''}</div>`+
 (r?`<p>Paired coverage ${fmtv(r.support[1],'%')} · LST ${r.lst.map(v=>fmtv(v,'°C')).join(' / ')}<br>${r.hot[0]?(layer==='localrank'?r.localCount:r.hot[1])+(layer==='localrank'?' locally hot dates out of ':' hot dates out of ')+r.hot[0]:r.count+' usable dates out of 8'}</p><div class="nudge"><button data-m="-1" aria-label="West">←</button><button data-m="-170" aria-label="North">↑</button><button data-m="170" aria-label="South">↓</button><button data-m="1" aria-label="East">→</button><button data-m="0">Reset</button></div>`:`<p>${cols[0].length.toLocaleString('en-AU')}${cols[0].length!==cols[1].length?' / '+cols[1].length.toLocaleString('en-AU'):''} valid of ${count.toLocaleString('en-AU')} cells. Select a square to inspect it.</p>`);
 for(const b of el.querySelectorAll('button'))b.onclick=()=>{const j=+b.dataset.m;if(!j)id=null;else if(cells.has(id+j))id+=j;update();render()};
 element('takeaway').textContent=t[6];
 if(r&&r[layer].some(x=>x==null)){
  const why=Study.bin[id*3+2]===1&&['lst','ndvi','ndmi'].includes(layer)?'More than 30% of land is within 1 km of a cloud detection.':r.support[0]<50?'Less than half this square is land.':'The selected indicator lacks sufficient observations here.';
  el.insertAdjacentHTML('beforeend','<p>'+why+'</p>')
 }
 for(const b of document.querySelectorAll('[data-cell]'))b.setAttribute('aria-pressed',String(+b.dataset.cell===id));
 for(const b of document.querySelectorAll('[data-area]'))b.setAttribute('aria-pressed',String(b.dataset.area===where));
 if(r&&window.Journey)Journey.toast('Cell '+id+'  ·  '+values.slice(0,paired?2:1).map(v=>fmtv(v,t[4])).join(' / '))
}
function focus(i){
 const p=cells.get(i);if(!p)return;
 id=i;where=i===1931?'west':'central';state.x=p.xy[0];state.y=p.xy[1];state.scale=Math.min(state.w,state.h)/2660;
 state.x+=Math.min(state.w*.21,state.h*.27)/state.scale;
 state.y-=(i===1931?.11:.025)*state.h/state.scale;
 update();render()
}
return {context,select,fit,pick,render,focus,updateDivider,metrics,get cells(){prepare();return cells},get paired(){return paired},get active(){return active},off(){active=false;element('swipe').setAttribute('aria-label','Share showing 4 January');element('show-jan').setAttribute('aria-label','Show 4 January only');element('show-feb').setAttribute('aria-label','Show 21 February only')},get layer(){return layer},get area(){return where},get id(){return id}}
})();
