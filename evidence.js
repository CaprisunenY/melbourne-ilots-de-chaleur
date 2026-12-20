'use strict';
const $=s=>document.getElementById(s), canvases=[...document.querySelectorAll('canvas')];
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
const data={central:read(window.centralGrid),west:read(window.westGrid)};
const start={central:[95,23],west:[0,6]}, places={central:[['CBD',126,51],['Botanic Gardens',142,70],['Docklands',108,52]],west:[['Tottenham',31,37],['West Footscray',56,34],['Yarraville',61,59]]};
let area='central',layer='vv',id=null;
const fmt=(n,u)=>n===null?'No data':(Math.abs(n)<.00001?0:n).toFixed(u==='%'||layer==='hot'?0:u===''?2:1)+(u==='%'?u:u?' '+u:'');
function colour(v){
 const [,r,a,b]=metrics[layer],f=Math.max(0,Math.min(1,(v-a)/(b-a)))*(r.length-1),k=Math.min(Math.floor(f),r.length-2);
 const rgb=n=>r[n].slice(1).match(/../g).map(i=>parseInt(i,16));
 const x=rgb(k),y=rgb(k+1);
 return 'rgb('+x.map((a,i)=>Math.round(a+(y[i]-a)*(f-k))).join(',')+')';
}
function paint(c,j){
 const ctx=c.getContext('2d'),[x,y]=start[area];
 ctx.fillStyle='#dbe4e2';ctx.fillRect(0,0,912,888);
 const stamp=document.createElement('canvas');stamp.width=stamp.height=12;
 const h=stamp.getContext('2d');h.fillStyle='#f2f1e9';h.fillRect(0,0,12,12);h.strokeStyle='#81959a';h.lineWidth=2;h.beginPath();h.moveTo(0,12);h.lineTo(12,0);h.stroke();
 const pattern=ctx.createPattern(stamp,'repeat');
 for(const [key,r] of data[area]){
  const v=r[layer][j];ctx.fillStyle=v===null?pattern:colour(v);
  ctx.fillRect((key%170-x)*12,(Math.floor(key/170)-y)*12,12,12);
 }
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 28px Arial';ctx.lineWidth=7;ctx.lineJoin='round';
 for(const [label,u,v] of places[area]){
  const X=(u-x)*12,Y=(v-y)*12;ctx.strokeStyle='#112933d9';ctx.fillStyle='white';ctx.strokeText(label,X,Y);ctx.fillText(label,X,Y);
 }
 ctx.fillStyle='#142d39df';ctx.fillRect(16,820,265,54);ctx.fillStyle='white';ctx.fillRect(34,846,120,5);ctx.fillRect(34,837,3,14);ctx.fillRect(151,837,3,14);ctx.fillText('1 km',213,849);ctx.fillStyle='#142d39df';ctx.fillRect(794,820,96,54);ctx.fillStyle='white';ctx.fillText('N ↑',842,847);
 if(id!==null){
  const X=(id%170-x)*12+6,Y=(Math.floor(id/170)-y)*12+6;
  ctx.beginPath();ctx.arc(X,Y,20,0,2*Math.PI);ctx.strokeStyle='#132836';ctx.lineWidth=11;ctx.stroke();ctx.strokeStyle='white';ctx.lineWidth=5;ctx.stroke();
 }
}
function median(a){
 if(!a.length)return null;
 a.sort((a,b)=>a-b);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
}
function render(){
 const [times,pal,a,b,u,title,note]=metrics[layer],d=data[area],sel=d.get(id);
 $('layer').value=layer;
 for(const i of ['central','west'])$(i).setAttribute('aria-pressed',String(i===area));
 const rows=[...d.values()].map(r=>r[layer]),vals=[0,1].map(i=>rows.map(r=>r[i]).filter(n=>n!==null));
 $('lo').textContent=a+(u?' '+u:'');$('hi').textContent=b+(u?' '+u:'');
 document.querySelector('#legend i').style.background='linear-gradient(to right,'+pal.join(',')+')';
 $('note').textContent=note;$('metric').textContent=title;
 $('where').textContent=sel?'Selected 100 m cell':'Area medians';
 $('reset').hidden=!sel;
 $('step').hidden=!sel;
 $('values').innerHTML=canvases.map((c,i)=>{
  $(i?'f':'j').innerHTML=times[i]+'<span>'+times[2]+'</span>';
  c.setAttribute('aria-label',title+' · '+times[i]+'. Select a cell with the arrow keys.');
  paint(c,i);
  return '<div class="reading"><span>'+times[i]+'</span><b>'+fmt(sel?sel[layer][i]:median(vals[i]),u)+'</b></div>';
 }).join('');
 const dif=rows.filter(v=>!v.includes(null)).map(v=>v[1]-v[0]);
 const delta=sel?(sel[layer].includes(null)?null:sel[layer][1]-sel[layer][0]):median(dif);
 $('delta').textContent=['change','hot','support','city'].includes(layer)||delta===null?'':(sel?'Change':'Median cell change')+'  '+(delta>0?'+':'')+fmt(delta,u);
 $('selected').innerHTML=sel?('MGA 55 · '+(308050+100*(id%170))+' E<br>'+(5817950-100*Math.floor(id/170))+' N<br>Paired coverage · '+fmt(sel.support[1],'%')+'<br>Surface °C · Jan / Feb<br><strong>'+sel.lst.map(v=>fmt(v,'°C')).join(' / ')+'</strong>'):(vals[0].length===vals[1].length?vals[0].length.toLocaleString('en-AU')+' cells on each map':vals[0].length+' and '+vals[1].length+' cells')+'<br>100 m squares · '+(area==='central'?'CBD and Botanic Gardens':'West Footscray and Tottenham');
 const hash='area='+area+'&layer='+layer+(sel?'&cell='+id:'');
 try{history.replaceState(null,'','#'+hash)}catch(e){location.hash=hash}
}
function restore(){
 const p=new URLSearchParams(location.hash.slice(1));
 area=p.get('area')==='west'?'west':'central';layer=Object.hasOwn(metrics,p.get('layer'))?p.get('layer'):'vv';
 id=data[area].has(Number(p.get('cell')))?Number(p.get('cell')):null;render();
}
canvases.forEach(c=>{
 c.onclick=e=>{
  const r=c.getBoundingClientRect(),[x,y]=start[area],i=x+Math.floor((e.clientX-r.left)*76/r.width),j=y+Math.floor((e.clientY-r.top)*74/r.height);
  if(data[area].has(j*170+i)){id=j*170+i;render()}
 };
 c.onkeydown=e=>{
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-170,ArrowDown:170}[e.key];
  if(e.key==='Escape'){id=null;render();return}
  if(!step&&e.key!=='Enter')return;e.preventDefault();
  const [x,y]=start[area],n=id===null?(y+37)*170+x+38:id+(step||0);
  if(data[area].has(n)){id=n;render()}
 };
});
for(const k of ['central','west'])$(k).onclick=()=>{area=k;id=null;render()};
$('layer').onchange=e=>{layer=e.target.value;render()};
$('reset').onclick=()=>{id=null;render();canvases[0].focus({preventScroll:true})};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent='Copy link',1800)}catch(e){prompt('Copy this link',location.href)}};
try{const h=sessionStorage.getItem('atlasView');if(h&&/^#[^<>]*$/.test(h))$('back').href='index.html'+h}catch(e){}
addEventListener('hashchange',()=>{if(location.hash.startsWith('#area='))restore()});
const initialSection=location.hash; restore(); if(["#lidar","#validation","#sources"].includes(initialSection))document.querySelector(initialSection).scrollIntoView();
document.querySelectorAll('#step button').forEach((el,k)=>el.onclick=()=>{
 const next=id+[-1,-170,170,1][k];
 if(data[area].has(next)){id=next;render()}
});
document.querySelectorAll('nav a').forEach(el=>el.addEventListener('click',event=>{
 event.preventDefault();
 const dest=document.querySelector(el.hash);
 dest.tabIndex=-1;dest.focus({preventScroll:true});dest.scrollIntoView();
}));
