'use strict';
const Study=(()=>{
 const bin=Uint8Array.from(atob(window.observations64),c=>c.charCodeAt(0));
 const lidar=new Uint16Array(bin.buffer,51000,38400);
 const order=[0,7,1,2,11,3,8,4,9,5,10,6];
 const words=[
 ['surface','Two days','Where does heat return?','Which parts of Melbourne stay unusually hot when the weather changes? Drag the divider across the bay. Landsat 9 measures the surface around 11 am. Air temperature can differ.','Identify the gaps','pp. 1–3','Greater Melbourne','A city-wide drop of 11.36°C in the median can hide places that still rank high. Before ranking them, we need to see where both measurements exist.'],
 ['ranks','Hotspots','The west stands out','Look west of the centre. The darkest cells reach the top 5% on both dates. How much of the pattern survives a change in threshold?','Visit a park','pp. 4–5','Western suburbs','Of 10,113 comparable 500 m cells, 646 enter the top tenth twice. Only 295 clear the stricter P95 threshold twice. Western gaps limit what we can conclude about the whole region.'],
 ['park','Gardens','Across a park boundary','Compare the Royal Botanic Gardens with the ring 100–300 m beyond its edge. Switch to NDVI to check whether the cooler surface is also greener.','Widen the time window','p. 6','Royal Botanic Gardens','The difference is larger here than across the typical park. The median of 509 park contrasts was −1.37°C and −1.39°C. Surrounding buildings and pavement also shape the result.'],
 ['sensors','Contrast','A hot block, a cool block','The selected western hectare reached the hottest tenth on every observed date. The garden hectare never did. Choose A or B to see their surroundings.','Test the radar signal','pp. 7–10','Maribyrnong & the gardens','In January the surface gap was 16.48°C. Sentinel-2 NDVI was 0.22 in A and 0.80 in B. These are deliberately contrasting hectares. A single square is not the park average.'],
 ['streets','Streets','One turn changes the picture','At Flinders Street Station, turn north onto Swanston Street. Which block has more pixels in the hottest tenth of this 2012 flight?','Read the laser survey','p. 11','Flinders & Swanston','At 0.75 m grid spacing the street edges become visible. The archive gives no confirmed unit or flight time. Local ranks cannot be converted into a 2025 street temperature.'],
 ['city','Shadows','What casts the shade?','Visit Swanston Street. Turn Trees off, then back on. Watch the shade change under the same sun. How much protection comes from the buildings alone?','Look for an exception','pp. 13–15','Central Melbourne','The 1 m core uses building heights and 2019 trees on level ground. The surrounding city uses a 2 m grid. The 2017 laser survey is an independent check. Both shadow scenarios assume opaque crowns and clear sky.'],
 ['verdict','Findings','Heat returns in the west','The west has more recurring hot ground against a common benchmark. Change the benchmark below. Does the difference survive if each district sets its own threshold?','Return to the first image','pp. 16–20','Four austral summers','Across the two districts, the west stands out. Local thresholds pick out each district’s relative extremes. Vegetation and shade help explain some street contrasts, with exceptions. A causal estimate would require simultaneous street measurements of radiation, air and surface temperature.'],
 ['coverage','Coverage','Look through the gaps','Those rounded holes are a clue. A 1 km exclusion around cloud detections can remove an entire block. Here the colours show observation coverage.','Find persistent heat','p. 3','Melbourne–West','Of 3,314 land-dominant pilot squares without a valid pair, 3,252 lose over 30% of land to the cloud margin alone. The 70% coverage rule therefore excludes them. They tell us nothing about cool surfaces.'],
 ['radar','Radar','Can radar find the hotter site?','Compare the two VV returns. On both passes the greener, cooler hectare returned more microwave energy. Radar also responds to geometry and moisture.','Walk to the station','pp. 8–10','Two January and February passes','Sentinel-1A passed at about 06:34, nine days after and three days before the corresponding Landsat dates. VV measures backscatter in decibels. Its sign cannot tell us how hot the pavement was.'],
 ['lidar','LiDAR','A city in laser returns','Follow the Yarra east to the stadium. Change from height to tree cover and building cover. Where are tall surfaces likely to interrupt direct sunlight?','Tilt into the streets','pp. 12–13','Airborne survey · 2017','All six survey tiles are shown. Each square summarises 625 metre cells. The height is the 90th percentile above ground, with open ground at zero. Cells below 50% return coverage are excluded. This broader view includes edge cells omitted from the solar test.'],
 ['exception','Exception','A leafy street can still be hot','On Southbank Promenade nearly half the corridor lay beneath mapped crowns. Yet 45.2% of its pixels reached the hottest local tenth. What else could matter?','Weigh the evidence','p. 15','Southbank Promenade','Street width, exposure, surface material and changing foliage are all plausible. Among 181 corridors, the rank correlation between canopy and median signal was −0.40. The relationship has many exceptions.'],
 ['seasons','Summers','Does the west stay hot?','Rank each hectare on the days Landsat saw it. Across four summers the typical western hectare ranked at the 69th percentile, compared with the 30th in the centre.','Compare two hectares','pp. 7–10, 19','Eight Landsat observations','Each colour is the median daily percentile across at least four of eight overpasses. The west has a median of 69, central Melbourne 30. The final recurrence test requires six dates and counts only top-tenth events.']
 ];
 const chapters=words.map(([id,name,title,description,next,ref,place,why],i)=>({id,name,title,description,next,ref,place,why,onChapterEnter:['metro','hotspots','garden','pilot','archive','model','summer','quality','pilot','archive','archive','pilot'][i]}));
 let frame=0,old=null;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let finish=null;const stop=()=>{cancelAnimationFrame(frame);frame=0;const cb=finish;finish=null;cb?.(1,true)};
 function before(){
  stop();
  if(!window.Journey||!document.body.dataset.chapter||reduced())return;
  const shown=element('model').hidden?canvas:element('model');
  if(!shown.width||!shown.clientWidth)return;
  old={x:state.x,y:state.y,z:state.scale,plan:shown===canvas,city:{...City.settings}};
  const ghost=element('outgoing');
  ghost.width=shown.width;ghost.height=shown.height;ghost.getContext('2d').drawImage(shown,0,0);
  ghost.getAnimations().forEach(a=>a.cancel());
  ghost.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(1.085)'}],{duration:540,easing:'cubic-bezier(.36,.03,.18,1)'});
 }
 function animate(ms,drawFrame){
  stop();
  if(reduced()){drawFrame(1,true);return}
  finish=drawFrame;const began=performance.now();
  function tick(now){
   let u=Math.min(1,Math.max(0,(now-began)/ms)),t=u*u*u*(10+u*(6*u-15));
   drawFrame(t,u===1);if(u<1)frame=requestAnimationFrame(tick);else {frame=0;finish=null}
  }
  frame=requestAnimationFrame(tick)
 }
 function fly(n,skip){
  const a=old;old=null;
  if(skip||!a||!a.plan||[4,5,9,10].includes(n)||reduced())return;
  const x=state.x,y=state.y,z=state.scale;
  if(!z||!a.z)return;
  const start=Math.max(z/5,Math.min(z*3,a.z)),dist=Math.hypot(x-a.x,y-a.y)*start,weight=Math.min(1,1.1*state.w/Math.max(1,dist));
  animate(920,(t,end)=>{
   const u=1-t;state.x=x+(a.x-x)*weight*u*u;state.y=y+(a.y-y)*weight*u*u;
   state.scale=z*Math.exp(Math.log(start/z)*u-.22*Math.sin(t*Math.PI));
   draw()
  });
 }
 function move3(a,b,paint,ms=850){
  const s=City.settings;
  let angle=(b.bearing-a.bearing+540)%360-180;
  animate(ms,(t,end)=>{
   for(const k of ['x','y','pitch'])s[k]=a[k]+(b[k]-a[k])*t;
   s.span=b.span*Math.exp(Math.log(a.span/b.span)*(1-t)+.12*Math.sin(t*Math.PI));
   s.bearing=end?b.bearing:a.bearing+angle*t;
   paint(!end)
  })
 }
 function mini(){
  const s=City.settings,el=element('locatorDot');
  el.style.left=((s.x+3600)/7800*100)+'%';el.style.top=((s.y+1700)/4500*100)+'%';
  el.style.transform='translate(-50%,-50%) rotate('+(-s.bearing)+'deg)';
  element('mini').hidden=false
 }
 for(const evt of ['pointerdown','wheel','keydown'])window.addEventListener(evt,()=>{if(frame){stop();if(!element('model').hidden&&City.loaded)City.frame(element('model'))}},{capture:true,passive:true});
 return {bin,lidar,order,chapters,before,fly,move3,stop,mini,reduced}
})();
