'use strict';
// A CPU height-field renderer for the same canvas on desktop and mobile.
// The camera is orthographic. Geometry is in metres east and south in MGA zone 55.
const City=(()=>{
const W=2400,H=1600, N=W*H, [roads,laser]=StudyAreas, DEG=Math.PI/180;
const palette=['#d7e1dc','#1c4970','#327ca4','#5ba8b5','#9dccc1','#dfdfbe','#f5d894','#f8b565','#f58241','#d8462b','#8e1e37'];
const tint=['#8c543f','#cf8650','#ead3a1','#f6eed5','#b0d7b6','#67b0a7','#247b83','#134662'];
let buildings,land,street,canopy,treeCount,opt,thermal,camera,depthIndex,ready,queued=false,shade,shadeKey,stats={},lastDraw=0;
const settings={x:780,y:940,span:1530,pitch:52,bearing:13,mode:'form',month:0,trees:true,site:11,spot:null,labels:true};
const points=[[455,855,'Flinders Street Station'],[643,863,'Federation Square'],[1255,420,'Treasury Gardens'],[1631,284,'Fitzroy Gardens'],[1905,1063,'Melbourne Cricket Ground'],[815,510,'Collins Street'],[1496,1365,'Rod Laver Arena'],[840,984,'Yarra River'],[1061,957,'Birrarung Marr']];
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
 ready=Promise.all([load('shape',4),load('heat',11)]).then(([buf,t])=>{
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
 shadeKey=key
}
function zoomTo(id,focus=true){
 const s=settings,place=roads[id];if(!place)return;
 s.site=+id;s.spot=null;
 if(focus){s.x=place.x;s.y=place.y+(s.mode==='archive'?0: cLift());s.span= s.mode==='archive'?410:445;s.bearing=s.mode==='archive'?0:17;s.pitch=s.mode==='archive'?0:42}
 function cLift(){return -37}
}
function cameraFor(w,h){
 const s=settings,theta=s.bearing*DEG,ang=(s.mode==='archive'?0:s.pitch)*DEG;
 const a=Math.cos(theta),b=Math.sin(theta),cos=Math.cos(ang),sin=Math.sin(ang);
 const scale=Math.min(w,h*1.52)/s.span;
 return {a,b,cos,sin,scale,w,h,project:(x,y,z=0)=>[w/2+((x-s.x)*a+(y-s.y)*b)*scale,h/2+((-(x-s.x)*b+(y-s.y)*a)*cos-z*sin)*scale]}
}
function frame(canvas,fast=false){
 if(!thermal||!canvas.clientWidth)return;
 const s=settings,archive=s.mode==='archive',c=canvas.getContext('2d',{alpha:false});
 const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(fast?.8:Math.min(devicePixelRatio,1.7),(fast?730:1700)/Math.max(w,h));
 const width=Math.round(w*k),height=Math.round(h*k);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 camera=cameraFor(w,h);
 const {a,b,sin,cos,scale}=camera,sc=scale*k;
 const out=c.createImageData(width,height),px=new Uint32Array(out.data.buffer);
 const extra=s.mode==='moisture',thermalView=s.mode==='heat',trees=s.trees,oi=opt[s.month];
 depthIndex=new Int32Array(px.length).fill(-1);
 px.fill(colour('#dde5df'));if(!archive)light();
 // Each vertical ray visits the closest visible surface first. Hidden surfaces never overwrite it.
 for(let col=0;col<width;col++){
  const u=(col-width/2)/sc,X=s.x+u*a,Y=s.y+u*b;
  if(archive){
   for(let row=0;row<height;row++){
    const v=(row-height/2)/sc,x=X-b*v,y=Y+a*v;
    if(x<0||x>=W||y<0||y>=H)continue;
    const i=at(x,y),q=rank(x,y),o=row*width+col;
    depthIndex[o]=i;px[o]=q?heat[q]:(((row+col)%8<2)?0xff939998:0xfff0f3ef)
   }
   continue
  }
  let bottom=height;
  const zstep=Math.min(.76,.88/(sc*cos)),near=(height/2/sc+320*sin)/cos,far=-height/2/sc/cos;
  const bound1=Math.abs(b)<1e-6?Infinity:Math.max(X/b,(X-W)/b),bound2=Math.abs(a)<1e-6?Infinity:Math.max(-Y/a,(H-Y)/a);
  let d=Math.min(near,bound1,bound2)-.00001;
  if(d<far)continue;
  const limit=Math.max(far,Math.abs(b)<1e-6?-Infinity:Math.min(X/b,(X-W)/b),Math.abs(a)<1e-6?-Infinity:Math.min(-Y/a,(H-Y)/a));
  if(d<limit)continue;
  if(d<near-.001)bottom=Math.min(height,Math.ceil(height/2+d*cos*sc));
  for(;d>=limit&&bottom>0;d-=zstep){
   const x=X-b*d,y=Y+a*d;
   if(x<0||x>=W||y<0||y>=H)continue;
   const i=at(x,y),bl=buildings[i],tr=trees?canopy[i]:0,z=bl||tr;
   const top=Math.max(0,Math.floor(height/2+(d*cos-z*sin)*sc));
   if(top>=bottom)continue;
   const sh=shade[i],delta=((i*16807^(i>>>4))&15)-7;
   let color;
   if(thermalView){
    const q=rank(x,y);color=q?heat[q]:(((Math.floor(x)+Math.floor(y))%8<3)?0xff969c98:0xfff5f4ed);
   }else if(extra){
    const q=oi[Math.floor(y/20)*120+Math.floor(x/20)];
    color=q===255?(((Math.floor(x)+Math.floor(y))%8<3)?0xff969c98:0xfff5f4ed):moist[clamp(Math.floor((q-60)/10),0,7)];
   }else if(tr){
    const f=clamp(125+delta*2+tr*1.9+(canopy[i-1]-canopy[i+1])*15+(canopy[i+W]-canopy[i-W])*11-sh*64,62,222);
    color=pack(f*.55,f,f*.63)
   }else if(bl){
    const edge=buildings[i-1]<bl-1||buildings[i+W]<bl-1,sk=sh?0:1;
    color=sh?pack(145+delta,166+delta,174+delta):edge?0xffc7cfce:pack(247+delta*.55,243+delta*.55,228+delta*.6)
   }else{
    const C=surfaces[land[i]]||surfaces[0],M=sh?.66:1;
    color=pack((C&255)*M+delta*.55,((C>>8)&255)*(sh?.73:1)+delta*.55,((C>>16)&255)*(sh?.83:1)+delta*.55)
   }
   let p=top*width+col;
   px[p]=color;depthIndex[p]=i;
   if(bottom>top+1){
    const sunny=buildings[i+1]<bl-1&&buildings[i-1]>=bl-1;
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
 c.putImageData(out,0,0);c.save();c.scale(k,k);
 const site=roads[s.site];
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
 if(s.labels)for(const [x,y,t] of points){
  if(site&&Math.hypot(site.x-x,site.y-y)*scale<142)continue;
  if((w<600||s.span>1630)&&!['Federation Square','Treasury Gardens','Collins Street','Melbourne Cricket Ground'].includes(t))continue;
  title(x,y,t,'#143137ce')
 }
 if(site&&s.labels)title(site.x,site.y,(s.site===11?'A  ':s.site===87?'B  ':'')+site.n.split(' between ')[0].slice(0,31),site.h>30?'#a43321':'#0a6057',true);
 if(s.spot!=null){
  const i=s.spot,[x,y]=camera.project(i%W,Math.floor(i/W),archive?0:(buildings[i]||(s.trees?canopy[i]:0)));
  c.strokeStyle='#fff';c.lineWidth=5;c.beginPath();c.arc(x,y,8,0,7);c.stroke();c.lineWidth=2;c.strokeStyle='#112d31';c.stroke()
 }
 c.restore();lastDraw=performance.now()
}
function point(x,y,w,h,canvas){
 const idx=depthIndex?.[Math.floor(y*canvas.height/h)*canvas.width+Math.floor(x*canvas.width/w)];
 if(idx==null||idx<0)return null;
 settings.spot=idx;settings.site=roads[street[idx]]?street[idx]:0;
 return idx
}
function info(idx){
 const s=settings,x=idx%W,y=Math.floor(idx/W);
 const id=Math.floor((x+12600)/100)+170*Math.floor((4700+y)/100);
 const val=opt[s.month][Math.floor(y/20)*120+Math.floor(x/20)];
 return {x,y,id,rank:rank(x+.5,y+.5),roof:buildings[idx],tree:canopy[idx],ndmi:val===255?null:((val-100)/100).toFixed(2),street:street[idx],laser:laser[id],shade:shade?.[idx]||0}
}
function shift(dx,dy){
 const s=settings,{a,b,cos,scale}=camera;
 s.x=clamp(s.x-(a*dx-b*dy/cos)/scale,0,W);
 s.y=clamp(s.y-(b*dx+a*dy/cos)/scale,0,H);
}
return {frame,start,settings,point,info,zoomTo,shift,roads,laser,palette,tint,get loaded(){return !!thermal},get stats(){return stats},get camera(){return camera}}
})();
