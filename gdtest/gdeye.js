/* Wisdom & Words: the automatic GD check's eyes, running on the student's own phone or computer.
   Finds every face in the video and, at the moments when someone is talking, measures whose mouth is
   moving. Uses Google's MediaPipe Face Landmarker (Apache 2.0), stored with the website in mp/.
   Nothing is uploaded: the video is read only on this device. No sign-in or key is needed. */
{
const BASE=new URL(window.WW_MP||"mp/",document.baseURI).href;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fl=null,loading=null;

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

const FOUND=new WeakMap(); // faces already found in a picture, so a second look with more pictures only reads the new ones
/* the group: faces found in several pictures across the video, numbered from left to right */
async function roster(canvases,N,onp){
 await load();const per=[];
 for(let i=0;i<canvases.length;i++){if(onp)onp(i/canvases.length);const c=canvases[i];if(!FOUND.has(c))FOUND.set(c,await facesIn(c,N||0));per.push(FOUND.get(c))}
 const ar=canvases[0].height/canvases[0].width,cl=[];
 per.forEach((fs,i)=>fs.forEach(f=>{
  let best=null,bd=1e9;for(const k of cl){if(k.seen.has(i))continue;const d=Math.hypot(k.x-f.x,(k.y-f.y)*ar);if(d<Math.max(k.w,f.w)*1.2&&d<bd){bd=d;best=k}}
  if(best){best.n++;best.seen.add(i);best.xs.push(f.x);best.ys.push(f.y);best.ws.push(f.w);if(i===0){best.x0=f.x;best.y0=f.y}}
  else cl.push({x:f.x,y:f.y,w:f.w,n:1,seen:new Set([i]),xs:[f.x],ys:[f.y],ws:[f.w],x0:i===0?f.x:null,y0:i===0?f.y:null});
 }));
 const med=a=>a.slice().sort((p,q)=>p-q)[Math.floor(a.length/2)];
 cl.forEach(k=>{k.x=med(k.xs);k.y=med(k.ys);k.w=med(k.ws)});
 const need=canvases.length>=3?2:1;let P=cl.filter(k=>k.n>=need);
 if(P.length<2)P=cl.slice();
 // much smaller faces than the group's are usually people in the background
 const mw=med(P.map(k=>k.w).concat([0]));P=P.filter(k=>k.w>=mw*0.35);
 const lim=N?N+1:12;if(P.length>lim)P=P.sort((a,b)=>b.n-a.n||b.w-a.w).slice(0,lim);
 P.sort((a,b)=>a.x-b.x);
 return P.map((k,i)=>({p:i+1,x:k.x0!=null?k.x0:k.x,y:k.y0!=null?k.y0:k.y,w:k.w,cx:k.x,cy:k.y,looks:""}));
}

/* one moment: a few pictures a quarter of a second apart; for each person, how much the mouth moves */
function seekTo(v,t){return new Promise((res,rej)=>{let done=false;const to=setTimeout(()=>{if(!done){done=true;rej(new Error("seek"))}},8000);v.addEventListener("seeked",()=>{if(done)return;done=true;clearTimeout(to);setTimeout(res,40)},{once:true});v.currentTime=t})}
const C=document.createElement("canvas");C.width=C.height=256;
function oneFace(v,p){ // the person's own square of the picture, so small faces are seen large
 const W=v.videoWidth,H=v.videoHeight,fw=p.w*W,S=clamp(fw*3.2,64,Math.min(W,H)),sx=clamp(p.cx*W-S/2,0,W-S),sy=clamp(p.cy*H-S/2,0,H-S);
 const g=C.getContext("2d");g.drawImage(v,sx,sy,S,S,0,0,256,256);
 const r=fl.detect(C);let best=null,bd=1e9;
 (r.faceLandmarks||[]).forEach((lm,i)=>{const f=face(lm,r.faceBlendshapes&&r.faceBlendshapes[i],256,256),d=Math.hypot(f.x-128,f.y-128);if(d<bd&&d<256*0.38){bd=d;best=f}});
 if(!best)return null;
 const k=S/256;return{open:best.open,down:best.down,shut:best.shut,cx:(sx+best.x*k)/W,cy:(sy+best.y*k)/H,w:best.w*k/W};
}
async function look(v,t,dur,P,stop){
 await load();const K=6,step=0.25,t0=clamp(t-step*(K-1)/2,0,Math.max(0,dur-step*K-0.2)),S=P.map(()=>[]);
 for(let j=0;j<K;j++){if(stop&&stop())return null;
  await seekTo(v,t0+j*step);
  P.forEach((p,i)=>{const f=oneFace(v,p);if(f){S[i].push(f);p.cx=p.cx*0.4+f.cx*0.6;p.cy=p.cy*0.4+f.cy*0.6;p.w=p.w*0.5+f.w*0.5}});
  await sleep(0);
 }
 return S.map(s=>{if(s.length<3)return null;
  const o=s.map(f=>f.open),m=o.reduce((a,x)=>a+x,0)/o.length,sd=Math.sqrt(o.reduce((a,x)=>a+(x-m)*(x-m),0)/o.length);
  let jd=0;for(let i=1;i<o.length;i++)jd+=Math.abs(o[i]-o[i-1]);jd/=o.length-1;
  const away=s.filter(f=>f.down>0.55||f.shut>0.6).length>=Math.ceil(s.length*0.66);
  return{a:sd+0.5*jd,away};
 });
}

/* after all moments: who was speaking at each one, judged against each person's own resting mouth */
function decide(raw,M,P,how){
 const n=P.length,floor=[];
 for(let i=0;i<n;i++){const xs=raw.map(r=>r&&r[i]?r[i].a:null).filter(x=>x!=null).sort((a,b)=>a-b);floor.push(xs.length?xs[Math.floor(xs.length*0.3)]:0)}
 const MIN=0.006;
 return raw.map((r,mi)=>{const m=M[mi],rec={s:m.s,e:m.e,t:m.t,sp:0,sure:false,also:[],away:[]};if(!r)return rec;
  const sc=r.map((x,i)=>x?{i,v:x.a-floor[i]*0.8}:null).filter(Boolean).sort((a,b)=>b.v-a.v);
  r.forEach((x,i)=>{if(x&&x.away)rec.away.push(i+1)});
  if(!sc.length)return rec;
  const b=sc[0],s2=sc[1]?Math.max(0,sc[1].v):0;
  if(b.v>MIN||(how==="sound"&&b.v>MIN*0.5)){rec.sp=b.i+1;rec.sure=b.v>MIN&&b.v>=1.5*Math.max(s2,MIN*0.6);
   if(sc[1]&&s2>=0.85*b.v&&s2>MIN*2)rec.also.push(sc[1].i+1)}
  rec.away=rec.away.filter(p=>p!==rec.sp);
  return rec;
 });
}

window.WWEye=Object.freeze({load,roster,look,decide});
}
