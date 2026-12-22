/* Wisdom & Words: automatic GD check. The page measures when someone is talking from the
   video's sound, takes pictures at those moments, and Claude says who is speaking, numbered
   from left to right. Marks Participation, Listening Skills and Teamwork/Respect for everyone. */
{
const G=window.GDAPI;if(!G)throw new Error("gd.js must load first");
const $=s=>document.querySelector(s),{esc,fmt,dur2,clamp,RUB,BANDS,bandIx}=G;
const AUTO_RUB=RUB.filter(x=>["part","listen","team"].includes(x.k)),AUTO_MAX=AUTO_RUB.length*10;
let file=null,url=null,sample=null,busy=false,thumbs={},ctl=null,cancel=false;
const EYE=window.WWEye||null; // on this website Claude isn't here: the check runs on the phone itself (gdeye.js)
let local=false;
const PHONE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
// phones: read the whole file only when it is small and short, because decoding a long video's sound can use hundreds of MB
const canDecode=(f,dur)=>PHONE?f.size<=60e6&&dur<=300:f.size<=400e6;
function freeVideo(v){ // phones often have only one video decoder: let go of the visible video while another plays
 const s=v.getAttribute("src");if(!PHONE||!s)return()=>{};const t=v.currentTime||0;try{v.pause()}catch(e){}v.removeAttribute("src");try{v.load()}catch(e){}
 return()=>{v.addEventListener("loadedmetadata",()=>{try{v.currentTime=t}catch(e){}},{once:true});v.src=s};
}
async function ready(v){ // make sure a frame can be drawn (iPhones load nothing until the video has played)
 if(v.readyState>=2)return;const m=v.muted;v.muted=true;
 try{await Promise.race([v.play(),sleep(4000)]);v.pause()}catch(e){}v.muted=m;
 if(v.readyState<2)await new Promise((res,rej)=>{const t=setTimeout(()=>rej({code:"seek"}),8000);v.addEventListener("loadeddata",()=>{clearTimeout(t);res()},{once:true})});
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

$("#gdFile").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];if(!f)return;file=f;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);thumbs={};draw()});

const msg=(t,bad)=>{const e=$("#gdAmsg");e.textContent=t;e.classList.toggle("bad",!!bad)};
const prog=p=>{const b=$("#gdAbar");b.hidden=p==null;if(p!=null)$("#gdAprog").style.width=clamp(p,0,1)*100+"%"};

/* ---------- 1. when is someone talking? ---------- */
function bins(pairs,dur,step){ // pairs [t, rms] -> mean rms per bin
 const n=Math.max(1,Math.ceil(dur/step)),sum=new Float64Array(n),cnt=new Uint32Array(n);
 for(const[t,r]of pairs){const i=Math.min(n-1,Math.max(0,Math.floor(t/step)));sum[i]+=r;cnt[i]++}
 const out=[];let last=0;for(let i=0;i<n;i++){const v=cnt[i]?sum[i]/cnt[i]:last;out.push(v);last=v}return out;
}
function segments(rms,step){ // energy-based speech detection with a level set from this video
 const db=rms.map(r=>20*Math.log10(Math.max(r,1e-6))),srt=db.slice().sort((a,b)=>a-b),q=p=>srt[Math.min(srt.length-1,Math.floor(p*srt.length))];
 const lo=q(0.02),hi=q(0.9);if(hi-lo<8)return null; // no clear speech
 const thr=lo+0.35*(hi-lo),on=db.map((v,i)=>{const a=db[i-1]??v,b=db[i+1]??v;return[a,v,b].sort((x,y)=>x-y)[1]>thr});
 const seg=[];let s=-1;
 on.forEach((v,i)=>{if(v&&s<0)s=i;if(!v&&s>=0){seg.push([s*step,i*step]);s=-1}});if(s>=0)seg.push([s*step,on.length*step]);
 const m=[];for(const x of seg){const p=m[m.length-1];if(p&&x[0]-p[1]<1)p[1]=x[1];else m.push(x.slice())}
 return m.filter(x=>x[1]-x[0]>=1.5);
}
async function soundDecode(f,dur){
 const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC)throw new Error("no audio");
 const buf=await f.arrayBuffer(),rate=8000,ctx=new OAC(1,Math.max(1,Math.ceil(rate*(dur+1))),rate);
 const ab=await new Promise((res,rej)=>{const p=ctx.decodeAudioData(buf,res,rej);if(p&&p.then)p.then(res,rej)});
 const ch=ab.getChannelData(0),w=Math.round(ab.sampleRate*0.1),pairs=[];
 for(let i=0;i+w<=ch.length;i+=w){let s=0;for(let j=i;j<i+w;j++)s+=ch[j]*ch[j];pairs.push([i/ab.sampleRate,Math.sqrt(s/w)])}
 return pairs;
}
function soundLive(dur,onp){ // must start inside the tap: plays a hidden copy fast and listens to it
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return Promise.reject(new Error("no audio"));
 const v=document.createElement("video");v.src=url;v.playsInline=true;v.preload="auto";
 const ac=new AC(),src=ac.createMediaElementSource(v),an=ac.createAnalyser(),g=ac.createGain();
 an.fftSize=2048;g.gain.value=0;src.connect(an);an.connect(g);g.connect(ac.destination);
 const buf=new Float32Array(an.fftSize),pairs=[];
 ac.resume&&ac.resume();v.playbackRate=3;const started=v.play();
 return new Promise((res,rej)=>{
  let tk=0;const stop=(err)=>{clearInterval(tk);clearTimeout(to);try{v.pause()}catch(e){}try{ac.close()}catch(e){}v.removeAttribute("src");err?rej(err):res(pairs)};
  const to=setTimeout(()=>stop(pairs.length>50?null:new Error("timeout")),(dur/3*1.8+40)*1000);
  ctl={stop:()=>stop(new Error("stopped"))};
  let lastT=-1,lastAt=Date.now();
  Promise.resolve(started).then(()=>{v.playbackRate=3;tk=setInterval(()=>{an.getFloatTimeDomainData(buf);let s=0;for(const x of buf)s+=x*x;pairs.push([v.currentTime,Math.sqrt(s/buf.length)]);onp(v.currentTime/dur);
   if(v.currentTime!==lastT){lastT=v.currentTime;lastAt=Date.now()}else if(Date.now()-lastAt>8000)return stop(new Error("stalled")); // the phone stopped playing it
   if(v.ended||v.currentTime>=dur-0.3)stop()},60)},e=>stop(e||new Error("play")));
 });
}
function moments(seg,dur,budget){ // windows to look at: speech split into equal pieces, or even steps
 if(!seg||!seg.length){const W=Math.max(15,dur/budget),out=[];for(let s=0;s+W/2<dur;s+=W)out.push({s,e:Math.min(dur,s+W),t:s+Math.min(W,dur-s)/2});return out}
 const S=seg.reduce((a,x)=>a+x[1]-x[0],0);let W=clamp(S/budget,8,40),out;
 for(let k=0;k<8;k++){out=[];for(const[a,b]of seg){const n=Math.max(1,Math.round((b-a)/W)),w=(b-a)/n;for(let i=0;i<n;i++)out.push({s:a+i*w,e:a+(i+1)*w,t:a+(i+0.5)*w})}if(out.length<=budget)break;W*=1.25}
 if(out.length>budget){out.sort((a,b)=>(b.e-b.s)-(a.e-a.s));out=out.slice(0,budget).sort((a,b)=>a.s-b.s)}
 return out;
}

/* ---------- 2. pictures ---------- */
async function frameVideo(){ // the video on the page: a second copy needs a second decoder, which many phones don't have
 const v=G.video();try{v.pause()}catch(e){}
 if(v.readyState<1)await new Promise((res,rej)=>{const t=setTimeout(()=>rej({code:"seek"}),15000);v.addEventListener("loadedmetadata",()=>{clearTimeout(t);res()},{once:true})});
 await ready(v);return v}
function seekTo(v,t){return new Promise((res,rej)=>{let done=false;const to=setTimeout(()=>{if(!done){done=true;rej(new Error("seek"))}},8000);v.addEventListener("seeked",()=>{if(done)return;done=true;clearTimeout(to);setTimeout(res,80)},{once:true});v.currentTime=t})}
function grab(v,W){const s=Math.min(1,W/v.videoWidth),c=document.createElement("canvas");c.width=Math.round(v.videoWidth*s);c.height=Math.round(v.videoHeight*s);c.getContext("2d").drawImage(v,0,0,c.width,c.height);return c}
const jpeg=(c,q)=>new Promise(r=>c.toBlob(r,"image/jpeg",q));
async function pair(v,t,dur){ // two moments 0.6 s apart, stacked: mouths that move show who is talking
 await seekTo(v,clamp(t,0,dur-0.8));const a=grab(v,900);await seekTo(v,clamp(t+0.6,0,dur-0.2));const b=grab(v,900);
 const c=document.createElement("canvas");c.width=a.width;c.height=a.height*2+6;const x=c.getContext("2d");x.fillStyle="#f0cf7a";x.fillRect(0,0,c.width,c.height);x.drawImage(a,0,0);x.drawImage(b,0,a.height+6);
 return jpeg(c,0.72);
}

/* ---------- 3. ask Claude ---------- */
async function ask(prompt,images){
 for(let k=0;k<2;k++){try{return await sample.json(prompt,{modelTier:"default",images})}catch(e){if(e&&e.code==="rate_limited"&&k===0){msg("Claude is busy. Waiting 30 seconds, then trying once more…");await sleep(30000);continue}throw e}}
}
function roster(d){const P=(d&&Array.isArray(d.people)?d.people:[]).map((x,i)=>({p:i+1,x:clamp(+x.x||0,0,1),y:clamp(+x.y||0,0,1),looks:String(x.looks||"").slice(0,80)}));P.sort((a,b)=>a.x-b.x);P.forEach((x,i)=>x.p=i+1);return P}

async function run(){
 const st=G.st,dur=st.dur||(G.video().duration||0);
 if(!file||!url||!dur){msg("Open your GD video first (step 2).",true);return}
 if(!sample&&!EYE){msg("The automatic check needs you to be signed in to Claude. You can still mark your turns yourself, under Mark it yourself instead.",true);return}
 local=!sample;
 if(hearing){msg("Stop the words on screen first.",true);return}
 busy=true;cancel=false;$("#gdAuto").textContent="Stop the check";$("#gdAres").hidden=true;
 let pairs=null,how="sound",back=()=>{};
 const lp=p=>{prog(p*0.3);msg("Listening for when people talk… "+Math.round(p*100)+"%. The video plays silently at triple speed, so keep this page open.")};
 // sound first: small files are read directly; long or big videos (always on phones for a full GD) are played back quickly instead
 const dec=canDecode(file,dur);if(!dec)back=freeVideo(G.video());
 const live=dec?null:soundLive(dur,lp);if(live)live.catch(()=>{});
 try{
  if(local){prog(0.01);msg("Getting the face finder ready… The first time, this downloads about 19 MB, so it may take a minute.");try{await EYE.load()}catch(e){throw{code:e&&e.code==="no_webgl"?"no_webgl":"eye_load"}}if(cancel)throw{code:"stopped"}}
  msg("Listening for when people talk…");prog(0.02);
  try{pairs=live?await live:await soundDecode(file,dur)}catch(e){if(!live&&!cancel){back=freeVideo(G.video());try{pairs=await soundLive(dur,lp)}catch(e2){pairs=null}}else pairs=null}
  back();back=()=>{};if(cancel)throw{code:"stopped"};
  const seg=pairs?segments(bins(pairs,dur,0.5),0.5):null;if(!seg)how="even";
  let per=10,maxB=2e7;
  if(!local){let lim=null;try{lim=await sample.limits()}catch(e){}
   const L=lim&&lim.images;if(!L){throw{code:"no_images"}}
   per=Math.max(1,Math.min(10,L.maxCount||10));maxB=(L.maxInputBytes||2e7)*0.85;}
  const M=moments(seg,dur,local?(dur>600?48:36):(dur>600?40:30));
  prog(0.32);msg("Taking pictures of the whole group…");
  const v=await frameVideo();
  const over=[],GW=local?1920:1280;for(const f of[0.1,0.5,0.9]){if(cancel)throw{code:"stopped"};try{await seekTo(v,dur*f)}catch(e){throw{code:"seek"}}over.push(grab(v,GW))}
  const N=+st.n||8;
  if(local){
   msg("Finding everyone in the group…");
   for(const f of[0.3,0.7]){if(cancel)throw{code:"stopped"};try{await seekTo(v,dur*f)}catch(e){throw{code:"seek"}}over.push(grab(v,GW))}
   const fp=q=>{prog(0.32+0.06*q);msg(`Finding everyone in the group… picture ${Math.min(over.length,Math.floor(q*over.length)+1)} of ${over.length}`)};
   let P=await EYE.roster(over,N,fp);if(cancel)throw{code:"stopped"};
   if(P.length<N){ // someone may be turned away or hidden in these pictures: look at four more moments before giving up on them
    for(const f of[0.2,0.4,0.6,0.8]){if(cancel)throw{code:"stopped"};try{await seekTo(v,dur*f)}catch(e){break}over.push(grab(v,GW))}
    const P2=await EYE.roster(over,N,fp);if(cancel)throw{code:"stopped"};if(P2.length>P.length)P=P2}if(P.length<2)throw{code:"no_people",problem:""};
   thumbs={};const c0=over[0];P.forEach(x=>{const s=clamp(Math.round(x.w*c0.width*2.4),40,Math.min(c0.width,c0.height)),t=document.createElement("canvas");t.width=t.height=96;t.getContext("2d").drawImage(c0,clamp(x.x*c0.width-s/2,0,c0.width-s),clamp(x.y*c0.height-s/2,0,c0.height-s),s,s,0,0,96,96);thumbs[x.p]=t});
   const raw=[];
   for(let i=0;i<M.length;i++){if(cancel)throw{code:"stopped"};
    msg(`Watching who is speaking… ${i+1} of ${M.length} moments`);prog(0.38+0.55*i/M.length);
    let r2=null;try{r2=await EYE.look(v,M[i].t,dur,P,()=>cancel)}catch(e){if(e&&e.message==="seek"){if(raw.filter(x=>!x).length>=3)throw{code:"seek"}}else throw e}
    if(cancel)throw{code:"stopped"};raw.push(r2);
   }
   const seen=EYE.decide(raw,M,P,how);
   if(seen.filter(m=>m.sp).length<3)throw{code:"no_speaker"};
   prog(0.97);
   const people=P.map(x=>({p:x.p,x:x.x,y:x.y,looks:x.side?"Seen from the side or back":"",side:!!x.side}));
   const A=score(people,seen,dur,how);
   G.st.auto={file:G.st.file,at:Date.now(),dur,how,local:true,people,seen,res:A,me:null,words:null,wres:null,problem:""};G.save();
   const placed=seen.filter(m=>m.sp).length;
   prog(null);msg(`Done. This phone checked ${seen.length} moments across the GD, found ${people.length} ${people.length===1?"person":"people"} and could tell who was speaking in ${placed} of them.${people.length<N?` You said the group has ${N}: anyone missing was too small, turned away or hidden in the video. Change "People in the group" if ${N} isn't right.`:""} Find yourself by your picture and tap This is me, then send everyone's scorecards to the teacher below.`);draw();$("#gdAres").scrollIntoView({behavior:"smooth"});
   return;
  }
  const overB=await Promise.all(over.map(c=>jpeg(c,0.8)));
  msg("Claude is finding everyone in the group…");
  const r=await ask(`These are 3 pictures from one group discussion (GD) video in an Indian college, taken at the start, middle and end. The group should have about ${N} people.
Number every GD participant you can see from left to right in picture 1 as Person 1, Person 2, and so on. Leave out teachers or observers who are clearly not part of the discussion.
For each person give x and y, the centre of their face as fractions of the picture's width and height (0 to 1) in picture 1, and "looks": a few words to recognise them (clothing, hair, glasses). Describe only what is visible; never guess names, religion, caste or similar.
If the camera moves so much that seats change, or faces can't be seen, explain in "problem"; otherwise leave it empty.
Reply with only JSON: {"people":[{"x":0.1,"y":0.4,"looks":""}],"problem":""}`,overB);
  const P=roster(r);if(P.length<2)throw{code:"no_people",problem:String(r&&r.problem||"")};
  thumbs={};const c0=over[0];P.forEach(x=>{const s=Math.round(Math.min(c0.width,c0.height)*0.22),t=document.createElement("canvas");t.width=t.height=96;t.getContext("2d").drawImage(c0,clamp(x.x*c0.width-s/2,0,c0.width-s),clamp(x.y*c0.height-s/2,0,c0.height-s),s,s,0,0,96,96);thumbs[x.p]=t});
  const names=P.map(x=>`Person ${x.p} (about ${Math.round(x.x*100)}% from the left): ${x.looks||"no description"}`).join("\n");
  // pictures in batches
  const seen=[];let i=0,fails=0;
  while(i<M.length){if(cancel)throw{code:"stopped"};
   const batch=[],blobs=[];let bytes=0;
   while(i<M.length&&batch.length<per){msg(`Taking pictures… ${i+1} of ${M.length}`);prog(0.35+0.5*i/M.length);
    if(cancel)throw{code:"stopped"};
    let b=null;try{b=await pair(v,M[i].t,dur);fails=0}catch(e){if(++fails>=3)throw{code:"seek"}}if(b&&bytes+b.size<=maxB){batch.push(M[i]);blobs.push(b);bytes+=b.size}else if(b&&!blobs.length){i++;continue}else if(b)break;i++}
   if(!blobs.length)continue;
   msg(`Claude is checking who is speaking… ${Math.min(i,M.length)} of ${M.length} moments`);
   const d=await ask(`You are helping mark a group discussion (GD) from a video, for practice. The people in it, numbered from left to right:
${names}
Each of the ${blobs.length} pictures shows the same scene twice, 0.6 seconds apart: the top half first, then the bottom half. ${how==="sound"?"The sound shows that someone is talking at each of these moments.":"Someone may or may not be talking."}
For each picture, say which person is speaking: compare mouths between the top and bottom halves, and look for hand gestures and people turning towards one person. Use 0 if nobody is speaking or you can't tell, and set "sure" to false when you are guessing.
Also list people who are clearly not paying attention (looking at a phone, turned away, eyes closed) and people who seem to be talking at the same time as the main speaker.
Reply with only JSON: {"pics":[{"i":1,"speaker":0,"sure":true,"alsoTalking":[],"notAttending":[]}]} with one entry per picture, in order.`,blobs);
   if(cancel)throw{code:"stopped"};const pics=Array.isArray(d&&d.pics)?d.pics:[];
   batch.forEach((m,k)=>{const q=pics.find(x=>+x.i===k+1)||pics[k]||{};const ok=n=>Number.isInteger(+n)&&+n>=1&&+n<=P.length;
    seen.push({s:m.s,e:m.e,t:m.t,sp:ok(q.speaker)?+q.speaker:0,sure:q.sure!==false,also:(Array.isArray(q.alsoTalking)?q.alsoTalking:[]).filter(ok).map(Number),away:(Array.isArray(q.notAttending)?q.notAttending:[]).filter(ok).map(Number)})});
  }
  if(seen.length<4)throw{code:"too_few"};
  prog(0.95);
  const A=score(P,seen,dur,how);
  G.st.auto={file:G.st.file,at:Date.now(),dur,how,people:P,seen,res:A,me:null,words:null,wres:null,problem:String(r.problem||"").slice(0,200)};G.save();
  prog(null);msg(`Done. Claude checked ${seen.length} moments across the GD.${LS.ok(G.video())?" Next, tap Play the video with words on screen, below the scorecard, to mark Clarity and Content too.":""}`);draw();$("#gdAres").scrollIntoView({behavior:"smooth"});
 }catch(e){
  if(ctl)try{ctl.stop()}catch(x){}
  back();prog(null);const c=e&&e.code;try{window.dispatchEvent(new CustomEvent("gd-error",{detail:c||String(e&&(e.stack||e.message)||e)}))}catch(x){}
  if(c==="stopped"){msg("Stopped. You can start the check again, or mark your turns yourself, under Mark it yourself instead.");return}
  if(c==="no_webgl"){msg("This browser can't run the face finder, because its graphics support (WebGL) is switched off. Open this page in Chrome or Safari, or mark your turns yourself, under Mark it yourself instead.",true);return}
  if(c==="eye_load"){msg("The face finder couldn't be downloaded. Check the internet connection and tap the button again, or mark your turns yourself, under Mark it yourself instead.",true);return}
  if(c==="no_speaker"){msg("The check couldn't see whose mouth was moving in this video. Try a video where the camera stays still and everyone's face can be seen, or mark your turns yourself, under Mark it yourself instead.",true);return}
  if(c==="seek"){msg("This phone couldn't move through the video to take pictures. Try the automatic check on a laptop, or mark your turns yourself, under Mark it yourself instead.",true);return}
  msg(c==="not_granted"?"The automatic check needs your permission to ask Claude. Tap the button again and choose Allow.":c==="rate_limited"?"Too many requests to Claude right now. Try again in a few minutes.":c==="no_images"?"Your Claude account can't look at pictures here, so the automatic check can't run. Mark your turns yourself, under Mark it yourself instead.":c==="no_people"?(local?"The check couldn't find at least two faces in this video.":"Claude couldn't find the people in this video.")+(e.problem?" "+e.problem:"")+" Try a video where the camera stays still and shows everyone's face, or mark your turns below.":c==="image_rejected"?"Claude couldn't use the pictures from this video. Try another video, or mark your turns below.":c==="session_expired"?"Sign in to Claude again, then try.":c==="too_few"?"Too few pictures could be taken from this video. Try again, or mark your turns below.":"The automatic check couldn't finish. You can try again, or mark your turns yourself, under Mark it yourself instead.",true);
 }finally{busy=false;ctl=null;cancel=false;$("#gdAuto").textContent="Check the whole group automatically"}
}

/* ---------- 4. marks for everyone ---------- */
// written feedback for each person, from what was measured: talking time, turns, when they spoke, talking over others, looking at speakers
function feedback(m){
 const pct=v=>Math.round(v*100)+"%",good=[],fix=[];
 if(m.opened)good.push("Opened the discussion, which shows initiative.");
 if(m.n&&m.r>=0.7&&m.r<=1.8)good.push(`Took a fair share of the talking (${pct(m.share)}; fair for ${m.N} people is about ${pct(m.fair)}).`);
 if(m.n>=3)good.push(`Came in ${m.n} times, so stayed involved through the GD.`);
 if(m.thirds===3)good.push("Spoke in the beginning, the middle and the end.");
 else if(m.late&&m.n)good.push("Spoke near the end, where a summary or conclusion earns marks.");
 if(m.others>=3&&m.att>=0.9)good.push("Kept looking at the speakers while others talked.");
 if(m.n&&!m.over)good.push("Let others finish before speaking.");
 if(!m.n)fix.push("Wasn't seen speaking. Aim for at least 3 or 4 short turns of 20 to 40 seconds.");
 else if(m.r<0.7)fix.push(`Spoke less than a fair share (${pct(m.share)} of the talking). Come in more often with short points.`);
 if(m.r>1.8)fix.push(`Took much more than a fair share (${pct(m.share)}). Keep turns short and leave room for others.`);
 if(m.n===1)fix.push("Spoke only once. Come in again with a reply to someone or a new point.");
 if(m.over)fix.push(`Seemed to talk over others ${m.over===1?"once":m.over+" times"}. Wait for the speaker to finish.`);
 if(m.others&&m.att<0.8)fix.push(`Looked down or away in ${m.away} of ${m.others} moments while others spoke. Keep eye contact and nod.`);
 if(m.n&&!m.late)fix.push("Didn't speak near the end. Offer a short summary to close the GD.");
 if(m.n>=2&&m.thirds<2)fix.push("All turns came in one part of the GD. Spread them across the discussion.");
 if(!good.length)good.push(m.others&&m.att>=0.8?"Stayed with the group and watched the speakers.":"Took part in the GD from start to end.");
 if(!fix.length)fix.push("Add an example, a figure or a real case to each point to make it stronger.");
 return{good:good.slice(0,2),fix:fix.slice(0,2)};
}

function score(P,seen,dur,how){
 // Share of the talking is counted against all the talking the sound found, not only the moments a speaker could be named in:
 // when the page could place only a few moments, one short turn would otherwise look like far more than a fair share.
 const N=P.length,talk=seen.filter(m=>m.sp),placed=talk.reduce((a,m)=>a+m.e-m.s,0),heard=seen.reduce((a,m)=>a+m.e-m.s,0),total=(how==="sound"?Math.max(placed,0.5*heard):placed)||1,fair=1/N,sc=f=>clamp(Math.round(1+9*clamp(f,0,1)),1,10);
 const firstSp=talk.length?talk[0].sp:0;
 return P.map(x=>{
  const mine=seen.filter(m=>m.sp===x.p),sec=mine.reduce((a,m)=>a+m.e-m.s,0),share=sec/total,r=share/fair;
  const turns=[];mine.forEach(m=>{const t=turns[turns.length-1],idx=seen.indexOf(m);if(t&&t.last===idx-1&&m.s-t.e<3){t.e=m.e;t.last=idx}else turns.push({s:m.s,e:m.e,last:idx})});
  const n=turns.length,first=n?turns[0].s:null,thirds=new Set(turns.map(t=>Math.min(2,Math.floor((t.s+t.e)/2/dur*3)))).size,late=turns.some(t=>t.e>=dur*0.85);
  // listening is judged only at moments when this person's face could be seen
  const others=seen.filter(m=>m.sp&&m.sp!==x.p&&!(m.faceless||[]).includes(x.p)),away=others.filter(m=>m.away.includes(x.p)).length,att=others.length?1-away/others.length:1;
  const over=seen.filter(m=>m.sp!==x.p&&m.also.includes(x.p)).length,overR=others.length?over/others.length:0;
  const unsure=mine.filter(m=>!m.sure).length;
  const fp=n?(r<0.7?0.45*r/0.7:r<=1.8?0.45:Math.max(0.3,0.45-(r-1.8)*0.06))+(n>=3?0.25:n===2?0.15:0.08)+(firstSp===x.p||first<=dur*0.05?0.12:0)+(late?0.08:0)+0.1*thirds/3:0;
  const fl=0.65*att+(n>=2?0.2:n?0.1:0)+0.15*thirds/3,TOP=8; // from the video alone the top band can't be shown: it needs what was said
  const ft=((r<=1.8?0.3:Math.max(0,0.3-(r-1.8)*0.15))+0.3*clamp(1-overR*4,0,1)+0.25*att+(n>=2?0.15:n?0.08:0))*(n?1:0.6);
  const pct=v=>Math.round(v*100)+"%";
  const cat={
   part:{score:Math.min(TOP,sc(fp)),note:n?`Seen speaking ${n===1?"once":n+" times"}, about ${dur2(sec)} in all (${pct(share)} of the talking; a fair share for ${N} people is about ${pct(fair)}).${firstSp===x.p?" Opened the discussion.":""}${late?" Spoke near the end.":""}${x.side?" Seen from the side or back, so speaking was judged from head and jaw movement.":""}`:x.side?"Not seen speaking in the moments checked. Seen from the side or back, so short turns may have been missed.":"Not seen speaking in the moments checked."},
   listen:others.length>=3?{score:Math.min(TOP,sc(fl)),note:`Looked attentive in ${Math.round(att*others.length)} of ${others.length} moments while others spoke.`}:{score:null,note:x.side?"Not marked: this person's face was turned away from the camera for most of the GD, so listening couldn't be judged.":`Not marked: only ${others.length} ${others.length===1?"moment":"moments"} of others speaking could be checked, too few to judge listening.`},
   team:{score:Math.min(TOP,sc(ft)),note:`${r>1.8?"Took much more than a fair share of the talking. ":""}${over?`Seemed to talk over others ${over===1?"once":over+" times"}. `:"Not seen talking over others. "}Whether they valued others' opinions needs the words, so 8 is the highest mark from the video.`}
  };
  const tip=!n?"Speak at least 4 times: open with a clear point, then build on others.":r<0.7?"Speak a little more, in short turns of under a minute.":r>1.8?"Keep turns short and bring a quieter member in.":over?"Let the speaker finish before you start.":att<0.8?"Keep your eyes on whoever is speaking, and nod.":!late?"Speak again near the end, ideally to summarise.":"Add an example or a figure to your next point.";
  const R={v:2,p:x.p,cat,total:AUTO_RUB.reduce((a,k)=>a+(cat[k.k].score||0),0),turns:turns.map(t=>({s:Math.round(t.s*10)/10,e:Math.round(t.e*10)/10})),sec,share,n,first,unsure,tip};
  R.fb=feedback({n,r,share,fair,N,opened:firstSp===x.p,late,thirds,att,others:others.length,away,over,sec});return R;
 });
}

/* ---------- 5. words: heard from the video as it plays (computer, Chrome or Edge), or a pasted transcript ---------- */
const LS=window.WWListen||{ok:()=>false,why:()=>"",run:()=>({done:Promise.resolve({lines:[],err:"browser"}),stop(){}})};
let hearing=null;
const WW=window.WWWords||{parse:()=>({timed:false,lines:[],text:""}),at:()=>null,count:t=>String(t||"").trim().split(/\s+/).filter(Boolean).length};
function cats(A,R){const w=A.wres&&A.wres[R.p];const c=Object.assign({},R.cat);if(w){c.clarity=w.clarity;c.content=w.content}
 const list=RUB.filter(k=>c[k.k]&&c[k.k].score!=null);return{c,list,total:list.reduce((a,k)=>a+c[k.k].score,0),max:list.length*10,full:!!w}}
function wordsFor(A,s,e){return(A.words||[]).filter(w=>{const m=(w.s+w.e)/2;return m>=s-1&&m<=e+1}).map(w=>w.text).join(" ")}
function speakerAt(A,t){let best=0,d=1e9;for(const m of A.seen){if(t>=m.s-1&&t<=m.e+1){const x=Math.abs(m.t-t);if(m.sp&&x<d){d=x;best=m.sp}}}return best}
const who=p=>p?"Person "+p:"Someone";
function caption(){ // the transcript line being spoken, under the video, with the speaker's seat
 const c=$("#gdCap"),A=G.st.auto,v=G.video();if(!c||hearing)return;
 const L=A&&A.words&&A.words.length&&!v.paused?WW.at(A.words,v.currentTime):null;
 if(!L){c.hidden=true;return}c.hidden=false;c.querySelector("b").textContent=who(speakerAt(A,v.currentTime))+":";c.querySelector("span").textContent=" "+L.text;
}
["timeupdate","seeked","pause","play"].forEach(ev=>G.video().addEventListener(ev,caption));
function useWords(){
 const A=G.st.auto;if(!A)return;const ta=$("#gdTrIn");const raw=ta?ta.value:"";
 const P=WW.parse(raw);
 if(!P.timed){wmsg(WW.count(raw)?"This text has no times, so it can't be matched to people. Paste the transcript with its times, like 0:05 before each line.":"Paste the transcript first.",true);return}
 const n=P.lines.reduce((a,w)=>a+WW.count(w.text),0),last=P.lines[P.lines.length-1].s;
 if(n<30){wmsg("Too few words in this transcript to mark Clarity and Content.",true);return}
 if(A.dur&&last>A.dur+5){wmsg(`This transcript runs to ${fmt(last)}, but the video is only ${fmt(A.dur)} long. Check that it is for this video.`,true);return}
 A.words=P.lines;A.wsrc="paste";A.trText=raw.slice(0,60000);A.wres=null;G.save();draw();markWords();
}
function lmsg(t,bad){const e=$("#gdLmsg");if(e){e.textContent=t;e.classList.toggle("bad",!!bad)}}
function liveCap(p,text,fin){const c=$("#gdCap");if(!c)return;c.hidden=false;c.querySelector("b").textContent=who(p)+":";const s=c.querySelector("span");s.textContent=" "+text;s.classList.toggle("int",!fin)}
async function listen(){ // must start inside the tap
 const A=G.st.auto,v=G.video();if(!A||busy)return;
 if(hearing){hearing.stop();lmsg("Stopping…");return}
 if(!LS.ok(v)){lmsg(LS.why("browser"),true);return}
 const from=A.heard&&A.heardTo>3&&A.heardTo<(A.dur||1e9)-3?A.heardTo:0,keep=from?A.heard:[];
 try{v.currentTime=from}catch(e){}
 let nw=keep.reduce((a,w)=>a+WW.count(w.text),0),n=0;
 hearing=LS.run(v,{keep,
  onLive:(t,now)=>liveCap(speakerAt(A,now),t,false),
  onFinal:(L,all)=>{nw+=WW.count(L.text);liveCap(speakerAt(A,(L.s+L.e)/2),L.text,true);A.heard=all;A.heardTo=L.e;if(++n%3===0)G.save();lmsg(`Turning the voices into words… ${fmt(L.e)} of ${fmt(A.dur)} · ${nw} words so far. Keep the sound on and this tab open.`)}});
 const b=$("#gdLive");if(b)b.textContent="Stop";
 try{v.scrollIntoView({behavior:"smooth",block:"center"})}catch(e){}
 lmsg("Starting… the words appear under the video as people speak.");
 const r=await hearing.done;hearing=null;
 const c=$("#gdCap");if(c)c.hidden=true;
 const words=r.lines.reduce((a,w)=>a+WW.count(w.text),0);
 if(!r.lines.length){A.liveErr=r.err;G.save();draw();lmsg(LS.why(r.err)+" You can paste the words instead, below.",true);return}
 A.heard=r.lines;A.heardTo=Math.max(r.to||0,r.lines[r.lines.length-1].e);A.liveErr=null;
 const whole=v.ended||A.heardTo>=(A.dur||0)-5;
 if(!whole){G.save();draw();lmsg(`Stopped at ${fmt(A.heardTo)} of ${fmt(A.dur)}, with ${words} words. Tap the button to go on from there: everyone is marked once the whole video is heard.`);return}
 if(words<30){A.heard=null;A.heardTo=0;G.save();draw();lmsg(LS.why("none")+" You can paste the words instead, below.",true);return}
 A.words=r.lines;A.wsrc="heard";A.trText="";A.wres=null;A.heard=null;A.heardTo=0;G.save();draw();
 lmsg(`${words} words heard.`);await markWords();
}
function wmsg(t,bad){const e=$("#gdWmsg");if(e){e.textContent=t;e.classList.toggle("bad",!!bad)}}
async function markWords(){
 const A=G.st.auto;if(!A||!A.words)return;const say=(t,bad)=>(A.wsrc==="heard"?lmsg:wmsg)(t,bad);
 if(!sample){say("Clarity and Content are marked by Claude, so you need to be signed in to Claude.",true);return}
 const lines=A.words.map(w=>({p:speakerAt(A,(w.s+w.e)/2),...w}));
 const per={};lines.forEach(l=>{if(l.p)per[l.p]=(per[l.p]||0)+l.text.split(/\s+/).length});
 const who=Object.keys(per).filter(p=>per[p]>=15).map(Number);
 if(!who.length){say("The words couldn't be matched to people, so Clarity and Content aren't marked. You can type your words under Mark it yourself instead.",true);return}
 say("Claude is marking Clarity of Expression and Content Relevance from the words…");
 const tr=lines.map(l=>`[${fmt(l.s)}] ${l.p?"Person "+l.p:"Unknown"}: ${l.text}`).join("\n").slice(0,60000);
 const rub=RUB.filter(k=>k.k==="clarity"||k.k==="content").map(x=>`- ${x.k} (${x.name}): ${BANDS.map((B,i)=>`${B.n} ${B.lo}-${B.hi}: ${x.b[i]}`).join("; ")}`).join("\n");
 try{
  const d=await ask(`You are an experienced communication-skills trainer marking a group discussion (GD) in an Indian college, for practice. Topic: ${G.st.topic||"not given"}.
Below is a transcript of a room recording, ${A.wsrc==="heard"?"made by the browser's speech recognition from the video's sound as it played":"most likely made by an automatic captioning service such as YouTube's and pasted by a student"}, with each line matched to a person by seat (Person 1 is far left) from the times. Expect recognition mistakes, missing words and some lines given to the wrong person: do not mark spelling, grammar slips the recogniser may have caused, or broken sentences that look like recognition errors. Judge the ideas, how logically they are expressed, and relevance to the topic.
${tr}
Mark only these people: ${who.map(p=>"Person "+p).join(", ")}. Give each a whole number from 1 to 10 on this rubric. Be a strict, fair examiner: base each mark only on what that person said in the transcript and name it in the note; give 9 or 10 only when everything in the Excellent description is clearly shown; when unsure between two bands, choose the lower one; a person with only a few short lines can't show more than Satisfactory (5 or 6) for content.
${rub}
Reply with only JSON: {"people":[{"p":1,"clarity":{"score":0,"note":""},"content":{"score":0,"note":""}}]} where each note is one sentence about what that person actually said.`);
  const W={};(Array.isArray(d&&d.people)?d.people:[]).forEach(x=>{const p=+x.p;if(!who.includes(p))return;const g=k=>x[k]&&typeof x[k].score==="number"&&isFinite(x[k].score)?{score:clamp(Math.round(x[k].score),1,10),note:String(x[k].note||"").slice(0,240)}:null;const c=g("clarity"),t=g("content");if(c&&t)W[p]={clarity:c,content:t}});
  A.wres=W;G.save();draw();say(`Done: ${A.words.reduce((a,w)=>a+w.text.split(/\s+/).length,0)} words heard. Clarity and Content are marked for ${Object.keys(W).length} ${Object.keys(W).length===1?"person":"people"}, out of 50 in all.`);
 }catch(e){say("Claude couldn't mark the words just now. Try again, or type your words under Mark it yourself instead.",true)}
}

/* ---------- 6. show and use the result ---------- */
const clean=(t,n)=>String(t||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,n);
function prof(){try{return JSON.parse(localStorage.getItem("ww-student")||"{}")||{}}catch(e){return{}}}
// who: for another person in the group, the name and roll number the student typed by their picture
function linkFor(A,R,x,who){
 const K=cats(A,R),st=G.st,d=G.day(),nm=who?clean(who.name,50):String(st.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50),sc=clamp(K.total,0,K.max);
 const topic=String(st.topic||"Group discussion").replace(/[\n\r|]/g," ").replace(/\s+/g," ").trim().slice(0,60);
 const det=K.list.map(k=>k.short+" "+K.c[k.k].score+"/10").join("; ")+`; Automatic from video, Person ${x.p} of ${A.people.length} from left;${who?` sent for the group by ${clean(st.name,50)||"a group member"};`:""} rules v2;${moGet()?` teacher's total ${moGet()}: ${moConv(sc,K.max,moGet())}/${moGet()};`:""}${K.list.length<RUB.length?" "+RUB.filter(k=>!K.list.includes(k)).map(k=>k.short).join(" and ")+" not marked"+(K.full?"":" (need the words)"):""}${K.full?(A.wsrc==="heard"?" Clarity and Content from the words heard in the video":" Clarity and Content from a pasted transcript"):""}; seen speaking ${dur2(R.sec)} in ${R.n} ${R.n===1?"turn":"turns"}${R.fb?"; Went well: "+R.fb.good.join(" ")+" To improve: "+R.fb.fix.join(" "):""}`.slice(0,1400);
 const v={test:"GD: "+topic,day:String(d),name:nm,roll:who?groupRoll(who):String(st.roll||"").trim().slice(0,20),score:String(sc),of:String(K.max),wrong:det,code:`GDS|${d}|${nm}|${sc}/${K.max}|W:|${G.ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|gd-video")}`};
 const p=new URLSearchParams();for(const k in v)p.append("entry."+G.FORM.e[k],v[k]);p.append("submit","Submit");return G.FORM.url+"?"+p.toString();
}
// another person's row: their roll number, no email, and the sender's college, branch and year (the group is one class)
// the teacher's own total for the GD (for example 5 marks): each person's marks converted to it, to the nearest half mark
const MO_KEY="ww-gd-mo",MO_LIST=["5","10","15","20","25","30","40","45","50"];
function moGet(){let v=0;try{v=Math.round(+localStorage.getItem(MO_KEY)||0)}catch(e){}return v>=5&&v<=50?v:0}
const moConv=(sc,of,mo)=>Math.round(sc/of*mo*2)/2;
function moShow(){const sel=$("#gd_mo"),tx=$("#gd_moTxt");if(!sel)return;const mo=moGet(),own=mo&&!MO_LIST.includes(String(mo));
 sel.value=own?"own":String(mo);tx.hidden=!own&&tx.dataset.open!=="1";if(own&&document.activeElement!==tx)tx.value=mo}
function moSet(v){try{if(v)localStorage.setItem(MO_KEY,String(v));else localStorage.removeItem(MO_KEY)}catch(e){}moShow();draw()}
if($("#gd_mo")){$("#gd_mo").addEventListener("change",e=>{const v=e.target.value,tx=$("#gd_moTxt");if(v==="own"){tx.dataset.open="1";tx.hidden=false;tx.focus();return}tx.dataset.open="";moSet(+v)});
 $("#gd_moTxt").addEventListener("change",e=>{const v=Math.round(+e.target.value);if(v>=5&&v<=50){e.target.dataset.open="";moSet(v)}else e.target.value=moGet()||""});
 setTimeout(moShow,0)}
function groupRoll(who){const v=prof();return[clean(who.roll,20),"",clean(v.college,80),clean(v.branch,40),["I","II","III","IV"].includes(v.year)?v.year:""].join(" | ")}
function groupBox(A){
 const N=A.people.length,names=A.names||{},sent=A.sent||{};
 return`<details class="groupsend" id="gdGroup"${A.res.some(R=>R.p!==A.me&&!sent[R.p])?" open":""}><summary><b>Send everyone's scorecards to the teacher</b> <span class="small">(one phone for the whole group)</span></summary>
 <p class="small">Type each person's name by their picture, then tap Send on each row. Each tap opens a Google page that confirms the send, so come back to this page after each one. Your own row is sent from your card above, after you tap This is me.</p>
 <ol class="gsl">${A.res.map(R=>{const p=R.p,me=A.me===p,K=cats(A,R),nv=names[p]||{},sig=sent[p];
  return`<li data-gp="${p}"><span class="thumb" data-t2="${p}"></span><div class="gsf"><b>Person ${p}</b> <span class="small">${K.total}/${K.max}${moGet()?` = ${moConv(K.total,K.max,moGet())}/${moGet()}`:""}</span>${me?`<div class="small">You (${esc(G.st.name||"your name")}): send from your card above.</div>`:`<input data-gn="${p}" maxlength="50" placeholder="Full name" value="${esc(nv.name||"")}" aria-label="Full name of Person ${p}"><input data-gr="${p}" maxlength="20" placeholder="Roll number" value="${esc(nv.roll||"")}" aria-label="Roll number of Person ${p}">`}</div>
  ${me?"":`<button type="button" class="btn${sig?" alt":""}" data-gs="${p}">${sig?"Sent ✓ · Send again":"Send"}</button>`}</li>`}).join("")}</ol>
 <p class="small" id="gdGmsg" role="status"></p></details>`;
}
function draw(){
 const box=$("#gdAres"),A=G.st.auto;
 if(!A||!A.res){box.hidden=true;return}
 if(A.seen&&A.people&&A.res.some(R=>R.v!==2)){try{A.res=score(A.people,A.seen,A.dur||1,A.how);G.save()}catch(e){}} // marked with the old rules: mark again from the same moments
 if(A.local&&A.seen&&A.people&&A.res.some(R=>!R.fb)){try{A.res=score(A.people,A.seen,A.dur||1,A.how);G.save()}catch(e){}} // results saved before feedback existed
 const other=file&&A.file!==G.st.file;
 const d=A.dur||1;
 box.innerHTML=`<h4>Group scorecard: ${A.people.length} people, from left to right</h4>
 <p class="small">Marked from ${A.seen.length} moments of the video${A.how==="even"?", taken at even steps because the sound couldn't be read":""}. ${A.wres&&Object.keys(A.wres).length?"Clarity of Expression and Content Relevance come from "+(A.wsrc==="heard"?"the words heard in the video":"the pasted transcript")+"; anyone without enough words is marked out of "+AUTO_MAX+".":"Clarity of Expression and Content Relevance need the words, so each person here is marked out of "+AUTO_MAX+" until the words are added below."}${other?" These results are from a different video.":""}${A.problem?" Claude noted: "+esc(A.problem):""}</p>
 <div class="people">${A.res.map(R=>{const x=A.people[R.p-1]||{looks:""},me=A.me===R.p,K=cats(A,R);return`<div class="person${me?" me":""}" data-p="${R.p}">
  <div class="ph"><span class="thumb" data-t="${R.p}"></span><div><b>Person ${R.p}</b>${R.p===1?" <span class=\"small\">(far left)</span>":R.p===A.people.length?" <span class=\"small\">(far right)</span>":""}<div class="small">${esc(x.looks)}</div></div><span class="ptot">${K.total}<small>/${K.max}</small>${moGet()?`<span class="conv">= ${moConv(K.total,K.max,moGet())} out of ${moGet()}</span>`:""}</span></div>
  <div class="tl">${R.turns.map(t=>`<i style="left:${t.s/d*100}%;width:${Math.max(.6,(t.e-t.s)/d*100)}%"></i>`).join("")}</div>
  ${K.list.map(k=>{const c=K.c[k.k],b=bandIx(c.score);return`<div class="pm"><span>${esc(k.name)}</span><b>${c.score}<small>/10 · ${BANDS[b].n}</small></b></div><p class="small">${esc(c.note)}</p>`}).join("")}
  ${RUB.filter(k=>!K.list.includes(k)).map(k=>`<div class="pm"><span>${esc(k.name)}</span><b>–<small> not marked</small></b></div><p class="small">${esc(K.c[k.k]&&K.c[k.k].note||(k.k==="clarity"||k.k==="content"?"Needs the words: see below.":"Not marked."))}</p>`).join("")}
  ${R.fb?`<div class="fb"><b>Feedback</b><p class="small"><b>Went well:</b> ${R.fb.good.map(esc).join(" ")}</p><p class="small"><b>To improve:</b> ${R.fb.fix.map(esc).join(" ")}</p></div>`:""}
  <p class="small"><b>Tip:</b> ${esc(R.tip)}</p>
  ${me?`<div class="acts"><a class="btn" href="${esc(linkFor(A,R,x))}" target="_blank" rel="noopener" data-a="send">Send these marks (out of ${K.max})</a><button type="button" class="btn alt" data-a="words">${K.full?"Check my words and turns":"Add my words for all 5 marks"}</button></div><p class="small" data-m="${R.p}"></p>`:`<button type="button" class="mini" data-a="me">This is me</button>`}
 </div>`}).join("")}</div>
 ${groupBox(A)}
 ${!sample?`<div class="livebox"><h4>Clarity and Content, for all 5 marks</h4><p class="small">Clarity of Expression and Content Relevance are marked from what you said. Tap <b>This is me</b> on your own card, then <b>Add my words for all 5 marks</b>: your turns are filled in under Mark it yourself, you type what you said in each turn, and you get your full scorecard out of 50.</p></div>`:`<div class="livebox"><h4>Words on screen, for Clarity and Content</h4>
  ${LS.ok(G.video())?`<p class="small">Tap the button and the video plays ${A.heard&&A.heardTo>3?"from "+fmt(A.heardTo):"from the start"} with sound. What each person says appears under the video with their number, and Clarity of Expression and Content Relevance are marked for everyone when the video ends. Keep the sound on and this tab open: a 15 minute GD takes 15 minutes. Your browser's own speech service turns the sound into words, so the sound goes to Google or Microsoft for this, and some words will be misheard.</p>
  <button type="button" class="btn" id="gdLive">${hearing?"Stop":A.heard&&A.heardTo>3?"Go on with words from "+fmt(A.heardTo):A.words&&A.words.length?"Play again with words on screen":"Play the video with words on screen"}</button>`
  :`<p class="small">To see what everyone says as the video plays, turn on Live Caption: in Chrome on a computer, open Settings, then Accessibility, then Live Caption. On many Android phones, press a volume button, then tap the Live Caption icon under the volume slider. The words only show on your screen, so to mark Clarity of Expression and Content Relevance, paste a transcript with times below.</p>`}
  <p class="msg${A.liveErr?" bad":""}" id="gdLmsg" role="status">${A.liveErr?esc(LS.why(A.liveErr)+" You can paste the words instead, below."):""}</p></div>`}
 ${!sample?"":`<details class="wordsbox"${A.words&&A.words.length&&A.wsrc!=="heard"?" open":""}><summary><b>Paste the words</b> <span class="small">(a transcript with times)</span></summary>
  <p class="small">To mark Clarity of Expression and Content Relevance for everyone, you can also paste a transcript with times. A free way, on a laptop: upload the GD video to YouTube as Unlisted, wait until its automatic captions are ready (this can take a while after the upload), open the video, tap <b>…more</b> under it, then <b>Show transcript</b>. Select all the lines with their times, copy them and paste them here. A caption file (SRT or VTT) works too. Once added, each person's words show under the video as it plays.</p>
  <div class="fld"><label for="gdTrIn">Transcript with times</label><textarea id="gdTrIn" rows="6" placeholder="0:05&#10;I think electric vehicles are the future&#10;0:12&#10;I agree, and to add to that…">${esc(A.trText||"")}</textarea></div>
  <button type="button" class="btn alt" id="gdTrGo">Use this transcript</button><p class="msg" id="gdWmsg" role="status"></p>
  </details>`}
 ${A.words&&A.words.length?`<details class="trd"><summary>Words by person (${A.words.reduce((a,w)=>a+WW.count(w.text),0)})</summary><ol class="trl">${A.words.map(w=>`<li><span class="small">${fmt(w.s)}</span> <b>${esc(who(speakerAt(A,(w.s+w.e)/2)))}:</b> ${esc(w.text)}</li>`).join("")}</ol></details>`:""}
 ${A.local?`<p class="small hownote">How this works: the page measures how loud the sound is to find when someone is talking, then looks closely at every face at those moments, right here on this device, to see whose mouth is moving. Nothing is uploaded and no sign-in is needed. It can mix people up when faces are small, turned away or hidden, so check your own row against the video.</p>`:`<p class="small hownote">How this works: the page measures how loud the sound is to find when someone is talking, takes pictures at those moments, and Claude decides who is speaking from mouth movement and gestures. Claude doesn't hear the sound itself, and it can mix people up when faces are small, turned away or hidden. Check your own row against the video.</p>`}`;
 box.querySelectorAll(".thumb[data-t]").forEach(s=>{const t=thumbs[s.dataset.t];if(t)s.appendChild(t)});
 box.querySelectorAll(".thumb[data-t2]").forEach(s=>{const t=thumbs[s.dataset.t2];if(!t)return;const c=document.createElement("canvas");c.width=c.height=64;c.getContext("2d").drawImage(t,0,0,64,64);s.appendChild(c)});
 box.hidden=false;
}
$("#gdAres").addEventListener("click",e=>{
 const a=e.target.dataset.a,card=e.target.closest(".person");if(!a||!card)return;const p=+card.dataset.p,A=G.st.auto;if(!A)return;
 if(a==="me"){A.me=p;G.save();draw();return}
 if(a==="send"){const st=G.st;if(!String(st.name).trim()||!String(st.roll).trim()){e.preventDefault();const m=card.querySelector("[data-m]");if(m)m.textContent="Write your name and roll number in step 1 first.";$("#gd_"+(String(st.name).trim()?"roll":"name")).focus();return}
  setTimeout(()=>{const m=card.querySelector("[data-m]");if(m)m.textContent="✓ Sent. If you add your words below, send the full scorecard too."},300);return}
 if(a==="words"){const R=A.res.find(r=>r.p===p),x=A.people[p-1];
  G.apply(st=>{st.mark={x:x.x,y:x.y};st.n=String(clamp(A.people.length,4,12));st.turns=R.turns.map((t,i)=>({s:t.s,e:t.e,kind:i===0&&t.s<=Math.max(30,A.dur*0.05)?"start":"new",text:wordsFor(A,t.s,t.e).slice(0,3000)}))});
  const m=card.querySelector("[data-m]");if(m)m.textContent=`${R.turns.length} ${R.turns.length===1?"turn":"turns"} filled in below. Check each one against the video and ${A.words&&A.words.length?"correct the words from the transcript":"type what you said"}.`;
  const man=$("#gdMan");if(man)man.open=true;setTimeout(()=>$("#gdS4").scrollIntoView({behavior:"smooth"}),600);}
});
$("#gdAres").addEventListener("input",e=>{const t=e.target,A=G.st.auto;if(!A)return;const p=+(t.dataset.gn||t.dataset.gr);if(!p)return;
 A.names=A.names||{};const o=A.names[p]=A.names[p]||{};if(t.dataset.gn)o.name=clean(t.value,50);else o.roll=clean(t.value,20);G.save()});
$("#gdAres").addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-gs]");if(!b)return;const A=G.st.auto;if(!A)return;
 const p=+b.dataset.gs,R=A.res.find(r=>r.p===p),x=A.people[p-1],o=(A.names||{})[p]||{},m=$("#gdGmsg");
 const say=t=>{if(m)m.textContent=t};
 if(clean(o.name,50).length<2){say(`Type Person ${p}'s full name first.`);const i=$(`[data-gn="${p}"]`);if(i)i.focus();return}
 if(!String(G.st.name||"").trim()){say("Write your own name in step 1 first, so the teacher knows who sent the group's scorecards.");$("#gd_name").focus();return}
 const sig=String(R.total)+"|"+clean(o.name,50).toLowerCase(),A2=A.sent=A.sent||{};
 if(A2[p]===sig&&!b.dataset.arm){b.dataset.arm="1";b.textContent="Already sent. Tap again to send once more";setTimeout(()=>{if(b.isConnected&&b.dataset.arm){delete b.dataset.arm;b.textContent="Sent ✓ · Send again"}},6000);return}
 delete b.dataset.arm;
 const w=window.open(linkFor(A,R,x,{name:o.name,roll:o.roll}),"_blank","noopener");
 A2[p]=sig;G.save();b.textContent="Sent ✓ · Send again";b.classList.add("alt");
 const left=A.res.filter(r=>r.p!==A.me&&!A2[r.p]).length;say(`✓ Person ${p} (${clean(o.name,50)}) sent.${left?` ${left} more to send.`:" Everyone's scorecard is sent."}`)});
$("#gdAuto").addEventListener("click",()=>{if(!busy)return run();cancel=true;if(ctl)ctl.stop();msg("Stopping…")});
$("#gdAres").addEventListener("click",e=>{if(e.target.id==="gdTrGo")useWords();if(e.target.id==="gdLive")listen()});
draw();
(async()=>{const C=window.claude;if(!C||!C.use)return;try{sample=await C.use("sample")}catch(e){sample=null}
 const n=$("#gdAneed");if(n)n.textContent=sample?"":"The automatic check needs you to be signed in to Claude."})();
}
