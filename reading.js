/* Wisdom & Words: Reading Comprehension (stories read aloud). Students choose a Basic (150 words), Moderate (300) or Advanced (450)
   story, then listen to it in an AI voice or read it aloud. The artifact frame refuses the microphone,
   so students record with their phone's voice recorder or camera and open the file here. The page then
   measures reading time, speed and pauses from the sound. It can't hear which words were read.
   Nothing is uploaded: the recording stays on the device. */
{
const STORIES=window.WWStories||[];
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const fmt=t=>{t=Math.max(0,Math.round(t||0));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
const count=t=>String(t||"").trim().split(/\s+/).filter(w=>/[a-z0-9]/i.test(w)).length;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const UA=navigator.userAgent||"",IOS=/iPhone|iPad|iPod/i.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1),ANDROID=/Android/i.test(UA),MOBILE=IOS||ANDROID||/Mobile/i.test(UA);
const KEY="wwread-v1",START=new Date(2026,11,18),SALT="|story-read";
const FORM={url:"https://docs.google.com/forms/d/e/1FAIpQLSf27nGBTSaXPm3oNCUIg54UTl640V_PtsIEx2Mp-8rW4gA6oQ/formResponse",e:{test:"977527692",day:"1554008553",name:"1813018062",roll:"1110208532",score:"353327640",of:"594372418",wrong:"2007703375",code:"1942176083"}};
const BANDS=[{n:"Excellent",lo:9,hi:10},{n:"Good",lo:7,hi:8},{n:"Satisfactory",lo:5,hi:6},{n:"Needs Improvement",lo:1,hi:4}];
const bandIx=s=>s>=9?0:s>=7?1:s>=5?2:3;
function ck(s,salt){let h=7;for(const ch of s+salt)h=(h*31+ch.charCodeAt(0))%1679616;return h.toString(36).toUpperCase().padStart(4,"0")}
function day(){const m=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.max(1,Math.round((m(new Date())-m(START))/864e5)+1)}
const LV={
 basic:{name:"Basic",words:150,lo:100,hi:140,about:"Short sentences and everyday words."},
 moderate:{name:"Moderate",words:300,lo:110,hi:150,about:"Longer sentences, a few new words."},
 advanced:{name:"Advanced",words:450,lo:120,hi:160,about:"Long sentences and richer vocabulary."}};
const ACC=[{k:"in",name:"Indian English",lang:"en-IN"},{k:"gb",name:"British English",lang:"en-GB"},{k:"us",name:"American English",lang:"en-US"}];
const SPEEDS=[{k:"0.8",name:"Slow"},{k:"1",name:"Normal"},{k:"1.15",name:"Fast"}];

let st={level:"basic",story:"",mode:"",acc:"in",rate:"1",big:false,name:"",roll:"",file:null,res:null,hist:[]};
try{const v=JSON.parse(localStorage.getItem(KEY)||"null");if(v&&typeof v==="object")st=Object.assign(st,v)}catch(e){}
if(!LV[st.level])st.level="basic";if(!Array.isArray(st.hist))st.hist=[];
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const story=()=>STORIES.find(s=>s.id===st.story&&s.level===st.level)||null;
/* Level unlocking: Moderate opens once the student scores PASS_MARK per cent or more (6 out of 10 at 60%) in the
   comprehension questions on a Basic story, and Advanced once they score it on a Moderate story. Change this one
   number to change the pass mark (for example 50 for 50%). Scores are read from this device's comprehension results. */
const PASS_MARK=60,LVORD=["basic","moderate","advanced"],PASSN=Math.ceil(PASS_MARK*10/100-1e-9);
function compBest(lv){let b=null;const up=x=>{x=+x;if(x>=0&&(b==null||x>b))b=x};
 try{const C=JSON.parse(localStorage.getItem("wwcomp-v1")||"null")||{};
  if(C.best&&C.best[lv]!=null)up(C.best[lv]);
  Object.entries(C.a||{}).forEach(([id,r])=>{const s=STORIES.find(x=>x.id===id);if(s&&s.level===lv&&r&&r.res)up(Math.round(r.res.total*10/(r.res.of||10)))});
  (C.hist||[]).forEach(h=>{if(h&&h.l===LV[lv].name)up(Math.round(h.m*10/(h.o||10)))})}catch(e){}
 return b}
function lvOpen(lv){const i=LVORD.indexOf(lv);if(i<=0)return true;for(let j=i-1;j<LVORD.length;j++){const b=compBest(LVORD[j]);if(b!=null&&b>=PASSN)return true}return false}
function lockMsg(lv){const p=LVORD[LVORD.indexOf(lv)-1],b=compBest(p);return `The ${LV[lv].name} level is locked for now. Score ${PASSN} or more out of 10 (${PASS_MARK}%) in the questions on a ${LV[p].name} story to unlock it. `+(b==null?`You haven't done the questions on a ${LV[p].name} story on this device yet.`:`Your best ${LV[p].name} score so far: ${b}/10.`+(b<PASSN?` You need ${PASSN-b} more mark${PASSN-b===1?"":"s"}.`:""))}
if(!lvOpen(st.level)){st.level=[...LVORD].reverse().find(lvOpen)||"basic";st.story=""}

/* sentences of a story, each with its words, so the page can light up the one being read */
function split(text){
 const S=String(text).match(/[^.!?]+[.!?]+["'”’]?|[^.!?]+$/g)||[text];
 return S.map(s=>s.trim()).filter(Boolean);
}

/* ---------- the section's markup ---------- */
const root=$("#rdApp");
root.innerHTML=`
<ol class="gsteps">
 <li class="gs"><h3>Choose your level</h3>
  <div class="rdlv" id="rdLv" role="radiogroup" aria-label="Story level"></div>
 </li>
 <li class="gs"><h3>Choose a story</h3>
  <div class="rdlist" id="rdList"></div>
 </li>
 <li class="gs" id="rdStoryStep"><h3 id="rdTitle">Your story</h3>
  <p class="small" id="rdMeta"></p>
  <div class="rdmodes" role="group" aria-label="What do you want to do?">
   <button type="button" class="btn" id="rdListenBtn">Listen to the story</button>
   <button type="button" class="btn alt" id="rdReadBtn">Read it aloud and record</button>
  </div>
  <div id="rdListen" hidden>
   <div class="fgrid">
    <div class="fld"><label for="rdVoice">Voice</label><select id="rdVoice"></select></div>
    <div class="fld"><label for="rdRate">Speed</label><select id="rdRate">${SPEEDS.map(s=>`<option value="${s.k}">${s.name}</option>`).join("")}</select></div>
   </div>
   <div class="talkrow"><button type="button" class="btn" id="rdPlay">Play</button><button type="button" class="btn alt" id="rdStop">Stop</button><span class="small" id="rdPlayMsg" role="status"></span></div>
  </div>
  <div id="rdRead" hidden>
   <div class="rdhow" id="rdHow"></div>
   <div class="fgrid">
    <div class="fld"><label for="rd_name">Full name</label><input id="rd_name" autocomplete="name" maxlength="50"></div>
    <div class="fld"><label for="rd_roll">Roll number</label><input id="rd_roll" autocomplete="off" maxlength="20"></div>
   </div>
   <div class="talkrow">
    <label class="btn filebtn" id="rdRecWrap">Record now<input type="file" id="rdRec" accept="${IOS?"video/*":"audio/*"}" capture="${IOS?"user":""}"></label>
    <label class="btn ${IOS||ANDROID?"alt ":""}filebtn">Choose my recording<input type="file" id="rdFile" accept="audio/*,video/*"></label>
   </div>
   <p class="msg" id="rdFmsg" role="status"></p>
   <div id="rdPlayer"></div>
   <div class="talkrow"><button type="button" class="btn" id="rdCheck" hidden>Check my reading</button><span class="err" id="rdErr" role="alert"></span></div>
   <div class="prog" id="rdBar" hidden><i id="rdProg"></i></div>
  </div>
  <div class="rdtools"><span class="small">Tap any word to hear it.</span><button type="button" class="mini" id="rdBig" aria-pressed="false">Bigger text</button></div>
  <div class="rdtext" id="rdText" lang="en"></div>
 </li>
</ol>
<div id="rdCard" hidden aria-live="polite"></div>
<div id="rdHist"></div>`;

/* ---------- level and story ---------- */
function drawLevels(){
 if(!lvOpen(st.level)){st.level=[...LVORD].reverse().find(lvOpen)||"basic";st.story=""}
 $("#rdLv").innerHTML=Object.entries(LV).map(([k,L])=>{const lk=!lvOpen(k);return `<button type="button" role="radio" aria-checked="${k===st.level}" data-lv="${k}"${lk?` class="lk" aria-disabled="true"`:""}><b>${L.name}${lk?" &#128274;":""}</b><span>${L.words} words</span><small>${lk?`Locked: score ${PASSN} out of 10 in ${LV[LVORD[LVORD.indexOf(k)-1]].name} questions`:esc(L.about)}</small></button>`}).join("");
 {let m=document.getElementById("rdLvMsg");if(!m){m=document.createElement("p");m.id="rdLvMsg";m.className="small";m.setAttribute("role","status");$("#rdLv").after(m)}
  const nx=LVORD.find(k=>!lvOpen(k));m.textContent=nx?`Moderate opens when you score ${PASSN} out of 10 (${PASS_MARK}%) in the questions on a Basic story, and Advanced when you score it on a Moderate story.`:"";}
 const list=STORIES.filter(s=>s.level===st.level&&(!s.extra||s.id===st.story));
 if(!list.some(s=>s.id===st.story)){st.story=list[0]?list[0].id:"";}
 $("#rdList").innerHTML=list.map((s,i)=>`<button type="button" aria-pressed="${s.id===st.story}" data-st="${esc(s.id)}"><b>${s.extra?"New passage: ":(i+1)+". "}${esc(s.title)}</b><small>${esc(s.text.split(/(?<=[.!?])\s/)[0].slice(0,90))}</small></button>`).join("");
}
$("#rdLv").addEventListener("click",e=>{const b=e.target.closest("[data-lv]");if(!b)return;if(!lvOpen(b.dataset.lv)){const m=document.getElementById("rdLvMsg");if(m){m.textContent=lockMsg(b.dataset.lv);m.classList.add("lkmsg")}return}stopVoice();st.level=b.dataset.lv;st.story="";st.res=null;save();drawLevels();drawStory();drawCard()});
$("#rdList").addEventListener("click",e=>{const b=e.target.closest("[data-st]");if(!b)return;stopVoice();st.story=b.dataset.st;st.res=null;save();drawLevels();drawStory();drawCard();$("#rdStoryStep").scrollIntoView({behavior:"smooth",block:"start"})});

let SENT=[];
function drawStory(){
 const s=story();if(!s){$("#rdText").textContent="";return}
 const L=LV[s.level],n=count(s.text);SENT=split(s.text);
 $("#rdTitle").textContent=s.title;
 $("#rdMeta").textContent=`${L.name} level · ${n} words · about ${fmt(n/((L.lo+L.hi)/2)*60)} to read aloud at a good pace (${L.lo} to ${L.hi} words a minute)`;
 // paragraphs of about five sentences, every word its own tappable span
 const per=s.level==="basic"?5:4;let html="",wi=0;
 SENT.forEach((x,i)=>{if(i%per===0)html+=(i?"</p>":"")+"<p>";
  html+=`<span class="rs" data-s="${i}">`+x.split(/\s+/).map(w=>`<span class="rw" data-w="${wi++}">${esc(w)}</span>`).join(" ")+"</span> "});
 $("#rdText").innerHTML=html+"</p>";
 $("#rdText").classList.toggle("big",!!st.big);$("#rdBig").setAttribute("aria-pressed",String(!!st.big));
}
$("#rdBig").addEventListener("click",()=>{st.big=!st.big;save();$("#rdText").classList.toggle("big",st.big);$("#rdBig").setAttribute("aria-pressed",String(st.big))});

/* ---------- modes ---------- */
function setMode(m){st.mode=m;save();$("#rdListen").hidden=m!=="listen";$("#rdRead").hidden=m!=="read";
 $("#rdListenBtn").classList.toggle("alt",m!=="listen");$("#rdReadBtn").classList.toggle("alt",m!=="read");
 $("#rdListenBtn").setAttribute("aria-pressed",String(m==="listen"));$("#rdReadBtn").setAttribute("aria-pressed",String(m==="read"));
 if(m!=="listen")stopVoice();if(m==="listen")fillVoices()}
$("#rdListenBtn").addEventListener("click",()=>setMode("listen"));
$("#rdReadBtn").addEventListener("click",()=>setMode("read"));

/* ---------- the AI voice: the device's own voices, or Claude's voice where the page offers it ---------- */
const SS=window.speechSynthesis||null;
let tts=null,VO=[],playing=false,at=0,run=0;
function voices(){try{return SS?SS.getVoices()||[]:[]}catch(e){return[]}}
const norm=l=>String(l||"").replace("_","-").toLowerCase();
function pick(acc){
 const V=voices(),A=ACC.find(a=>a.k===acc);if(!A)return null;const want=A.lang.toLowerCase();
 const m=V.filter(v=>norm(v.lang)===want);
 if(!m.length)return null;
 // prefer voices that are not novelty voices, then network (usually more natural) ones
 const odd=/whisper|bells|bubbles|boing|jester|organ|trinoids|zarvox|cellos|bad news|good news|albert|wobble|superstar|grandpa|grandma/i;
 m.sort((a,b)=>(odd.test(a.name)-odd.test(b.name))||((b.localService===false)-(a.localService===false))||(/natural|neural|google|premium|enhanced/i.test(b.name)-/natural|neural|google|premium|enhanced/i.test(a.name)));
 return m[0];
}
function fillVoices(){
 const sel=$("#rdVoice"),opts=[];
 if(tts)opts.push({k:"claude",name:"Claude's voice"});
 for(const A of ACC){const v=pick(A.k);if(v)opts.push({k:A.k,name:A.name+" ("+v.name.replace(/\s*\(.*\)\s*/g,"").slice(0,30)+")"})}
 const anyEn=voices().some(v=>/^en/i.test(norm(v.lang)));
 if(!opts.length&&anyEn)opts.push({k:"en",name:"English"});
 VO=opts;
 sel.innerHTML=opts.length?opts.map(o=>`<option value="${o.k}">${esc(o.name)}</option>`).join(""):`<option value="">No voice on this device</option>`;
 if(opts.some(o=>o.k===st.acc))sel.value=st.acc;else if(opts[0]){sel.value=opts[0].k}
 const miss=ACC.filter(A=>!opts.some(o=>o.k===A.k)).map(A=>A.name);
 const m=$("#rdPlayMsg");
 if(!opts.length)m.textContent=SS?"This device has no English voice yet. Wait a moment and tap Play, or install an English voice in your phone's text-to-speech settings.":"This browser can't speak text aloud. Try Chrome on Android, or Safari on iPhone.";
 else if(miss.length&&!playing)m.textContent=`This device has no ${miss.join(" or ")} voice. You can add one in your phone's text-to-speech settings.`;
 else if(!playing)m.textContent="";
 $("#rdRate").value=st.rate;
}
if(SS){try{SS.addEventListener?SS.addEventListener("voiceschanged",()=>{if(st.mode==="listen")fillVoices()}):(SS.onvoiceschanged=()=>{if(st.mode==="listen")fillVoices()})}catch(e){}}
$("#rdVoice").addEventListener("change",e=>{const was=playing;stopVoice(true);st.acc=e.target.value;save();if(was)speakFrom(at)});
$("#rdRate").addEventListener("change",e=>{const was=playing;stopVoice(true);st.rate=e.target.value;save();if(was)speakFrom(at)});
function light(i){document.querySelectorAll("#rdText .rs.on").forEach(x=>x.classList.remove("on"));document.querySelectorAll("#rdText .rw.on").forEach(x=>x.classList.remove("on"));
 if(i==null)return;const e=document.querySelector(`#rdText .rs[data-s="${i}"]`);if(e){e.classList.add("on");const r=e.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-20)e.scrollIntoView({block:"center",behavior:"smooth"})}}
function lightWord(si,ci){const e=document.querySelector(`#rdText .rs[data-s="${si}"]`);if(!e)return;e.querySelectorAll(".rw.on").forEach(x=>x.classList.remove("on"));
 let c=0;for(const w of e.querySelectorAll(".rw")){const n=w.textContent.length;if(ci>=c&&ci<c+n+1){w.classList.add("on");break}c+=n+1}}
function utter(text,v,rate){const u=new SpeechSynthesisUtterance(text);if(v){u.voice=v;u.lang=v.lang}else u.lang="en-IN";u.rate=rate;u.pitch=1;return u}
function curVoice(){const k=$("#rdVoice").value;if(k==="en")return voices().find(v=>/^en/i.test(norm(v.lang)))||null;return pick(k)}
function stopVoice(keep){run++;playing=false;try{SS&&SS.cancel()}catch(e){}try{tts&&tts.stop()}catch(e){}if(!keep){light(null);at=0}
 const p=$("#rdPlay");if(p)p.textContent=at>0&&keep?"Play":"Play"}
async function speakFrom(i){
 const k=$("#rdVoice").value,rate=+st.rate||1,my=++run;if(!SENT.length)return;
 if(!k){$("#rdPlayMsg").textContent="There is no voice to play on this device.";return}
 playing=true;$("#rdPlay").textContent="Pause";$("#rdPlayMsg").textContent="";
 if(k==="claude"&&tts){
  try{tts.setRate&&tts.setRate(clamp(rate,0.7,1.5));
   for(let j=i;j<SENT.length&&my===run;j++){at=j;light(j);await tts.speak(SENT[j],{language:"en",rate:clamp(rate,0.7,1.5)})}
   if(my===run){at=0;playing=false;light(null);$("#rdPlay").textContent="Play again";$("#rdPlayMsg").textContent="Finished."}
  }catch(e){if(my===run){playing=false;$("#rdPlay").textContent="Play";$("#rdPlayMsg").textContent=e&&e.code==="rate_limited"?"Claude's voice is busy. Wait a minute, or choose another voice.":"Claude's voice stopped. Choose another voice, or tap Play again."}}
  return;
 }
 if(!SS){$("#rdPlayMsg").textContent="This browser can't speak text aloud.";playing=false;$("#rdPlay").textContent="Play";return}
 const v=curVoice();try{SS.cancel()}catch(e){}
 // one sentence at a time: long text stops early in some browsers, and this lets the page follow along
 for(let j=i;j<SENT.length;j++){
  const u=utter(SENT[j],v,rate),J=j;
  u.onstart=()=>{if(my!==run)return;at=J;light(J)};
  u.onboundary=ev=>{if(my===run&&ev.name!=="sentence")lightWord(J,ev.charIndex||0)};
  u.onerror=ev=>{if(my!==run||ev.error==="interrupted"||ev.error==="canceled")return;playing=false;$("#rdPlay").textContent="Play";$("#rdPlayMsg").textContent=ev.error==="not-allowed"?"The browser blocked the voice. Tap Play again.":"The voice stopped ("+ev.error+"). Tap Play to try again."};
  if(J===SENT.length-1)u.onend=()=>{if(my!==run)return;playing=false;at=0;light(null);$("#rdPlay").textContent="Play again";$("#rdPlayMsg").textContent="Finished."};
  try{SS.speak(u)}catch(e){$("#rdPlayMsg").textContent="This browser couldn't play the voice.";playing=false;return}
 }
 // if nothing starts within 4 s, the frame or the browser has blocked speech
 await sleep(4000);
 if(my===run&&playing&&!SS.speaking&&!SS.pending){playing=false;$("#rdPlay").textContent="Play";$("#rdPlayMsg").textContent="The voice didn't start. Check that your phone isn't on silent and its volume is up, then tap Play again."}
}
$("#rdPlay").addEventListener("click",()=>{if(playing){stopVoice(true);$("#rdPlay").textContent="Resume";$("#rdPlayMsg").textContent="Paused.";return}speakFrom(at>=SENT.length?0:at)});
$("#rdStop").addEventListener("click",()=>{stopVoice();$("#rdPlay").textContent="Play";$("#rdPlayMsg").textContent=""});
// tap a word to hear it, in the chosen voice (or the Indian English voice when reading)
$("#rdText").addEventListener("click",e=>{const w=e.target.closest(".rw");if(!w)return;const word=w.textContent.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi,"");if(!word)return;
 if(playing)stopVoice(true);
 document.querySelectorAll("#rdText .rw.tap").forEach(x=>x.classList.remove("tap"));w.classList.add("tap");setTimeout(()=>w.classList.remove("tap"),900);
 const k=$("#rdVoice").value||st.acc;
 if(k==="claude"&&tts){tts.speak(word,{language:"en",rate:0.85}).catch(()=>{});return}
 if(!SS)return;try{SS.cancel();const u=utter(word,k==="en"?curVoice():pick(k)||pick("in")||pick("gb")||pick("us"),0.85);SS.speak(u)}catch(x){}});
addEventListener("hashchange",()=>{if(location.hash!=="#read")stopVoice()});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing){stopVoice(true);$("#rdPlay").textContent="Resume"}});

/* ---------- reading aloud: how to record ---------- */
$("#rdRecWrap").hidden=!(IOS||ANDROID);
$("#rdHow").innerHTML=`${IOS||ANDROID?`<p><b>Record now</b> opens your phone's ${IOS?"camera":"voice recorder"} in one tap.${IOS?" It records a video, but only the sound is checked, so point it anywhere.":""} Read the story, stop, then ${IOS?"tap <b>Use Video</b>":"tap the tick or <b>Done</b>"} to bring the recording back here. The recorder covers this page, so keep the story in front of you another way, for example on a second phone, a computer or paper.</p>`:""}<p>${IOS||ANDROID?"To keep the story on this screen while you read, use your recorder app instead.":"This page can't use your microphone: the browser blocks it here. So record yourself, then open the recording below."} ${IOS?"On iPhone:":ANDROID?"On Android:":"On a computer:"}</p><ol>${IOS
 ?"<li>Open <b>Voice Memos</b> and tap the red button.</li><li>Come back to this page and read the story aloud.</li><li>Go back to Voice Memos and stop. Tap the recording, then <b>…</b> (more), <b>Save to Files</b>.</li><li>Here, tap <b>Choose my recording</b>, then <b>Browse</b>, and pick it. A video from the Camera app works too.</li>"
 :ANDROID?"<li>Open your phone's <b>Voice Recorder</b> (or Recorder) app and start recording.</li><li>Come back to this page and read the story aloud.</li><li>Go back to the recorder, stop and save.</li><li>Here, tap <b>Choose my recording</b> and pick it from your files. A video from the Camera app works too.</li>"
 :"<li>Record yourself reading the story with your phone's voice recorder or your computer's sound or camera app.</li><li>Here, click <b>Choose my recording</b> and pick the file.</li>"}</ol><p class="small">Read the whole story once, from the title's first word to the last, at the pace you'd use for a class. Start the recording just before you begin and stop it just after you finish. Your recording stays on your device: nothing is uploaded.</p>`;
for(const [k,id] of [["name","#rd_name"],["roll","#rd_roll"]]){const e=$(id);e.value=st[k]||"";e.addEventListener("input",()=>{st[k]=e.value;save()})}

/* ---------- open the recording ---------- */
let file=null,url=null,media=null,busy=false;
const fmsg=(t,bad)=>{const e=$("#rdFmsg");e.textContent=t;e.classList.toggle("bad",!!bad)};
function openFile(f){
 if(!f)return;if(media){try{media.pause()}catch(e){}}
 if(!/^(audio|video)\//.test(f.type||"")&&!/\.(m4a|mp3|wav|aac|ogg|oga|opus|webm|mp4|3gp|amr|mov|caf)$/i.test(f.name||"")){fmsg("This file isn't a sound or video recording. Choose the recording you made.",true);return}
 file=f;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);
 const vid=/^video\//.test(f.type||"")||/\.(mp4|mov|3gp|webm)$/i.test(f.name||"");
 $("#rdPlayer").innerHTML=vid?`<video id="rdMedia" controls playsinline preload="metadata"></video>`:`<audio id="rdMedia" controls preload="metadata"></audio>`;
 media=$("#rdMedia");media.src=url;
 st.file={name:String(f.name).slice(0,80),size:f.size};st.res=null;save();drawCard();
 fmsg("Loading your recording…");$("#rdCheck").hidden=true;
 media.addEventListener("loadedmetadata",()=>{const d=media.duration;
  if(!isFinite(d)||!d){fmsg("Recording ready. Tap Check my reading.");$("#rdCheck").hidden=false;return}
  if(d>15*60){fmsg(`This recording is ${fmt(d)} long. Record just the story, which takes a few minutes at most, and choose that file.`,true);return}
  fmsg(`Recording ready: ${fmt(d)}. Tap Check my reading.`);$("#rdCheck").hidden=false},{once:true});
 media.addEventListener("error",()=>{fmsg("This recording can't be played on this device. Record it again with the phone's voice recorder or camera app, and choose that file.",true);$("#rdCheck").hidden=true},{once:true});
}
$("#rdFile").addEventListener("change",e=>{openFile(e.target.files&&e.target.files[0]);e.target.value=""});
$("#rdRec").addEventListener("change",e=>{openFile(e.target.files&&e.target.files[0]);e.target.value=""});

/* ---------- measure the reading from the sound ---------- */
async function decodeLevels(f){ // levels every 0.1 s, by decoding the file's sound
 const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC)throw new Error("no audio");
 const buf=await f.arrayBuffer(),probe=new OAC(1,1,8000);
 const ab=await new Promise((res,rej)=>{const p=probe.decodeAudioData(buf,res,rej);if(p&&p.then)p.then(res,rej)});
 const ch=ab.getChannelData(0),w=Math.max(1,Math.round(ab.sampleRate*0.1)),lv=[];
 for(let i=0;i+w<=ch.length;i+=w){let s=0;for(let j=i;j<i+w;j+=2)s+=ch[j]*ch[j];lv.push(Math.sqrt(s/(w/2)))}
 return lv;
}
function liveLevels(ac,dur,onp){ // larger files: plays a silent copy at double speed and listens to it
 const a=new Audio();a.src=url;a.preload="auto";
 const src=ac.createMediaElementSource(a),an=ac.createAnalyser(),g=ac.createGain();
 an.fftSize=2048;g.gain.value=0;src.connect(an);an.connect(g);g.connect(ac.destination);
 const buf=new Float32Array(an.fftSize),pairs=[];a.playbackRate=2;const started=a.play();
 return new Promise((res,rej)=>{let tk=0;
  const stop=err=>{clearInterval(tk);clearTimeout(to);try{a.pause()}catch(e){}a.removeAttribute("src");
   if(err)return rej(err);const n=Math.ceil(dur*10),lv=new Array(n).fill(0),c=new Array(n).fill(0);for(const[t,r]of pairs){const i=Math.min(n-1,Math.floor(t*10));lv[i]+=r;c[i]++}
   let last=0;res(lv.map((x,i)=>{const y=c[i]?x/c[i]:last;last=y;return y}))};
  const to=setTimeout(()=>stop(pairs.length>40?null:new Error("timeout")),(dur/2*1.8+30)*1000);
  Promise.resolve(started).then(()=>{a.playbackRate=2;tk=setInterval(()=>{an.getFloatTimeDomainData(buf);let s=0;for(const x of buf)s+=x*x;pairs.push([a.currentTime,Math.sqrt(s/buf.length)]);onp&&onp(a.currentTime/dur);if(a.ended||a.currentTime>=dur-0.2)stop()},50)},stop);
 });
}
function analyse(lv){ // levels every 0.1 s -> when the reader spoke, and the pauses
 if(!lv||lv.length<30)return null;
 const db=lv.map(r=>20*Math.log10(Math.max(r,1e-6))),srt=db.slice().sort((a,b)=>a-b),q=p=>srt[Math.min(srt.length-1,Math.floor(p*srt.length))];
 const lo=q(0.05),hi=q(0.95);if(hi-lo<10)return null; // speech and silence can't be told apart
 // voice: well above the quietest sound AND within 12 dB of the reader's usual loudness (phones lift the background in pauses)
 const top=q(0.9),thr=Math.max(lo+0.3*(hi-lo),top-12),on=db.map((v,i)=>[db[i-1]??v,v,db[i+1]??v].sort((a,b)=>a-b)[1]>thr);
 let runs=[],s=-1;on.forEach((v,i)=>{if(v&&s<0)s=i;if(!v&&s>=0){runs.push([s,i]);s=-1}});if(s>=0)runs.push([s,on.length]);
 runs=runs.filter(r=>r[1]-r[0]>=2&&Math.max(...db.slice(r[0],r[1]))>=top-10).map(r=>[r[0]/10,r[1]/10]); // short or faint bursts aren't the reader
 const m=[];for(const r of runs){const p=m[m.length-1];if(p&&r[0]-p[1]<0.3)p[1]=r[1];else m.push(r.slice())}
 runs=m;if(!runs.length)return null;
 const pauses=[];for(let i=1;i<runs.length;i++){const g=runs[i][0]-runs[i-1][1];if(g>=1)pauses.push([Math.round(runs[i-1][1]*10)/10,Math.round(runs[i][0]*10)/10])}
 const start=runs[0][0],end=runs[runs.length-1][1];
 return{start,end,span:Math.round((end-start)*10)/10,voiced:Math.round(runs.reduce((a,r)=>a+r[1]-r[0],0)*10)/10,pauses,len:lv.length/10};
}
/* marks out of 10: pace 6 (words a minute against the level's range) and flow 4 (long pauses) */
function mark(a,s){
 const L=LV[s.level],n=count(s.text),wpm=Math.round(n/(a.span/60));
 const off=wpm<L.lo?L.lo-wpm:wpm>L.hi?wpm-L.hi:0,pace=off?clamp(6-Math.ceil(off/10),1,5):6;
 const long=a.pauses.filter(p=>p[1]-p[0]>=2),longest=a.pauses.reduce((x,p)=>Math.max(x,p[1]-p[0]),0);
 const per=long.length/(n/150),flow=per===0?4:per<=1?3:per<=2?2:per<=4?1:0;
 let total=clamp(pace+flow,1,10),warn="";
 if(wpm>220){total=Math.min(total,3);warn="This is much faster than anyone can read the whole story aloud, so it looks like part of the story is missing from the recording."}
 else if(a.span<n/250*60){warn="The recording is very short for this story."}
 else if(a.len>a.span*2.5+20){warn="The recording has a lot of silence or other sound before or after the reading. Only the reading is timed."}
 return{wpm,n,lo:L.lo,hi:L.hi,pace,flow,total,long:long.length,pauses:a.pauses.length,longest:Math.round(longest*10)/10,span:a.span,voicedPct:Math.round(a.voiced/a.span*100),warn,level:s.level,story:s.id,title:s.title};
}
$("#rdCheck").addEventListener("click",async()=>{
 const err=$("#rdErr");err.textContent="";const s=story();
 if(!s){err.textContent="Choose a story first.";return}
 if(!String(st.name).trim()){err.textContent="Write your full name first.";$("#rd_name").focus();return}
 if(!String(st.roll).trim()){err.textContent="Write your roll number first.";$("#rd_roll").focus();return}
 if(!file||busy)return;
 busy=true;$("#rdCheck").disabled=true;const bar=$("#rdBar"),pr=$("#rdProg");bar.hidden=false;pr.style.width="10%";
 const dur=media&&isFinite(media.duration)?media.duration:0;
 // small files are decoded; large ones (or ones the browser can't decode) are played silently at 2x
 const AC=window.AudioContext||window.webkitAudioContext;let ac=null;try{ac=AC?new AC():null;ac&&ac.resume&&ac.resume()}catch(e){ac=null}
 const small=file.size<=(MOBILE?30e6:150e6)&&(!dur||dur<=(MOBILE?8:20)*60);
 let lv=null;fmsg("Measuring your reading from the sound…");
 try{if(small){lv=await decodeLevels(file);pr.style.width="80%"}}catch(e){lv=null}
 if(!lv&&ac&&dur){try{lv=await liveLevels(ac,dur,p=>{pr.style.width=Math.round(10+clamp(p,0,1)*85)+"%";fmsg(`Measuring your reading from the sound… ${Math.round(clamp(p,0,1)*100)}%`)})}catch(e){lv=null}}
 try{ac&&ac.close()}catch(e){}
 pr.style.width="100%";const a=analyse(lv);
 busy=false;$("#rdCheck").disabled=false;bar.hidden=true;
 if(!a){fmsg("Your voice couldn't be told apart from the background in this recording. Record again in a quiet room, holding the phone about a hand's length from your mouth.",true);return}
 fmsg("");st.res=mark(a,s);st.res.at=Date.now();
 st.hist=[{d:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"}),t:s.title,l:LV[s.level].name,w:st.res.wpm,m:st.res.total}].concat(st.hist).slice(0,8);
 save();drawCard();drawHist();
 $("#rdCard").scrollIntoView({behavior:"smooth",block:"start"});
 runDelivery(s);
});

/* the pronunciation and delivery check, when the hub has it, looks at the same recording and story */
async function runDelivery(s){
 const D=window.WWDelivery,box=$("#rdDel");if(!D||typeof D.analyse!=="function"||!box||!file)return;
 box.innerHTML=`<h4>Delivery and pronunciation</h4><p class="small">Checking your intonation, rhythm and the story's hard words…</p>`;
 try{const r=await D.analyse(file,{text:s.text,title:s.title,level:s.level});if(typeof D.render==="function"){box.innerHTML="<h4>Delivery and pronunciation</h4><div></div>";D.render(box.lastElementChild,r)}}
 catch(e){box.innerHTML=""}
}

/* ---------- the scorecard ---------- */
function formLink(R){
 const d=day(),nm=String(st.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50),of=10,sc=clamp(R.total,0,of);
 const det=`${R.title}; ${R.wpm} words a minute (aim ${R.lo} to ${R.hi}); read in ${fmt(R.span)}; ${R.pauses} pauses of 1 s or more, ${R.long} of 2 s or more; Pace ${R.pace}/6, Flow ${R.flow}/4; timed from the sound, words not checked; rules v2`;
 const v={test:`Story reading: ${LV[R.level].name}: ${R.title}`,day:String(d),name:nm,roll:String(st.roll||"").trim().slice(0,20),score:String(sc),of:String(of),wrong:det.slice(0,480),code:`STR|${d}|${nm}|${sc}/${of}|W:|${ck(d+"|"+nm.toLowerCase()+"|"+sc+"|",SALT)}`};
 const p=new URLSearchParams();for(const k in v)p.append("entry."+FORM.e[k],v[k]);p.append("submit","Submit");return FORM.url+"?"+p.toString();
}
const tone=b=>b<=1?"ok":b===2?"mid":"low";
function tips(R){
 const t=[];
 if(R.wpm<R.lo)t.push(`You read at ${R.wpm} words a minute, a little slow for this level. Read the story silently once first, then aloud, so the words are familiar.`);
 else if(R.wpm>R.hi)t.push(`You read at ${R.wpm} words a minute, faster than listeners can follow. Slow down and stop briefly at every full stop.`);
 else t.push(`Your pace of ${R.wpm} words a minute is right for this level.`);
 if(R.long)t.push(`You stopped for 2 seconds or more ${R.long} ${R.long===1?"time":"times"}${R.longest?`, the longest for ${R.longest} s`:""}. Tap a word you find hard to hear it, practise it, and read that sentence again.`);
 else t.push("You didn't stop for long anywhere. Well done.");
 t.push("Listen to the story in the AI voice and notice where it pauses and which words it stresses, then read it again.");
 return t;
}
function drawCard(){
 const box=$("#rdCard"),R=st.res,s=story();if(!R||!s||R.story!==s.id){box.hidden=true;box.innerHTML="";return}
 const b=bandIx(R.total),B=BANDS[b],C=2*Math.PI*54,pc=R.total/10;
 const pos=clamp((R.wpm-60)/(220-60),0,1)*100,lo=(R.lo-60)/160*100,hi=(R.hi-60)/160*100;
 box.innerHTML=`<div class="sc-top"><div class="dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="54" fill="none" stroke="var(--tint)" stroke-width="12"/><circle cx="66" cy="66" r="54" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C*pc} ${C}" transform="rotate(-90 66 66)"/></svg><div><b>${R.total}</b><span>out of 10</span></div></div>
 <div><h3>${esc(B.n)}</h3><p class="who">${esc(st.name||"Your name")}${st.roll?" · "+esc(st.roll):""}</p><p>${esc(s.title)} · ${LV[R.level].name}, ${R.n} words</p><p><span class="pill ${tone(b)}">Pace and flow, from the sound</span></p></div></div>
 ${R.warn?`<p class="err">${esc(R.warn)}</p>`:""}
 <div class="facts4"><div><span>Reading time</span><b>${fmt(R.span)}</b><small>first word to last</small></div><div><span>Words a minute</span><b>${R.wpm}</b><small>aim ${R.lo} to ${R.hi}</small></div><div><span>Pauses of 1 s or more</span><b>${R.pauses}</b><small>${R.long} of 2 s or more</small></div><div><span>Longest pause</span><b>${R.longest?R.longest.toFixed(1)+" s":"–"}</b><small>${R.voicedPct}% of the time talking</small></div></div>
 <div class="rdpace" aria-hidden="true"><i style="left:${lo}%;width:${hi-lo}%"></i><b style="left:${pos}%"></b></div><div class="tlx small"><span>60</span><span>Good range ${R.lo} to ${R.hi}</span><span>220 words a minute</span></div>
 <h4>Marks</h4><div class="crit">
  <div class="cr"><div class="crh"><b>Pace</b><span>${R.pace}<small>/6</small></span></div><div class="crb"><i style="width:${R.pace/6*100}%"></i></div><p class="small">Full marks for reading inside the good range for this level. One mark less for every 10 words a minute outside it.</p></div>
  <div class="cr"><div class="crh"><b>Flow</b><span>${R.flow}<small>/4</small></span></div><div class="crb"><i style="width:${R.flow/4*100}%"></i></div><p class="small">Full marks when you never stop for 2 seconds or more. Short pauses at full stops are good and cost nothing.</p></div>
 </div>
 <h4>Tips</h4><ul>${tips(R).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
 <div id="rdDel"></div>
 <div class="acts"><a class="btn" id="rdSend" href="${esc(formLink(R))}" target="_blank" rel="noopener">Send my score to teacher</a><button type="button" class="btn alt" id="rdHear">Listen to the AI voice</button><button type="button" class="btn alt" id="rdAgain">Read it again</button></div>
 <p class="small" id="rdSent"></p>
 <p class="small hownote">How this is marked: the page times your reading from the sound of your recording. It can't hear which words you said, so it doesn't check pronunciation or missed words. Your teacher can listen to your recording to check those. Pace is out of 6 (your speed against the level's range) and Flow out of 4 (stops of 2 seconds or more); the same recording always gets the same marks. <a href="marking.html#story" target="_blank" rel="noopener">How your marks are worked out</a></p>`;
 box.hidden=false;
}
$("#rdCard").addEventListener("click",e=>{
 if(e.target.closest("#rdSend")){if(!String(st.name).trim()||!String(st.roll).trim()){e.preventDefault();$("#rdErr").textContent="Write your full name and roll number first.";$("#rd_name").scrollIntoView({block:"center"});return}
  $("#rdSent").textContent="Your score opened in a new tab. If you see a Google Form, it has been sent. Tap Send again only if it didn't open.";return}
 if(e.target.closest("#rdHear")){setMode("listen");$("#rdStoryStep").scrollIntoView({behavior:"smooth",block:"start"});return}
 if(e.target.closest("#rdAgain")){$("#rdRead").scrollIntoView({behavior:"smooth",block:"start"})}
});
function drawHist(){
 const h=st.hist;$("#rdHist").innerHTML=h.length?`<div class="rubw"><h3>My readings on this device</h3><ul class="rdh">${h.map(x=>`<li><span>${esc(x.d)}</span><b>${esc(x.t)}</b><span>${esc(x.l)}</span><span>${x.w} words a minute</span><span>${x.m}/10</span></li>`).join("")}</ul></div>`:"";
}

/* Claude's voice where this page offers it (people outside the teacher's organisation don't get it) */
(async()=>{try{const t=window.claude&&window.claude.use?await window.claude.use("tts"):null;if(t){tts=t;if(st.mode==="listen")fillVoices()}}catch(e){}})();

drawLevels();drawStory();if(st.mode)setMode(st.mode);drawCard();drawHist();
window.addEventListener("claude:export",e=>{try{const s=story();if(s)e.detail.setRows("#rdText",[{Story:s.title,Level:LV[s.level].name,Words:count(s.text),Text:s.text}])}catch(x){}});
/* opens any story or passage, including the extra passages used for new comprehension tests */
function select(id){const s=STORIES.find(x=>x.id===id);if(!s||!lvOpen(s.level))return false;stopVoice();st.level=s.level;st.story=s.id;st.res=null;save();drawLevels();drawStory();drawCard();return true}
window.WWReading=Object.freeze({analyse,mark,split,count,LV,get st(){return st},formLink,ck,select,lvOpen,PASS_MARK,PASSN,levels(){drawLevels()}});
}
