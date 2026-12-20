'use strict';
// A CPU height-field renderer for the same canvas on desktop and mobile.
// The camera is orthographic. Geometry is in metres east and south in MGA zone 55.
const City=(()=>{
const W=2400,H=1600, N=W*H, [roads,laser]=StudyAreas, DEG=Math.PI/180;
const palette=['#d7e1dc','#1c4970','#327ca4','#5ba8b5','#9dccc1','#dfdfbe','#f5d894','#f8b565','#f58241','#d8462b','#8e1e37'];
const tint=['#8c543f','#cf8650','#ead3a1','#f6eed5','#b0d7b6','#67b0a7','#247b83','#134662'];
let buildings,land,street,canopy,treeCount,opt,thermal,camera,depthIndex,ready,queued=false,shade,shadeKey,stats={},lastDraw=0;
const settings={x:780,y:940,span:1530,pitch:52,bearing:13,mode:'form',month:0,trees:true,site:11,spot:null,labels:true};
const RW=3200,RH=2200,R=RW*RH;
let rb,rq,rm,rs;
const isLaser=()=>['lidar','treeline','roofline'].includes(settings.mode);
const isPlan=()=>!settings.raised&&(settings.mode==='archive'||isLaser());
const laserColors=['#e8e7d5','#b4d7c3','#69afa9','#287684','#23517c','#282752'].map(colourValue);
function colourValue(hex){const n=parseInt(hex.slice(1),16);return (255<<24)|((n&255)<<16)|(n&65280)|(n>>16)}
const sky=new Image();sky.src='district.jpg';
function summary(x,y){
 if(x<400||x>=3400||y<300||y>=2300)return null;
 const n=4*(Math.floor((x-400)/25)+120*Math.floor((y-300)/25));
 return Array.from(Study.lidar.subarray(n,n+4))
}
function back(c,w,h,k){
 const {a,b,scale,cos}=camera,sc=scale*k,s=settings;
 c.save();c.globalCompositeOperation='destination-over';
 if(sky.naturalWidth){
  c.translate(w*.5,h*.5);c.scale(sc,sc*cos);c.rotate(-Math.atan2(b,a));
  c.globalAlpha=isPlan()?.52:.46;
  c.drawImage(sky,-17600-s.x,-10700-s.y,27000,22000);
 }
 c.restore();c.save();c.globalCompositeOperation='destination-over';c.fillStyle='#bdcecf';c.fillRect(0,0,w,h);c.restore();
}
const points=[[-1305,797,'Docklands'],[-979,-432,'Queen Victoria Market'],[-220,1990,'Southbank'],[1546,2289,'Botanic Gardens'],[-774,786,'Southern Cross'],[98,70,'Melbourne Central'],[960,-693,'Carlton Gardens'],[100,393,'MELBOURNE CBD'],[455,855,'Flinders Street Station'],[643,863,'Federation Square'],[1255,420,'Treasury Gardens'],[1631,284,'Fitzroy Gardens'],[1905,1063,'Melbourne Cricket Ground'],[815,510,'Collins Street'],[1496,1365,'Rod Laver Arena'],[840,984,'Yarra River'],[1061,957,'Birrarung Marr']];
const colour=hex=>{const n=parseInt(hex.slice(1),16);return (255<<24)|((n&255)<<16)|(n&65280)|(n>>16)};
const heat=palette.map(colour),moist=tint.map(colour);
const pack=(r,g,b)=>0xff000000|(Math.min(255,b|0)<<16)|(Math.min(255,g|0)<<8)|Math.min(255,r|0);
const surfaces=['#e4decd','#6ba3ac','#9abb81','#b7bac0','#d3cbbb','#eee4ce','#9ca4a7'].map(colour);
function script(name){return new Promise((ok,fail)=>{let el=document.createElement('script');el.src=name+'.js';el.onload=ok;el.onerror=fail;document.head.appendChild(el)})}
async function load(name,n){
 window[name+'Atlas']=[];
 await Promise.all(Array.from({length:n},(_,i)=>script(name+'-'+i)));
 const raw=Uint8Array.from(atob(window[name+'Atlas'].join('')),c=>c.charCodeAt(0));
 window[name+'Atlas']=null;
 return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
function start(){
 if(ready)return ready;
 ready=Promise.all([load('shape',4),load('heat',11),load('region',5)]).then(([buf,t,region])=>{
   if(region.byteLength!==4*R)throw new Error('Regional data incomplete');
   rb=new Uint16Array(region,0,R);rm=new Uint8Array(region,R*2,R);rq=new Uint8Array(region,3*R,R);
   buildings=new Uint16Array(buf,0,N);land=new Uint8Array(buf,2*N,N);street=new Uint16Array(buf,3*N,N);
   opt=[new Uint8Array(buf,5*N,9600),new Uint8Array(buf,5*N+9600,9600)];
   const a=new Uint16Array(buf,5*N+19200);treeCount=a.length/4;
   if(treeCount!==7283||t.byteLength!==3414400)throw new Error('Incomplete scene');
   canopy=new Uint8Array(N);
   for(let i=0;i<a.length;i+=4){
    const x=a[i]/10,y=a[i+1]/10,h=a[i+2]/10,r=a[i+3]/10;
    for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(H-1,y+r);j++)
    for(let k=Math.max(0,Math.floor(x-r));k<=Math.min(W-1,x+r);k++){
     const l=j*W+k,f=1-((j+.5-y)**2+(k+.5-x)**2)/(r*r);
     if(!buildings[l]&&f>0)canopy[l]=Math.max(canopy[l],Math.round(h*(.54+.46*Math.sqrt(f))));
    }
   }
   thermal=new Uint8Array(t);
   return true
 }).catch(e=>{ready=null;throw e});
 return ready
}
const at=(x,y)=>(y|0)*W+(x|0);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function rank(x,y){
 if(x<0||y<0||x>=W||y>=H)return 0;
 let i=Math.floor(y/.75)*3200+Math.floor(x/.75),k=thermal[i>>1];
 return i&1?k&15:k>>4;
}
function light(){
 const s=settings,key=s.month+':'+s.trees;
 if(shadeKey===key)return;
 // Parallel rays from the east-north-east, using true solar azimuth minus grid convergence.
 const az=DEG*(s.month?59.637902:72.437384),tan=Math.tan(DEG*(s.month?46.731:56.207)),step=tan/Math.sin(az);
 const horizon=new Float32Array(H+1),count={},frac={};
 shade=new Uint8Array(N);
 for(let x=W-1;x>=0;x--){
  const delta=Math.round((W-x)/Math.tan(az))-Math.round((W-1-x)/Math.tan(az));
  for(let y=H-1;y>=0;y--){
   const i=y*W+x,h=buildings[i]||(s.trees?canopy[i]:0);
   const v=y>=delta?horizon[y-delta]-step:0;
   horizon[y]=Math.max(h,v);
   shade[i]=v>h+.05?1:0;
   if(street[i]&&!buildings[i]){
    const id=street[i];count[id]=(count[id]||0)+1;
    if(v>0.05||h>0)frac[id]=(frac[id]||0)+1
   }
  }
 }
 stats={};for(const id in count)stats[id]=Math.round(100*(frac[id]||0)/count[id]);
 rs=new Uint8Array(R);
 const skyLine=new Float32Array(RH+2);
 for(let x=RW-1;x>=0;x--){
  const delta=Math.round((RW-x)/Math.tan(az))-Math.round((RW-1-x)/Math.tan(az));
  for(let y=RH-1;y>=0;y--){
   const i=y*RW+x,core=x>=1100&&x<2300&&y>=850&&y<1650;
   const o=core?(y-850)*2*W+2*(x-1100):0;
   const h=core?(buildings[o]||(s.trees?canopy[o]:0)):(rb[i]||(s.trees?rq[i]:0));
   const v=y>=delta?skyLine[y-delta]-step*2:0;
   skyLine[y]=Math.max(h,v);rs[i]=v>h+.05?1:0;
  }
 }
 shadeKey=key
}
function zoomTo(id,focus=true){
 const s=settings,place=roads[id];if(!place)return;
 s.site=+id;s.spot=null;
 if(focus){s.x=place.x;s.y=place.y+(s.mode==='archive'?0: cLift());s.span= s.mode==='archive'?410:445;s.bearing=isPlan()?0:17;s.pitch=isPlan()?0:42}
 function cLift(){return -37}
}
function cameraFor(w,h){
 const s=settings,theta=s.bearing*DEG,ang=(isPlan()?0:s.pitch)*DEG;
 const a=Math.cos(theta),b=Math.sin(theta),cos=Math.cos(ang),sin=Math.sin(ang);
 const scale=Math.min(w,h*1.52)/s.span;
 return {a,b,cos,sin,scale,w,h,project:(x,y,z=0)=>[w/2+((x-s.x)*a+(y-s.y)*b)*scale,h/2+((-(x-s.x)*b+(y-s.y)*a)*cos-z*sin)*scale]}
}
function frame(canvas,fast=false){
 if(!thermal||!canvas.clientWidth)return;
 const s=settings,archive=isPlan(),c=canvas.getContext('2d',{alpha:true});
 const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(fast?.8:Math.min(devicePixelRatio,1.7),(fast?730:1700)/Math.max(w,h));
 const width=Math.round(w*k),height=Math.round(h*k);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 camera=cameraFor(w,h);
 const {a,b,sin,cos,scale}=camera,sc=scale*k;
 const out=c.createImageData(width,height),px=new Uint32Array(out.data.buffer);
 const extra=s.mode==='moisture',thermalView=s.mode==='heat'||s.mode==='archive',trees=s.trees,oi=opt[s.month];
 depthIndex=new Int32Array(px.length).fill(-1);
 const laserOn=isLaser(),ll=s.mode==='lidar'?2:s.mode==='treeline'?1:0;
 const ls=ll===2?laserColors:(ll===1?['#e9ead9','#cadd9f','#92c281','#549971','#256f60','#044432']:['#f7ecd9','#e9c29f','#dc9561','#c76036','#96352d','#5f1d2b']).map(colourValue);
 if(!archive&&!laserOn)light();
 // Each vertical ray visits the closest visible surface first. Hidden surfaces never overwrite it.
 for(let col=0;col<width;col++){
  const u=(col-width/2)/sc,X=s.x+u*a,Y=s.y+u*b;
  if(archive){
   for(let row=0;row<height;row++){
    const v=(row-height/2)/sc,x=X-b*v,y=Y+a*v;
    if(laserOn){
     if(x<400||x>=3400||y<300||y>=2300)continue;
     const j=Math.floor((x-400)/25)+120*Math.floor((y-300)/25),o=row*width+col;
     depthIndex[o]=N+R+j;
     const z=Study.lidar[j*4+ll];
     if(Study.lidar[j*4+3]<50){px[o]=((row+col)%8<2)?0xff939998:0xfff0f3ef;continue}
     px[o]=ls[ll===2?(z>=60?5:z>=30?4:z>=15?3:z>=6?2:z>0?1:0):Math.min(5,Math.floor(z/20))];continue
    }
    if(x<0||x>=W||y<0||y>=H)continue;
    const i=at(x,y),q=rank(x,y),o=row*width+col;
    depthIndex[o]=i;px[o]=q?heat[q]:(((row+col)%8<2)?0xff939998:0xfff0f3ef)
   }
   continue
  }
  let bottom=height;
  const zstep=Math.min(fast?3.5:s.span>2150?1.55:.86,.89/(sc*cos)),near=(height/2/sc+320*sin)/cos,far=-height/2/sc/cos;
  const bound1=Math.abs(b)<1e-6?Infinity:Math.max((X+2200)/b,(X-4200)/b),bound2=Math.abs(a)<1e-6?Infinity:Math.max((-1700-Y)/a,(2700-Y)/a);
  let d=Math.min(near,bound1,bound2)-.00001;
  if(d<far)continue;
  const limit=Math.max(far,Math.abs(b)<1e-6?-Infinity:Math.min((X+2200)/b,(X-4200)/b),Math.abs(a)<1e-6?-Infinity:Math.min((-1700-Y)/a,(2700-Y)/a));
  if(d<limit)continue;
  if(d<near-.001)bottom=Math.min(height,Math.ceil(height/2+d*cos*sc));
  for(;d>=limit&&bottom>0;d-=zstep){
   const x=X-b*d,y=Y+a*d;
   if(laserOn){
    const floor=Math.round(height/2+d*cos*sc);
    if(x<400||x>=3400||y<300||y>=2300){bottom=Math.min(bottom,Math.max(0,floor));continue}
    const q=Math.floor((x-400)/25)+120*Math.floor((y-300)/25),o=q*4;
    const valid=Study.lidar[o+3]>=50, z=valid?Study.lidar[o+2]:0, v=Study.lidar[o+ll];
    const top=Math.max(0,Math.floor(height/2+(d*cos-z*sin)*sc));
    if(top>=bottom)continue;
    const tint=ls[ll===2?(v>=60?5:v>=30?4:v>=15?3:v>=6?2:v>0?1:0):Math.min(5,Math.floor(v/20))];
    for(let r=top;r<bottom;r++){
     const off=r*width+col;
     px[off]=!valid?((r+col)%8<2?0xff939998:0xfff0f3ef):r===top||z===0?tint:(0xff000000|((tint>>>1)&0x007f7f7f)+((tint>>>3)&0x001f1f1f));
     depthIndex[off]=N+R+q
    }
    bottom=top;continue
   }
   const isCore=x>=0&&x<W&&y>=0&&y<H;
   if(!isCore&&(x< -2200||x>=4200||y< -1700||y>=2700))continue;
   const j=isCore?at(x,y):((y+1700)>>1)*RW+((x+2200)>>1);
   if(!isCore&&rm[j]===7){bottom=Math.min(bottom,Math.max(0,Math.floor(height/2+d*cos*sc)));continue}
   const i=isCore?j:N+j,bl=isCore?buildings[j]:rb[j],tr=trees?(isCore?canopy[j]:rq[j]):0,z=bl||tr;
   const top=Math.max(0,Math.floor(height/2+(d*cos-z*sin)*sc));
   if(top>=bottom)continue;
   const sh=isCore?shade[j]:rs[j],delta=((i*16807^(i>>>4))&15)-7;
   let color;
   if(!isCore&&(extra||thermalView)){color=pack(179+delta,190+delta,194+delta)}else if(thermalView){
    const q=rank(x,y);color=q?heat[q]:(((Math.floor(x)+Math.floor(y))%8<3)?0xff969c98:0xfff5f4ed);
   }else if(extra){
    const q=oi[Math.floor(y/20)*120+Math.floor(x/20)];
    color=q===255?(((Math.floor(x)+Math.floor(y))%8<3)?0xff969c98:0xfff5f4ed):moist[clamp(Math.floor((q-60)/10),0,7)];
   }else if(tr){
    const cf=isCore?canopy:rq,ww=isCore?W:RW;
    const f=clamp(125+delta*2+tr*1.9+(cf[j-1]-cf[j+1])*12+(cf[j+ww]-cf[j-ww])*10-sh*64,62,222);
    color=pack(f*.55,f,f*.63)
   }else if(bl){
    const edge=isCore?(buildings[j-1]<bl-1||buildings[j+W]<bl-1):(rb[j-1]<bl-1||rb[j+RW]<bl-1),sk=sh?0:1;
    color=sh?pack(145+delta,166+delta,174+delta):edge?0xffc7cfce:pack(247+delta*.55,243+delta*.55,228+delta*.6)
   }else{
    const C=surfaces[isCore?land[j]:rm[j]]||surfaces[0],M=sh?.66:1;
    color=pack((C&255)*M+delta*.55,((C>>8)&255)*(sh?.73:1)+delta*.55,((C>>16)&255)*(sh?.83:1)+delta*.55)
   }
   let p=top*width+col;
   px[p]=color;depthIndex[p]=i;
   if(bottom>top+1){
    const sunny=isCore?buildings[j+1]<bl-1&&buildings[j-1]>=bl-1:rb[j+1]<bl-1&&rb[j-1]>=bl-1;
    const wall=sh?[83,106,122]:sunny?[189,195,193]:[115,138,150];
    const isWall=bl&&sin>.05&&bottom-top>1,unit=Math.max(.2,sc*sin),pattern=bl>=12&&unit>0.48;
    const tint=tr&&!extra&&!thermalView?pack(38,88+delta,62):color;
    for(let row=top+1;row<bottom;row++){
     p+=width;
     if(isWall){
      const zz=(row-top)/unit;
      const dark=pattern&&(zz%3.55<1.98)&&((Math.floor((x+y)*.55)%5)!==1);
      const f=dark?.79:1;
      px[p]=pack(wall[0]*f,wall[1]*f,wall[2]*f);
     }else px[p]=tint;
     depthIndex[p]=i
    }
   }
   bottom=top
  }
 }
 c.putImageData(out,0,0);back(c,width,height,k);c.save();c.scale(k,k);
 const site=laserOn?null:roads[s.site];
 if(archive&&s.labels&&[11,87].includes(s.site)){
  const other=roads[s.site===11?87:11],[u,v]=camera.project(other.x,other.y);
  if(u>15&&u<w-15&&v>15&&v<h-15){
   c.beginPath();c.arc(u,v,12,0,Math.PI*2);c.fillStyle=s.site===11?'#0a6057':'#a43321';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();
   c.fillStyle='white';c.font='bold 13px Arial';c.textAlign='center';c.fillText(s.site===11?'B':'A',u,v+4)
  }
 }
 if(site?.outline){
  c.lineJoin='round';
  for(const pts of site.outline){
   c.beginPath();for(let j=0;j<pts.length;j++){
    const A=camera.project(...pts[j]);if(j)c.lineTo(...A);else c.moveTo(...A)
   }
   c.closePath();c.strokeStyle='#132927dd';c.lineWidth=4;c.stroke();c.strokeStyle='#fff9da';c.lineWidth=2;c.stroke()
  }
 }
 function title(x,y,t,col,hilite=false){
  const [u,v]=camera.project(x,y);
  c.font=(hilite?'700 13px':'600 12px')+' "Segoe UI", Arial';
  const l=c.measureText(t).width+18;
  if(u<5||v<14||u>w-5||v>h-3)return;
  const under=hilite&&archive&&s.site===11&&v+68<h-64;
  if(!hilite&&(u+l/2>w-62||v<72||v>h-68||u<l/2))return;
  const tx=clamp(u-l/2,4,w-l-4),ty=clamp(v+(under?34:hilite?-58:-13),4,h-26);
  if(hilite){c.beginPath();c.moveTo(u,v);c.lineTo(u,v+(under?36:-36));c.strokeStyle='#172e30';c.lineWidth=2;c.stroke();c.fillStyle='#fffbec';c.beginPath();c.arc(u,v,6,0,7);c.fill();c.fillStyle=col;c.beginPath();c.arc(u,v,4,0,7);c.fill()}
  c.beginPath();c.roundRect(tx,ty,l,24,4);c.fillStyle=col;c.fill();c.fillStyle='white';c.textAlign='center';c.fillText(t,tx+l/2,ty+16);
 }
 const used=[];
 if(s.labels)for(const [x,y,t] of points){
  if(laserOn&&(x<400||y<300))continue;
  const [fx,fy]=camera.project(x,y);
  if(fx<66||fx>w-105||fy<85||fy>h-74||used.some(([i,j])=>Math.abs(i-fx)<143&&Math.abs(j-fy)<42))continue;
  if(!laserOn&&archive&&s.span<840&&Math.hypot(x-473,y-749)*scale<100)continue;
  if(site&&Math.hypot(site.x-x,site.y-y)*scale<142)continue;
  if(w<600&&!['MELBOURNE CBD','Yarra River','Treasury Gardens','Docklands','Melbourne Cricket Ground'].includes(t))continue;
  used.push([fx,fy]);
  title(x,y,t,'#143137ce')
 }
 if(site&&s.labels)title(site.x,site.y,(s.site===11?'A  ':s.site===87?'B  ':'')+site.n.split(' between ')[0].slice(0,31),site.h>30?'#a43321':'#0a6057',true);
 if(s.spot!=null){
  const p=info(s.spot),[x,y]=camera.project(p.x,p.y,archive?0:laserOn?(p.sample?.[3]>=50?p.sample[2]:0):(p.roof||(s.trees?p.tree:0)));
  c.strokeStyle='#fff';c.lineWidth=5;c.beginPath();c.arc(x,y,8,0,7);c.stroke();c.lineWidth=2;c.strokeStyle='#112d31';c.stroke()
 }
 c.restore();lastDraw=performance.now()
}
function point(x,y,w,h,canvas){
 const idx=depthIndex?.[Math.floor(y*canvas.height/h)*canvas.width+Math.floor(x*canvas.width/w)];
 if(idx==null||idx<0)return null;
 settings.spot=idx;if(!isLaser())settings.site=roads[street[idx]]?street[idx]:0;
 return idx
}
function info(idx){
 const s=settings;
 if(idx>=N){
  const k=idx>=N+R?idx-N-R:idx-N;
  const x=idx>=N+R?412.5+(k%120)*25:(k%RW)*2-2200,y=idx>=N+R?312.5+Math.floor(k/120)*25:Math.floor(k/RW)*2-1700;
  return {x,y,id:Math.floor((x+12600)/100)+170*Math.floor((4700+y)/100),roof:idx>=N+R?0:rb[k],tree:idx>=N+R?0:rq[k],sample:summary(x,y),region:true,ndmi:null,shade:rs?.[k]}
 }
 const x=idx%W,y=Math.floor(idx/W);
 const id=Math.floor((x+12600)/100)+170*Math.floor((4700+y)/100);
 const val=opt[s.month][Math.floor(y/20)*120+Math.floor(x/20)];
 return {x,y,id,sample:summary(x,y),rank:rank(x+.5,y+.5),roof:buildings[idx],tree:canopy[idx],ndmi:val===255?null:((val-100)/100).toFixed(2),street:street[idx],laser:laser[id],shade:shade?.[idx]||0}
}
function shift(dx,dy){
 const s=settings,{a,b,cos,scale}=camera;
 s.x=clamp(s.x-(a*dx-b*dy/cos)/scale,isPlan()?0:-2050,isPlan()&&!isLaser()?W:3900);
 s.y=clamp(s.y-(b*dx+a*dy/cos)/scale,isPlan()?0:-1570,isPlan()&&!isLaser()?H:2580);
}
return {frame,start,settings,summary,isLaser,point,info,zoomTo,shift,roads,laser,palette,tint,get loaded(){return !!thermal},get stats(){return stats},get camera(){return camera}}
})();
