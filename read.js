/* Wisdom & Words: Reading & News Pronunciation Check (website copy: adds live recording where the browser allows the microphone).
   The student chooses a passage (or pastes the news they read), records it with the phone's voice recorder,
   and opens the file here. The page measures from the sound: speed, pauses, how the voice rises and falls,
   strong and weak syllables, and how clear the recording is. It can't turn the voice into words (the artifact
   frame has no speech-to-text), so a word guide with British and American phonetics, stress and spoken models
   helps the student check single words themselves. Nothing is uploaded. Needs readcore.js, passages.js, gd.js. */
{
const G=window.GDAPI,R=window.WWRead;if(!G||!R)throw new Error("gd.js and readcore.js must load first");
const {esc,clamp,BANDS,bandIx,dur2}=G,$=s=>document.querySelector(s),root=$("#rdv");
const WM=window.WWMarks;if(!WM)throw new Error("marks.js must load first");
const RD_HOW=[["Pace","Your words a minute against a natural reading speed."],["Fluency & Pausing","Pauses at commas and full stops, without extra breaks."],["Intonation","How your voice rises and falls, with clear falls at full stops."],["Rhythm & Stress","Strong and weak syllables, measured from the beat of your voice."],["Voice Clarity","A clear, steady voice with little background noise."]];
const RD_PART="If a part can't be measured from the recording, the others are scaled to the same total, and your result says so.";
const KEY="wwread-v1",MINW=30,MAXW=1000,MAXS=310;
const MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const MAXB=MOBILE?60e6:300e6;
const PASS=window.WWPassages||[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SHORT={pace:"Pace",flu:"Fluency",into:"Intonation",rhy:"Rhythm",clar:"Clarity"};

/* ---------- look (only what the hub's own styles don't have) ---------- */
const css=document.createElement("style");
css.textContent=`
#rdv .psg{margin-top:12px;background:var(--tint);border-radius:10px;padding:12px 14px;font-size:18px;line-height:1.6;max-height:340px;overflow-y:auto}
#rdv .vrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#rdv .spk{min-height:44px;padding:6px 12px;border-radius:8px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-weight:700;font-size:15px}
#rdv .spk.me{border-color:var(--gold);background:var(--gold);color:#1a0b0e}
#rdv .spk[aria-pressed=true]{background:var(--accent);color:var(--onaccent)}
#rdv .wl{list-style:none;margin:12px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
#rdv .wd{background:var(--paper);border:1px solid var(--line);border-left:4px solid var(--gold);border-radius:10px;padding:10px 12px;display:grid;gap:6px;align-content:start}
#rdv .wd h4{margin:0;font-family:Cinzel,Georgia,serif;font-size:20px;color:var(--accent)}
#rdv .ipa{font-family:"Doulos SIL","Charis SIL","Gentium Plus","Lucida Sans Unicode","Segoe UI",system-ui,sans-serif;font-size:17px}
#rdv .ipa span{color:var(--soft);font-size:14px;font-family:inherit}
#rdv .stp{letter-spacing:2px;color:var(--accent)}
#rdv .tip{font-size:15px;margin:0}
#rdv .tags{display:flex;flex-wrap:wrap;gap:6px}
#rdv .tags span{font-size:13px;background:var(--tint);border-radius:99px;padding:2px 9px}
#rdv .ok2{display:flex;gap:8px;flex-wrap:wrap}
#rdv .ok2 button{min-height:40px;padding:4px 10px;border-radius:8px;border:1.5px solid var(--line);background:transparent;color:var(--ink);font-size:14px;font-weight:700}
#rdv .ok2 button.on.y{background:var(--good);border-color:var(--good);color:#fff}
#rdv .ok2 button.on.n{background:#c0392b;border-color:#c0392b;color:#fff}
#rdv .sl{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:10px}
#rdv .sn{border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:6px}
#rdv .sn p{margin:0;font-size:17px;line-height:1.55}
#rdv .sn .gp{color:var(--gold);font-weight:700;padding:0 4px}
#rdv .arw{font-weight:700;color:var(--accent);white-space:nowrap}
#rdv .snd{display:grid;gap:8px;margin-top:10px}
#rdv .snd div{background:var(--tint);border-radius:8px;padding:8px 12px}
#rdv .snd p{margin:2px 0}
#rdv audio{display:block;width:100%;margin-top:12px}
#rdCard{margin-top:24px;background:var(--paper);border:1px solid var(--line);border-top:6px solid var(--accent);border-radius:14px;padding:clamp(16px,3vw,30px)}
#rdCard h3{font-size:clamp(24px,3vw,32px);color:var(--accent)}
#rdCard h4,.rdmini h4{font-family:Cinzel,Georgia,serif;font-size:18px;color:var(--accent);margin:18px 0 6px}
#rdCard ul{margin:0;padding-left:20px}#rdCard li{margin:4px 0}
.rdacc{margin-top:16px;background:var(--tint);border-radius:10px;padding:12px 14px}
.rdacc p{margin:4px 0}
.rdscale{position:relative;height:12px;border-radius:6px;margin:10px 0 4px;background:linear-gradient(90deg,var(--gold),var(--accent))}
.rdscale b{position:absolute;top:-5px;width:6px;height:22px;border-radius:3px;background:var(--ink);transform:translateX(-3px)}
.rdscx{display:flex;justify-content:space-between;font-size:13px;color:var(--soft)}
.rdmini .crit{gap:12px}
#rdv .rdrecread{margin-top:14px;background:var(--paper);border:2px solid var(--gold);border-radius:12px;padding:12px 16px}
#rdv .rdrecread h4{font-family:Cinzel,Georgia,serif;font-size:19px;color:var(--accent);margin:4px 0 6px}
#rdv .rdrectext{font-size:21px;line-height:1.75;white-space:pre-wrap}
#rdv .rdrecread.on{border-color:#c0392b}`;
document.head.appendChild(css);

/* ---------- the page ---------- */
root.innerHTML=`<a class="back" href="#">&larr; All sections</a>
<h2 id="rdH">Reading &amp; News Pronunciation Check</h2>
<p class="sub">Read a passage or a news report aloud, record it on your phone, and get marks out of 5 or 10 on your speed, pausing, intonation, rhythm and clarity. Every hard word has its British and American phonetics, its stress, and speaker buttons to hear it in Indian, American and British English. Your recording stays on your device: nothing is uploaded.</p>
<div class="rubw"><h3>How you are marked</h3><p class="small">Each part is judged from 1 to 10 from the sound of your reading, and counts for an equal share of your 5 or 10 marks.</p><div id="rdMo"></div><div id="rdMoTab"></div><ul class="rub" id="rdRub"></ul></div>
<ol class="gsteps">
 <li class="gs"><h3>Your details</h3>
  <div class="fgrid"><div class="fld"><label for="rd_name">Full name</label><input id="rd_name" autocomplete="name" maxlength="50"></div>
  <div class="fld"><label for="rd_roll">Roll number</label><input id="rd_roll" autocomplete="off" maxlength="20"></div></div>
 </li>
 <li class="gs"><h3>Choose what you will read</h3>
  <div class="fld"><label for="rd_pick">Passage</label><select id="rd_pick">${PASS.map(p=>`<option value="${esc(p.id)}">${esc(p.title)}</option>`).join("")}<option value="own">My own passage or news report (paste it)</option></select></div>
  <p class="small">The practice passages are written for practice. They are not real news.</p>
  <div class="fld" id="rdOwnF" hidden style="margin-top:12px"><label for="rd_title">Title</label><input id="rd_title" maxlength="80" placeholder="For example: The Hindu, 18 December: Budget news">
  <label for="rd_text" style="margin-top:8px">Paste the passage exactly as you will read it</label><textarea id="rd_text" rows="7" maxlength="9000"></textarea><span class="small" id="rdWc"></span></div>
  <div class="psg" id="rdPsg"></div>
  <p class="small">Read the whole passage once, from the first word to the last, in one recording of 5 minutes or less.</p>
 </li>
 <li class="gs"><h3>Practise the words and sentences</h3>
  <p>Tap a speaker to hear a word or sentence. <b>Slow</b> reads it slowly. The phonetics show British (UK) and American (US) English. Indian English, like British English, usually doesn't say the r in <i>car</i> or <i>water</i> strongly in formal reading, but many speakers do: both are clear. A ● marks the strong (stressed) syllable.</p>
  <div class="vrow"><button type="button" class="spk" id="rdSlow" aria-pressed="false">Slow</button><span class="small" id="rdVmsg" role="status"></span></div>
  <div id="rdGuide"><p class="small">Loading the word list…</p></div>
 </li>
 <li class="gs"><h3>Record your reading</h3>
  <p id="rdRecHow"></p>
  <div class="acts" style="margin-top:10px"><label class="btn filebtn" id="rdRecL">🎙 Record my reading<input type="file" id="rdRec" accept="audio/*" capture></label>
  <label class="btn alt filebtn" id="rdFileL">Choose a recording<input type="file" id="rdFile" accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.oga,.opus,.aac,.webm,.mp4,.3gp,.amr"></label></div>
  <div id="rdRecRead" class="rdrecread" hidden><p class="small" id="rdRecSay"></p><h4 id="rdRecTitle"></h4><div class="rdrectext" id="rdRecText" lang="en"></div><div class="talkrow" id="rdRecEnd" hidden><button type="button" class="btn" id="rdRecStop">■ Stop recording</button><span class="small">Tap when you have read the last word.</span></div></div>
  <details class="trd" id="rdRecTip"><summary>Want to read from this screen while you record?</summary><p>Open your phone's voice recorder app (Recorder on Android, Voice Memos on iPhone) and start recording. Come back to this page and read the passage from the screen: the app keeps recording. Then stop it, and tap <b>Choose a recording</b> to open the file. MP3, M4A, WAV, OGG, OPUS, AAC and MP4 work, up to 5 minutes.</p></details>
  <p class="msg" id="rdFmsg" role="status"></p>
  <audio id="rdAud" controls preload="metadata" hidden></audio>
 </li>
</ol>
<div class="talkrow" style="margin-top:20px"><button type="button" class="btn" id="rdGo">Check my reading</button><button type="button" class="btn alt" id="rdStop" hidden>Stop</button><span class="err" id="rdErr" role="alert"></span></div>
<div class="prog" id="rdBar" hidden><i id="rdProg"></i></div>
<p class="msg" id="rdMsg" role="status"></p>
<p class="small" id="rdNote">This page can't turn your voice into words, so it can't tell which words you said wrongly or skipped. Your marks come from the sound of your reading. For single words, compare yourself with the speaker buttons and tick the self-check.</p>
<div id="rdCard" hidden aria-live="polite"></div>`;

function drawRRub(){const MO=WM.get("read"),e=WM.each(MO,R.PARTS.length);$("#rdMoTab").innerHTML=WM.table(MO,RD_HOW,{head:"Part",partial:RD_PART});
$("#rdRub").innerHTML=R.PARTS.map(x=>`<li><b>${esc(x.name)}</b><span>${e}</span><div class="bands">${BANDS.map((B,i)=>`<div><b>${B.n} (${B.lo}–${B.hi})</b>${esc(x.b[i])}</div>`).join("")}</div></li>`).join("")+`<li class="rubtot"><b>Total</b><span>${MO}</span></li>`}
drawRRub();WM.control($("#rdMo"),"read",()=>{drawRRub();drawCard()});

/* ---------- saved state ---------- */
let st={name:"",roll:"",pick:PASS[0]?PASS[0].id:"own",title:"",text:"",file:null,res:null,chk:{},ai:null,sent:false};
try{const v=JSON.parse(localStorage.getItem(KEY)||"null");if(v&&typeof v==="object")st=Object.assign(st,v)}catch(e){}
if(!st.chk||typeof st.chk!=="object")st.chk={};
if(st.pick!=="own"&&!PASS.some(p=>p.id===st.pick))st.pick=PASS[0]?PASS[0].id:"own";
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let file=null,url=null,busy=false,stopped=false,sample=null,dictOK=false,PS=null;
const aud=$("#rdAud");

function cur(){ // the passage chosen now
 if(st.pick==="own")return{id:"own",title:String(st.title||"").trim()||"My own passage",text:String(st.text||"")};
 return PASS.find(p=>p.id===st.pick)||{id:"own",title:"My own passage",text:""};
}
const wc=t=>(String(t).match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g)||[]).length;

/* ---------- details and passage ---------- */
for(const[k,s]of[["name","#rd_name"],["roll","#rd_roll"],["title","#rd_title"],["text","#rd_text"]]){
 const e=$(s);e.value=st[k]||"";e.addEventListener("input",()=>{st[k]=e.value;if(k==="text"||k==="title"){if(k==="text"){st.res=null;st.ai=null}drawPassage();drawCard()}save()})}
$("#rd_pick").value=st.pick;
$("#rd_pick").addEventListener("change",e=>{st.pick=e.target.value;st.res=null;st.ai=null;save();drawPassage();drawCard()});
let gTimer=null;
function drawPassage(){
 const P=cur(),own=st.pick==="own";$("#rdOwnF").hidden=!own;
 const n=wc(P.text);
 if(own)$("#rdWc").textContent=n?`${n} words${n<MINW?` · at least ${MINW} are needed`:n>MAXW?` · only the first ${MAXW} are used`:""}`:"";
 $("#rdPsg").textContent=P.text||"Paste your passage above.";
 clearTimeout(gTimer);gTimer=setTimeout(drawGuide,own?400:0);
}
function passageNow(){
 const P=cur();let t=P.text;const W=t.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g)||[];
 if(W.length>MAXW){let k=0,cut=t.length;const re=/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g;let m;while((m=re.exec(t))){if(++k===MAXW){cut=m.index+m[0].length;break}}t=t.slice(0,cut)}
 return R.passage(t);
}

/* ---------- speaking: the browser's own voices ---------- */
const SS=window.speechSynthesis,ACC={in:{lang:"en-IN",n:"Indian"},us:{lang:"en-US",n:"American"},uk:{lang:"en-GB",n:"British"}};
let slow=false,told={};
const vmsg=t=>{$("#rdVmsg").textContent=t};
function voiceFor(lang){if(!SS)return null;const L=lang.toLowerCase(),vs=SS.getVoices()||[];return vs.find(v=>String(v.lang).replace("_","-").toLowerCase()===L&&/natural|google|online/i.test(v.name))||vs.find(v=>String(v.lang).replace("_","-").toLowerCase()===L)||null}
if(SS&&SS.addEventListener)SS.addEventListener("voiceschanged",()=>{});
function say(text,acc){
 if(!SS||typeof SpeechSynthesisUtterance==="undefined"){vmsg("This browser can't read words aloud. Use the phonetics and stress marks instead, or open the page in Chrome.");return}
 const A=ACC[acc]||ACC.in,u=new SpeechSynthesisUtterance(String(text));u.lang=A.lang;const v=voiceFor(A.lang);if(v)u.voice=v;
 u.rate=slow?0.6:0.92;u.onerror=e=>{if(e&&e.error!=="interrupted"&&e.error!=="canceled")vmsg("The voice couldn't play here. Try again, or check that the phone isn't on silent.")};
 try{SS.cancel();SS.speak(u)}catch(e){vmsg("The voice couldn't play here.");return}
 if(!v&&!told[acc]){told[acc]=1;vmsg(`This device has no ${A.n} English voice installed, so it uses another English voice.`)}
}
$("#rdSlow").addEventListener("click",e=>{slow=!slow;e.target.setAttribute("aria-pressed",String(slow))});

/* ---------- my recording at the right spot ---------- */
let playTo=null,pT=null;
function canMine(){return!!(st.res&&file&&aud.src&&st.file&&file.name===st.file.name&&file.size===st.file.size)}
function playMine(s,e){
 if(!canMine())return;clearTimeout(pT);
 const go=()=>{try{aud.currentTime=Math.max(0,s)}catch(x){}playTo=e;const p=aud.play();if(p&&p.catch)p.catch(()=>{});pT=setTimeout(()=>{aud.pause();playTo=null},Math.max(600,(e-s)*1000+200))};
 go();
}
aud.addEventListener("timeupdate",()=>{if(playTo!=null&&aud.currentTime>=playTo){aud.pause();playTo=null}});

/* ---------- the word and sentence guide ---------- */
const ARR={fall:"↘ falls at the end",rise:"↗ rises at the end"};
function wordBox(f,times){
 const k=f.key,c=st.chk[k],t=times&&times[k];
 return`<li class="wd" data-w="${esc(f.w)}"><h4>${esc(f.w)}</h4>
 ${f.known?`<div class="ipa">UK /${esc(f.uk)}/ <span>British</span></div><div class="ipa">US /${esc(f.us)}/ <span>American</span></div>
 <div class="small">${f.n} syllable${f.n>1?"s":""}${f.n>1?` · <span class="stp" aria-label="stress pattern">${esc(f.pattern)}</span> · stress on the ${["","1st","2nd","3rd","4th","5th","6th"][f.primary]||f.primary}`:""}</div>`:`<div class="small">Not in the word list: listen to the speakers.</div>`}
 ${f.tip?`<p class="tip">${esc(f.tip)}</p>`:""}
 ${f.tags&&f.tags.includes("British and American differ")?`<div class="tags"><span>British and American differ</span></div>`:""}
 <div class="vrow">${["in","us","uk"].map(a=>`<button type="button" class="spk" data-say="${a}" aria-label="Hear ${esc(f.w)} in ${ACC[a].n} English">🔊 ${a==="in"?"Indian":a==="us"?"US":"UK"}</button>`).join("")}${t!=null&&canMine()?`<button type="button" class="spk me" data-mine="${t.toFixed(2)}" data-n="${f.n}" aria-label="Hear ${esc(f.w)} in my recording">▶ Mine</button>`:""}</div>
 <div class="ok2" role="group" aria-label="Self-check for ${esc(f.w)}"><button type="button" class="y${c===1?" on":""}" data-chk="1" aria-pressed="${c===1}">✓ I said it right</button><button type="button" class="n${c===0?" on":""}" data-chk="0" aria-pressed="${c===0}">✗ Practise more</button></div></li>`;
}
function drawGuide(){
 const box=$("#rdGuide"),P=cur();
 if(wc(P.text)<MINW){PS=null;if(dictOK)box.innerHTML=`<p class="small">Choose a passage, or paste one of at least ${MINW} words, to see its word guide.</p>`;return}
 PS=passageNow();if(!dictOK)return;
 const L=R.practiceList(PS,18),SW=R.soundsToWatch(PS);
 let times=null,sT=null;
 if(st.res&&st.res.M&&canMine()){const W=R.wordTimes(PS,st.res.M);times={};for(const w of W){const k=R.norm(w.w);if(times[k]==null)times[k]=w.t}sT=R.sentenceTimes(PS,st.res.M)}
 box.innerHTML=`<h4 class="small" style="margin-top:14px;font-size:17px;color:var(--accent)">Words to practise (${L.length})</h4>
 <ul class="wl">${L.map(f=>wordBox(f,times)).join("")}</ul>
 <div class="fld" style="margin-top:14px"><label for="rdAny">Any other word from the passage</label><div class="vrow"><input id="rdAny" maxlength="40" style="max-width:260px" placeholder="Type a word"><button type="button" class="spk" id="rdAnyGo">Show</button></div></div>
 <ul class="wl" id="rdAnyBox"></ul>
 ${SW.length?`<h4 class="small" style="margin-top:18px;font-size:17px;color:var(--accent)">Sounds to watch in this passage</h4><div class="snd">${SW.map(s=>`<div><b>${esc(s.name)}</b><p class="small">${esc(s.how)}</p><p>${s.words.map(w=>`<button type="button" class="spk" data-word="${esc(w.replace(/ \(.*\)$/,""))}" style="min-height:36px;margin:2px">${esc(w)}</button>`).join(" ")}</p></div>`).join("")}</div>`:""}
 <h4 class="small" style="margin-top:18px;font-size:17px;color:var(--accent)">Sentences: where to pause, and how the voice moves</h4>
 <p class="small">A gold bar | is a short pause. Statements and wh-questions (what, where, why…) fall at the end; yes/no questions rise.</p>
 <ol class="sl">${PS.sentences.map((s,i)=>`<li class="sn" data-si="${i}"><p>${s.groups.map(esc).join('<span class="gp" aria-label="pause">|</span>')} <span class="arw">${ARR[s.tone]}</span></p>
  <div class="vrow">${["in","us","uk"].map(a=>`<button type="button" class="spk" data-say="${a}" aria-label="Hear this sentence in ${ACC[a].n} English">🔊 ${a==="in"?"Indian":a==="us"?"US":"UK"}</button>`).join("")}${sT&&sT[i]?`<button type="button" class="spk me" data-ms="${sT[i].s.toFixed(2)}" data-me="${sT[i].e.toFixed(2)}" aria-label="Hear this sentence in my recording">▶ Mine</button>`:""}</div></li>`).join("")}</ol>
 ${times?`<p class="small">“Mine” plays the part of your recording where the word or sentence most likely is. It's an estimate from the timing of your voice, so it can be a little early or late.</p>`:""}`;
}
$("#rdGuide").addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 const li=b.closest("[data-w]"),sn=b.closest("[data-si]");
 if(b.dataset.say){if(li)say(li.dataset.w,b.dataset.say);else if(sn&&PS)say(PS.sentences[+sn.dataset.si].text,b.dataset.say);return}
 if(b.dataset.word){showAny(b.dataset.word);return}
 if(b.dataset.mine){const t=+b.dataset.mine,n=+b.dataset.n||1;playMine(t-0.35-0.12*n,t+0.35+0.12*n);return}
 if(b.dataset.ms){playMine(+b.dataset.ms,+b.dataset.me);return}
 if(b.dataset.chk&&li){const k=R.norm(li.dataset.w),v=+b.dataset.chk;if(st.chk[k]===v)delete st.chk[k];else st.chk[k]=v;save();
  li.querySelectorAll("[data-chk]").forEach(x=>{const on=st.chk[k]===+x.dataset.chk;x.classList.toggle("on",on);x.setAttribute("aria-pressed",String(on))});drawCard(true);return}
 if(b.id==="rdAnyGo")showAny($("#rdAny").value);
});
$("#rdGuide").addEventListener("keydown",e=>{if(e.target.id==="rdAny"&&e.key==="Enter"){e.preventDefault();showAny(e.target.value)}});
function showAny(w){
 const box=$("#rdAnyBox");w=String(w||"").trim().replace(/[^A-Za-z'’-]/g,"").slice(0,40);if(!box||!w)return;
 const f=R.wordFacts(w);let times=null;
 if(st.res&&st.res.M&&canMine()&&PS){const W=R.wordTimes(PS,st.res.M),hit=W.find(x=>R.norm(x.w)===f.key);if(hit){times={};times[f.key]=hit.t}}
 box.innerHTML=wordBox(f,times);box.scrollIntoView({block:"nearest"});
}

/* ---------- the word list (CMU Pronouncing Dictionary) ---------- */
async function loadWords(){
 if(dictOK)return true;
 try{const r=await fetch("words.txt");if(!r.ok)throw new Error(r.status);R.loadDict(await r.text());dictOK=R.size>1000}catch(e){dictOK=false}
 if(!dictOK){$("#rdGuide").innerHTML=`<p class="small">The word list couldn't load, so phonetics can't be shown. The speaker buttons still work: <button type="button" class="spk" id="rdRetry">Try again</button></p>`;return false}
 drawGuide();drawCard();return true;
}
$("#rdGuide").addEventListener("click",e=>{if(e.target.id==="rdRetry")loadWords()});

/* ---------- record (the phone's own recorder or camera) or open a recording ---------- */
const IOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
if(!MOBILE){$("#rdRecL").hidden=true;$("#rdRecHow").textContent="Record your reading on your phone with its voice recorder, in a quiet room, then tap Choose a recording. On a phone, this page has a Record button. Browsers don't let this page use a computer's microphone."}
else{
 if(IOS){const r=$("#rdRec");r.setAttribute("accept","video/*");r.setAttribute("capture","user")} // iPhones record sound only through the camera here
 $("#rdRecHow").textContent=`Tap Record my reading: your phone's ${IOS?"camera":"recorder"} opens. Hold the phone 20 to 30 cm from your mouth in a quiet room, read the whole passage, then stop and tap ${IOS?"Use Video":"the tick or Done"}. Your recording comes straight back here and is checked. The ${IOS?"camera":"recorder"} covers this page while you record, so read from paper or a book, or use the tip below to read from the screen.`;
}
/* ---------- the passage appears under the record buttons, so the student reads it from there ---------- */
function showRecPassage(live){
 const P=cur(),box=$("#rdRecRead");
 if(wc(P.text)<MINW){fmsg(st.pick==="own"?`Paste your passage in step 2 first (at least ${MINW} words). It will appear here to read.`:"Choose a passage in step 2 first.",true);return false}
 $("#rdRecTitle").textContent=P.title;$("#rdRecText").textContent=P.text;
 $("#rdRecSay").textContent=live?"Recording. Read this passage aloud, from the first word to the last:":"Read this passage aloud while your recorder app records:";
 $("#rdRecEnd").hidden=!live;box.classList.toggle("on",!!live);box.hidden=false;return true;
}
function hideRecPassage(){$("#rdRecRead").hidden=true;$("#rdRecRead").classList.remove("on")}
$("#rdRecTip").addEventListener("toggle",e=>{if(LREC)return;if(e.target.open)showRecPassage(false);else hideRecPassage()});
/* ---------- live recording: on an ordinary website (not inside claude.ai) the page may use the microphone ---------- */
const LIVE=!!(window.self===window.top&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
let LREC=null;
function level(stream){ // how loud the microphone is, to show the student it hears them
 const o={now:0,max:0,get ok(){return!!(o.ac&&o.ac.state==="running")},close(){}};try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return o;const ac=new AC();o.ac=ac;const src=ac.createMediaStreamSource(stream),an=ac.createAnalyser();an.fftSize=1024;src.connect(an);
 const buf=new Float32Array(an.fftSize),iv=setInterval(()=>{an.getFloatTimeDomainData(buf);let s=0;for(const v of buf)s+=v*v;o.now=Math.sqrt(s/buf.length);o.max=Math.max(o.max,o.now)},100);
 o.close=()=>{clearInterval(iv);try{ac.close()}catch(e){}};if(ac.state==="suspended"&&ac.resume)ac.resume().catch(()=>{})}catch(e){}return o}
if(LIVE){
 const lb=document.createElement("button");lb.type="button";lb.className="btn";lb.id="rdLive";lb.textContent="🎙 Record here";
 $("#rdRecL").before(lb);$("#rdRecL").hidden=false;$("#rdRecL").classList.add("alt");
 if(!MOBILE)$("#rdRecL").hidden=true;
 $("#rdRecHow").textContent="Tap Record here and allow the microphone the first time. Your passage then appears just below the button: read it aloud from there, 20 to 30 cm from the microphone in a quiet room, then tap Stop. Your reading is checked straight away. You can still use the phone's recorder or open a recording instead.";
 const st0=document.createElement("style");st0.textContent="#rdLive.live{background:#c0392b;color:#fff;animation:pulse 1.4s infinite}";document.head.appendChild(st0);
 lb.addEventListener("click",async()=>{
  if(LREC){LREC.stop();return}
  if(busy){fmsg("Wait until the check has finished, or tap Stop.",true);return}
  if(wc(cur().text)<MINW){showRecPassage(true);return}
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}})}
  catch(e){fmsg(e&&(e.name==="NotAllowedError"||e.name==="SecurityError")?"The microphone isn't allowed. Allow it in the browser's address bar or site settings, or open a recording instead.":"No microphone was found. Open a recording instead.",true);return}
  const types=IOS?["audio/mp4","audio/webm;codecs=opus","audio/webm"]:["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg"],type=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
  let mr;try{mr=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());fmsg("This browser can't record here. Open a recording instead.",true);return}
  const parts=[],t0=Date.now();let tick=null,cap=null;const L=level(stream);
  const end=()=>{clearInterval(tick);clearTimeout(cap);L.close();stream.getTracks().forEach(t=>t.stop());lb.textContent="🎙 Record here";lb.classList.remove("live");LREC=null;if($("#rdRecTip").open)showRecPassage(false);else hideRecPassage()};
  mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
  mr.onstop=()=>{const heard=L.ok?L.max:1;end();if(heard<0.01)fmsg("The microphone heard almost nothing. Check that no other app is using it and that the browser may use the microphone, then record again.",true);const tp=mr.mimeType||type||"audio/webm",ext=/mp4/.test(tp)?"m4a":/ogg/.test(tp)?"ogg":"webm";
   const f=new File(parts,"my-reading-"+new Date().toISOString().slice(0,19).replace(/\D/g,"")+"."+ext,{type:tp});
   if(!f.size){fmsg("Nothing was recorded. Try again.",true);return}onFile(f,true)};
  mr.start(1000);LREC={stop:()=>{if(mr.state!=="inactive")mr.stop()}};lb.classList.add("live");
  showRecPassage(true);try{lb.scrollIntoView({behavior:"smooth",block:"start"})}catch(e){}
  const show=()=>{lb.textContent="■ Stop ("+dur2(Math.floor((Date.now()-t0)/1000))+")";fmsg(!L.ok?"🔴 Recording… tap Stop when you finish.":L.now>0.02?"🔴 Recording, and the microphone hears you. Tap Stop when you finish.":"🔴 Recording… the microphone isn't hearing much yet. Speak up, or move closer.")};show();tick=setInterval(show,500);
  cap=setTimeout(()=>LREC&&LREC.stop(),300000);

 });
}
$("#rdRecStop").addEventListener("click",()=>{if(LREC)LREC.stop()});
/* ---------- open the recording ---------- */
const fmsg=(t,bad)=>{const e=$("#rdFmsg");e.textContent=t;e.classList.toggle("bad",!!bad)};
function metaDur(u){return new Promise(res=>{const a=document.createElement("audio");let done=false;const fin=v=>{if(done)return;done=true;a.removeAttribute("src");try{a.load()}catch(e){}res(v)};
 a.preload="metadata";a.onloadedmetadata=()=>fin(isFinite(a.duration)?a.duration:null);a.onerror=()=>fin(null);setTimeout(()=>fin(null),8000);a.src=u})}
$("#rdFile").addEventListener("change",e=>onFile(e.target.files&&e.target.files[0],false));
$("#rdRec").addEventListener("change",e=>onFile(e.target.files&&e.target.files[0],true));
async function onFile(f,rec){
 if(!f)return;
 if(busy){fmsg("Wait until the check has finished, or tap Stop.",true);return}
 if(f.size>MAXB){fmsg(`This file is ${Math.round(f.size/1e6)} MB, which is too big for ${MOBILE?"a phone":"this page"} (the limit is ${Math.round(MAXB/1e6)} MB). Record with your phone's voice recorder, which saves a 5-minute reading in a few MB.`,true);return}
 file=f;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);
 const same=st.file&&st.file.name===f.name&&st.file.size===f.size;
 if(!same){st.file={name:f.name,size:f.size};st.res=null;st.ai=null;save();drawCard()}
 fmsg("Opening the recording…");
 const d=await metaDur(url);
 if(d!=null&&d>MAXS){fmsg(`This recording is ${dur2(d)} long. The limit is 5 minutes: record just your reading, or trim the file.`,true);file=null;return}
 aud.src=url;aud.hidden=false;
 fmsg(`${rec?"Recorded":"Ready"}: ${d!=null?dur2(Math.round(d)):"length not shown"}. ${rec?"Checking it now.":"Tap Check my reading."}`);
 if(same&&st.res){drawGuide();drawCard()}
 if(rec&&!st.res)$("#rdGo").click();
}
aud.addEventListener("error",()=>{if(aud.getAttribute("src"))fmsg("This file can't be played here, but the check may still work. If it fails, record again with the phone's voice recorder.",true)});

/* ---------- decode and measure ---------- */
async function decodeFile(f,onp){
 const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC)throw Object.assign(new Error("no audio"),{why:"browser"});
 const buf=await f.arrayBuffer();if(stopped)throw new Error("stopped");
 const dec=rate=>new Promise((res,rej)=>{const c=new OAC(1,rate,rate);const p=c.decodeAudioData(buf.slice(0),res,rej);if(p&&p.then)p.then(res,rej)});
 let ab=null,rate=8000;
 try{ab=await dec(8000)}catch(e){rate=22050;ab=await dec(22050)} // some older iPhones need a higher rate
 if(stopped)throw new Error("stopped");onp&&onp(0.3);
 let x=ab.getChannelData(0);
 if(ab.numberOfChannels>1){const y=new Float32Array(x.length),n=ab.numberOfChannels;for(let c=0;c<n;c++){const d=ab.getChannelData(c);for(let i=0;i<d.length;i++)y[i]+=d[i]/n}x=y}
 if(ab.sampleRate!==8000){const r=ab.sampleRate/8000,n=Math.floor(x.length/r),y=new Float32Array(n);for(let i=0;i<n;i++){const a=Math.floor(i*r),b=Math.max(a+1,Math.floor((i+1)*r));let s=0;for(let j=a;j<b&&j<x.length;j++)s+=x[j];y[i]=s/(b-a)}x=y}
 return x;
}
const slim=M=>({dur:M.dur,start:M.start,end:M.end,voiced:M.voiced,seg:M.seg.map(r=>[+r[0].toFixed(2),+r[1].toFixed(2)]),pauses:M.pauses.map(r=>[+r[0].toFixed(2),+r[1].toFixed(2)]),
 nb:M.beats.length,pitch:{med:M.pitch.med,range:M.pitch.range,frames:M.pitch.frames},ends:M.ends,npvi:M.npvi,contrast:M.contrast,level:M.level,noise:M.noise,clip:M.clip,steady:M.steady});
async function measureFile(f,text,o){ // shared by this page and window.WWDelivery
 o=o||{};const P=R.passage(text);
 const x=await decodeFile(f,o.progress);
 if(x.length/8000>MAXS)return{ok:false,why:"long",msg:`This recording is ${dur2(Math.round(x.length/8000))} long. The limit is 5 minutes.`};
 const M=await R.analyse(x,{stop:o.stop,progress:p=>o.progress&&o.progress(0.3+0.7*p)});
 if(M.fail)return{ok:false,why:M.fail,msg:"Your voice couldn't be found in this recording: it's silent or very quiet. Record again, closer to the phone."};
 const S=R.score(M,P);
 return{ok:true,P,M:slim(M),S};
}
$("#rdGo").addEventListener("click",async()=>{
 const err=$("#rdErr"),m=$("#rdMsg");err.textContent="";m.classList.remove("bad");
 if(!String(st.name).trim()){err.textContent="Write your full name first.";$("#rd_name").focus();return}
 if(!String(st.roll).trim()){err.textContent="Write your roll number first.";$("#rd_roll").focus();return}
 if(wc(cur().text)<MINW){err.textContent=`Paste the passage you read, at least ${MINW} words.`;$("#rd_text").focus();return}
 if(!file){err.textContent=st.res?"Open the same recording again to check it again.":"Record or choose your recording first.";return}
 if(busy)return;if(!dictOK)await loadWords();if(busy)return;busy=true;stopped=false;
 const bar=$("#rdBar"),pr=$("#rdProg");bar.hidden=false;pr.style.width="3%";$("#rdStop").hidden=false;$("#rdGo").disabled=true;
 m.textContent="Reading the sound of your recording…";
 let out=null;
 try{
  out=await measureFile(file,passageNow().sentences.map(x=>x.text).join(" "),{stop:()=>stopped,progress:p=>{pr.style.width=Math.round(5+p*95)+"%";if(p>=0.3)m.textContent=`Measuring your voice… ${Math.round(p*100)}%`}});
 }catch(e){
  if(stopped||String(e&&e.message)==="stopped")m.textContent="Stopped. Tap Check my reading to try again.";
  else{m.classList.add("bad");m.textContent=e&&e.why==="browser"?"This browser can't read sound files. Open the page in Chrome, Edge or Safari.":`This recording couldn't be read${MOBILE?" on this phone":""}. Record again with the phone's voice recorder (M4A or MP3)${MOBILE?", or try on a computer":""}.`}
 }finally{busy=false;$("#rdStop").hidden=true;$("#rdGo").disabled=false;bar.hidden=true}
 if(!out)return;
 if(!out.ok){m.classList.add("bad");m.textContent=out.msg;return}
 m.textContent="";st.res={M:out.M,S:out.S,at:Date.now()};st.ai=null;st.sent=false;save();
 PS=passageNow();drawGuide();drawCard();$("#rdCard").scrollIntoView({behavior:"smooth"});
});
$("#rdStop").addEventListener("click",()=>{stopped=true;$("#rdMsg").textContent="Stopping…"});

/* ---------- the scorecard ---------- */
const tone=b=>b<=1?"ok":b===2?"mid":"low";
const RH={stress:["Stress-timed","Your strong syllables come at fairly even beats with short weak syllables between them, like British and American English."],
 syllable:["Syllable-timed","Your syllables are given similar length, as is common in Indian English. Listeners follow it well; for a newsreader style, make stressed syllables longer and small words shorter."],
 mixed:["In between","Your rhythm mixes both styles: some stressed syllables stand out and some words are even."]};
function checks(){const L=PS?R.practiceList(PS,18):[],ks=L.map(f=>f.key),y=ks.filter(k=>st.chk[k]===1).length,n=ks.filter(k=>st.chk[k]===0).length;return{all:ks.length,y,n,todo:L.filter(f=>st.chk[f.key]===0).map(f=>f.w)}}
function formLink(S){
 const d=G.day(),nm=String(st.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50),pts=clamp(Math.round(S.total),0,S.of||50),MO=WM.get("read"),sc=WM.conv(pts,S.of||50,MO);
 const title=String(cur().title).replace(/[\n\r|]/g," ").replace(/\s+/g," ").trim().slice(0,60),C=checks();
 const det=R.PARTS.map(p=>SHORT[p.k]+" "+(S.parts[p.k]==null?"not marked":S.parts[p.k]+"/10")).join("; ")+`; ${S.wpm} words a minute; ${S.pauses} pauses for ${S.breaks} punctuation stops; rhythm ${S.rhythm?RH[S.rhythm][0].toLowerCase():"not measured"}; self-check ${C.y} of ${C.all} words right${C.n?", "+C.n+" to practise":""}; ${PS?PS.nWords:"?"} words read; measured from the sound; rubric total ${pts} of ${S.of||50} = ${sc} of ${MO}; rules v2`;
 const v={test:"Reading: "+title,day:String(d),name:nm,roll:String(st.roll||"").trim().slice(0,20),score:String(sc),of:String(MO),wrong:(det+(()=>{const F=feedback(S);return` | Went well: ${F.good.join(" ")} | To improve: ${F.fix.join(" ")} | Tip: ${F.tip}`})()).slice(0,1400),code:`RDG|${d}|${nm}|${sc}/${MO}|W:|${G.ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|read-audio")}`};
 const p=new URLSearchParams();for(const k in v)p.append("entry."+G.FORM.e[k],v[k]);p.append("submit","Submit");return G.FORM.url+"?"+p.toString();
}
function critHTML(S){return`<div class="crit">${R.PARTS.map(x=>{const v=S.parts[x.k];if(v==null)return`<div class="cr"><div class="crh"><b>${esc(x.name)}</b><span>–<small> not marked</small></span></div><p class="small">${esc(S.notes[x.k])}</p></div>`;const b=bandIx(v);return`<div class="cr"><div class="crh"><b>${esc(x.name)}</b><span>${v}<small>/10 · ${BANDS[b].n}</small></span></div><div class="crb"><i style="width:${v*10}%"></i></div><div class="bands">${BANDS.map((Bd,i)=>`<div class="${i===b?"on":""}"><b>${i===b?"✓ ":""}${Bd.n}</b>${esc(x.b[i])}</div>`).join("")}</div><p class="small">${esc(S.notes[x.k])}</p></div>`}).join("")}</div>`}
function accHTML(S){
 if(S.npvi==null)return"";const pos=clamp((S.npvi-30)/40,0,1)*100,r=RH[S.rhythm];
 return`<div class="rdacc"><b>Accent rhythm (a rough guide, not a mark): ${esc(r[0])}</b><div class="rdscale" aria-hidden="true"><b style="left:${pos.toFixed(0)}%"></b></div><div class="rdscx"><span>Syllable-timed (common in Indian English)</span><span>Stress-timed (British, American)</span></div><p class="small">${esc(r[1])} No accent is wrong: what matters is that every word is clear.</p></div>`;
}
/* ---------- feedback from what the page measured (no sign-in needed) ---------- */
function feedback(S){
 const P=S.parts,ppb=S.pauses/Math.max(1,S.breaks),C=checks();
 const G={pace:`Read at a good news pace, ${S.wpm} words a minute.`,
  flu:"Paused at the commas and full stops, not in the middle of phrases.",
  into:"Your voice rose and fell, so the reading sounded lively and clear.",
  rhy:"Stressed syllables stood out from the small words, which helps listeners.",
  clar:"Your voice came through clearly above the background."};
 const I={pace:S.wpm<140?`Read a little faster: ${S.wpm} words a minute now, and news readers use 140 to 170. Read in phrases of 3 or 4 words, not word by word.`:`Slow down a little: ${S.wpm} words a minute now. Aim for 140 to 170 so every word is clear.`,
  flu:S.long?`You stopped for 2 seconds or more ${S.long===1?"once":S.long+" times"}. Read the passage once silently first, so no word surprises you.`:ppb>1.15?"You paused inside phrases as well as at punctuation. Look a few words ahead while you read.":"Pause briefly at every comma and full stop, so listeners can follow.",
  into:"Let your voice fall at the end of each statement, and lift the most important word in each phrase.",
  rhy:"Make stressed syllables longer and louder, and keep small words like a, of and the short.",
  clar:"Record in a quieter room, holding the phone 20 to 30 cm from your mouth."};
 const T={pace:"Time yourself reading the passage. Aim to finish 150 words in about one minute.",
  flu:"Mark the passage with a / at every comma and // at every full stop, then read it again and pause only there.",
  into:"Read one sentence like a newsreader: up on the key word, down at the full stop. Record it and listen back.",
  rhy:"Clap once on each stressed syllable as you read a sentence aloud, then read it again without clapping.",
  clar:"Before you record, read the first sentence aloud and play it back to check the sound."};
 const ks=R.PARTS.map(x=>x.k).filter(k=>P[k]!=null),hi=ks.filter(k=>P[k]>=8).sort((a,b)=>P[b]-P[a]),lo=ks.filter(k=>P[k]<=7).sort((a,b)=>P[a]-P[b]);
 const good=hi.slice(0,2).map(k=>G[k]),fix=lo.slice(0,2).map(k=>I[k]);
 if(good.length<2)good.push(...ks.filter(k=>!hi.includes(k)).sort((a,b)=>P[b]-P[a]).slice(0,2-good.length).map(k=>`Your best part today was ${R.PARTS.find(x=>x.k===k).name}, at ${P[k]} out of 10.`));
 if(fix.length<2&&C.todo.length)fix.push(`Practise the words you marked: ${C.todo.slice(0,4).join(", ")}.`);
 if(fix.length<2)fix.push(...ks.filter(k=>!lo.includes(k)&&P[k]<10).sort((a,b)=>P[a]-P[b]).slice(0,2-fix.length).map(k=>I[k]));
 if(fix.length<2)fix.push("Read a new passage aloud every day to keep this level.");
 const tip=lo.length?T[lo[0]]:"You did well on every part. Try a new passage from today's news to keep improving.";
 return{good:good.slice(0,2),fix:fix.slice(0,2),tip};
}
function trustRd(S){const o=[],nm=R.PARTS.filter(p=>S.parts[p.k]==null).map(p=>p.name);
 if(nm.length)o.push(`${nm.join(" and ")} ${nm.length>1?"are":"is"} not marked, so your marks come from the other parts, scaled to the same total. Parts that can't be measured are left out, never given a mark.`);
 o.push("Every mark comes from the sound of your recording. The page can't hear which words you said, so it doesn't mark single words.");
 if(S.speak<20)o.push("This recording is short, so the marks say less about your reading than a full passage would.");
 return`<div class="trust" style="margin-top:14px;padding:10px 14px;border:1px solid var(--line);border-radius:8px"><h4 style="margin:2px 0 6px">How sure these marks are</h4><ul style="margin:0 0 6px;padding-left:20px">${o.map(x=>`<li>${esc(x)}</li>`).join("")}</ul><p class="small">The same recording always gets the same marks. <a href="https://terarameshreddy81-stack.github.io/Practice/marking.html#reading" target="_blank" rel="noopener">How your marks are worked out</a></p></div>`}
function fbHTML(S){const F=feedback(S);return`<div class="rdfb" style="margin-top:16px;padding:12px 16px;border-left:4px solid var(--gold);background:var(--tint);border-radius:8px"><h4>Feedback</h4><div class="two" style="margin-top:0"><div><h4>What went well</h4><ul>${F.good.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div><div><h4>To improve</h4><ul>${F.fix.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div><p><b>Tip for next time:</b> ${esc(F.tip)}</p><p class="small">Written by the page from what it measured in your recording.</p></div>`}
function drawCard(keep){
 const box=$("#rdCard");if(!st.res||!st.res.S){box.hidden=true;box.innerHTML="";return}
 const S=st.res.S,M=st.res.M,B=BANDS[bandIx(Math.round(S.total/((S.of||50)/10)))],MO=WM.get("read"),fin=WM.conv(S.total,S.of||50,MO),pc=fin/MO,C2=2*Math.PI*54,A=st.ai,CK=checks(),P=cur();
 const longest=M.pauses.length?Math.max(...M.pauses.map(p=>p[1]-p[0])):0;
 box.innerHTML=`<div class="sc-top"><div class="dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="54" fill="none" stroke="var(--tint)" stroke-width="12"/><circle cx="66" cy="66" r="54" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C2*pc} ${C2}" transform="rotate(-90 66 66)"/></svg><div><b>${fin}</b><span>out of ${MO}</span></div></div>
 <div><h3>${esc(B.n)}</h3><p class="small">${esc(WM.from(S.total,S.of||50,Math.round((S.of||50)/10),5))}.</p><p class="who">${esc(st.name||"Your name")}${st.roll?" · "+esc(st.roll):""}</p><p>Reading: ${esc(P.title)}</p><p><span class="pill ${tone(bandIx(Math.round(S.total/((S.of||50)/10))))}">Measured from the sound</span></p></div></div>
 <div class="facts4"><div><span>Words a minute</span><b>${S.wpm}</b><small>${PS?PS.nWords:"?"} words in ${dur2(Math.round(S.speak))}</small></div><div><span>Pauses</span><b>${S.pauses}</b><small>${S.breaks} punctuation stops${longest?` · longest ${longest.toFixed(1)} s`:""}</small></div><div><span>Voice range</span><b>${M.pitch.range!=null?M.pitch.range.toFixed(1):"–"}</b><small>${M.pitch.range!=null?"semitones of rise and fall":"not measured"}</small></div><div><span>Self-check</span><b>${CK.y}/${CK.all}</b><small>words you marked right</small></div></div>
 ${S.warn.length?`<p class="err">${S.warn.map(esc).join(" ")}</p>`:""}
 ${trustRd(S)}
 <h4>Marks on the rubric</h4>${critHTML(S)}
 ${accHTML(S)}
 ${fbHTML(S)}
 ${CK.todo.length?`<h4>Words you marked to practise</h4><p>${CK.todo.map(esc).join(", ")}. Use the speaker buttons in step 3, then read the sentence again.</p>`:""}
 ${A?`${A.summary?`<h4>Claude's advice</h4><p>${esc(A.summary)}</p>`:""}${A.well&&A.well.length||A.work&&A.work.length?`<div class="two"><div><h4>What went well</h4><ul>${(A.well||[]).map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div><div><h4>To practise</h4><ul>${(A.work||[]).map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div></div>`:""}${A.drills&&A.drills.length?`<h4>Short drills</h4><ul>${A.drills.map(d=>`<li><b>${esc(d.word)}</b>: ${esc(d.how)}</li>`).join("")}</ul>`:""}`:""}
 <div class="acts"><a class="btn" id="rdSend" href="${esc(formLink(S))}" target="_blank" rel="noopener">Send my score to teacher</a>${canMine()?`<button type="button" class="btn alt" id="rdCmp">Compare words with my recording</button>`:""}${sample&&!A?`<button type="button" class="btn alt" id="rdAI">Get tips from Claude</button>`:""}<button type="button" class="btn alt" id="rdAgain">Read again</button></div>
 <p class="msg" id="rdAImsg" role="status"></p><p class="small" id="rdSent">${st.sent?"✓ Sent to your teacher's results sheet.":""}</p>
 <p class="small hownote">How this is marked: the page measures your reading from the sound alone. Pace is the passage's words divided by your speaking time. Fluency counts pauses against the commas and full stops. Intonation measures how far your voice rises and falls, and whether it falls at the ends of sentences. Rhythm compares strong and weak syllables. Clarity compares your voice with the background noise. These are estimates: background noise, music or a second voice can change them. The page can't hear which words you said, so it can't mark single words; tick the self-check for those. Your teacher can check your marks against your recording.</p>`;
 box.hidden=false;
}
$("#rdCard").addEventListener("click",e=>{
 const id=e.target.id;
 if(id==="rdSend"){if(!String(st.name).trim()||!String(st.roll).trim()){e.preventDefault();$("#rdErr").textContent="Write your name and roll number first.";return}st.sent=true;save();setTimeout(()=>{const s=$("#rdSent");if(s)s.textContent="✓ Sent to your teacher's results sheet."},300)}
 if(id==="rdCmp"){const g=$("#rdGuide");if(g)g.scrollIntoView({behavior:"smooth"})}
 if(id==="rdAI")askClaude();
 if(id==="rdAgain"){st.res=null;st.ai=null;save();drawCard();drawGuide();$("#rdFile").value="";$("#rdRec").value="";const g=$("#rdRecL");(g.hidden?$("#rdFileL"):g).scrollIntoView({behavior:"smooth",block:"center"})}
});

/* ---------- tips from Claude (signed-in viewers only; Claude gets numbers, not sound) ---------- */
async function askClaude(){
 const m=$("#rdAImsg");if(!sample||busy||!st.res)return;busy=true;m.classList.remove("bad");m.textContent="Asking Claude for tips…";
 try{
  const S=st.res.S,M=st.res.M,CK=checks(),L=PS?R.practiceList(PS,12):[];
  const prompt=`You coach an Indian college student on reading English aloud, like a newsreader. You cannot hear the recording. You have only these measurements from its sound, and the passage.
Passage title: ${JSON.stringify(cur().title)}
Words: ${PS?PS.nWords:"?"}. Sentences: ${PS?PS.sentences.length:"?"}.
Marks out of 10: ${R.PARTS.map(p=>p.name+" "+(S.parts[p.k]==null?"not marked":S.parts[p.k])).join("; ")}. Total ${S.total}/${S.of||50}.
Speed: ${S.wpm} words a minute. Pauses: ${S.pauses} (punctuation asks for about ${S.breaks}), long pauses of 2 s or more: ${S.long}.
Voice pitch range: ${M.pitch.range!=null?M.pitch.range.toFixed(1)+" semitones":"not measured"}. Sentence ends that fell: ${S.falls} of ${S.ends}.
Stress contrast: ${M.contrast!=null?M.contrast.toFixed(1)+" dB":"not measured"}. Rhythm: ${S.rhythm||"not measured"}. Voice above background noise: ${Math.round(M.level-M.noise)} dB.
Words in the passage that are often hard: ${L.map(f=>f.w+(f.known?" /"+f.uk+"/":"")).join(", ")}.
Words the student marked as needing practice: ${CK.todo.join(", ")||"none"}.
Reply as JSON: {"summary":"two plain sentences on the reading overall","well":["up to 3 short points"],"work":["up to 3 short points, each a concrete thing to do"],"drills":[{"word":"a word from the lists above","how":"one sentence on how to say it, in plain words, no phonetic symbols"}]} with up to 4 drills. Never claim you heard the voice or any word. Don't judge the accent itself: Indian English is fine when it is clear. Use simple English.`;
  let d=null;for(let k=0;k<2;k++){try{d=await sample.json(prompt,{modelTier:"default"});break}catch(e){if(e&&e.code==="rate_limited"&&k===0){m.textContent="Claude is busy. Waiting 30 seconds, then trying once more…";await sleep(30000);continue}throw e}}
  const arr=(v,n)=>Array.isArray(v)?v.filter(s=>typeof s==="string"&&s.trim()).slice(0,n).map(s=>s.slice(0,300)):[];
  st.ai={summary:typeof d.summary==="string"?d.summary.slice(0,500):"",well:arr(d.well,3),work:arr(d.work,3),drills:Array.isArray(d.drills)?d.drills.filter(x=>x&&typeof x.word==="string"&&typeof x.how==="string").slice(0,4).map(x=>({word:x.word.slice(0,40),how:x.how.slice(0,300)})):[]};
  save();busy=false;drawCard();
 }catch(e){busy=false;m.classList.add("bad");m.textContent="Claude couldn't give tips just now. Your marks are not affected. Try again later."}
}

/* ---------- start ---------- */
drawPassage();drawCard();
let started=false;
function open(){if(started)return;started=true;loadWords()}
if(location.hash==="#read")open();addEventListener("hashchange",()=>{if(location.hash==="#read")open()});
(async()=>{const C=window.claude;if(!C||!C.use)return;try{sample=await C.use("sample")}catch(e){sample=null}if(sample)drawCard()})();

/* ---------- for other sections of the hub (for example a story-reading activity) ---------- */
window.WWDelivery=Object.freeze({
 async analyse(f,o){o=o||{};if(!dictOK)await loadWords();const r=await measureFile(f,String(o.text||""),{stop:o.stop,progress:o.onProgress});return r},
 render(el,r){if(!el||!r)return;if(!r.ok){el.innerHTML=`<p class="err">${esc(r.msg||"The recording couldn't be checked.")}</p>`;return}
  el.innerHTML=`<div class="rdmini"><h4>Reading delivery: ${r.S.total} out of ${r.S.of||50}</h4><p class="small">${r.S.wpm} words a minute · ${r.S.pauses} pauses · measured from the sound</p>${critHTML(r.S)}${accHTML(r.S)}</div>`},
 PARTS:R.PARTS,
 get st(){return st}
});
}
