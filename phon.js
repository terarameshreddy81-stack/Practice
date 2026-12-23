/* Wisdom & Words: Phonetics Lab.
   Five kinds of practice, each marked out of 10: the 44 sound symbols (listen, record, feedback),
   phonetic transcription, word and sentence stress marking, intonation (tones), and saying stress and
   tunes aloud. Typed and tapped answers are marked exactly. Recordings are measured from the sound,
   which gives an estimate: the page can't hear words (the artifact frame has no speech-to-text or
   microphone), so students record with the phone's own recorder and open the file here.
   Nothing is uploaded. Needs gd.js, readcore.js, phondata.js, phoncore.js. */
{
const G=window.GDAPI,P=window.WWPhon,D=window.WWPhonData;if(!G||!P||!D)throw new Error("gd.js, phondata.js and phoncore.js must load first");
const {esc,clamp}=G,$=s=>document.querySelector(s),root=$("#phv");
const KEY="wwphon-v1",START=new Date(2026,11,18);
const MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const IOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const MAXB=MOBILE?25e6:80e6;
const mid=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());
const dayNo=()=>Math.max(1,Math.round((mid(new Date())-START)/864e5)+1);
const strip=w=>w.replace(/\|/g,"");
const hl=w=>{const p=w.split("|");return p.map((x,i)=>i%2?`<b>${esc(x)}</b>`:esc(x)).join("")};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;

/* ---------- look ---------- */
if(!document.getElementById("phFont")){const l=document.createElement("link");l.id="phFont";l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;700&display=swap";document.head.appendChild(l)}
const css=document.createElement("style");css.textContent=`
#phv .ipa,#phv .tile b,#phv .kb button,#phv input.ipain{font-family:"Noto Sans","Segoe UI","Lucida Sans Unicode","Arial Unicode MS",sans-serif}
#phv .btn.live{background:#c0392b;color:#fff;animation:pulse 1.4s infinite}
.phtabs{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px;position:sticky;top:0;z-index:3;background:var(--bg);padding:8px 0}
.phtabs button{min-height:46px;padding:8px 16px;border-radius:99px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-weight:700;font-size:16px}
.phtabs button[aria-pressed=true]{background:var(--accent);color:var(--onaccent)}
.phtabs button small{font-weight:400;opacity:.85}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:8px;margin-top:10px}
.tile{display:grid;place-items:center;gap:0;min-height:70px;padding:6px 4px;border-radius:10px;border:1.5px solid var(--line);background:var(--paper);color:var(--ink);text-align:center}
.tile b{font-size:24px;line-height:1.1;color:var(--accent);font-weight:700}
.tile span{font-size:12px;color:var(--soft);line-height:1.2}
.tile.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
.tile.done{background:var(--tint)}
.tile i{font-style:normal;font-size:12px;font-weight:700;color:var(--good)}
.phgrp{font-family:Cinzel,Georgia,serif;font-size:17px;color:var(--accent);margin:18px 0 0}
.sdet{margin-top:16px;background:var(--paper);border:1px solid var(--line);border-top:4px solid var(--gold);border-radius:12px;padding:16px clamp(14px,2.4vw,24px)}
.sdet h3{font-size:clamp(26px,3vw,34px);color:var(--accent)}
.sdet h3 .ipa{font-size:1.25em}
.words{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.wbtn{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:8px 14px;border-radius:8px;border:1.5px solid var(--line);background:var(--tint);color:var(--ink);font-size:19px}
.wbtn b{color:var(--accent);text-decoration:underline;text-decoration-thickness:2px}
.wbtn.cw{border-style:dashed}
.vrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.spk{min-height:40px;padding:4px 12px;border-radius:99px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-weight:700;font-size:14px}
.spk[aria-pressed=true]{background:var(--accent);color:var(--onaccent)}
.say{margin-top:12px;font-size:19px}
.hear{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0 4px}
.bigplay{display:inline-flex;align-items:center;gap:10px;min-height:56px;padding:10px 20px;border-radius:99px;border:0;background:var(--accent);color:var(--onaccent);font-size:19px;font-weight:700}
.bigplay .ipa{font-size:1.25em}
.hear .spk[aria-pressed=true]{background:var(--accent);color:var(--onaccent)}
.inwords{margin-top:14px}
.inwords h4{margin:0 0 4px;font-size:18px;color:var(--accent)}
.exw{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:8px 0}
.exc{display:grid;gap:4px;justify-items:start;text-align:left;padding:10px 12px;border-radius:10px;border:1.5px solid var(--line);background:var(--tint);color:var(--ink);min-height:96px}
.exc .pos{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--soft)}
.exc .ew{font-size:24px;line-height:1.15}
.exc .ew b{color:var(--accent);text-decoration:underline;text-decoration-thickness:3px}
.exc .ipa{font-size:18px;color:var(--soft)}
.exc .ipa b{color:var(--accent);background:var(--paper);border-radius:4px;padding:0 2px}
.exc.playing,.bigplay.playing{outline:3px solid var(--gold);outline-offset:2px}
.amsg{min-height:1em}
.say b{color:var(--accent)}
.res{margin-top:14px;border-top:2px solid var(--line);padding-top:12px}
.res ul{margin:6px 0 0;padding-left:20px}
.res li{margin:4px 0}
.big{font-family:Cinzel,Georgia,serif;font-size:34px;font-weight:700;color:var(--accent)}
.chart{display:block;width:100%;max-width:420px;height:auto;margin-top:10px;background:var(--tint);border-radius:10px}
.selfr{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.q{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-top:10px}
.q .qn{font-weight:700;color:var(--soft);font-size:14px}
.q .qw{font-size:22px;font-weight:700;margin:2px 0 8px}
.q.ok{border-left:5px solid var(--good)}.q.half{border-left:5px solid var(--gold)}.q.no{border-left:5px solid #c0392b}
.fb{margin:8px 0 0;font-size:15px}
.fb .ipa{font-size:17px}
.kb{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}
.kb button{min-width:42px;min-height:42px;padding:2px 6px;border-radius:6px;border:1px solid var(--line);background:var(--tint);color:var(--ink);font-size:18px}
.kb button.wide{min-width:64px;font-size:14px;font-weight:700}
input.ipain{font-size:20px}
.syl{display:flex;flex-wrap:wrap;gap:6px}
.syl button,.swd button,.tones button{min-height:48px;padding:6px 14px;border-radius:8px;border:1.5px solid var(--line);background:var(--tint);color:var(--ink);font-size:19px}
.syl button[aria-pressed=true],.swd button[aria-pressed=true],.tones button[aria-pressed=true]{border-color:var(--accent);background:var(--accent);color:var(--onaccent)}
.syl button.right,.swd button.right,.tones button.right{outline:3px solid var(--good);outline-offset:2px}
.swd{display:flex;flex-wrap:wrap;gap:6px}
.swd button{font-size:17px;padding:6px 10px}
.ctx{color:var(--soft);font-style:italic;margin:0 0 6px}
.tones{display:flex;flex-wrap:wrap;gap:8px}
.tones button b{font-size:22px;margin-right:6px}
.pc{display:block;width:100%;height:auto;margin-top:10px;background:var(--tint);border-radius:10px}
.parts{display:grid;gap:12px;margin-top:10px}
.part{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:baseline;background:var(--tint);border-radius:8px;padding:10px 12px}
.part span{font-family:Cinzel,Georgia,serif;font-weight:700;font-size:22px;color:var(--accent);white-space:nowrap}
.part small{grid-column:1/-1;color:var(--soft);font-size:14px}
.part .crb{grid-column:1/-1}
#phCard{margin-top:16px;background:var(--paper);border:1px solid var(--line);border-top:6px solid var(--accent);border-radius:14px;padding:clamp(16px,3vw,30px)}
#phCard h3{font-size:clamp(24px,3vw,32px);color:var(--accent)}
.phkey{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;font-size:14px;color:var(--soft)}
@media(max-width:600px){.tiles{grid-template-columns:repeat(auto-fill,minmax(64px,1fr))}.tile b{font-size:21px}}
`;document.head.appendChild(css);

/* ---------- page ---------- */
const LIVE=!!(window.self===window.top&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder); // a normal website can use the microphone; the claude.ai frame can't
const recBtns=(id,label)=>`<div class="acts" style="margin-top:10px">${LIVE?`<button type="button" class="btn" id="${id}Live" aria-pressed="false">🎙 ${esc(label)} here</button>`:""}<label class="btn${LIVE?" alt":""} filebtn phrec">🎙 ${esc(label)}<input type="file" id="${id}Rec" accept="audio/*" capture></label><label class="btn alt filebtn">Choose a recording<input type="file" id="${id}File" accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.oga,.opus,.aac,.webm,.mp4,.3gp,.amr"></label></div><p class="msg" id="${id}Msg" role="status"></p><audio id="${id}Aud" controls preload="metadata" hidden></audio>`;
root.innerHTML=`
<a class="back" href="#">&larr; All sections</a>
<h2 id="phH">Phonetics Lab</h2>
<p class="sub">Practise the 44 sounds of English with their phonetic symbols, write words in phonetics, mark stress and choose intonation. Listen, record yourself, and get a score out of 10 for each part, on a scorecard you can send to your teacher. A new set every day.</p>
<p class="small">Taking a lab exam? <a href="lab.html">Open the Phonetics Lab Exam</a>.</p>
<div class="rubw"><h3>How you are marked</h3><p class="small">Five parts, each out of 10. Your total counts the parts you finish today.</p><ul class="rub" id="phRub"></ul>
<p class="small" style="margin-top:10px"><b>Exact</b> means your typed or tapped answers are checked against the answer key. <b>Estimate</b> means the page measures the sound of your recording. It can't hear which words you said, so background noise, a cold or a very different accent can change it. Use it as a guide, and listen to yourself too.</p></div>
<div class="gs" style="margin-top:18px"><div class="fgrid">
 <div class="fld"><label for="ph_name">Full name</label><input id="ph_name" autocomplete="name" maxlength="50"></div>
 <div class="fld"><label for="ph_roll">Roll number</label><input id="ph_roll" autocomplete="off" maxlength="20"></div>
</div><p class="small" id="phDay" style="margin:10px 0 0"></p></div>
<nav class="phtabs" id="phTabs" aria-label="Phonetics practice"></nav>
<div id="phPane"></div>
<p class="small" id="phVmsg" role="status"></p>`;

const PARTS=[
 {k:"snd",name:"Sounds",how:"Estimate",tab:"Sounds",about:"Record the example words for a sound. Vowels are checked for the shape of your mouth and length, and consonants for the start of each word, like the puff of air in /p/. Some sounds you check yourself."},
 {k:"tr",name:"Transcription",how:"Exact",tab:"Transcription",about:"10 words a day: write 7 words in phonetic symbols, and read 3 phonetic spellings as words."},
 {k:"st",name:"Stress marking",how:"Exact",tab:"Stress",about:"10 a day: tap the strong syllable in 7 words, and the most important word in 3 replies."},
 {k:"in",name:"Intonation",how:"Exact",tab:"Intonation",about:"10 sentences a day: choose whether the voice falls, rises, or falls and rises at the end."},
 {k:"sp",name:"Speaking stress & tune",how:"Estimate",tab:"Say it",about:"Say 5 words and 2 sentences aloud. The page measures which syllable is strongest and how your voice moves at the end."}
];
$("#phRub").innerHTML=PARTS.map(p=>`<li><b>${esc(p.name)}</b><span>10</span><small>${esc(p.how)}. ${esc(p.about)}</small></li>`).join("")+`<li class="rubtot"><b>Total</b><span>50</span></li>`;

/* ---------- today's sets, the same for every student on a day ---------- */
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function pick(arr,n,r){const ix=arr.map((_,i)=>i);for(let i=ix.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[ix[i],ix[j]]=[ix[j],ix[i]]}return ix.slice(0,n)}
function todaySet(d){
 const r=rng(d*7919+17);
 const tr=pick(D.TRANS,10,r).map((i,n)=>({i,dir:n<7?"w2p":"p2w"}));
 const ws=pick(D.WSTRESS,7,r),ss=pick(D.SSTRESS,3,r);
 const byT=k=>D.INTO.map((x,i)=>x[1]===k?i:-1).filter(i=>i>=0);
 const f=byT("f"),ri=byT("r"),fr=byT("fr"),fi=pick(f,4,r).map(i=>f[i]),rr=pick(ri,4,r).map(i=>ri[i]),fx=pick(fr,2,r).map(i=>fr[i]);
 const into=pick([...fi,...rr,...fx],10,r).map(i=>[...fi,...rr,...fx][i]);
 const spw=D.WSTRESS.map((x,i)=>i).filter(i=>{const n=D.WSTRESS[i][0].split("|").length;return(n===2||(n===3&&D.WSTRESS[i][1]<2))&&!D.WSTRESS[i][2]});
 const sp=pick(spw,5,r).map(i=>spw[i]);
 const sps=[fi[0],rr[0]];
 const sv=D.SOUNDS.map((s,i)=>i).filter(i=>D.SOUNDS[i].k!=="self"),sod=pick(sv,4,r).map(i=>D.SOUNDS[sv[i]].s);
 return{tr,ws,ss,into,sp,sps,sod};
}

/* ---------- saved state ---------- */
const blank=d=>({day:d,snd:{},tr:{a:{},done:false},st:{a:{},done:false},in:{a:{},done:false},sp:{w:null,s:{}},sent:false});
let st={name:"",roll:"",best:{},today:blank(dayNo())};
try{const v=JSON.parse(localStorage.getItem(KEY)||"null");if(v&&typeof v==="object")st=Object.assign(st,v)}catch(e){}
function fresh(){const d=dayNo();if(!st.today||st.today.day!==d)st.today=blank(d)}
fresh();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let SET=todaySet(st.today.day),tab="snd",cur=null,slow=false,acc="in";
$("#ph_name").value=st.name||"";$("#ph_roll").value=st.roll||"";
$("#ph_name").addEventListener("input",e=>{st.name=e.target.value;save()});
$("#ph_roll").addEventListener("input",e=>{st.roll=e.target.value;save()});
function dayLine(){$("#phDay").textContent=`Day ${st.today.day}. Today's sounds to try: ${SET.sod.map(s=>"/"+s+"/").join(" ")}. You can practise any sound.`}

/* ---------- speaking: the device's own voices ---------- */
const SS=window.speechSynthesis,ACC={in:{lang:"en-IN",n:"Indian"},uk:{lang:"en-GB",n:"British"},us:{lang:"en-US",n:"American"}};let told={};
const vmsg=t=>{$("#phVmsg").textContent=t};
function voiceFor(lang){if(!SS)return null;const L=lang.toLowerCase(),vs=SS.getVoices()||[];return vs.find(v=>String(v.lang).replace("_","-").toLowerCase()===L&&/natural|google|online/i.test(v.name))||vs.find(v=>String(v.lang).replace("_","-").toLowerCase()===L)||null}
function say(text){
 if(!SS||typeof SpeechSynthesisUtterance==="undefined"){vmsg("This browser can't read words aloud. Open the page in Chrome or Safari to hear the words.");return}
 const A=ACC[acc],u=new SpeechSynthesisUtterance(String(text));u.lang=A.lang;const v=voiceFor(A.lang);if(v)u.voice=v;u.rate=slow?0.55:0.9;
 u.onerror=e=>{if(e&&e.error!=="interrupted"&&e.error!=="canceled")vmsg("The voice couldn't play here. Check that the phone isn't on silent, and try again.")};
 try{SS.cancel();SS.speak(u)}catch(e){vmsg("The voice couldn't play here.");return}
 if(!v&&!told[acc]){told[acc]=1;vmsg(`This device has no ${A.n} English voice, so it uses another English voice.`)}else vmsg("");
}
const voiceRow=()=>`<div class="vrow"><span class="small">Voice:</span>${Object.keys(ACC).map(k=>`<button type="button" class="spk" data-acc="${k}" aria-pressed="${acc===k}">${ACC[k].n}</button>`).join("")}<button type="button" class="spk" data-slow="1" aria-pressed="${slow}">Slow</button></div>`;
/* ---------- recorded sounds: one audio element, unlocked by the first tap (iPhone too) ---------- */
const AU=window.WWPhonAudio,AEL=typeof Audio!=="undefined"?new Audio():null;let aq=[],aon=null;
if(AEL){AEL.preload="auto";AEL.setAttribute("playsinline","");AEL.addEventListener("ended",()=>{const it=aon;if(it)amark(null);setTimeout(()=>{if(aon===it)anext()},aq.length?380:0)});AEL.addEventListener("error",()=>{if(aon)afail(aon)})}
const aUrl=(kind,name)=>AU?`${AU.base}${kind}/${encodeURIComponent(name)}.mp3?v=${AU.V}`:"";
const sndInfo=sym=>AU&&AU.S[sym];
function amsg(t){const m=$("#phAmsg");if(m)m.textContent=t||""}
function amark(el,on){root.querySelectorAll(".playing").forEach(b=>b.classList.remove("playing"));if(el&&on)el.classList.add("playing")}
function afail(item){ // the recording didn't load: say the word with the device's voice instead
 amark(null);const q=aq;aq=[];aon=null;
 if(item.say){say(item.say);amsg(item.kind==="s"?`The recording of the sound didn't load, so you're hearing the word ${item.say} instead. Check the internet connection and tap again.`:"")}
 else amsg("The recording didn't load. Check the internet connection and tap again.");
}
function anext(){
 amark(null);const item=aq.shift();aon=item||null;if(!item)return;
 amark(item.el,true);
 if(!AEL||!item.url){afail(item);return}
 try{AEL.pause();AEL.src=item.url;AEL.playbackRate=slow?0.7:1;if("preservesPitch" in AEL)AEL.preservesPitch=true;const p=AEL.play();if(p&&p.catch)p.catch(err=>{if(aon===item&&!(err&&err.name==="AbortError"))afail(item)})}catch(err){afail(item)}
}
// items: [{url, say (fallback words), el (button to light up), kind}]; gaps between items come from short pauses
function aplay(items){amsg("");if(SS)try{SS.cancel()}catch(e){};aq=items.slice();if(AEL)AEL.pause();anext()}
function soundItems(sym,el){const I=sndInfo(sym);return I?[{url:aUrl("s",I.id),say:strip(I.ex[0].w),el,kind:"s"}]:[]}
function wordItem(w,el){return{url:AU?aUrl("w",w.toLowerCase()):"",say:w,el,kind:"w"}}
root.addEventListener("click",e=>{
 const pl=e.target.closest("[data-play]");if(pl){aplay(soundItems(pl.dataset.play,pl));return}
 const sq=e.target.closest("[data-seq]");if(sq){const I=sndInfo(sq.dataset.seq);if(!I)return;const big=root.querySelector(".bigplay");
  aplay([...soundItems(sq.dataset.seq,big),...I.ex.flatMap((x,i)=>[...soundItems(sq.dataset.seq,big),wordItem(x.f,root.querySelector(`.exc[data-i="${i}"]`))])]);return}
 const au=e.target.closest("[data-au]");if(au){aplay([wordItem(au.dataset.au,au)]);return}
 const a=e.target.closest("[data-acc]");if(a){acc=a.dataset.acc;root.querySelectorAll("[data-acc]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.acc===acc)));return}
 const s=e.target.closest("[data-slow]");if(s){slow=!slow;root.querySelectorAll("[data-slow]").forEach(b=>b.setAttribute("aria-pressed",String(slow)));return}
 const w=e.target.closest("[data-say]");if(w){say(w.dataset.say);return}
});

/* ---------- recordings ---------- */
function recHow(){if(LIVE)return`Tap <b>Record here</b> and allow the microphone the first time. Sit 20 to 30 cm from the microphone in a quiet room, say the words with a clear pause (about a second) between them, then tap <b>Stop</b>. Your recording is checked straight away. You can still use the phone's recorder or open a recording instead.`;return MOBILE?`Tap <b>Record</b>: your phone's ${IOS?"camera":"voice recorder"} opens. Hold the phone 20 to 30 cm from your mouth in a quiet room, say the words with a clear pause (about a second) between them, then stop and tap ${IOS?"<b>Use Video</b>":"the tick or <b>Done</b>"}. The recording comes straight back here and is checked.`:`Record on your phone with its voice recorder in a quiet room, then tap <b>Choose a recording</b>. Browsers don't let this page use a computer's microphone, and the Record button appears on a phone.`}
function wireRec(id,onAudio,maxS){
 const msg=(t,bad)=>{const m=$("#"+id+"Msg");if(m){m.textContent=t;m.classList.toggle("bad",!!bad)}};
 const rec=$("#"+id+"Rec");if(rec){if(!MOBILE)rec.closest("label").hidden=true;else if(IOS){rec.setAttribute("accept","video/*");rec.setAttribute("capture","user")}}
 const go=async f=>{
  if(!f)return;if(f.size>MAXB){msg(`This file is ${Math.round(f.size/1e6)} MB, which is too big. Record with the phone's voice recorder, which keeps a short recording small.`,true);return}
  const aud=$("#"+id+"Aud");if(aud){if(aud.dataset.url)URL.revokeObjectURL(aud.dataset.url);const u=URL.createObjectURL(f);aud.dataset.url=u;aud.src=u;aud.hidden=false}
  msg("Reading the sound of your recording…");
  let x=null;try{x=await decode(f)}catch(e){msg(e&&e.why==="browser"?"This browser can't read sound files. Open the page in Chrome, Edge or Safari.":"This recording couldn't be read. Record again with the phone's voice recorder (M4A or MP3).",true);return}
  if(!x||!x.length){msg("This recording is empty. Record again.",true);return}
  msg("Measuring…");await new Promise(r=>setTimeout(r,20));
  try{await onAudio(x,msg)}catch(e){msg("Something went wrong while measuring. Record again, or try another recording.",true)}
 };
 ["Rec","File"].forEach(s=>{const el=$("#"+id+s);if(el)el.addEventListener("change",e=>{go(e.target.files&&e.target.files[0]);e.target.value=""})});
 const lb=$("#"+id+"Live");if(lb)lb.addEventListener("click",()=>live(lb,go,msg,maxS||30));
}
/* ---------- live recording, where the page is allowed the microphone ---------- */
let REC=null;
function level(stream){ // how loud the microphone is, to show the student it hears them
 const o={now:0,max:0,get ok(){return!!(o.ac&&o.ac.state==="running")},close(){}};try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return o;const ac=new AC();o.ac=ac;const src=ac.createMediaStreamSource(stream),an=ac.createAnalyser();an.fftSize=1024;src.connect(an);
 const buf=new Float32Array(an.fftSize),iv=setInterval(()=>{an.getFloatTimeDomainData(buf);let s=0;for(const v of buf)s+=v*v;o.now=Math.sqrt(s/buf.length);o.max=Math.max(o.max,o.now)},100);
 o.close=()=>{clearInterval(iv);try{ac.close()}catch(e){}};if(ac.state==="suspended"&&ac.resume)ac.resume().catch(()=>{})}catch(e){}return o}
async function live(btn,go,msg,maxS){
 if(REC&&REC.btn===btn){REC.stop();return}
 if(REC)REC.stop();
 let stream;
 try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}})}
 catch(e){msg(e&&(e.name==="NotAllowedError"||e.name==="SecurityError")?"The microphone isn't allowed. Allow it in the browser's address bar or site settings, or use the phone's recorder below.":"No microphone was found. Use the phone's recorder or open a recording below.",true);return}
 const types=IOS?["audio/mp4","audio/webm;codecs=opus","audio/webm"]:["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg"],type=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
 let mr;try{mr=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());msg("This browser can't record here. Use the phone's recorder below.",true);return}
 const parts=[],label=btn.textContent,t0=Date.now();let tick=null,cap=null;const L=level(stream);
 const end=()=>{clearInterval(tick);clearTimeout(cap);L.close();stream.getTracks().forEach(t=>t.stop());btn.textContent=label;btn.setAttribute("aria-pressed","false");btn.classList.remove("live");REC=null};
 mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
 mr.onstop=()=>{const heard=L.ok?L.max:1;end();if(heard<0.01){msg("The microphone heard almost nothing. Check that no other app is using it and that the browser may use the microphone, then record again.",true)}const f=new Blob(parts,{type:mr.mimeType||type||"audio/webm"});if(!f.size){msg("Nothing was recorded. Try again.",true);return}go(f)};
 mr.start();REC={btn,stop:()=>{if(mr.state!=="inactive")mr.stop()}};
 btn.setAttribute("aria-pressed","true");btn.classList.add("live");
 const show=()=>{btn.textContent=`■ Stop (${Math.floor((Date.now()-t0)/1000)} s)`;msg(!L.ok?"🔴 Recording… tap Stop when you finish.":L.now>0.02?"🔴 Recording, and the microphone hears you. Tap Stop when you finish.":"🔴 Recording… the microphone isn't hearing much yet. Speak up, or move closer.")};show();tick=setInterval(show,500);
 cap=setTimeout(()=>REC&&REC.stop(),maxS*1000);
}
async function decode(f){
 const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC)throw Object.assign(new Error("no audio"),{why:"browser"});
 const buf=await f.arrayBuffer();
 const dec=rate=>new Promise((res,rej)=>{const c=new OAC(1,rate,rate);const p=c.decodeAudioData(buf.slice(0),res,rej);if(p&&p.then)p.then(res,rej)});
 let ab=null;try{ab=await dec(16000)}catch(e){try{ab=await dec(44100)}catch(e2){ab=await dec(22050)}}
 let x=ab.getChannelData(0);
 if(ab.numberOfChannels>1){const y=new Float32Array(x.length),n=ab.numberOfChannels;for(let c=0;c<n;c++){const d=ab.getChannelData(c);for(let i=0;i<d.length;i++)y[i]+=d[i]/n}x=y}
 if(ab.sampleRate!==P.SR)x=P.resample(x,ab.sampleRate,P.SR);
 return x;
}
const tooLong=(x,s)=>x.length/P.SR>s;

/* ---------- tabs ---------- */
function partScore(k){
 const T=st.today;
 if(k==="snd"){const v=Object.values(T.snd).filter(x=>x&&x.score!=null&&!x.self); /* self-rated sounds are shown, but only measured ones count in the marks */return v.length?{v:Math.round(mean(v.map(x=>x.score))),n:v.length}:null}
 if(k==="tr")return T.tr.done?{v:Math.floor(Object.values(T.tr.a).reduce((s,x)=>s+(x.pts||0),0)+1e-9),half:Object.values(T.tr.a).filter(x=>x.pts===0.5).length}:null;
 if(k==="st")return T.st.done?{v:Object.values(T.st.a).filter(x=>x.ok).length}:null;
 if(k==="in")return T.in.done?{v:Object.values(T.in.a).filter(x=>x.ok).length}:null;
 if(k==="sp"){const a=[];if(T.sp.w&&T.sp.w.score!=null)a.push(T.sp.w.score);Object.values(T.sp.s).forEach(x=>{if(x&&x.score!=null)a.push(x.score)});return a.length?{v:Math.round(mean(a)),n:a.length}:null}
}
function drawTabs(){
 const t=[...PARTS.map(p=>({k:p.k,n:p.tab})),{k:"card",n:"Scorecard"}];
 $("#phTabs").innerHTML=t.map(x=>{const s=x.k==="card"?null:partScore(x.k);return`<button type="button" data-tab="${x.k}" aria-pressed="${tab===x.k}">${esc(x.n)}${s?` <small>${s.v}/10</small>`:""}</button>`}).join("");
}
$("#phTabs").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(!b)return;tab=b.dataset.tab;drawTabs();drawPane();$("#phTabs").scrollIntoView({block:"start"})});
function drawPane(){if(REC)REC.stop();fresh();({snd:paneSounds,tr:paneTrans,st:paneStress,in:paneInto,sp:paneSay,card:paneCard})[tab]()}

/* ---------- 1. sounds ---------- */
const GRP={v:"Vowels: short and long",d:"Diphthongs: gliding vowels",c:"Consonants"};
function paneSounds(){
 const T=st.today.snd,by=g=>D.SOUNDS.filter(s=>s.g===g);
 $("#phPane").innerHTML=`<div class="gs"><h3>The 44 sounds</h3><p>Tap a symbol to hear the sound. Then see it in words: where it comes in each word, the letters that spell it, and its place in the phonetic spelling. Learn how to make it, and record yourself. A tick shows the sounds you have done today. ${partScore("snd")?`Today's sounds score: <b>${partScore("snd").v}/10</b> from ${partScore("snd").n} sound${partScore("snd").n>1?"s":""}.`:""}</p>
 ${["v","d","c"].map(g=>`<p class="phgrp">${GRP[g]}</p><div class="tiles">${by(g).map(s=>`<button type="button" class="tile${cur===s.s?" on":""}${T[s.s]?" done":""}" data-snd="${esc(s.s)}" aria-label="Sound ${esc(s.s)}, ${esc(s.n)}"><b>${esc(s.s)}</b><span>${esc(strip(s.w[0]))}</span>${T[s.s]?`<i>✓ ${T[s.s].score}</i>`:SET.sod.includes(s.s)?`<i style="color:var(--gold)">today</i>`:""}</button>`).join("")}</div>`).join("")}
 <div id="phDet"></div></div>`;
 if(cur)drawDetail(false);
}
$("#phPane").addEventListener("click",e=>{const t=e.target.closest("[data-snd]");if(!t)return;cur=t.dataset.snd;aplay(soundItems(cur,null));root.querySelectorAll(".tile").forEach(b=>b.classList.toggle("on",b.dataset.snd===cur));drawDetail(true)});
function drawDetail(scroll){
 const s=D.SOUNDS.find(x=>x.s===cur);if(!s)return;const box=$("#phDet");if(!box)return;
 const self=s.k==="self",four=!self&&P.needWords(s)===4,words=s.w.map(strip),list=four?[...words,strip(s.c)]:words;
 const I=sndInfo(s.s),hlI=x=>{const p=x.split("|");return`/${esc(p[0])}<b>${esc(p[1])}</b>${esc(p[2])}/`},POS={start:"At the start",middle:"In the middle",end:"At the end"};
 box.innerHTML=`<div class="sdet"><h3><span class="ipa">/${esc(s.s)}/</span> ${esc(s.n)}</h3>
 ${I?`<div class="hear"><button type="button" class="bigplay" data-play="${esc(s.s)}">▶ Hear <span class="ipa">/${esc(s.s)}/</span></button><button type="button" class="spk" data-seq="${esc(s.s)}">Sound, then words</button><button type="button" class="spk" data-slow="1" aria-pressed="${slow}">Slow</button></div>
 <p class="small amsg" id="phAmsg" aria-live="polite"></p>
 <div class="inwords"><h4>The sound in words</h4><p class="small">Tap a word to hear it. The coloured letters spell the sound /${esc(s.s)}/, and the same sound is marked in the phonetic spelling under the word.</p>
 <div class="exw">${I.ex.map((x,i)=>`<button type="button" class="exc" data-i="${i}" data-au="${esc(x.f)}" aria-label="${esc(strip(x.w))}, ${POS[x.pos].toLowerCase()}"><span class="pos">${POS[x.pos]}</span><span class="ew">${hl(x.w)}</span><span class="ipa">${hlI(x.ipa)}</span></button>`).join("")}</div>
 ${new Set(I.ex.map(x=>(x.w.split("|")[1]||"").toLowerCase())).size>1?`<p class="small">Notice the different spellings: ${[...new Set(I.ex.map(x=>(x.w.split("|")[1]||"").toLowerCase()))].map(x=>`<b>${esc(x)}</b>`).join(", ")} all make /${esc(s.s)}/.</p>`:""}</div>`:voiceRow()}
 <p><b>Practise these words:</b></p>
 <div class="words">${s.w.map(w=>`<button type="button" class="wbtn" ${I?`data-au="${esc(strip(w))}"`:""} data-say="${esc(strip(w))}">🔊 ${hl(w)}</button>`).join("")}${s.c?`<button type="button" class="wbtn cw" ${I?`data-au="${esc(strip(s.c))}"`:""} data-say="${esc(strip(s.c))}">🔊 ${hl(s.c)} <span class="small">/${esc(s.cs||"")}/ to compare</span></button>`:""}</div>
 <p><b>How to make it:</b> ${esc(s.how)}</p>${s.in?`<p><b>Tip for Indian speakers:</b> ${esc(s.in)}</p>`:""}
 <p class="say">Record yourself saying: <b>${list.map(esc).join(" · ")}</b></p>
 ${four?`<p class="small">Say the last word, ${esc(strip(s.c))}, too: the page compares it with the others to see whether your /${esc(s.s)}/ and /${esc(s.cs)}/ are different.</p>`:""}
 <p class="small">${recHow()}</p>
 ${recBtns("phS",self?"Record":"Record "+list.length+" words")}
 <div id="phSres"></div></div>`;
 wireRec("phS",(x,msg)=>soundCheck(s,x,msg));
 drawSoundRes(s);
 if(scroll)box.scrollIntoView({behavior:"smooth",block:"start"});
}
async function soundCheck(s,x,msg){
 if(tooLong(x,30)){msg("This recording is longer than 30 seconds. Record just the words, with a short pause between them.",true);return}
 if(s.k==="self"){msg("Listen to your recording above, then the model words, and choose how close you were.");selfRate(s);return}
 const St=await P.study(x,{words:P.needWords(s)});
 const r=P.checkSound(St,s);
 if(r.score==null){msg(r.notes[0]||"Your voice couldn't be measured. Record again in a quiet place.",true);return}
 msg("");
 st.today.snd[s.s]={score:r.score,at:Date.now(),per:r.per.map(p=>({ok:p.ok==null?null:+p.ok.toFixed(2),txt:p.txt})),notes:r.notes,found:r.found,want:r.want,chart:r.chart?{T:r.chart.T,C:r.chart.C,pts:r.chart.pts,cpt:r.chart.cpt}:null};
 st.best[s.s]=Math.max(st.best[s.s]||0,r.score);st.today.sent=false;save();drawSoundRes(s);drawTabs();markTile(s);
}
function selfRate(s){
 const box=$("#phSres");if(!box)return;
 box.innerHTML=`<div class="res"><p><b>How close was your /${esc(s.s)}/ to the model?</b> The page can't measure this sound reliably, so you judge it. Play your recording, then tap the words above.</p><div class="selfr"><button type="button" class="btn alt" data-self="9">Close</button><button type="button" class="btn alt" data-self="6">Nearly</button><button type="button" class="btn alt" data-self="3">Not yet</button></div></div>`;
}
function markTile(s){const t=root.querySelector(`.tile[data-snd="${CSS.escape(s.s)}"]`);if(t){t.classList.add("done");const r=st.today.snd[s.s];let i=t.querySelector("i");if(!i){i=document.createElement("i");t.appendChild(i)}i.style.color="";i.textContent="✓ "+r.score}}
root.addEventListener("click",e=>{const b=e.target.closest("[data-self]");if(!b||!cur)return;const s=D.SOUNDS.find(x=>x.s===cur);
 st.today.snd[s.s]={score:+b.dataset.self,self:true,at:Date.now()};st.best[s.s]=Math.max(st.best[s.s]||0,+b.dataset.self);st.today.sent=false;save();drawSoundRes(s);drawTabs();markTile(s)});
function drawSoundRes(s){
 const box=$("#phSres"),r=st.today.snd[s.s];if(!box)return;
 if(!r){box.innerHTML="";if(s.k==="self")selfRate(s);return}
 if(r.self){box.innerHTML=`<div class="res"><p><span class="big">${r.score}</span>/10 <span class="pill">Self-rated</span></p><p class="small">You rated yourself ${r.score===9?"close":r.score===6?"nearly there":"not yet"}. Record again any time to improve it.</p><div class="selfr"><button type="button" class="mini" data-self="9">Close</button><button type="button" class="mini" data-self="6">Nearly</button><button type="button" class="mini" data-self="3">Not yet</button></div></div>`;return}
 const words=s.w.map(strip);
 box.innerHTML=`<div class="res"><p><span class="big">${r.score}</span>/10 <span class="pill ${r.score>=8?"ok":r.score>=5?"mid":"low"}">Estimate from the sound</span></p>
 <ul>${r.per.map((p,i)=>`<li><b>${esc(words[i]||"word "+(i+1))}:</b> ${esc(p.txt)}${p.ok==null?"":p.ok>=0.8?" ✓":p.ok>=0.45?" (nearly)":" ✗"}</li>`).join("")}</ul>
 ${r.notes&&r.notes.length?`<p>${r.notes.map(esc).join(" ")}</p>`:""}
 ${r.chart?vowelChart(r.chart,s):""}
 <p class="small">How this is measured: ${s.k==="v"?"the page measures the two main resonances of each vowel, which show how high your tongue is and how far forward, and the vowel's length, and compares them with the usual sound and with the word you said to compare.":s.k==="d"?"the page checks that your vowel glides from its first sound towards its second.":"the page measures the first part of each word: the puff of air after /p t k/, voicing in /b d g/, and how long and how sharp the hiss or friction is."} It's an estimate: it can't hear words, and a noisy room changes it.</p></div>`;
}
function vowelChart(c,s){
 // the vowel quadrant: front on the left, high at the top
 const W=360,H=230,x=f=>20+(1-(f-600)/(2700-600))*(W-40),y=f=>18+((f-220)/(1000-220))*(H-36),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 const pt=(f,cls,lab)=>f?`<circle cx="${cl(x(f[1]),8,W-8).toFixed(1)}" cy="${cl(y(f[0]),8,H-8).toFixed(1)}" r="${cls==="t"?9:6}" fill="${cls==="t"?"none":cls==="c"?"var(--soft)":"var(--accent)"}" stroke="${cls==="t"?"var(--good)":"none"}" stroke-width="3"/>${lab?`<text x="${(cl(x(f[1]),8,W-8)+12).toFixed(1)}" y="${(cl(y(f[0]),8,H-8)+5).toFixed(1)}" font-size="13" fill="var(--ink)">${esc(lab)}</text>`:""}`:"";
 return`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Vowel chart: where your vowel sits compared with the usual sound"><text x="10" y="${H-6}" font-size="11" fill="var(--soft)">front</text><text x="${W-40}" y="${H-6}" font-size="11" fill="var(--soft)">back</text><text x="${W/2-14}" y="12" font-size="11" fill="var(--soft)">high</text>
 ${pt(c.T,"t","/"+s.s+"/ usual")}${c.C?pt(c.C,"t","/"+s.cs+"/"):""}${(c.pts||[]).map(f=>pt(f,"m","")).join("")}${c.cpt?pt(c.cpt,"c",strip(s.c||"")):""}</svg><div class="phkey"><span><b style="color:var(--good)">◯</b> usual sound</span><span><b style="color:var(--accent)">●</b> your /${esc(s.s)}/ words</span>${c.cpt?`<span><b style="color:var(--soft)">●</b> your ${esc(strip(s.c||""))}</span>`:""}</div>`;
}

/* ---------- 2. transcription ---------- */
const MULTI=["tʃ","dʒ","eɪ","aɪ","ɔɪ","əʊ","aʊ","ɪə","eə","ʊə","oʊ","iː","ɑː","ɔː","uː","ɜː"];
function normIPA(s){return String(s).normalize("NFC").replace(/[\/\[\]ˈˌ'.ˑ\s\u0329\u030D-]/g,"").replace(/:/g,"ː").replace(/ɡ/g,"g").replace(/ɛ/g,"e").replace(/ɹ/g,"r").replace(/ɫ/g,"l").replace(/ʧ/g,"tʃ").replace(/ʤ/g,"dʒ").replace(/ɚ/g,"ər").replace(/ɝ/g,"ɜːr").replace(/ɐ/g,"ʌ").replace(/(.)ː+/g,"$1ː")}
function toks(s){const o=[];for(let i=0;i<s.length;){const m=MULTI.find(t=>s.startsWith(t,i));if(m){o.push(m);i+=m.length}else{o.push(s[i]);i++}}return o}
function edit(a,b){const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]}
function markTr(item,ans){
 const [w,ipa]=D.TRANS[item.i],forms=ipa.split("|");
 if(item.dir==="p2w"){const g=String(ans).trim().toLowerCase().replace(/[^a-z']/g,"");return{pts:g===w.toLowerCase()?1:0}}
 const a=normIPA(ans);if(!a)return{pts:0};
 let best=9;forms.forEach(f=>{best=Math.min(best,edit(toks(a),toks(normIPA(f))))});
 return{pts:best===0?1:best===1?0.5:0};
}
const KB=["iː","ɪ","e","æ","ʌ","ɑː","ɒ","ɔː","ʊ","uː","ɜː","ə","eɪ","aɪ","ɔɪ","əʊ","aʊ","ɪə","eə","ʊə","p","b","t","d","k","g","f","v","θ","ð","s","z","ʃ","ʒ","h","tʃ","dʒ","m","n","ŋ","l","r","j","w","ː","ˈ"];
let lastIn=null;
function paneTrans(){
 const T=st.today.tr,done=T.done;
 $("#phPane").innerHTML=`<div class="gs"><h3>Phonetic transcription</h3><p>Write each word in phonetic symbols, using the British (RP) symbols in most Indian textbooks. Tap the symbol keys, and type ordinary letters like p, t, s or m on your keyboard. Stress marks are optional. American spellings are accepted too. One wrong symbol gets half a mark, and the total is rounded down. For the last three, write the English word.</p>
 ${voiceRow()}
 ${SET.tr.map((it,n)=>{const [w,ipa]=D.TRANS[it.i],a=T.a[n]||{},m=done?(a.pts===1?"ok":a.pts===0.5?"half":"no"):"";
  return`<div class="q ${m}"><div class="qn">${n+1} of 10 · ${it.dir==="w2p"?"Write in phonetics":"Read this, then write the word"}</div>
  ${it.dir==="w2p"?`<div class="qw">${esc(w)} <button type="button" class="spk" data-say="${esc(w)}">🔊 Hear it</button></div><input class="ipain" data-tr="${n}" value="${esc(a.v||"")}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Phonetic spelling of ${esc(w)}" ${done?"readonly":""}>`:`<div class="qw ipa">/${esc(ipa.split("|")[0])}/</div><input data-tr="${n}" value="${esc(a.v||"")}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="The word for this phonetic spelling" ${done?"readonly":""}>`}
  ${done?`<p class="fb">${a.pts===1?"✓ Right.":a.pts===0.5?"Nearly: one symbol is different.":"✗ Not quite."} Answer: <b>${esc(w)}</b> <span class="ipa">/${esc(ipa.split("|")[0])}/</span>${ipa.includes("|")?` <span class="small">(also /${ipa.split("|").slice(1).map(esc).join("/, /")}/)</span>`:""} <button type="button" class="spk" data-say="${esc(w)}">🔊</button></p>`:""}</div>`}).join("")}
 ${done?"":`<div class="kb" id="phKb" aria-label="Phonetic symbol keys">${KB.map(k=>`<button type="button" data-k="${esc(k)}">${esc(k)}</button>`).join("")}<button type="button" class="wide" data-k="⌫" aria-label="Delete">⌫</button></div>`}
 <div class="talkrow" style="margin-top:16px">${done?`<p><span class="big">${partScore("tr").v}</span>/10 <span class="pill ok">Exact</span></p><button type="button" class="mini" id="phTrAgain">Try today's words again</button>`:`<button type="button" class="btn" id="phTrGo">Check my answers</button><span class="err" id="phTrErr" role="alert"></span>`}</div></div>`;
}
$("#phPane").addEventListener("focusin",e=>{if(e.target.matches("input[data-tr]"))lastIn=e.target});
$("#phPane").addEventListener("input",e=>{const i=e.target.closest("input[data-tr]");if(!i)return;const n=+i.dataset.tr;st.today.tr.a[n]={v:i.value};save()});
$("#phPane").addEventListener("mousedown",e=>{if(e.target.closest("#phKb button"))e.preventDefault()});
$("#phPane").addEventListener("click",e=>{
 const k=e.target.closest("#phKb button");
 if(k){let i=lastIn;if(!i||!i.classList.contains("ipain")){i=[...root.querySelectorAll("input.ipain")].find(x=>!x.value)||root.querySelector("input.ipain");}if(!i)return;
  const s=i.selectionStart??i.value.length,en=i.selectionEnd??s,v=i.value;
  if(k.dataset.k==="⌫"){const t=toks(v.slice(0,s));const cut=s===en?(t.length?t[t.length-1].length:0):0;i.value=v.slice(0,s-cut)+v.slice(en);i.setSelectionRange(s-cut,s-cut)}
  else{i.value=v.slice(0,s)+k.dataset.k+v.slice(en);const p=s+k.dataset.k.length;i.setSelectionRange(p,p)}
  lastIn=i;if(!MOBILE)i.focus();i.dispatchEvent(new Event("input",{bubbles:true}));return}
 if(e.target.id==="phTrGo"){
  const T=st.today.tr,empty=SET.tr.filter((_,n)=>!String((T.a[n]||{}).v||"").trim()).length;
  if(empty){$("#phTrErr").textContent=`Answer all 10 first (${empty} left blank).`;return}
  SET.tr.forEach((it,n)=>{T.a[n]=Object.assign({v:T.a[n].v},markTr(it,T.a[n].v))});T.done=true;st.today.sent=false;save();drawTabs();paneTrans();return}
 if(e.target.id==="phTrAgain"){st.today.tr={a:{},done:false};save();drawTabs();paneTrans()}
});

/* ---------- 3. stress marking ---------- */
function paneStress(){
 const T=st.today.st,done=T.done;
 $("#phPane").innerHTML=`<div class="gs"><h3>Stress marking</h3><p>In each word, tap the syllable that is said strongest. In the last three, tap the word that gets the main stress in the reply.</p>
 ${voiceRow()}
 ${SET.ws.map((i,n)=>{const [w,ix,note]=D.WSTRESS[i],sy=w.split("|"),a=T.a[n],m=done?(a&&a.ok?"ok":"no"):"";
  return`<div class="q ${m}"><div class="qn">${n+1} of 10 · Word stress${note?` · ${esc(note)}`:""}</div>${done?"":`<button type="button" class="spk" data-say="${esc(sy.join(""))}" style="margin-bottom:8px">🔊 Listen first</button>`}<div class="syl" role="group" aria-label="Syllables of ${esc(sy.join(""))}">${sy.map((x,k)=>`<button type="button" data-ws="${n}" data-k="${k}" aria-pressed="${!!(a&&a.k===k)}" class="${done&&k===ix?"right":""}" ${done?"disabled":""}>${esc(x)}</button>`).join("")}</div>
  ${done?`<p class="fb">${a&&a.ok?"✓ Right.":"✗ Not this time."} <b>${sy.map((x,k)=>k===ix?"ˈ"+x.toUpperCase():x).join("·")}</b> <button type="button" class="spk" data-say="${esc(sy.join(""))}">🔊</button></p>`:""}</div>`}).join("")}
 ${SET.ss.map((i,j)=>{const n=7+j,[ctx,sent,ansW,why]=D.SSTRESS[i],ws=sent.split(" "),a=T.a[n],m=done?(a&&a.ok?"ok":"no"):"";const clean=x=>x.replace(/[^A-Za-z']/g,"").toLowerCase();
  return`<div class="q ${m}"><div class="qn">${n+1} of 10 · Sentence stress</div><p class="ctx">${esc(ctx)}</p><div class="swd">${ws.map((x,k)=>`<button type="button" data-ss="${n}" data-k="${k}" aria-pressed="${!!(a&&a.k===k)}" class="${done&&clean(x)===ansW.toLowerCase()?"right":""}" ${done?"disabled":""}>${esc(x)}</button>`).join("")}</div>
  ${done?`<p class="fb">${a&&a.ok?"✓ Right.":"✗ Not this time."} ${esc(why)}</p>`:""}</div>`}).join("")}
 <div class="talkrow" style="margin-top:16px">${done?`<p><span class="big">${partScore("st").v}</span>/10 <span class="pill ok">Exact</span></p><button type="button" class="mini" id="phStAgain">Try again</button>`:`<button type="button" class="btn" id="phStGo">Check my answers</button><span class="err" id="phStErr" role="alert"></span>`}</div></div>`;
}
$("#phPane").addEventListener("click",e=>{
 const b=e.target.closest("[data-ws],[data-ss]");
 if(b&&!b.disabled){const n=+(b.dataset.ws??b.dataset.ss),k=+b.dataset.k;st.today.st.a[n]={k};save();b.parentElement.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));return}
 if(e.target.id==="phStGo"){const T=st.today.st,left=10-Object.keys(T.a).length;if(left>0){$("#phStErr").textContent=`Answer all 10 first (${left} left).`;return}
  SET.ws.forEach((i,n)=>{T.a[n].ok=T.a[n].k===D.WSTRESS[i][1]});
  SET.ss.forEach((i,j)=>{const n=7+j,[,sent,ansW]=D.SSTRESS[i],w=sent.split(" ")[T.a[n].k]||"";T.a[n].ok=w.replace(/[^A-Za-z']/g,"").toLowerCase()===ansW.toLowerCase()});
  T.done=true;st.today.sent=false;save();drawTabs();paneStress();return}
 if(e.target.id==="phStAgain"){st.today.st={a:{},done:false};save();drawTabs();paneStress()}
});

/* ---------- 4. intonation ---------- */
function paneInto(){
 const T=st.today.in,done=T.done,TN=D.TONES;
 $("#phPane").innerHTML=`<div class="gs"><h3>Intonation</h3><p>How does the voice move on the last strong word of each sentence? <b>↘ Fall</b> for statements, orders and Wh- questions. <b>↗ Rise</b> for yes/no questions and lists not yet finished. <b>↘↗ Fall-rise</b> for something polite, unsure, or with "but" left unsaid.</p>
 ${SET.into.map((i,n)=>{const [s,ans,why]=D.INTO[i],a=T.a[n],m=done?(a&&a.ok?"ok":"no"):"";
  return`<div class="q ${m}"><div class="qn">${n+1} of 10</div><div class="qw" style="font-size:20px">${esc(s)}</div><div class="tones">${Object.keys(TN).map(k=>`<button type="button" data-in="${n}" data-k="${k}" aria-pressed="${!!(a&&a.k===k)}" class="${done&&k===ans?"right":""}" ${done?"disabled":""}><b>${TN[k].a}</b>${TN[k].n}</button>`).join("")}</div>
  ${done?`<p class="fb">${a&&a.ok?"✓ Right.":`✗ It's a ${TN[ans].n.toLowerCase()} ${TN[ans].a}.`} ${esc(why)}</p>`:""}</div>`}).join("")}
 <div class="talkrow" style="margin-top:16px">${done?`<p><span class="big">${partScore("in").v}</span>/10 <span class="pill ok">Exact</span></p><button type="button" class="mini" id="phInAgain">Try again</button>`:`<button type="button" class="btn" id="phInGo">Check my answers</button><span class="err" id="phInErr" role="alert"></span>`}</div>
 <p class="small">Practise saying sentences with the right tune in <b>Say it</b>.</p></div>`;
}
$("#phPane").addEventListener("click",e=>{
 const b=e.target.closest("[data-in]");
 if(b&&!b.disabled){st.today.in.a[+b.dataset.in]={k:b.dataset.k};save();b.parentElement.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));return}
 if(e.target.id==="phInGo"){const T=st.today.in,left=10-Object.keys(T.a).length;if(left>0){$("#phInErr").textContent=`Answer all 10 first (${left} left).`;return}
  SET.into.forEach((i,n)=>{T.a[n].ok=T.a[n].k===D.INTO[i][1]});T.done=true;st.today.sent=false;save();drawTabs();paneInto();return}
 if(e.target.id==="phInAgain"){st.today.in={a:{},done:false};save();drawTabs();paneInto()}
});

/* ---------- 5. say it: spoken stress and tune ---------- */
function paneSay(){
 const T=st.today.sp,W=SET.sp.map(i=>D.WSTRESS[i]);
 $("#phPane").innerHTML=`<div class="gs"><h3>Say the stress</h3><p>Say these 5 words in order, with a clear pause (about a second) between them. Make the strong syllable louder, longer and a little higher. The page finds the strongest syllable in each word.</p>
 ${voiceRow()}
 <div class="words">${W.map(([w,ix])=>{const sy=w.split("|");return`<button type="button" class="wbtn" data-say="${esc(sy.join(""))}">🔊 ${sy.map((x,k)=>k===ix?`<b>${esc(x.toUpperCase())}</b>`:esc(x)).join("·")}</button>`}).join("")}</div>
 <p class="small">${recHow()}</p>${recBtns("phW","Record 5 words")}<div id="phWres"></div></div>
 ${SET.sps.map((i,j)=>{const [s,k]=D.INTO[i];return`<div class="gs" style="margin-top:14px"><h3>Say the tune: ${D.TONES[k].a} ${esc(D.TONES[k].n)}</h3><p class="say"><b>${esc(s)}</b></p><p>${k==="f"?"Let your voice fall on the last strong word, as a plain statement does.":"Let your voice rise at the end, as a yes/no question does."} Say it once, naturally.</p>${recBtns("phT"+j,"Record the sentence")}<div id="phT${j}res"></div></div>`}).join("")}
 <p class="small" style="margin-top:12px">These are estimates from the sound. The page can't hear the words, so say only what is shown.</p>`;
 wireRec("phW",async(x,msg)=>{
  if(tooLong(x,60)){msg("This recording is longer than a minute. Record just the 5 words.",true);return}
  const St=await P.study(x,{words:5});if(St.fail){msg("No voice was found: the recording is silent or very quiet. Record again, closer to the phone.",true);return}
  const r=P.stressWords(St,W.map(([w,ix])=>({n:w.split("|").length,st:ix})));
  if(r.score==null){msg("The words couldn't be found. Leave a clear pause between words and record again.",true);return}
  msg(St.words.length<5?`Found ${St.words.length} of 5 words. Leave a clear pause between words.`:"");
  T.w={score:r.score,per:r.per.map(p=>({ok:p.ok,got:p.got}))};st.today.sent=false;save();drawSayW();drawTabs();
 },45);
 SET.sps.forEach((i,j)=>wireRec("phT"+j,async(x,msg)=>{
  if(tooLong(x,15)){msg("This recording is longer than 15 seconds. Record just the sentence.",true);return}
  const St=await P.study(x,{words:1});const t=P.tune(St);
  if(t.fail){msg("Your voice's pitch couldn't be followed. Record again in a quiet place, a little louder.",true);return}
  const s=P.scoreTune(t,D.INTO[i][1]);msg("");
  T.s[j]={score:s.score,kind:t.kind,range:+t.range.toFixed(1),pts:t.pts.filter((_,n)=>n%2===0).map(p=>[+p[0].toFixed(2),+p[1].toFixed(1)]),tail:t.tail};st.today.sent=false;save();drawSayT(j);drawTabs();
 },15));
 drawSayW();SET.sps.forEach((_,j)=>drawSayT(j));
}
function drawSayW(){
 const box=$("#phWres"),r=st.today.sp.w;if(!box)return;if(!r){box.innerHTML="";return}
 const W=SET.sp.map(i=>D.WSTRESS[i]);
 box.innerHTML=`<div class="res"><p><span class="big">${r.score}</span>/10 <span class="pill ${r.score>=8?"ok":r.score>=5?"mid":"low"}">Estimate from the sound</span></p><ul>${W.map(([w,ix],n)=>{const p=r.per[n]||{},sy=w.split("|");return`<li><b>${esc(sy.join(""))}:</b> ${p.ok==null?"not found":p.ok?"✓ strongest on "+esc(sy[ix].toUpperCase()):`you stressed ${esc((sy[p.got]||"?").toUpperCase())}; it should be ${esc(sy[ix].toUpperCase())}`}</li>`}).join("")}</ul></div>`;
}
function drawSayT(j){
 const box=$("#phT"+j+"res"),r=st.today.sp.s[j];if(!box)return;if(!r){box.innerHTML="";return}
 const want=D.INTO[SET.sps[j]][1],TN=D.TONES,K={...TN,level:{a:"→",n:"Level"}};
 box.innerHTML=`<div class="res"><p><span class="big">${r.score}</span>/10 <span class="pill ${r.score>=8?"ok":r.score>=5?"mid":"low"}">Estimate from the sound</span></p><p>Your voice ${r.kind===want?`${K[r.kind].n.toLowerCase()}s at the end, as it should ${K[r.kind].a}.`:`seems to be ${K[r.kind].n.toLowerCase()} ${K[r.kind].a} at the end; the sentence needs a ${TN[want].n.toLowerCase()} ${TN[want].a}.`} Your voice moved over ${r.range} semitones${r.range<4?": let it move more, so you sound lively.":"."}</p>${pitchSVG(r)}<p class="small">The line shows how high your voice was as you spoke. The shaded part is the end, where the tune is judged.</p></div>`;
}
function pitchSVG(r){
 const W=360,H=140,pts=r.pts;if(!pts||pts.length<2)return"";
 const t0=pts[0][0],t1=pts[pts.length-1][0]||1,ys=pts.map(p=>p[1]),lo=Math.min(-6,...ys),hi=Math.max(6,...ys);
 const X=t=>10+(t-t0)/Math.max(0.1,t1-t0)*(W-20),Y=v=>10+(hi-v)/(hi-lo)*(H-20);
 let d="";pts.forEach((p,i)=>{const gap=i&&p[0]-pts[i-1][0]>0.12;d+=(i&&!gap?"L":"M")+X(p[0]).toFixed(1)+" "+Y(p[1]).toFixed(1)+" "});
 return`<svg class="pc" viewBox="0 0 ${W} ${H}" role="img" aria-label="How high your voice was over the sentence"><rect x="${X(r.tail[0]).toFixed(1)}" y="0" width="${(W-10-X(r.tail[0])).toFixed(1)}" height="${H}" fill="var(--gold)" opacity=".18"/><line x1="10" x2="${W-10}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--line)" stroke-dasharray="4 4"/><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/* ---------- scorecard ---------- */
function totals(){const p=PARTS.map(x=>({...x,s:partScore(x.k)})),done=p.filter(x=>x.s);return{p,done,score:done.reduce((s,x)=>s+x.s.v,0),of:done.length*10}}
function formLink(){
 const d=st.today.day,nm=String(st.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50),Tt=totals(),sc=clamp(Math.round(Tt.score),0,50),of=Tt.of;
 const sn=Object.entries(st.today.snd).filter(([,v])=>v&&v.score!=null).map(([k,v])=>k+" "+v.score+(v.self?"s":""));
 const det=Tt.p.map(x=>x.name+" "+(x.s?x.s.v+"/10":"not done")+(x.k==="snd"&&sn.length?" ("+sn.join(", ")+")":"")+(x.how==="Estimate"&&x.s?" est.":"")).join("; ")+"; s = self-rated, not counted; est. = measured from the sound; rules v2";
 const v={test:"Phonetics: Day "+d,day:String(d),name:nm,roll:String(st.roll||"").trim().slice(0,20),score:String(sc),of:String(of),wrong:det.slice(0,480),code:`PHN|${d}|${nm}|${sc}/${of}|W:|${G.ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|phonetics")}`};
 const q=new URLSearchParams();for(const k in v)q.append("entry."+G.FORM.e[k],v[k]);q.append("submit","Submit");return G.FORM.url+"?"+q.toString();
}
function paneCard(){
 const Tt=totals(),pc=Tt.of?Tt.score/Tt.of:0,C2=2*Math.PI*54,sn=Object.entries(st.today.snd).filter(([,v])=>v&&v.score!=null);
 const weak=sn.filter(([,v])=>v.score<6).map(([k])=>"/"+k+"/"),good=sn.filter(([,v])=>v.score>=8).map(([k])=>"/"+k+"/");
 $("#phPane").innerHTML=`<div id="phCard"><div class="sc-top"><div class="dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="54" fill="none" stroke="var(--tint)" stroke-width="12"/><circle cx="66" cy="66" r="54" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C2*pc} ${C2}" transform="rotate(-90 66 66)"/></svg><div><b>${Tt.score}</b><span>out of ${Tt.of||50}</span></div></div>
 <div><h3>Phonetics scorecard</h3><p class="who">${esc(st.name||"Your name")}${st.roll?" · "+esc(st.roll):""}</p><p>Day ${st.today.day} · ${Tt.done.length} of 5 parts done</p></div></div>
 <div class="parts">${Tt.p.map(x=>`<div class="part"><b>${esc(x.name)} <span class="pill ${x.how==="Exact"?"ok":""}" style="font-family:inherit;font-size:13px">${x.how}</span></b><span>${x.s?x.s.v+"<small style='font-size:14px;color:var(--soft)'>/10</small>":"–"}</span><div class="crb"><i style="width:${x.s?x.s.v*10:0}%"></i></div><small>${x.s?(x.k==="snd"?`${x.s.n} sound${x.s.n>1?"s":""} today`:x.k==="sp"?`${x.s.n} of 3 recordings`:"Today's 10 answered"):`Not done yet: open ${esc(x.tab)}.`}</small></div>`).join("")}</div>
 ${good.length?`<h4 class="phgrp">Sounds you said well</h4><p>${good.map(esc).join(" ")}</p>`:""}${weak.length?`<h4 class="phgrp">Sounds to practise</h4><p>${weak.map(esc).join(" ")}. Open each one in Sounds, listen to the model words, and record again.</p>`:""}
 <div class="acts">${Tt.done.length?`<a class="btn" id="phSend" href="${esc(formLink())}" target="_blank" rel="noopener">Send my score to teacher</a>`:""}<button type="button" class="btn alt" data-tab="snd" id="phMore">Keep practising</button></div>
 <p class="err" id="phSendErr" role="alert"></p><p class="small" id="phSent">${st.today.sent?"✓ Sent to your teacher's results sheet. Send again after more practice to update it.":""}</p>
 <p class="small hownote">Your total counts only the parts you finished today, so it can be out of 10, 20, 30, 40 or 50. Transcription, stress marking and intonation are marked exactly. Sounds and speaking are estimates measured from the sound of your recordings, and sounds you rate yourself are shown but not counted in your marks. A new set comes every day; your answers stay on this phone. <a href="marking.html#phonetics" target="_blank" rel="noopener">How your marks are worked out</a></p></div>`;
}
$("#phPane").addEventListener("click",e=>{
 if(e.target.id==="phSend"){if(!String(st.name).trim()||!String(st.roll).trim()){e.preventDefault();$("#phSendErr").textContent="Write your name and roll number at the top first.";$(String(st.name).trim()?"#ph_roll":"#ph_name").focus();return}
  st.today.sent=true;save();setTimeout(()=>{const s=$("#phSent");if(s)s.textContent="✓ Sent to your teacher's results sheet. Send again after more practice to update it."},300)}
 if(e.target.id==="phMore"){tab="snd";drawTabs();drawPane()}
});

/* ---------- start ---------- */
function show(){const d=dayNo();if(st.today.day!==d){fresh();save();SET=todaySet(d)}dayLine();drawTabs();drawPane()}
addEventListener("hashchange",()=>{if(location.hash==="#phon")show()});
show();
window.WWPhonUI={todaySet,markTr,normIPA,toks,formLink:()=>formLink(),get st(){return st},show};
}
