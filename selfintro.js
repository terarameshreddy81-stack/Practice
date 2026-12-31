/* Wisdom & Words: Self Introduction. The student fills in the teacher's Self-Introduction Template (kept on this
   device only), then practises saying it aloud from those details, with no time limit. Recording uses the phone's
   microphone; where the browser offers speech-to-text, the page also shows the words it heard and which details
   were mentioned. Nothing is uploaded or sent. */
(()=>{
const KEY="ww-selfintro";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
// The template, in the teacher's order. say: shown in the speaking plan and the full-sentence version.
const F=[
 {id:"name",label:"Full Name",ac:"name",say:1},
 {id:"dob",label:"Date of Birth",type:"date",say:0},
 {id:"gender",label:"Gender",say:0},
 {id:"home",label:"Place of Birth/Hometown",say:1},
 {id:"phone",label:"Contact Number",type:"tel",ac:"tel",say:0},
 {id:"email",label:"Email Address",type:"email",ac:"email",say:0},
 {id:"course",label:"Course & Branch",say:1},
 {id:"year",label:"Current Year/Semester",say:1},
 {id:"roll",label:"Roll Number/Student ID",say:0},
 {id:"school",label:"Previous School/College",say:1},
 {id:"board",label:"Board/University",say:1},
 {id:"done",label:"Year of Completion",say:1},
 {id:"acad",label:"Academic Achievements",big:1,say:1},
 {id:"family",label:"Family Details (Father/Mother/Siblings)",group:[["father","Father"],["mother","Mother"],["sib","Siblings"]],say:1},
 {id:"hobby",label:"Hobbies/Interests",big:1,say:1},
 {id:"strength",label:"Strengths/Skills",big:1,say:1},
 {id:"notable",label:"Notable Achievements",big:1,say:1},
 {id:"short",label:"Short-term Goal (within 1 year)",big:1,say:1},
 {id:"mid",label:"Mid-term Goal (1–5 years)",big:1,say:1},
 {id:"long",label:"Long-term Goal (5+ years)",big:1,say:1},
 {id:"unique",label:"A Unique Line About Myself",big:1,say:1},
 {id:"sign",label:"Signature",say:0,ph:"Type your full name"},
 {id:"date",label:"Date",type:"date",say:0}
];
const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){return{}}};
const put=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}};
const trim=s=>String(s||"").replace(/\s+/g," ").trim();
const dot=s=>trim(s).replace(/[.\s]+$/,"");
const form=$("siForm");
function input(id,label,f){const t=f.type||"text",v="";
 if(f.big)return `<div class="fld wide"><label for="si_${id}">${esc(label)}</label><textarea id="si_${id}" maxlength="400" rows="2"></textarea></div>`;
 return `<div class="fld"><label for="si_${id}">${esc(label)}</label><input id="si_${id}" type="${t}" maxlength="160"${f.ac?` autocomplete="${f.ac}"`:""}${f.ph?` placeholder="${esc(f.ph)}"`:""}${t==="tel"?' inputmode="tel"':""}></div>`}
form.innerHTML='<div class="fgrid">'+F.map(f=>f.group?`<fieldset class="fld wide fam"><legend>${esc(f.label)}</legend><div class="fam3">${f.group.map(([id,l])=>input(id,l,{})).join("")}</div></fieldset>`:input(f.id,f.label,f)).join("")+"</div>";
const ids=[];F.forEach(f=>f.group?f.group.forEach(g=>ids.push(g[0])):ids.push(f.id));
function read(){const v={};ids.forEach(id=>{v[id]=trim($("si_"+id).value)});return v}
function fill(v){ids.forEach(id=>{if(v[id]!=null)$("si_"+id).value=v[id]})}
// start from what this phone already knows: saved template, else the student's site details
let saved=get();
if(!Object.keys(saved).length){try{const p=window.WWProfile?WWProfile.get():JSON.parse(localStorage.getItem("ww-student")||"{}");
 if(p){saved={name:p.name||"",email:p.email||"",roll:p.roll||"",course:p.branch?("B.Tech, "+p.branch):"",year:p.year?(p.year+" year"):""}}}catch(e){}}
if(!saved.date){const d=new Date();saved.date=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
fill(saved);
form.addEventListener("input",()=>{put(read());plan()});
function msg(el,t,bad){el.textContent=t||"";el.classList.toggle("bad",!!bad)}
$("siClear").addEventListener("click",()=>{if(!confirmClear.armed){confirmClear.armed=true;msg($("siMsg"),"Tap Clear my details again to empty every box.",true);setTimeout(()=>{confirmClear.armed=false},12000);return}
 confirmClear.armed=false;ids.forEach(id=>{$("si_"+id).value=""});put({});plan();msg($("siMsg"),"Cleared.")});
const confirmClear={armed:false};
$("siPrint").addEventListener("click",()=>window.print());
$("siReady").addEventListener("click",()=>{const v=read(),miss=F.filter(f=>f.say&&!f.group&&!v[f.id]).map(f=>f.label);
 if(!v.name){msg($("siMsg"),"Write your full name first.",true);$("si_name").focus();return}
 msg($("siMsg"),miss.length?`Saved. You can still add: ${miss.slice(0,4).join(", ")}${miss.length>4?" and more":""}.`:"Saved. Now practise below.");
 $("siStep2").scrollIntoView({behavior:"smooth",block:"start"})});
// speaking plan and full sentences, from the student's own details
function familyLine(v){const p=[];if(v.father)p.push(`my father, ${dot(v.father)}`);if(v.mother)p.push(`my mother, ${dot(v.mother)}`);if(v.sib)p.push(dot(v.sib));
 if(!p.length)return"";return `In my family, I have ${p.length>1?p.slice(0,-1).join(", ")+" and "+p[p.length-1]:p[0]}.`}
const PLAN=[["Who you are",["name","home"]],["Your studies",["course","year","school","board","done","acad"]],["Your family",["family"]],["Interests and strengths",["hobby","strength","notable"]],["Your goals",["short","mid","long"]],["Close",["unique"]]];
function plan(){const v=read(),byId=Object.fromEntries(F.map(f=>[f.id,f]));
 const rows=PLAN.map(([h,list])=>{const items=list.map(id=>{if(id==="family")return [["Father",v.father],["Mother",v.mother],["Siblings",v.sib]].filter(x=>x[1]).map(x=>`<li><b>${x[0]}:</b> ${esc(x[1])}</li>`).join("");
   const f=byId[id];return v[id]?`<li><b>${esc(f.label)}:</b> ${esc(v[id])}</li>`:""}).join("");
  return items?`<div class="cue"><h4>${esc(h)}</h4><ul>${items}</ul></div>`:""}).join("");
 $("siPlan").innerHTML=rows?`<div class="cues">${rows}</div><p class="small">Your date of birth, gender, contact number, email and roll number stay on the form for your records.</p>`:'<p class="msg">Fill in your details above, and your speaking plan appears here.</p>';
 const S=[],end=t=>dot(t)+".";
 if(v.name)S.push("Good morning. My name is "+end(v.name));
 if(v.home)S.push("I am from "+end(v.home));
 if(v.course)S.push("I am studying "+dot(v.course)+(v.year?", and I am in "+dot(v.year):"")+".");else if(v.year)S.push("I am in "+end(v.year));
 if(v.school)S.push("Before this, I studied at "+dot(v.school)+(v.board?", under "+dot(v.board):"")+(v.done?", and completed it in "+dot(v.done):"")+".");
 if(v.acad)S.push("My academic achievements: "+end(v.acad));
 const fl=familyLine(v);if(fl)S.push(fl);
 if(v.hobby)S.push("In my free time, I enjoy "+end(v.hobby));
 if(v.strength)S.push("My strengths are "+end(v.strength));
 if(v.notable)S.push("One achievement I am proud of: "+end(v.notable));
 if(v.short)S.push("My short-term goal, within a year, is "+end(v.short));
 if(v.mid)S.push("In the next one to five years, I want "+end(v.mid));
 if(v.long)S.push("In the long term, my goal is "+end(v.long));
 if(v.unique)S.push(/[.!?]$/.test(trim(v.unique))?trim(v.unique):trim(v.unique)+".");
 const s=S.length?S.join(" ")+" Thank you.":"";
 $("siSample").innerHTML=s?`<p>${esc(s)}</p>`:'<p class="small">Fill in your details first.</p>';
 return v}
plan();
// recording, with no time limit
const IOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,url=null,blob=null,meas=null,heardSrc="";
const btn=$("siRec");
function setBtn(on){btn.innerHTML=on?"&#9632; Stop recording":"&#127897; "+(url?"Record again":"Start recording");btn.classList.toggle("live",on);$("siRecState").textContent=on?"Recording… speak now.":""}
btn.addEventListener("click",async()=>{
 if(rec){rec.stop();return}
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){msg($("siRecMsg"),"This browser can't record here. Open this page in Chrome or Safari on your phone.",true);return}
 let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){msg($("siRecMsg"),e&&(e.name==="NotAllowedError"||e.name==="SecurityError")?"The microphone isn't allowed. Allow it in the browser's address bar or site settings, then try again.":"No microphone was found.",true);return}
 const types=IOS?["audio/mp4","audio/webm;codecs=opus","audio/webm"]:["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg"],type=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
 let mr;try{mr=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());msg($("siRecMsg"),"This browser can't record here.",true);return}
 const parts=[];let heard="",live="",sr=null,stopping=false,srOK=false;
 if(SR&&!IOS){try{sr=new SR();sr.lang="en-IN";sr.continuous=true;sr.interimResults=true;
  sr.onresult=e=>{srOK=true;live="";for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)heard+=" "+t;else live+=" "+t}$("siRecState").textContent="Recording… "+trim(heard+" "+live).split(" ").slice(-8).join(" ")};
  sr.onerror=()=>{};sr.onend=()=>{if(!stopping&&rec){try{sr.start()}catch(e){}}};sr.start()}catch(e){sr=null}}
 mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
 mr.onstop=()=>{stopping=true;stream.getTracks().forEach(t=>t.stop());if(sr){try{sr.stop()}catch(e){}}rec=null;
  blob=new Blob(parts,{type:mr.mimeType||type||"audio/webm"});meas=null;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);
  $("siAudio").src=url;$("siResult").hidden=false;$("siCard").hidden=true;setBtn(false);msg($("siSubMsg"),"");
  msg($("siRecMsg"),blob.size>2000?"Done. Listen back. When you are happy with it, tap Submit, or record again.":"Very little was recorded. Check the microphone and try again.",blob.size<=2000);
  setTimeout(()=>{const t=trim(heard+" "+live);heardSrc=t?"heard":"";$("siWords").value=t;
   $("siWordsHow").textContent=t?"(what the phone heard: correct any wrong words)":"(this phone can't write down your words, so type what you said to be marked on all four parts)"},sr?700:0)};
 rec=mr;mr.start(1000);setBtn(true);msg($("siRecMsg"),"");
});
$("siWords").addEventListener("input",()=>{if(heardSrc==="heard")heardSrc="heard, corrected"});
/* ---------- marking ---------- */
const WM=window.WWMarks;
const BANDS=[{n:"Excellent",lo:9},{n:"Good",lo:7},{n:"Satisfactory",lo:5},{n:"Needs Improvement",lo:1}];
const bandOf=x=>x>=9?0:x>=7?1:x>=5?2:3;
const HOW=[["Details covered","How many of the details in your template you mentioned. Needs your words."],["Organisation","An opening with your name, your details in a sensible order (who you are, studies, family, interests, goals), and a closing line. Needs your words."],["Fluency","Long pauses, measured from the sound, and fillers such as um and uh. Without your words it stops at 8 of 10."],["Pace","Your speed in words a minute (110 to 160 is easy to follow). Needs your words."]];
const PART="If a part can't be marked, the others are scaled to the same total, and your result says so.";
function drawRub(){if(!WM)return;const MO=WM.get("selfintro");$("siMoTab").innerHTML=WM.table(MO,HOW,{head:"Part",partial:PART,total:`Each part is judged 1 to 10 on the bands above and counts for ${WM.each(MO,4)} ${WM.each(MO,4)==="1"?"mark":"marks"}. Add the 4 (40 in all), divide by ${40/MO} and round to a whole mark.`})}
if(WM){WM.control($("siMo"),"selfintro",()=>{drawRub();if(last)drawCard(last)});drawRub()}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const fmt=t=>{t=Math.max(0,Math.round(t||0));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
/* the recording's sound: talking time and pauses, from the loudness every 50 ms */
async function measure(b){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC||!b)return null;
 const ac=new AC();try{const buf=await new Promise((res,rej)=>{b.arrayBuffer().then(ab=>{const p=ac.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)},rej)});
  return frames(buf.getChannelData(0),buf.sampleRate)}finally{try{ac.close()}catch(e){}}}
function frames(data,rate){
 const hop=Math.round(rate*0.05),db=[];for(let i=0;i+hop<=data.length;i+=hop){let s=0;for(let j=i;j<i+hop;j++)s+=data[j]*data[j];db.push(10*Math.log10(s/hop+1e-10))}
 return gaps(db,0.05)}
function gaps(db,step){
 if(db.length<10)return{ok:false,dur:db.length*step};
 const srt=[...db].sort((a,b)=>a-b),q=p=>srt[Math.min(srt.length-1,Math.floor(p*srt.length))],noise=q(0.05),loud=q(0.95),snr=loud-noise;
 const dur=db.length*step;if(snr<10)return{ok:false,noisy:true,dur};
 const thr=noise+0.35*snr;let on=db.map(v=>v>thr);
 const fill=(arr,val,maxN)=>{let i=0;while(i<arr.length){if(arr[i]===val){i++;continue}let j=i;while(j<arr.length&&arr[j]!==val)j++;if(i>0&&j<arr.length&&j-i<=maxN)for(let k=i;k<j;k++)arr[k]=val;i=j}};
 fill(on,true,5);/* bridge gaps under 0.3 s */ fill(on,false,2);/* drop blips under 0.15 s */
 const first=on.indexOf(true),last=on.lastIndexOf(true);if(first<0)return{ok:false,dur};
 let talk=0,p1=0,p2=0,longest=0,i=first;
 while(i<=last){if(on[i]){talk+=step;i++;continue}let j=i;while(j<=last&&!on[j])j++;const g=(j-i)*step;if(g>=1)p1++;if(g>=2)p2++;longest=Math.max(longest,g);i=j}
 return{ok:true,dur,span:(last-first+1)*step,talk,p1,p2,longest:Math.round(longest*10)/10,start:first*step}}
const FILL=/\b(um+|umm+|uh+|er+m?|ah+|hmm+)\b/gi;
const SPEAK=["name","home","course","year","school","board","done","acad","family","hobby","strength","notable","short","mid","long","unique"];
const GROUPS=[["name","home"],["course","year","school","board","done","acad"],["family"],["hobby","strength","notable"],["short","mid","long"],["unique"]];
/* where a detail was said: the middle of the first places its words were heard, so one common word said earlier (like "first") does not move it */
function hitAt(val,toks){const w=[...new Set(words(val))];const at=w.map(x=>toks.indexOf(x)).filter(i=>i>=0).sort((a,b)=>a-b);return at.length?at[Math.floor((at.length-1)/2)]:-1}
/* pure marking: M = sound measures (or null), text = the student's words, v = template details */
function score(M,text,v){
 text=trim(text);const toks=words(text),all=String(text).toLowerCase().replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(Boolean),n=all.length;
 const fam=[v.father,v.mother,v.sib].filter(Boolean).join(" ");const val=k=>k==="family"?fam:v[k];
 const filled=SPEAK.filter(k=>trim(val(k))),pos={};filled.forEach(k=>{pos[k]=hitAt(val(k),toks,k)});
 const covered=filled.filter(k=>pos[k]>=0);
 const hasWords=n>=20,P={},note={};
 const span=M&&M.ok?M.span:0;
 if(hasWords&&filled.length){const den=Math.max(filled.length,10);P.con=clamp(Math.round(10*covered.length/den),1,10);
  note.con=`You mentioned ${covered.length} of the ${filled.length} details you filled in`+(filled.length<10?`, out of at least 10 expected`:"")+"."}
 if(hasWords){let o=0;const head=all.slice(0,15).join(" ");const opens=/\b(good (morning|afternoon|evening)|hello|hi|my name|myself|i am)\b/.test(head)||(pos.name>=0&&pos.name<15);
  if(opens)o+=3;
  const gp=GROUPS.map(g=>Math.min(...g.map(k=>pos[k]>=0?pos[k]:Infinity))).filter(x=>isFinite(x));
  let inOrder=0;for(let i=1;i<gp.length;i++)if(gp[i]>=gp[i-1])inOrder++;
  o+=gp.length>=3?Math.round(4*inOrder/(gp.length-1)):gp.length===2?2:0;
  const tail=all.slice(Math.floor(n*0.8)).join(" ");const closes=/\b(thank you|thanks|that'?s all|that is all)\b/.test(tail)||["short","mid","long","unique"].some(k=>pos[k]>=Math.floor(n*0.7));
  if(closes)o+=3;P.org=clamp(o,1,10);
  note.org=[opens?"You opened with your name.":"Open with a greeting and your name.",gp.length>=3?(inOrder===gp.length-1?"Your details came in a clear order.":"Some details came out of order."):"Cover more parts: studies, family, interests and goals.",closes?"You closed well.":"End with your goals and a thank-you."].join(" ")}
 const fills=(text.match(FILL)||[]).length;
 if(M&&M.ok){const ceil=hasWords?10:8;let f=ceil-Math.min(5,M.p2)-Math.min(2,Math.max(0,Math.floor((M.p1-M.p2)/(Math.max(1,M.span/60)*4)))) ;
  if(hasWords){const per=fills/n*100;if(per>6)f-=2;else if(per>3)f-=1}
  if(M.talk<15)f=Math.min(f,4);P.flu=clamp(f,1,10);
  note.flu=`${M.p2} long ${M.p2===1?"pause":"pauses"} of 2 seconds or more`+(M.longest>=2?` (longest ${M.longest} s)`:"")+(hasWords?`, ${fills} ${fills===1?"filler":"fillers"} such as um`:"")+(M.talk<15?". Speak for longer to show your fluency":"")+"."}
 if(hasWords&&M&&M.ok&&M.span>=10){const wpm=Math.round(n/(M.span/60));const pc=wpm>=110&&wpm<=160?10:(wpm>=100&&wpm<=175)?8:(wpm>=90&&wpm<=190)?6:(wpm>=80&&wpm<=200)?4:3;
  P.pace=pc;note.pace=`${wpm} words a minute`+(wpm<110?", a little slow.":wpm>160?", a little fast for listeners.":", easy to follow.");note.wpm=wpm}
 const K=[["con","Details covered","Details"],["org","Organisation","Organisation"],["flu","Fluency","Fluency"],["pace","Pace","Pace"]];
 const parts=K.filter(k=>P[k[0]]!=null),total=parts.reduce((a,k)=>a+P[k[0]],0),of=parts.length*10;
 const why=[];if(!hasWords)why.push("Details, Organisation and Pace need your words (at least 20)");if(!(M&&M.ok))why.push(M&&M.noisy?"Fluency and Pace need a quieter recording":"Fluency and Pace need the sound to be measured");
 return{P,note,K,parts,total,of,n,fills,covered,filled,M,why,text}}
let last=null;
function band10(R){return R.of?R.total/R.of*10:0}
function tips(R){const t=[];
 if(R.filled.length<10)t.push("Fill in more of your template above, so you have more to say about yourself.");
 const miss=R.filled.filter(k=>!R.covered.includes(k)).map(k=>k==="family"?"Family":(F.find(f=>f.id===k)||{}).label).filter(Boolean);
 if(R.n>=20&&miss.length)t.push("Next time, also mention: "+miss.slice(0,5).join(", ")+(miss.length>5?" and more":"")+".");
 if(R.P.flu!=null&&R.M.p2)t.push("Look at your speaking plan before you start, so you know what comes next and don't stop for long.");
 if(R.note.wpm&&R.note.wpm>160)t.push("Slow down a little and pause briefly between parts.");
 if(R.note.wpm&&R.note.wpm<110)t.push("Practise until the order is easy, so you can speak a little faster.");
 if(R.fills>2)t.push("Replace um and uh with a short silent pause.");
 if(!t.length)t.push("Well done. Practise it once more without looking at your plan.");
 return t}
function formLink(R,MO,sc){
 const p=(window.WWProfile&&WWProfile.get())||{};const d=day(),nm=String(p.name||R.v.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50);
 const det=R.K.filter(k=>R.P[k[0]]!=null).map(k=>k[2]+" "+R.P[k[0]]+"/10").join("; ")+(R.why.length?"; "+R.why.join("; ")+" (not marked)":"")+`; rubric total ${R.total} of ${R.of} = ${sc} of ${MO}`+(R.n>=20?`; mentioned ${R.covered.length} of ${R.filled.length} details; ${R.n} words (${R.src||"typed"})`:"")+(R.M&&R.M.ok?`; spoke ${fmt(R.M.talk)} in ${fmt(R.M.span)}; ${R.M.p2} pauses of 2 s or more`:"")+"; rules v1";
 const v={test:"Self Introduction: recording",day:String(d),name:nm,roll:String(p.roll||R.v.roll||"").trim().slice(0,20),score:String(sc),of:String(MO),wrong:det.slice(0,480),code:`SIN|${d}|${nm}|${sc}/${MO}|W:|${ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|self-intro")}`};
 const q=new URLSearchParams();for(const k in v)q.append("entry."+FORM.e[k],v[k]);q.append("submit","Submit");return FORM.url+"?"+q.toString()}
const FORM={url:"https://docs.google.com/forms/d/e/1FAIpQLSf27nGBTSaXPm3oNCUIg54UTl640V_PtsIEx2Mp-8rW4gA6oQ/formResponse",e:{test:"977527692",day:"1554008553",name:"1813018062",roll:"1110208532",score:"353327640",of:"594372418",wrong:"2007703375",code:"1942176083"}};
const START=new Date(2026,11,31);
function day(){const m=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.max(1,Math.round((m(new Date())-m(START))/864e5)+1)}
function ck(s,salt){let h=7;for(const ch of s+salt)h=(h*31+ch.charCodeAt(0))%1679616;return h.toString(36).toUpperCase().padStart(4,"0")}
function drawCard(R){
 const box=$("siCard");if(!R){box.hidden=true;return}
 const MO=WM?WM.get("selfintro"):10,sc=WM?WM.conv(R.total,R.of,MO):Math.round(R.total/R.of*10),b=bandOf(band10(R)),B=BANDS[b],C=2*Math.PI*54,pc=MO?sc/MO:0;
 const p=(window.WWProfile&&WWProfile.get())||{};
 if(!R.parts.length){box.hidden=false;box.innerHTML=`<h3>Not marked yet</h3><p>${esc(R.why.join(". "))}.</p><p>Record again somewhere quieter, or type what you said in the box above, then tap Submit again.</p>`;return}
 box.hidden=false;box.innerHTML=`<div class="sc-top"><div class="dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="54" fill="none" stroke="var(--tint)" stroke-width="12"/><circle cx="66" cy="66" r="54" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C*pc} ${C}" transform="rotate(-90 66 66)"/></svg><div><b>${sc}</b><span>out of ${MO}</span></div></div>
 <div><h3>${esc(B.n)}</h3><p class="small">${esc(WM?WM.from(R.total,R.of,R.parts.length,4):"")}.</p><p class="who">${esc(p.name||R.v.name||"Your name")}${(p.roll||R.v.roll)?" · "+esc(p.roll||R.v.roll):""}</p><p>Self Introduction</p></div></div>
 <div class="crit">${R.K.map(k=>{const x=R.P[k[0]];return`<div class="cr"><div class="crh"><b>${esc(k[1])}</b><span>${x==null?"–":x+"<small>/10</small>"}</span></div>${x==null?`<p class="small">Not marked.</p>`:`<div class="crb"><i style="width:${x*10}%"></i></div><p class="small">${esc(R.note[k[0]]||"")}</p>`}</div>`}).join("")}</div>
 ${R.why.length?`<p class="small">Not marked: ${esc(R.why.join("; "))}.</p>`:""}
 ${R.M&&R.M.ok?`<div class="facts4"><div><span>Speaking time</span><b>${fmt(R.M.talk)}</b><small>in ${fmt(R.M.span)}</small></div><div><span>Long pauses</span><b>${R.M.p2}</b><small>2 s or more</small></div><div><span>Words</span><b>${R.n>=20?R.n:"–"}</b><small>${R.note.wpm?R.note.wpm+" a minute":"needs your words"}</small></div><div><span>Details</span><b>${R.n>=20?R.covered.length+"/"+R.filled.length:"–"}</b><small>mentioned</small></div></div>`:""}
 ${R.n>=20&&R.filled.length?`<h4>Details you mentioned</h4><ul class="cover">${R.filled.map(k=>{const hit=R.covered.includes(k),l=k==="family"?"Family":(F.find(f=>f.id===k)||{}).label;return`<li class="${hit?"yes":"no"}">${hit?"&#10003;":"&#9675;"} ${esc(l)}</li>`}).join("")}</ul><p class="small">A tick means your words included a word from that detail.</p>`:""}
 <h4>Tips</h4><ul class="tips">${tips(R).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
 <div class="acts"><a class="btn" id="siSend" href="${esc(formLink(R,MO,sc))}" target="_blank" rel="noopener">Send my score to teacher</a><button type="button" class="btn alt" id="siAgain">Record again</button></div>
 <p class="small">Only your marks and these notes go to your teacher. Your recording and template stay on this phone.</p>`;
 $("siAgain").addEventListener("click",()=>{$("siStep2").querySelector(".talkrow").scrollIntoView({behavior:"smooth",block:"center"})});
 box.scrollIntoView({behavior:"smooth",block:"start"})}
$("siSubmit").addEventListener("click",async()=>{
 const sb=$("siSubmit");if(!blob){msg($("siSubMsg"),"Record your self-introduction first.",true);return}
 sb.disabled=true;msg($("siSubMsg"),"Marking your recording…");
 try{if(!meas)meas=await measure(blob).catch(()=>null)}catch(e){meas=null}
 const v=read(),R=score(meas,$("siWords").value,v);R.v=v;R.src=heardSrc||($("siWords").value.trim()?"typed":"");last=R;
 sb.disabled=false;msg($("siSubMsg"),"");drawCard(R)});
const STOP=new Set("the and for with from that this was are have has had into about under after before years class my our your his her their".split(" "));
function words(s){return String(s||"").toLowerCase().replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(w=>w.length>=3&&!STOP.has(w))}
window.WWSelfIntro={F,read,plan,words,score,gaps,drawCard,formLink,ck,day,setBlob:b=>{blob=b;meas=null}};
})();
