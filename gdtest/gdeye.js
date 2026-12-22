/* Wisdom & Words: the automatic GD check's eyes, running on the student's own phone or computer.
   Finds every face in the video and, at the moments when someone is talking, measures whose mouth is
   moving. Uses Google's MediaPipe Face Landmarker (Apache 2.0), stored with the website in mp/.
   Nothing is uploaded: the video is read only on this device. No sign-in or key is needed. */
{
const BASE=new URL(window.WW_MP||"mp/",document.baseURI).href;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fl=null,od=null,loading=null;

function webgl(){try{const c=document.createElement("canvas");return!!(c.getContext("webgl2")||c.getContext("webgl"))}catch(e){return false}}
async function load(){
 if(fl)return fl;if(loading)return loading;
 if(!webgl()){const e=new Error("This browser has no WebGL");e.code="no_webgl";throw e}
 loading=(async()=>{
  const V=await import(BASE+"vision_bundle.mjs");
  const files=await V.FilesetResolver.forVisionTasks(BASE+"wasm");
  const opt=d=>({baseOptions:{modelAssetPath:BASE+"face_landmarker.task",delegate:d},runningMode:"IMAGE",numFaces:12,
   outputFaceBlendshapes:true,minFaceDetectionConfidence:0.35,minFacePresenceConfidence:0.35});
  let m=null;
  try{m=await V.FaceLandmarker.createFromOptions(files,opt("GPU"));m.detect(blank())}catch(e){try{m&&m.close()}catch(e2){}m=null}
  if(!m)m=await V.FaceLandmarker.createFromOptions(files,opt("CPU"));
  // the body finder (EfficientDet-Lite0, people only) finds students who sit sideways or turn away, whose faces the face finder can't see
  const bopt=d=>({baseOptions:{modelAssetPath:BASE+"efficientdet_lite0.tflite",delegate:d},runningMode:"IMAGE",maxResults:25,scoreThreshold:0.3,categoryAllowlist:["person"]});
  try{od=await V.ObjectDetector.createFromOptions(files,bopt("GPU"));od.detect(blank())}catch(e){try{od&&od.close()}catch(e2){}od=null}
  if(!od)try{od=await V.ObjectDetector.createFromOptions(files,bopt("CPU"))}catch(e){od=null}
  fl=m;return m;
 })();
 try{return await loading}catch(e){loading=null;throw e}
}
function blank(){const c=document.createElement("canvas");c.width=c.height=64;c.getContext("2d").fillRect(0,0,64,64);return c}

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// one face, in the crop's own 0..1 coordinates
function face(lm,bs,W,H){
 const P=i=>({x:lm[i].x*W,y:lm[i].y*H});
 const nose=P(1),l=P(234),r=P(454),top=P(10),chin=P(152),up=P(13),lo=P(14);
 const fw=Math.max(1,dist(l,r)),fh=Math.max(1,dist(top,chin));
 const b={};(bs&&bs.categories||[]).forEach(c=>b[c.categoryName]=c.score);
 return{x:nose.x,y:nose.y,w:fw,open:dist(up,lo)/fh,
  down:((b.eyeLookDownLeft||0)+(b.eyeLookDownRight||0))/2,shut:((b.eyeBlinkLeft||0)+(b.eyeBlinkRight||0))/2};
}
function detectAll(src,sx,sy,sw,sh,out){ // run on one part of a frame; push faces in frame pixels
 const S=Math.min(640,Math.max(sw,sh)),k=S/Math.max(sw,sh),c=document.createElement("canvas");
 c.width=Math.round(sw*k);c.height=Math.round(sh*k);c.getContext("2d").drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height);
 const r=fl.detect(c);(r.faceLandmarks||[]).forEach((lm,i)=>{const f=face(lm,r.faceBlendshapes&&r.faceBlendshapes[i],c.width,c.height);
  out.push({x:sx+f.x/k,y:sy+f.y/k,w:f.w/k})});
}
// every face in one picture: the whole picture, then overlapping tiles so small faces far from the camera are found too
async function facesIn(c,want){
 const W=c.width,H=c.height,out=[];detectAll(c,0,0,W,H,out);await sleep(0);
 // The face finder looks at each part shrunk to a small square, so a face far from the camera needs a small part to be seen:
 // tiles down to an eighth of the picture find faces about 25 pixels wide in a 1280 pixel frame. The finest tiles are skipped
 // once the picture already shows as many faces as the student said are in the group.
 for(const f of[0.5,0.3,0.2,0.13]){if(want&&f<0.3&&dedupe(out.slice(),W,H).length>=want)break;
  const T=Math.round(Math.max(W,H)*f),st=Math.round(T/2);
  for(let y=0;y<Math.max(1,H-T/2);y+=st){for(let x=0;x<Math.max(1,W-T/2);x+=st){const sw=Math.min(T,W-x),sh=Math.min(T,H-y);if(sw<T*0.5||sh<T*0.5)continue;detectAll(c,x,y,sw,sh,out)}await sleep(0)}
 }
 return dedupe(out,W,H);
}
// one entry per face: keep the largest of overlapping finds
function dedupe(out,W,H){out.sort((a,b)=>b.w-a.w);const keep=[];
 for(const f of out)if(!keep.some(k=>Math.hypot(k.x-f.x,k.y-f.y)<0.6*Math.max(k.w,f.w)))keep.push(f);
 return keep.map(f=>({x:f.x/W,y:f.y/H,w:f.w/W}));
}

/* every person's body in one picture, whichever way they face: the whole picture, then overlapping parts for people far away */
const iou=(a,b)=>{const x1=Math.max(a.x,b.x),y1=Math.max(a.y,b.y),x2=Math.min(a.x+a.w,b.x+b.w),y2=Math.min(a.y+a.h,b.y+b.h),i=Math.max(0,x2-x1)*Math.max(0,y2-y1);return i/(a.w*a.h+b.w*b.h-i+1e-9)};
async function bodiesIn(c){
 if(!od)return[];const W=c.width,H=c.height,out=[];
 for(const f of[1,0.5,0.33]){const T=f>=1?Math.max(W,H):Math.round(Math.max(W,H)*f),st=Math.round(T/2);
  for(let y=0;y<(f>=1?1:Math.max(1,H-T/2));y+=st){for(let x=0;x<(f>=1?1:Math.max(1,W-T/2));x+=st){
   const sw=f>=1?W:Math.min(T,W-x),sh=f>=1?H:Math.min(T,H-y);if(sw<10||sh<10)continue;
   const k=Math.min(1,640/Math.max(sw,sh)),cv=document.createElement("canvas");cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);cv.getContext("2d").drawImage(c,x,y,sw,sh,0,0,cv.width,cv.height);
   let r=null;try{r=od.detect(cv)}catch(e){r=null}
   ((r&&r.detections)||[]).forEach(d=>{const b=d.boundingBox,sc=d.categories&&d.categories[0]?d.categories[0].score:0;if(!b)return;
    // a body cut by the edge of a part is only partly seen there; the bigger part sees it whole
    if(f<1&&((b.originX<=2&&x>0)||(b.originY<=2&&y>0)||(b.originX+b.width>=cv.width-2&&x+sw<W)||(b.originY+b.height>=cv.height-2&&y+sh<H)))return;
    out.push({x:x+b.originX/k,y:y+b.originY/k,w:b.width/k,h:b.height/k,s:sc})});
  }await sleep(0)}
 }
 out.sort((a,b)=>b.s-a.s);const keep=[];
 for(const b of out)if(keep.every(k=>iou(b,k)<0.4&&!(b.x>=k.x-5&&b.y>=k.y-5&&b.x+b.w<=k.x+k.w+5&&b.y+b.h<=k.y+k.h+5)))keep.push(b);
 return keep.map(b=>({x:(b.x+b.w/2)/W,y:b.y/H,bw:b.w/W,bh:b.h/H,s:b.s}));
}
// one entry per person in a picture: the face when it can be seen, otherwise the head at the top of the body
function merge(faces,bodies,W,H){
 const out=faces.map(f=>({x:f.x,y:f.y,w:f.w,k:"f"})),bs=[];
 for(const b of bodies.slice().sort((a,c)=>c.s-a.s)){if(bs.some(k=>Math.abs(b.x-k.x)<0.35*Math.max(b.bw,k.bw)))continue;bs.push(b)}
 for(const b of bs){const x0=b.x-b.bw/2,x1=b.x+b.bw/2,y0=b.y,y1=b.y+b.bh*0.5;
  if(faces.some(f=>f.x>=x0&&f.x<=x1&&f.y>=y0-0.02&&f.y<=y1))continue;
  const hw=0.36*b.bw,hx=b.x,hy=b.y+0.6*hw*W/H;
  if(out.some(o=>Math.abs(o.x-hx)<1.2*Math.max(o.w,hw)&&Math.abs(o.y-hy)*H/W<2*Math.max(o.w,hw)))continue;
  out.push({x:hx,y:hy,w:hw,k:"b"})}
 return out;
}
const FOUND=new WeakMap(); // faces already found in a picture, so a second look with more pictures only reads the new ones
/* the group: people found in several pictures across the video (by face, or by body when the face is turned away), numbered from left to right */
async function roster(canvases,N,onp){
 await load();const per=[];
 for(let i=0;i<canvases.length;i++){if(onp)onp(i/canvases.length);const c=canvases[i];if(!FOUND.has(c)){const fs=await facesIn(c,N||0),bs=await bodiesIn(c);FOUND.set(c,merge(fs,bs,c.width,c.height))}per.push(FOUND.get(c))}
 const ar=canvases[0].height/canvases[0].width,cl=[];
 per.forEach((fs,i)=>fs.forEach(f=>{
  let best=null,bd=1e9;for(const k of cl){if(k.seen.has(i))continue;const d=Math.hypot(k.x-f.x,(k.y-f.y)*ar);if(d<Math.max(k.w,f.w)*1.2&&d<bd){bd=d;best=k}}
  if(best){best.n++;best.seen.add(i);best.xs.push(f.x);best.ys.push(f.y);best.ws.push(f.w);if(f.k==="f")best.nf++;if(i===0){best.x0=f.x;best.y0=f.y}}
  else cl.push({x:f.x,y:f.y,w:f.w,n:1,nf:f.k==="f"?1:0,seen:new Set([i]),xs:[f.x],ys:[f.y],ws:[f.w],x0:i===0?f.x:null,y0:i===0?f.y:null});
 }));
 const med=a=>a.slice().sort((p,q)=>p-q)[Math.floor(a.length/2)];
 cl.forEach(k=>{k.x=med(k.xs);k.y=med(k.ys);k.w=med(k.ws)});
 const need=canvases.length>=3?2:1;let P=cl.filter(k=>k.n>=need);
 if(P.length<2)P=cl.slice();
 // much smaller faces than the group's are usually people in the background
 const mw=med(P.map(k=>k.w).concat([0]));P=P.filter(k=>k.w>=mw*0.35);
 const lim=N?N+1:12;if(P.length>lim)P=P.sort((a,b)=>b.n-a.n||b.w-a.w).slice(0,lim);
 P.sort((a,b)=>a.x-b.x);
 return P.map((k,i)=>({p:i+1,x:k.x0!=null?k.x0:k.x,y:k.y0!=null?k.y0:k.y,w:k.w,cx:k.x,cy:k.y,looks:"",side:k.nf*2<k.n}));
}

/* one moment: a few pictures a quarter of a second apart; for each person, how much the mouth moves */
function seekTo(v,t){return new Promise((res,rej)=>{let done=false;const to=setTimeout(()=>{if(!done){done=true;rej(new Error("seek"))}},8000);v.addEventListener("seeked",()=>{if(done)return;done=true;clearTimeout(to);setTimeout(res,40)},{once:true});v.currentTime=t})}
const C=document.createElement("canvas");C.width=C.height=256;
const HC=document.createElement("canvas");HC.width=HC.height=48;const hg=HC.getContext("2d",{willReadFrequently:true});
function headGray(v,p){ // the head, small and grey, to see the jaw move when the face itself is turned away
 const W=v.videoWidth,H=v.videoHeight,S=clamp(p.w*W*1.6,24,Math.min(W,H)),sx=clamp(p.cx*W-S/2,0,W-S),sy=clamp(p.cy*H-S/2,0,H-S);
 hg.drawImage(v,sx,sy,S,S,0,0,48,48);const d=hg.getImageData(0,0,48,48).data,g=new Float32Array(48*48);
 for(let i=0;i<g.length;i++)g[i]=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];return g;
}
function motion(G){ // jaw movement: change in the lower half of the head, less general head movement in the upper half
 const reg=(a,b,y0,y1)=>{let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=10;x<38;x++){s+=Math.abs(a[y*48+x]-b[y*48+x]);n++}return s/n};
 const mean=a=>{let s=0;for(const x of a)s+=x;return s/a.length};
 let lo=0,up=0;for(let k=1;k<G.length;k++){const mu=Math.max(8,(mean(G[k])+mean(G[k-1]))/2);lo+=reg(G[k],G[k-1],26,44)/mu;up+=reg(G[k],G[k-1],4,22)/mu}
 lo/=G.length-1;up/=G.length-1;return Math.max(0,lo-0.7*up);
}
function oneFace(v,p){ // the person's own square of the picture, so small faces are seen large
 const W=v.videoWidth,H=v.videoHeight,fw=p.w*W,S=clamp(fw*3.2,64,Math.min(W,H)),sx=clamp(p.cx*W-S/2,0,W-S),sy=clamp(p.cy*H-S/2,0,H-S);
 const g=C.getContext("2d");g.drawImage(v,sx,sy,S,S,0,0,256,256);
 const r=fl.detect(C);let best=null,bd=1e9;
 (r.faceLandmarks||[]).forEach((lm,i)=>{const f=face(lm,r.faceBlendshapes&&r.faceBlendshapes[i],256,256),d=Math.hypot(f.x-128,f.y-128);if(d<bd&&d<256*0.38){bd=d;best=f}});
 if(!best)return null;
 const k=S/256;return{open:best.open,down:best.down,shut:best.shut,cx:(sx+best.x*k)/W,cy:(sy+best.y*k)/H,w:best.w*k/W};
}
async function look(v,t,dur,P,stop){
 await load();const K=6,step=0.25,t0=clamp(t-step*(K-1)/2,0,Math.max(0,dur-step*K-0.2)),S=P.map(()=>[]),GR=P.map(()=>[]);
 for(let j=0;j<K;j++){if(stop&&stop())return null;
  await seekTo(v,t0+j*step);
  P.forEach((p,i)=>{const f=oneFace(v,p);if(f){S[i].push(f);p.cx=p.cx*0.4+f.cx*0.6;p.cy=p.cy*0.4+f.cy*0.6;p.w=p.w*0.5+f.w*0.5}GR[i].push(headGray(v,p))});
  await sleep(0);
 }
 return S.map((s,pi)=>{if(s.length<3)return GR[pi].length>=3?{a:motion(GR[pi]),away:false,k:"m"}:null;
  const o=s.map(f=>f.open),m=o.reduce((a,x)=>a+x,0)/o.length,sd=Math.sqrt(o.reduce((a,x)=>a+(x-m)*(x-m),0)/o.length);
  let jd=0;for(let i=1;i<o.length;i++)jd+=Math.abs(o[i]-o[i-1]);jd/=o.length-1;
  const away=s.filter(f=>f.down>0.55||f.shut>0.6).length>=Math.ceil(s.length*0.66);
  return{a:sd+0.5*jd,away,k:"f"};
 });
}

/* after all moments: who was speaking at each one. Each person is judged against their own usual movement
   (median and spread over all moments, kept apart for face and jaw measures), so a student seen only from the side
   can be compared fairly with one who faces the camera. */
function decide(raw,M,P,how){
 const n=P.length,MIN=0.006,st=[];
 for(let i=0;i<n;i++){const o={};for(const k of["f","m"]){const xs=raw.map(r=>r&&r[i]&&r[i].k===k?r[i].a:null).filter(x=>x!=null).sort((a,b)=>a-b);
   if(xs.length>=4){const med=xs[Math.floor(xs.length/2)],dev=xs.map(x=>Math.abs(x-med)).sort((a,b)=>a-b)[Math.floor(xs.length/2)];o[k]={med,sd:Math.max(1.4826*dev,1e-4),floor:xs[Math.floor(xs.length*0.3)]}}}
  st.push(o)}
 const TH=how==="sound"?2.5:3;
 return raw.map((r,mi)=>{const m=M[mi],rec={s:m.s,e:m.e,t:m.t,sp:0,sure:false,also:[],away:[],faceless:[]};if(!r)return rec;
  const sc=[];
  r.forEach((x,i)=>{if(!x)return;if(x.k==="m")rec.faceless.push(i+1);if(x.away)rec.away.push(i+1);const S=st[i][x.k];if(!S)return;
   let z=(x.a-S.med)/S.sd;if(x.k==="f"&&x.a-0.8*S.floor<=MIN*0.5)z=Math.min(z,0); // a face that barely moved isn't talking
   sc.push({i,v:z})});
  sc.sort((a,b)=>b.v-a.v);
  if(sc.length&&sc[0].v>TH){const b=sc[0],s2=sc[1]?sc[1].v:0;rec.sp=b.i+1;rec.sure=b.v>=1.5*Math.max(s2,1.5);
   if(sc[1]&&s2>=0.85*b.v&&s2>3)rec.also.push(sc[1].i+1)}
  rec.away=rec.away.filter(p=>p!==rec.sp);
  return rec;
 });
}

window.WWEye=Object.freeze({load,roster,look,decide});
}
