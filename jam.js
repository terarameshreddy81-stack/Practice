/* Wisdom & Words: JAM (Just A Minute) and impromptu speech video scorecard, on the teacher's rubric.
   Time, pauses and speed are measured from the video's sound, Claude marks fluency and confidence from
   those and from pictures, and content, flow and language from the student's words: heard from the video by the
   browser's speech service (computer, Chrome or Edge), pasted, or typed. Nothing is uploaded. */
{
const G=window.GDAPI;if(!G)throw new Error("gd.js must load first");
const $=s=>document.querySelector(s),{esc,fmt,dur2,clamp,BANDS,bandIx}=G;
const WW=window.WWWords,KEY="wwjam-v1",TOTAL=50,MINW=20,MARKING="https://terarameshreddy81-stack.github.io/Practice/marking.html";
const WM=window.WWMarks;if(!WM)throw new Error("marks.js must load first");
const JAM_HOW=[["Fluency & Confidence","Pauses, talking time and speed, measured from the sound. Without your words it stops at 8 of 10."],["Content Relevance","Ideas that fit the topic, with examples or reasons. Needs your words."],["Logical Flow","An opening, points in order and a close, with linking words. Needs your words."],["Grammar & Vocabulary","Correct sentences and well-chosen words. Needs your words."],["Time Management","Your measured speaking time against the limit for this type of speech."]];
const JAM_PART="If a part can't be marked (Content, Flow and Language need your words), the others are scaled to the same total, and your result says so.";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const KINDS={jam1:{label:"JAM",lim:60,name:"JAM (Just A Minute)"},imp1:{label:"Impromptu",lim:60,name:"Impromptu, 1 minute"},imp2:{label:"Impromptu",lim:120,name:"Impromptu, 2 minutes"},imp3:{label:"Impromptu",lim:180,name:"Impromptu, 3 minutes"}};
const JR=[
 {k:"flu",name:"Fluency & Confidence",short:"Fluency",b:["Fluent and confident","Minor hesitation","Hesitant","Unclear"]},
 {k:"con",name:"Content Relevance",short:"Content",b:["Content highly relevant","Mostly relevant","Partially relevant","Off-topic"]},
 {k:"flow",name:"Logical Flow",short:"Flow",b:["Logical flow","Logical structure","Ideas lack clarity or flow","Lacks structure"]},
 {k:"lang",name:"Grammar & Vocabulary",short:"Language",b:["Excellent grammar and vocabulary","Few language errors","Some language errors","Frequent errors"]},
 {k:"time",name:"Time Management",short:"Time",b:["Within time limit","Slight time deviation","Exceeds or falls short of time","Major time mismanagement"]}];
const words=s=>String(s||"").toLowerCase().match(/[a-z0-9']+/g)||[];

let st={name:"",roll:"",kind:"jam1",topic:"",file:null,dur:0,snd:null,start:null,end:null,text:"",raw:"",lines:null,res:null,ai:null};
try{const v=JSON.parse(localStorage.getItem(KEY)||"null");if(v&&typeof v==="object")st=Object.assign(st,v)}catch(e){}
if(!KINDS[st.kind])st.kind="jam1";if(st.snd&&!st.snd.fail&&!st.snd.v)st.snd=null; /* measured with the old pause rule: measure again */if(!st.raw&&st.text)st.raw=st.text;delete st.heard;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let file=null,url=null,sample=null,busy=false;
const vid=$("#jamVid");

/* ---------- rubric shown at the top ---------- */
function drawJRub(){const MO=WM.get("jam"),e=WM.each(MO,JR.length);const t=$("#jamMoTab");if(t)t.innerHTML=WM.table(MO,JAM_HOW,{head:"Part",partial:JAM_PART,total:`Each is judged 1 to 10 on the bands below and counts for ${e=="1"?"1 mark":e+" marks"}. Add the 5 (50 in all), divide by ${50/MO} and round to a whole mark.`});
$("#jamRub").innerHTML=JR.map(x=>`<li><b>${esc(x.name)}</b><span>${e}</span><div class="bands">${BANDS.map((B,i)=>`<div><b>${B.n} (${B.lo}–${B.hi})</b>${esc(x.b[i])}</div>`).join("")}</div></li>`).join("")+`<li class="rubtot"><b>Total</b><span>${MO}</span></li>`}
drawJRub();WM.control($("#jamMo"),"jam",()=>{drawJRub();drawCard()});

/* ---------- details ---------- */
const F={name:"#jam_name",roll:"#jam_roll",kind:"#jam_kind",topic:"#jam_topic"};
for(const k in F){const e=$(F[k]);e.value=st[k]||"";e.addEventListener("input",()=>{st[k]=e.value;if(k==="kind"){st.res=null;st.ai=null;drawCard()}save();if(k==="kind")drawTime()})}
$("#jam_kind").addEventListener("change",e=>{st.kind=e.target.value;st.res=null;st.ai=null;save();drawTime();drawCard()});

/* ---------- open the video ---------- */
const vmsg=(t,bad)=>{const e=$("#jamVmsg");e.textContent=t;e.classList.toggle("bad",!!bad)};
$("#jamFile").addEventListener("change",e=>{
 const f=e.target.files&&e.target.files[0];if(!f)return;file=f;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);
 const same=st.file&&st.file.name===f.name&&st.file.size===f.size;
 if(!same){st.file={name:f.name,size:f.size};st.snd=null;st.start=null;st.end=null;st.res=null;st.ai=null;save()}
 vid.src=url;vid.hidden=false;vmsg("Loading the video…");
});
vid.addEventListener("loadedmetadata",()=>{
 st.dur=vid.duration||0;save();
 if(st.dur>420){vmsg(`This video is ${dur2(st.dur)} long. A JAM or impromptu video should show just you speaking, 1 to 3 minutes. Trim it, or set your start and stop times below.`,true)}
 else vmsg(`Video ready: ${dur2(st.dur)}.`);
 drawTime();if(!st.snd&&file)measure(false);
});
vid.addEventListener("error",()=>vid.getAttribute("src")&&vmsg("This video can't be played here. Try another video, or record it again with the phone's camera app.",true));

/* ---------- 1. speaking time and pauses, from the sound ---------- */
async function decodeSound(f,dur){
 const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC)throw new Error("no audio");
 const buf=await f.arrayBuffer(),rate=8000,ctx=new OAC(1,Math.max(1,Math.ceil(rate*(dur+1))),rate);
 const ab=await new Promise((res,rej)=>{const p=ctx.decodeAudioData(buf,res,rej);if(p&&p.then)p.then(res,rej)});
 const ch=ab.getChannelData(0),w=Math.round(ab.sampleRate*0.01),env=[];
 for(let i=0;i+w<=ch.length;i+=w){let s=0;for(let j=i;j<i+w;j++)s+=ch[j]*ch[j];env.push(s/w)}
 const lv=[];for(let i=0;i+10<=env.length;i+=10){let s=0;for(let j=i;j<i+10;j++)s+=env[j];lv.push(Math.sqrt(s/10))}
 return{lv,env:env.map(Math.sqrt)}; // a level for every 0.1 s, and a finer one for every 0.01 s
}
function peaks(env){ // syllables: loudness peaks every 0.01 s that stand out from the dips around them
 if(!env||env.length<100)return null;
 const db=env.map(r=>20*Math.log10(Math.max(r,1e-6))),sm=db.map((v,i)=>{let a=0,n=0;for(let j=Math.max(0,i-2);j<=Math.min(db.length-1,i+2);j++){a+=db[j];n++}return a/n});
 const srt=sm.slice().sort((a,b)=>a-b),q=p=>srt[Math.min(srt.length-1,Math.floor(p*srt.length))],lo=q(0.05),hi=q(0.99);if(hi-lo<10)return null;
 const thr=lo+0.4*(hi-lo),out=[];let last=-1,dip=1e9;
 for(let i=1;i<sm.length-1;i++){
  dip=Math.min(dip,sm[i]);
  let top=sm[i]>thr;for(let j=Math.max(0,i-4);top&&j<=Math.min(sm.length-1,i+4);j++)if(sm[j]>sm[i]||(sm[j]===sm[i]&&j<i))top=false;
  if(!top)continue;
  if(last>=0&&(i-last<10||Math.min(sm[last],sm[i])-dip<2)){if(sm[i]>sm[last]){last=i;out[out.length-1]=i/100}dip=1e9;continue}
  out.push(i/100);last=i;dip=1e9;
 }
 return out;
}
function liveSound(dur,onp){ // must start inside a tap: plays a silent copy at double speed and listens to it
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return Promise.reject(new Error("no audio"));
 const v=document.createElement("video");v.src=url;v.playsInline=true;v.preload="auto";
 const ac=new AC(),src=ac.createMediaElementSource(v),an=ac.createAnalyser(),g=ac.createGain();
 an.fftSize=2048;g.gain.value=0;src.connect(an);an.connect(g);g.connect(ac.destination);
 const buf=new Float32Array(an.fftSize),pairs=[];ac.resume&&ac.resume();v.playbackRate=2;const started=v.play();
 return new Promise((res,rej)=>{let tk=0;
  const stop=err=>{clearInterval(tk);clearTimeout(to);try{v.pause()}catch(e){}try{ac.close()}catch(e){}v.removeAttribute("src");
   if(err)return rej(err);const n=Math.ceil(dur*10),lv=new Array(n).fill(0),c=new Array(n).fill(0);for(const[t,r]of pairs){const i=Math.min(n-1,Math.floor(t*10));lv[i]+=r;c[i]++}
   let last=0;res(lv.map((x,i)=>{const y=c[i]?x/c[i]:last;last=y;return y}))};
  const to=setTimeout(()=>stop(pairs.length>40?null:new Error("timeout")),(dur/2*1.8+30)*1000);
  let lastT=-1,lastAt=Date.now();
  Promise.resolve(started).then(()=>{v.playbackRate=2;tk=setInterval(()=>{an.getFloatTimeDomainData(buf);let s=0;for(const x of buf)s+=x*x;pairs.push([v.currentTime,Math.sqrt(s/buf.length)]);onp&&onp(v.currentTime/dur);
   if(v.currentTime!==lastT){lastT=v.currentTime;lastAt=Date.now()}else if(Date.now()-lastAt>8000)return stop(new Error("stalled"));
   if(v.ended||v.currentTime>=dur-0.2)stop()},50)},e=>stop(e||new Error("play")));
 });
}
function analyse(lv){ // levels every 0.1 s -> when the speaker talked, and the pauses
 if(!lv||lv.length<20)return null;
 const db=lv.map(r=>20*Math.log10(Math.max(r,1e-6))),srt=db.slice().sort((a,b)=>a-b),q=p=>srt[Math.min(srt.length-1,Math.floor(p*srt.length))];
 const lo=q(0.05),hi=q(0.95),range=hi-lo;if(range<10)return null; // speech and silence can't be told apart
 // Speech must be well above the quietest sound AND within 12 dB of the speaker's usual loudness. Phones raise the background
 // noise in every pause, and the old rule took that noise for speech, so real pauses were missed.
 const top=q(0.9),thr=Math.max(lo+0.3*range,top-12),on=db.map((v,i)=>[db[i-1]??v,v,db[i+1]??v].sort((a,b)=>a-b)[1]>thr);
 let runs=[],s=-1;on.forEach((v,i)=>{if(v&&s<0)s=i;if(!v&&s>=0){runs.push([s,i]);s=-1}});if(s>=0)runs.push([s,on.length]);
 runs=runs.filter(r=>r[1]-r[0]>=2&&Math.max(...db.slice(r[0],r[1]))>=top-10).map(r=>[r[0]/10,r[1]/10]); // short or faint bursts (a cough, a bench, a far voice) aren't speech
 const m=[];for(const r of runs){const p=m[m.length-1];if(p&&r[0]-p[1]<0.3)p[1]=r[1];else m.push(r.slice())}
 runs=m;if(!runs.length)return null;
 const pauses=[],sp=[],rd=x=>Math.round(x*10)/10;for(let i=1;i<runs.length;i++){const g=runs[i][0]-runs[i-1][1];if(g>=1)pauses.push([rd(runs[i-1][1]),rd(runs[i][0])]);else if(g>=0.5)sp.push([rd(runs[i-1][1]),rd(runs[i][0])])}
 return{v:2,range:Math.round(range),start:runs[0][0],end:runs[runs.length-1][1],voiced:Math.round(runs.reduce((a,r)=>a+r[1]-r[0],0)*10)/10,pauses,sp};
}
async function measure(tap){
 if(!file||busy)return;const dur=st.dur||vid.duration||0;if(!dur)return;
 const big=MOBILE?file.size>60e6||dur>300:file.size>400e6; // phones: reading a big file at once can freeze the page
 const tm=$("#jamTmsg");
 if(big&&!tap){tm.textContent="This video is long or large for a phone, so tap Measure my speaking time. It plays silently at double speed.";$("#jamMeasure").hidden=false;return}
 busy=true;$("#jamMeasure").hidden=true;tm.textContent="Measuring your speaking time from the sound…";
 let lv=null;
 let pk=null;
 let back=()=>{};
 if(big&&MOBILE){const s=vid.getAttribute("src"),t=vid.currentTime||0;try{vid.pause()}catch(e){}vid.removeAttribute("src");try{vid.load()}catch(e){}back=()=>{vid.addEventListener("loadedmetadata",()=>{try{vid.currentTime=t}catch(e){}},{once:true});vid.src=s}} // one video decoder at a time
 try{if(big)lv=await liveSound(dur,p=>tm.textContent=`Measuring your speaking time from the sound… ${Math.round(clamp(p,0,1)*100)}%`);else{const d=await decodeSound(file,dur);lv=d.lv;pk=peaks(d.env)}}catch(e){lv=null}
 busy=false;const a=analyse(lv);back();if(a&&pk)a.peaks=pk.map(t=>Math.round(t*100)/100);
 if(!a){st.snd={fail:true};tm.textContent="The sound couldn't be measured, so pauses aren't counted. Check your start and stop times below.";$("#jamMeasure").hidden=false;$("#jamMeasure").textContent="Try measuring again";save();drawTime();return}
 st.snd=a;st.start=Math.max(0,Math.floor(a.start*10)/10);st.end=Math.min(dur,Math.ceil(a.end*10)/10);st.res=null;st.ai=null;save();tm.textContent="";drawTime();drawCard();
}
$("#jamMeasure").addEventListener("click",()=>{if(live){$("#jamTmsg").textContent="Stop the words on screen first.";return}measure(true)});
const parseT=v=>{v=String(v||"").trim();const m=v.match(/^(\d+):(\d{1,2}(?:\.\d)?)$/);if(m)return+m[1]*60+ +m[2];const n=parseFloat(v);return isFinite(n)?n:null};
function span(){const d=st.dur||0,s=st.start??0,e=st.end??d;return{s,e,t:Math.max(0,e-s)}}
function drawTime(){
 const box=$("#jamTime");if(!st.dur){box.hidden=true;return}box.hidden=false;
 const K=KINDS[st.kind],S=span(),a=st.snd&&!st.snd.fail&&st.snd.range>=14?st.snd:null,P=a?a.pauses.filter(p=>p[0]>=S.s-0.5&&p[1]<=S.e+0.5):[],noisy=st.snd&&!st.snd.fail&&!a;
 $("#jam_start").value=fmt(S.s);$("#jam_end").value=fmt(S.e);
 $("#jamTsum").innerHTML=`<b>${dur2(Math.round(S.t))}</b> of speaking against a limit of ${dur2(K.lim)}${a?`, with ${P.length} ${P.length===1?"pause":"pauses"} of 1 second or more`:""}. ${a?"Measured from the sound.":noisy?"Measured from the sound, but the background is too loud to count pauses.":"Set from the whole video, because the sound wasn't measured."}`;
}
["#jam_start","#jam_end"].forEach(id=>$(id).addEventListener("change",e=>{const v=parseT(e.target.value),d=st.dur||0;
 if(v==null||v<0||v>d+0.5){e.target.classList.add("badin");return}e.target.classList.remove("badin");
 if(id==="#jam_start")st.start=Math.min(v,(st.end??d)-1);else st.end=Math.max(v,(st.start??0)+1);st.res=null;st.ai=null;save();drawTime();drawCard()}));

/* ---------- 2. the words: typed, or pasted with or without times ---------- */
const ta=$("#jamText");ta.value=st.raw||st.text||"";
const wmsg=(t,bad)=>{const e=$("#jamWmsg");e.textContent=t;e.classList.toggle("bad",!!bad)};
const hasWords=()=>words(st.text).length>=MINW;
function srcText(){return st.lines&&st.lines.length?(st.heardW?"heard from the video by the browser's speech recognition":"pasted from a transcript with times"):"typed or pasted by the student"}
function drawWc(){const n=words(st.text).length;$("#jamWc").textContent=n?`${n} words · ${srcText()}${n<MINW?` · at least ${MINW} are needed to mark them`:""}${st.lines&&st.lines.length?" · they show under the video as it plays":""}`:""}
function readWords(){
 const P=WW?WW.parse(ta.value):{timed:false,lines:[],text:ta.value};
 st.raw=ta.value;st.text=P.timed?P.lines.map(l=>l.text).join(" "):P.text;st.lines=P.timed?P.lines:null;
 if(P.timed&&(!st.snd||st.snd.fail)&&P.lines.length){const s0=Math.max(0,P.lines[0].s),e0=P.lines[P.lines.length-1].e;if(e0-s0>5&&st.dur){st.start=s0;st.end=Math.min(st.dur,e0);drawTime()}}
}
ta.addEventListener("input",()=>{readWords();if(!st.lines)st.heardW=false;st.res=null;st.ai=null;save();drawWc();drawCard()});
ta.addEventListener("paste",()=>{st.heardW=false});
const LS=window.WWListen;let live=null;
const lmsg=(t,bad)=>{const e=$("#jamLmsg");if(e){e.textContent=t;e.classList.toggle("bad",!!bad)}};
function liveCap(t,fin){const c=$("#jamCap");c.hidden=false;const s=c.querySelector("span");s.textContent=t;s.classList.toggle("int",!fin)}
async function listen(){ // must start inside the tap
 const b=$("#jamListen");
 if(live){live.stop();lmsg("Stopping…");return}
 if(busy){lmsg("Wait until the check has finished.",true);return}
 if(!vid.src||!st.dur){lmsg("Open your video first, in step 2.",true);return}
 if(!LS||!LS.ok(vid)){lmsg(LS?LS.why("browser"):"This browser can't turn a video's sound into words.",true);return}
 try{vid.currentTime=0}catch(e){}
 let n=0;
 live=LS.run(vid,{onLive:t=>liveCap(t,false),onFinal:L=>{n+=LS.count(L.text);liveCap(L.text,true);lmsg(`Turning your voice into words… ${fmt(L.e)} · ${n} words so far. Keep the sound on.`)}});
 b.textContent="Stop";lmsg("Starting… your words appear under the video as you speak.");
 const r=await live.done;live=null;b.textContent="Play my video with words on screen";$("#jamCap").hidden=true;
 if(!r.lines.length){lmsg(LS.why(r.err)+" You can type or paste your words instead.",true);return}
 ta.value=r.lines.map(l=>`[${fmt(l.s)}] ${l.text}`).join("\n");readWords();st.heardW=!!(st.lines&&st.lines.length);st.res=null;st.ai=null;save();drawWc();drawCard();
 lmsg(`${n} words heard${vid.ended?"":`, up to ${fmt(r.to)}`}. Check them below and correct any misheard words, then tap Check my speech automatically.`);
}
$("#jamListen").addEventListener("click",listen);
(()=>{const ok=LS&&LS.ok(vid),b=$("#jamListen"),n=$("#jamLnote");b.hidden=!ok;if(n)n.textContent=ok?"Plays your video with sound and turns your voice into words as it plays, using your browser's own speech service (the sound goes to Google or Microsoft for this). Some words will be misheard, so check them.":"To see what everyone says as the video plays, turn on Live Caption: in Chrome on a computer, open Settings, then Accessibility, then Live Caption. On many Android phones, press a volume button, then tap the Live Caption icon under the volume slider. The words only show on your screen, so add them here as well, in one of these ways."})();
function caption(){const c=$("#jamCap");if(live)return;const L=st.lines&&st.lines.length&&!vid.paused&&WW?WW.at(st.lines,vid.currentTime):null;if(!L){c.hidden=true;return}c.hidden=false;c.querySelector("span").textContent=L.text}
["timeupdate","seeked","pause","play"].forEach(ev=>vid.addEventListener(ev,caption));

/* ---------- 3. marks ---------- */
function timeScore(t,lim){ // Time Management: 10 within 5% of the limit; 1 mark off for every further 6% short, or 4% over (speaking past the bell counts a little more)
 const d=(t-lim)/lim,off=Math.abs(d)<=0.05?0:d<0?(-d-0.05)/0.06:(d-0.05)/0.04;
 return clamp(Math.floor(10-off+1e-9),1,10);
}
const FILL=/\b(?:um+|uh+m*|erm*|ah+|hmm+|you know|i mean)\b/g;
const LINK=["first","firstly","secondly","second","thirdly","then","next","also","moreover","furthermore","because","therefore","however","but","for example","for instance","such as","finally","in conclusion","to conclude","lastly","on the other hand","in short","to sum up","as a result","so"];
const ERR=[/\b(he|she|it) (don't|have)\b/,/\bmore (better|worse|easier|harder)\b/,/\b(discuss|explain) about\b/,/\breturn back\b/,/\brepeat again\b/,/\bcope up\b/,/\bi am agree\b/,/\bmyself (is|am)\b/,/\bone of the (\w+[^s]) (is|are)\b/,/\bpeoples\b/,/\bmore than one \w+s\b/,/\bmost (best|worst)\b/,/\bin these modern days\b/,/\bwhat is your good name\b/,/\b(is|are) having\b/,/\bdo the needful\b/];
const STOP=new Set("the a an and or of to in on for is are be with should we our it this that how why what will can does do vs versus about".split(" "));
function measures(){
 const K=KINDS[st.kind],S=span(),W=words(st.text),a0=st.snd&&!st.snd.fail&&st.snd.v?st.snd:null,a=a0&&a0.range>=14?a0:null; // under 14 dB the voice is too close to the background to count pauses
 const P=a?a.pauses.filter(p=>p[0]>=S.s-0.5&&p[1]<=S.e+0.5):null,SP=a?(a.sp||[]).filter(p=>p[0]>=S.s-0.5&&p[1]<=S.e+0.5):null;
 const fill=(String(st.text).toLowerCase().match(FILL)||[]).length,rep=(String(st.text).toLowerCase().match(/\b(\w+) \1\b/g)||[]).length;
 const pk=a&&a0.peaks?a0.peaks.filter(t=>t>=S.s&&t<=S.e).length:null,full=W.length>=MINW;
 const sps=pk!=null&&S.t>5?pk/S.t:null,ewpm=sps!=null?Math.round(sps*60/1.5):null; // about 1.5 syllables a word
 const noisy=!!(a0&&!a),fluOK=full||!!P||ewpm!=null;
 return{K,S,n:W.length,full,wpm:full&&S.t>5?Math.round(W.length/(S.t/60)):0,sps,ewpm,voiced:a?Math.round(clamp(a.voiced/Math.max(1,a.end-a.start),0,1)*100):null,pauses:P,short:SP?SP.length:null,long:P?P.filter(p=>p[1]-p[0]>=3).length:null,longest:P&&P.length?Math.max(...P.map(p=>p[1]-p[0])):0,fill,rep,src:srcText(),noisy,fluOK,fcap:full&&P?9:8,keys:full?JR.map(x=>x.k):fluOK?["flu","time"]:["time"]};
}
function instant(M){ // marks from what was counted; Claude's marks replace the first four
 const t=String(st.text).toLowerCase(),W=words(t),n=W.length,exp=M.K.lim/60*120;
 // Fluency starts at its ceiling and loses marks for what was measured. Ceiling 8 without both the words and a clear
 // recording (um, repeats and restarts can't be checked), 9 with them (confidence can't be measured by the page).
 const rate=M.full?M.wpm:M.ewpm;let flu=M.fcap;if(rate!=null&&rate>0){if(rate<100)flu-=(100-rate)/12;if(rate>180)flu-=(rate-180)/20}
 if(M.pauses){const ppm=M.pauses.length/Math.max(0.25,M.S.t/60);if(ppm>2)flu-=(ppm-2)*0.6;flu-=Math.min(3,M.long);const spm=(M.short||0)/Math.max(0.25,M.S.t/60);if(spm>6)flu-=Math.min(2,(spm-6)*0.25)}
 flu-=(M.fill+M.rep)/Math.max(1,n)*100*0.5;
 const kw=words(st.topic).filter(w=>w.length>=4&&!STOP.has(w)),kf=kw.length?kw.filter(k=>W.some(w=>w.startsWith(k.slice(0,Math.max(4,k.length-2))))).length/kw.length:0.5;
 const con=3+4*kf+3*Math.min(1,n/exp);
 const used=LINK.filter(l=>new RegExp("\\b"+l+"\\b").test(t)),end=/\b(in conclusion|to conclude|to sum up|finally|in short|lastly)\b/.test(t),ex=/\b(for example|for instance|such as)\b/.test(t);
 const flow=2+Math.min(5,used.length*0.8)+(end?2:0)+(ex?1:0);
 const errs=ERR.reduce((a,r)=>a+(r.test(t)?1:0),0),ttr=n?new Set(W.slice(0,120)).size/Math.min(n,120):0;
 const lang=5+(ttr>0.62?2:ttr>0.52?1:0)+(W.filter(w=>w.length>=8).length/Math.max(1,n)>0.08?1:0)-errs*1.5;
 const r=(x,c)=>clamp(Math.floor(x+1e-9),1,c); // never rounded up
 const f=M.fluOK?r(flu,M.fcap):null;
 if(!M.full)return{flu:f,con:null,flow:null,lang:null,errs:0};
 return{flu:f,con:r(con,8),flow:r(flow,8),lang:r(lang,8),errs}; // a word count can't show Excellent content, flow or language: 9 and 10 need Claude or your teacher
}
function result(){
 const M=measures(),I=instant(M),A=st.ai,c={},parts=JR.filter(x=>M.keys.includes(x.k)),of=parts.length*10;
 for(const x of parts){if(x.k==="time")c.time={score:timeScore(M.S.t,M.K.lim),note:`You spoke for ${dur2(Math.round(M.S.t))} against ${dur2(M.K.lim)}.`};
  else if(A&&A[x.k])c[x.k]=A[x.k];else c[x.k]={score:I[x.k],note:""}}
 const total=parts.reduce((a,x)=>a+c[x.k].score,0);
 return{M,c,parts,of,total,ai:!!A,band:bandIx(total/parts.length)};
}

/* ---------- 3b. feedback from what the page measured (works everywhere, no sign-in) ---------- */
function feedback(R){
 const M=R.M,K=M.K,S=M.S,t=String(st.text).toLowerCase(),W=words(t),n=W.length,good=[],fix=[];
 const T=Math.round(S.t),lim=K.lim,ts=timeScore(S.t,lim),rate=M.full?M.wpm:M.ewpm,ppm=M.pauses?M.pauses.length/Math.max(0.25,S.t/60):null;
 if(ts>=9)good.push(`Used the time well: ${dur2(T)} against a limit of ${dur2(lim)}.`);
 else if(S.t<lim)fix.push(`Stopped at ${dur2(T)}, short of the ${dur2(lim)} limit. Plan three points with an example each, so you can speak for the whole time.`);
 else fix.push(`Went ${dur2(Math.round(S.t-lim))} over the ${dur2(lim)} limit. Start your conclusion about 10 seconds before the time is up.`);
 if(M.pauses){
  if(M.long)fix.push(`Stopped for 3 seconds or more ${M.long===1?"once":M.long+" times"} (longest ${M.longest.toFixed(1)} s). When you lose your way, say a link phrase such as "Another point is…" instead of going silent.`);
  else if(ppm>3)fix.push(`Paused often, about ${Math.round(ppm)} times a minute. Think of your next point while you finish the present one.`);
  else good.push(M.pauses.length?"Kept going without long silences.":"Spoke without any pause of 1 second or more.");
 }
 if(rate){
  if(rate>=110&&rate<=175)good.push(`Spoke at a comfortable speed, about ${rate} words a minute.`);
  else if(rate<110)fix.push(`Spoke slowly, about ${rate} words a minute. Aim for 120 to 160, in phrases of 3 or 4 words.`);
  else fix.push(`Spoke fast, about ${rate} words a minute. Slow down to 120 to 160 so every word is clear.`);
 }
 const dg=good.length,df=fix.length; // delivery points come first; points from the words follow
 if(M.full){
  const fr=M.fill+M.rep;
  if(!fr)good.push("No filler sounds such as um or uh, and no repeated words, in your words.");
  else if(fr>=3)fix.push(`Used filler sounds or repeated words ${fr} times. A short silent pause sounds more confident than um.`);
  const kw=words(st.topic).filter(w=>w.length>=4&&!STOP.has(w)),kf=kw.length?kw.filter(k=>W.some(w=>w.startsWith(k.slice(0,Math.max(4,k.length-2))))).length/kw.length:null;
  if(kf!=null&&kf>=0.6)good.push("Stayed on the topic: your words keep coming back to it.");
  else if(kf!=null&&kf<0.34)fix.push("Your words seldom mention the topic. Say the topic in your first sentence and tie each point back to it.");
  const used=LINK.filter(l=>new RegExp("\\b"+l+"\\b").test(t)),end=/\b(in conclusion|to conclude|to sum up|finally|in short|lastly)\b/.test(t),ex=/\b(for example|for instance|such as)\b/.test(t);
  if(end)good.push("Closed with a clear conclusion.");else fix.push(`No clear ending. Finish with "To conclude…" and one sentence that sums up your view.`);
  if(used.length>=3)good.push(`Joined your ideas with linking words such as ${used.slice(0,3).map(x=>"\u201c"+x+"\u201d").join(", ")}.`);
  else fix.push("Few linking words. Use first, also, for example, however and finally to guide the listener.");
  if(ex)good.push("Gave an example to support a point.");
  const errs=ERR.map(r=>{const m=t.match(r);return m?m[0]:null}).filter(Boolean);
  if(errs.length)fix.push(`Check your grammar in: ${errs.slice(0,2).map(x=>"\u201c"+x+"\u201d").join(" and ")}.`);
  else if(n>=60&&new Set(W.slice(0,120)).size/Math.min(n,120)>0.6)good.push("Used a good range of words with little repetition.");
 }else if(good.length<2&&M.voiced!=null&&M.voiced>=65)good.push(`Kept talking for ${M.voiced}% of your speaking time.`);
 const mix=(L,k)=>L.length>2&&k&&k<L.length?[L[0],L[k]]:L.slice(0,2); // one about delivery and one about the words
 const G2=mix(good,dg),F2=mix(fix,df);good.length=0;good.push(...G2);fix.length=0;fix.push(...F2);
 for(const x of ["Finished the speech and recorded it, which is how speaking improves."])if(good.length<2&&!good.includes(x))good.push(x);
 for(const x of ["Add one real example or figure to each point to make it stronger.","Watch your video once and note one place where you could say it more clearly."])if(fix.length<2&&!fix.includes(x))fix.push(x);
 const tip=!M.full?"Type or paste what you said under Your words: you then get marks and feedback on content, flow and language as well, on all five parts.":
  !/\b(for example|for instance|such as)\b/.test(t)?"Next time, give one real example for each point, such as something from your town, college or family.":
  "Next time, try the PREP pattern: make your Point, give a Reason, add an Example, then state your Point again.";
 return{good:good.slice(0,2),fix:fix.slice(0,2),tip};
}
function fbText(R){const F=feedback(R),A=st.ai;let s=` | Went well: ${F.good.join(" ")} | To improve: ${F.fix.join(" ")} | Tip: ${F.tip}`;
 if(A&&(A.strengths.length||A.improve.length))s+=` | Claude: went well: ${A.strengths.join(" ")} To improve: ${A.improve.join(" ")}${A.next?" Try next time: "+A.next:""}`;return s}

/* ---------- 4. Claude ---------- */
async function grab(t,W){
 await new Promise((res,rej)=>{const to=setTimeout(()=>rej(new Error("seek")),8000);vid.addEventListener("seeked",()=>{clearTimeout(to);setTimeout(res,100)},{once:true});vid.currentTime=t});
 const s=Math.min(1,W/vid.videoWidth),c=document.createElement("canvas");c.width=Math.round(vid.videoWidth*s);c.height=Math.round(vid.videoHeight*s);c.getContext("2d").drawImage(vid,0,0,c.width,c.height);
 return new Promise(r=>c.toBlob(r,"image/jpeg",0.78));
}
async function askClaude(){
 const m=$("#jamAImsg");if(!sample||busy)return;busy=true;m.classList.remove("bad");
 try{
  const M=measures();let lim=null;try{lim=await sample.limits()}catch(e){}
  const imgs=[];
  if(lim&&lim.images&&vid.videoWidth){m.textContent="Taking a few pictures of you speaking…";const k=Math.min(6,lim.images.maxCount||6),keep=vid.currentTime;vid.pause();
   let bytes=0,fails=0;for(let i=0;i<k&&fails<2;i++){try{const b=await grab(M.S.s+(i+0.5)*M.S.t/k,720);if(b&&bytes+b.size<(lim.images.maxInputBytes||2e7)*0.85){imgs.push(b);bytes+=b.size}}catch(e){fails++}}try{vid.currentTime=keep}catch(e){}}
  m.textContent=M.full?"Claude is marking what you said…":"Claude is marking your fluency and confidence…";
  const AK=M.keys.filter(k=>k!=="time"),rub=JR.filter(x=>AK.includes(x.k)).map(x=>`- ${x.k} (${x.name}): ${BANDS.map((B,i)=>`${B.n} ${B.lo}-${B.hi}: ${x.b[i]}`).join("; ")}`).join("\n");
  const meas=`Measured by the page from the video's sound: speaking time ${Math.round(M.S.t)} s; talking ${M.voiced??"an unmeasured share"}${M.voiced!=null?"%":""} of that time; ${M.pauses?`${M.pauses.length} pauses of 1 s or more (${M.long} of 3 s or more, longest ${M.longest.toFixed(1)} s)`:"pauses not measured"}; ${M.sps!=null?`about ${M.sps.toFixed(1)} syllables a second, roughly ${M.ewpm} words a minute (an estimate from loudness peaks, so treat it as rough)`:"speed not measured"}.`;
  const prompt=M.full?`You are a strict, fair examiner of spoken English in an Indian college, marking a ${M.K.name} speech for practice. The time limit is ${M.K.lim} seconds.
Topic: ${st.topic||"not given"}
${meas} From the words: ${M.n} words; ${M.wpm} words per minute; filler sounds found in the words: ${M.fill}; repeated words: ${M.rep}.
The words below were ${M.src}.${st.lines&&st.lines.length?" They most likely come from automatic captions: punctuation may be missing, some words may be misheard, and filler sounds like um are often dropped. Do not mark down missing punctuation or words that are clearly mishearings; judge grammar and vocabulary from what is plainly the speaker's own wording.":" Typed text can be tidier than the speech, so weigh the measured pauses and speed for fluency."}
"""${String(st.text).slice(0,8000)}"""
${imgs.length?`The ${imgs.length} pictures are taken at even steps while the student speaks. Use them only for confidence: eye contact with the camera, posture, gestures and expression.`:"There are no pictures."}
Mark each of these from 1 to 10 on the teacher's rubric. Pick the band whose description fits, then the number within it. Base every mark on evidence you can point to in the words or the measures, and name that evidence in the note. Give 9 or 10 only when everything in the Excellent description is clearly shown; when you are unsure between two bands, choose the lower one. Do not round up: a speech that is good but not excellent gets 7 or 8. Do not reward length, confident tone or politeness on their own. Fluency & Confidence must stay close to the measures: the page measured it as ${instant(M).flu} out of ${M.fcap}, and your mark is kept within 1 of that.
${rub}
Fluency & Confidence uses the measured pauses, speed and fillers together with the pictures. Content Relevance is about how well the words answer the topic. Logical Flow is about an opening, ideas in order with links, and a close.
Reply with only JSON: {"flu":{"score":0,"note":""},"con":{"score":0,"note":""},"flow":{"score":0,"note":""},"lang":{"score":0,"note":""},"strengths":["",""],"improve":["",""],"fixes":[{"said":"","better":""}],"next":"","seen":"","problem":""}
Each note is one sentence about this speech. strengths and improve: two short points each, written to the student as "you", about this speech. next: one practical thing to try in the next speech. fixes: up to 4 real language errors from the words, each quoted exactly as said with a corrected version; leave it empty if there are none. seen: one sentence on what the pictures show about confidence, or empty. problem: anything that stopped fair marking (for example the words are not about the topic, or are not a speech), else empty.`
:`You are a strict, fair examiner of spoken English in an Indian college, marking only Fluency & Confidence in a ${M.K.name} speech for practice. The time limit is ${M.K.lim} seconds. You do not have the words, so do not guess what was said and do not mark content, flow or language.
Topic: ${st.topic||"not given"}
${meas}
${imgs.length?`The ${imgs.length} pictures are taken at even steps while the student speaks. Use them for confidence: eye contact with the camera, posture, gestures, expression and whether the student seems to be reading.`:"There are no pictures, so mark from the measures only and say so in the note."}
Mark Fluency & Confidence from 1 to 8 on the teacher's rubric. 9 and 10 are not possible here, because without the words nobody can check for um, repeated words or restarts. Pick the band whose description fits, then the number within it. Steady talking with few long pauses and a natural speed (about 3 to 5 syllables a second) is fluent; many long pauses, long silences or a very slow speed is hesitant. The page measured it as ${instant(M).flu??"not measurable"} out of 8, and your mark is kept within 1 of that. When you are unsure between two bands, choose the lower one. Do not round up.
${rub}
Reply with only JSON: {"flu":{"score":0,"note":""},"strengths":[""],"improve":[""],"next":"","seen":"","problem":""}
The note is one sentence about this speech that names the measures you relied on. strengths and improve: one or two points each about delivery only, written to the student as "you". next: one practical thing to try in the next speech. seen: one sentence on what the pictures show about confidence, or empty. problem: anything that stopped fair marking (for example no one is speaking, more than one person speaks, or the face is not visible), else empty.`;
  let d=null;for(let k=0;k<2;k++){try{d=await sample.json(prompt,{modelTier:"default",images:imgs.length?imgs:undefined});break}catch(e){if(e&&e.code==="rate_limited"&&k===0){m.textContent="Claude is busy. Waiting 30 seconds, then trying once more…";await sleep(30000);continue}if(e&&e.code==="image_rejected"&&imgs.length){imgs.length=0;continue}throw e}}
  const I=instant(M),lo=k=>k==="flu"&&I.flu!=null?Math.max(1,I.flu-1):1,hi=k=>k==="flu"?(I.flu!=null?Math.min(M.fcap,I.flu+1):M.fcap):10; // Claude can't hear the sound: its fluency mark stays within 1 of the measured one
  const g=k=>!AK.includes(k)?null:d&&d[k]&&typeof d[k].score==="number"&&isFinite(d[k].score)?{score:clamp(Math.floor(d[k].score),lo(k),hi(k)),note:String(d[k].note||"").slice(0,300)}:(I[k]==null?null:{score:I[k],note:""});
  const L=(a,n)=>(Array.isArray(a)?a:[]).map(x=>String(x||"").trim().slice(0,240)).filter(Boolean).slice(0,n);
  st.ai={full:M.full,flu:g("flu"),con:g("con"),flow:g("flow"),lang:g("lang"),strengths:L(d&&d.strengths,3),improve:L(d&&d.improve,3),
   fixes:(M.full&&Array.isArray(d&&d.fixes)?d.fixes:[]).filter(x=>x&&x.said&&x.better).slice(0,4).map(x=>({said:String(x.said).slice(0,160),better:String(x.better).slice(0,160)})),
   next:String(d&&d.next||"").trim().slice(0,240),seen:String(d&&d.seen||"").slice(0,240),problem:String(d&&d.problem||"").slice(0,240),pics:imgs.length};
  save();m.textContent="";drawCard();
 }catch(e){m.textContent=e&&e.code==="not_granted"?"Claude wasn't allowed on this page, so these are the quick marks.":e&&e.code==="session_expired"?"Your Claude sign-in has ended. Sign in again and tap Get Claude's marks.":"Claude couldn't mark this just now, so these are the quick marks. Try again in a minute.";m.classList.add("bad")}
 busy=false;
}

/* ---------- 5. the scorecard ---------- */
function formLink(R){
 const d=G.day(),nm=String(st.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50),of=R.of,pts=clamp(R.total,0,of),MO=WM.get("jam"),sc=WM.conv(pts,of,MO),K=R.M.K;
 const topic=String(st.topic||"no topic").replace(/[\n\r|]/g," ").replace(/\s+/g," ").trim().slice(0,60);
 const det=R.parts.map(x=>x.short+" "+R.c[x.k].score+"/10").join("; ")+notMarked(R.M).map(x=>"; "+x).join("")+`; ${K.name}; spoke ${dur2(Math.round(R.M.S.t))} of ${dur2(K.lim)}; ${R.M.full?R.M.wpm+" words a minute":R.M.ewpm!=null?"about "+R.M.ewpm+" words a minute (estimate from the sound)":"speed not measured"}; ${R.M.pauses?R.M.pauses.length+" pauses of 1 s or more":R.M.noisy?"pauses not counted: too much background sound":"pauses not measured"}; ${R.M.full?"words "+R.M.src:"automatic, from the sound"+(R.ai&&st.ai.pics?" and pictures":"")}; ${R.ai?"marked by Claude":"marked by the page"}; rubric total ${pts} of ${of} = ${sc} of ${MO}; rules v2`;
 const v={test:K.label+": "+topic,day:String(d),name:nm,roll:String(st.roll||"").trim().slice(0,20),score:String(sc),of:String(MO),wrong:(det+fbText(R)).slice(0,1400),code:`JAM|${d}|${nm}|${sc}/${MO}|W:|${G.ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|jam-video")}`};
 const p=new URLSearchParams();for(const k in v)p.append("entry."+G.FORM.e[k],v[k]);p.append("submit","Submit");return G.FORM.url+"?"+p.toString();
}
const tone=b=>b===0?"ok":b===1?"ok":b===2?"mid":"low";
function notMarked(M){const o=[];if(!M.full)o.push("Content, Flow and Language not marked: no words");if(!M.fluOK)o.push("Fluency not marked: "+(M.noisy?"too much background sound":"the sound couldn't be measured"));return o}
function trustHTML(R){const M=R.M,o=[];
 if(!M.full)o.push("Content, Logical Flow and Grammar & Vocabulary are not marked, because the page needs your words for them. They are left out of your total, not given low or high marks.");
 if(!M.fluOK)o.push(M.noisy?"The background sound was almost as loud as your voice, so pauses couldn't be counted and Fluency is not marked. Record again in a quieter place.":"The sound of this video couldn't be measured, so Fluency is not marked.");
 else if(!M.full)o.push("Fluency is measured from the sound only, so its highest mark is 8: the page can't hear um, repeated words or restarts without your words.");
 if(!M.full&&M.ewpm!=null)o.push("Your speed is an estimate from the loudness of your syllables, so treat it as rough.");
 if(M.S.t<M.K.lim*0.5)o.push("This speech is short, so the marks say less about you than a full-length one would.");
 return`<div class="trust"><h4>How sure these marks are</h4><ul>${o.map(x=>`<li>${esc(x)}</li>`).join("")||"<li>Every part was marked from what was measured in your video and your words.</li>"}</ul><p class="small">The same video always gets the same marks from the page. <a href="${MARKING}#jam" target="_blank" rel="noopener">How your marks are worked out</a></p></div>`}
function fbHTML(R){const F=feedback(R);return`<div class="jamfb"><h4>Feedback</h4><div class="two"><div><h4>What went well</h4><ul>${F.good.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div><div><h4>To improve</h4><ul>${F.fix.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div><p><b>Tip for next time:</b> ${esc(F.tip)}</p><p class="small">Written by the page from what it measured: your time, pauses, speed${R.M.full?" and words":""}.</p></div>`}
(()=>{if(document.getElementById("jamfbCss"))return;const c=document.createElement("style");c.id="jamfbCss";c.textContent="#jamCard .jamfb{margin-top:16px;padding:12px 16px;border-left:4px solid var(--gold);background:var(--tint);border-radius:8px}#jamCard .jamfb h4{margin-top:6px}#jamCard .jamfb .two{margin-top:0}#jamCard .jamfbc{border-left-color:var(--accent)}#jamCard .trust{margin-top:14px;padding:10px 14px;border:1px solid var(--line);border-radius:8px}#jamCard .trust h4{margin:2px 0 6px}#jamCard .trust ul{margin:0 0 6px;padding-left:20px}";document.head.appendChild(c)})();
function drawCard(){
 const box=$("#jamCard");if(!st.res){box.hidden=true;return}
 const R=result(),A=st.ai,M=R.M,B=BANDS[R.band],MO=WM.get("jam"),fin=WM.conv(R.total,R.of,MO),pc=fin/MO,C=2*Math.PI*54;
 box.innerHTML=`<div class="sc-top"><div class="dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="54" fill="none" stroke="var(--tint)" stroke-width="12"/><circle cx="66" cy="66" r="54" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C*pc} ${C}" transform="rotate(-90 66 66)"/></svg><div><b>${fin}</b><span>out of ${MO}</span></div></div>
 <div><h3>${esc(B.n)}</h3><p class="small">${esc(WM.from(R.total,R.of,R.parts.length,5))}.</p><p class="who">${esc(st.name||"Your name")}${st.roll?" · "+esc(st.roll):""}</p><p>${esc(M.K.name)}${st.topic?": "+esc(st.topic):""}</p><p><span class="pill ${tone(R.band)}">${R.ai?"Marked by Claude":"Marked by the page"}</span>${R.parts.length<5?` <span class="pill mid">${R.parts.length} of 5 parts marked</span>`:""}</p></div></div>
 <div class="facts4"><div><span>Speaking time</span><b>${fmt(M.S.t)}</b><small>limit ${fmt(M.K.lim)}</small></div><div><span>Words a minute</span><b>${M.full?M.wpm:M.ewpm!=null?"~"+M.ewpm:"–"}</b><small>${M.full?M.n+" words":M.ewpm!=null?"estimated from the sound":"not measured"}</small></div><div><span>Pauses of 1 s or more</span><b>${M.pauses?M.pauses.length:"–"}</b><small>${M.pauses?(M.pauses.length?"longest "+M.longest.toFixed(1)+" s":"none")+(M.short!=null?` · ${M.short} shorter (½–1 s)`:""):M.noisy?"too noisy to count":"not measured"}</small></div>${M.full?`<div><span>Filler sounds</span><b>${M.fill}</b><small>found in your words</small></div>`:`<div><span>Talking time</span><b>${M.voiced!=null?M.voiced+"%":"–"}</b><small>${M.voiced!=null?"of your speech, not pauses":"not measured"}</small></div>`}</div>
 ${A&&A.problem?`<p class="err">Claude noted: ${esc(A.problem)}</p>`:""}
 <h4>Marks on the rubric</h4><div class="crit">${R.parts.map(x=>{const c=R.c[x.k],b=bandIx(c.score);return`<div class="cr"><div class="crh"><b>${esc(x.name)}</b><span>${c.score}<small>/10 · ${BANDS[b].n}</small></span></div><div class="crb"><i style="width:${c.score*10}%"></i></div><div class="bands">${BANDS.map((Bd,i)=>`<div class="${i===b?"on":""}"><b>${i===b?"✓ ":""}${Bd.n}</b>${esc(x.b[i])}</div>`).join("")}</div>${c.note?`<p class="small">${esc(c.note)}</p>`:""}</div>`}).join("")}</div>
 ${fbHTML(R)}
 ${A&&(A.strengths.length||A.improve.length||A.fixes.length||A.next)?`<div class="jamfb jamfbc"><h4>Claude's feedback</h4>${A.strengths.length||A.improve.length?`<div class="two"><div><h4>What went well</h4><ul>${A.strengths.map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div><div><h4>To improve</h4><ul>${A.improve.map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div></div>`:""}${A.fixes.length?`<h4>Language to correct</h4><ul>${A.fixes.map(f=>`<li>You said “${esc(f.said)}”. Better: “${esc(f.better)}”</li>`).join("")}</ul>`:""}${A.next?`<p><b>Try next time:</b> ${esc(A.next)}</p>`:""}</div>`:""}
 ${A&&A.seen?`<p><b>What the pictures show:</b> ${esc(A.seen)}</p>`:""}
 ${trustHTML(R)}
 ${M.full?"":`<p class="small">Content Relevance, Logical Flow and Grammar &amp; Vocabulary need your words, so your ${MO} marks come from the other parts, scaled up. Add what you said under Your words to be marked on all five parts.</p>`}
 ${M.n?`<details class="trd"><summary>Your words (${M.n}, ${esc(M.src)})</summary><p>${esc(st.text)}</p></details>`:""}
 <div class="acts"><a class="btn" id="jamSend" href="${esc(formLink(R))}" target="_blank" rel="noopener">Send my score to teacher</a>${sample&&!A?`<button type="button" class="btn alt" id="jamAI">Get Claude's marks</button>`:""}<button type="button" class="btn alt" id="jamEdit">${M.full?"Change my words or times":"Add my words"}</button></div>
 <p class="msg" id="jamAImsg" role="status"></p><p class="small" id="jamSent"></p>
 <p class="small hownote">How this is marked: Time Management comes from your measured speaking time. ${M.full?(R.ai?"Claude marked Fluency, Content, Flow and Language from your words, the measured pauses and speed, and pictures of you speaking.":"These four marks are a count of your speed, pauses, linking words and common errors; a count can't show Excellent content, flow or language, so those three stop at 8. Tap Get Claude's marks for marks from an AI that reads what you said."):(R.ai?"Claude marked Fluency & Confidence from your measured pauses and speed and from pictures of you speaking. The speed is an estimate from the sound.":"Fluency & Confidence is counted from your pauses, talking time and estimated speed, with 8 as the highest mark from the sound alone. Tap Get Claude's marks for marks from an AI that also looks at pictures of you speaking; it stays within 1 mark of the measured fluency.")} Your teacher can check your score against your video.</p>`;
 box.hidden=false;
}
$("#jamGo").addEventListener("click",async()=>{
 if(live){$("#jamErr").textContent="Stop the words on screen first.";return}
 const err=$("#jamErr");err.textContent="";
 if(!String(st.name).trim()){err.textContent="Write your full name first.";$("#jam_name").focus();return}
 if(!String(st.roll).trim()){err.textContent="Write your roll number first.";$("#jam_roll").focus();return}
 if(!st.dur){err.textContent="Open your video first.";return}
 if(busy&&!st.snd){err.textContent="Wait a moment: your speaking time is still being measured.";return}
 st.res=true;save();drawCard();$("#jamCard").scrollIntoView({behavior:"smooth"});
 if(sample&&!st.ai)await askClaude();
});
$("#jamCard").addEventListener("click",e=>{
 const id=e.target.id;
 if(id==="jamAI")askClaude();
 if(id==="jamEdit"){st.res=null;st.ai=null;save();drawCard();ta.focus()}
 if(id==="jamSend"){if(!String(st.name).trim()||!String(st.roll).trim()){e.preventDefault();$("#jamErr").textContent="Write your name and roll number first.";return}setTimeout(()=>{$("#jamSent").textContent="✓ Sent to your teacher's results sheet."},300)}
});
readWords();drawWc();drawTime();drawCard();
(async()=>{const C=window.claude;if(!C||!C.use)return;try{sample=await C.use("sample")}catch(e){sample=null}
 $("#jamAInote").textContent=sample?"Signed in to Claude, so Claude marks your speech automatically. Time is always measured from your video.":"Sign in to Claude for marks from Claude. Without it, the page marks only what it can measure from your video.";drawCard()})();
window.JAMAPI=Object.freeze({timeScore,analyse,peaks,instant:()=>instant(measures()),result,get st(){return st}});
}
