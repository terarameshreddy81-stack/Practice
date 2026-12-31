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
$("siClear").addEventListener("click",()=>{if(!confirmClear.armed){confirmClear.armed=true;msg($("siMsg"),"Tap Clear my details again to empty every box.",true);setTimeout(()=>{confirmClear.armed=false},5000);return}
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
 const rows=PLAN.map(([h,list])=>{const items=list.map(id=>{if(id==="family"){const t=[["Father",v.father],["Mother",v.mother],["Siblings",v.sib]].filter(x=>x[1]).map(x=>x[0]+": "+x[1]).join("; ");return t?`<li><b>Family:</b> ${esc(t)}</li>`:""}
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
let rec=null,url=null;
const btn=$("siRec");
function setBtn(on){btn.innerHTML=on?"&#9632; Stop recording":"&#127897; "+(url?"Record again":"Start recording");btn.classList.toggle("live",on);$("siRecState").textContent=on?"Recording… speak now.":""}
btn.addEventListener("click",async()=>{
 if(rec){rec.stop();return}
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){msg($("siRecMsg"),"This browser can't record here. Practise aloud from your plan, or record with your phone's voice recorder.",true);return}
 let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){msg($("siRecMsg"),e&&(e.name==="NotAllowedError"||e.name==="SecurityError")?"The microphone isn't allowed. Allow it in the browser's address bar or site settings, then try again.":"No microphone was found.",true);return}
 const types=IOS?["audio/mp4","audio/webm;codecs=opus","audio/webm"]:["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg"],type=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
 let mr;try{mr=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());msg($("siRecMsg"),"This browser can't record here.",true);return}
 const parts=[];let heard="",live="",sr=null,stopping=false;
 if(SR&&!IOS){try{sr=new SR();sr.lang="en-IN";sr.continuous=true;sr.interimResults=true;
  sr.onresult=e=>{live="";for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)heard+=" "+t;else live+=" "+t}$("siRecState").textContent="Recording… "+trim(heard+" "+live).split(" ").slice(-8).join(" ")};
  sr.onerror=()=>{};sr.onend=()=>{if(!stopping&&rec){try{sr.start()}catch(e){}}};sr.start()}catch(e){sr=null}}
 mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
 mr.onstop=()=>{stopping=true;stream.getTracks().forEach(t=>t.stop());if(sr){try{sr.stop()}catch(e){}}rec=null;
  const blob=new Blob(parts,{type:mr.mimeType||type||"audio/webm"});if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);
  $("siAudio").src=url;$("siResult").hidden=false;setBtn(false);msg($("siRecMsg"),blob.size>2000?"Done. Listen back, then try again whenever you like.":"Very little was recorded. Check the microphone and try again.",blob.size<=2000);
  setTimeout(()=>show(trim(heard+" "+live)),sr?600:0)};
 rec=mr;mr.start(1000);setBtn(true);msg($("siRecMsg"),"");
});
const STOP=new Set("the and for with from that this was are have has had into about under after before year years class semester sem my our your his her their".split(" "));
function words(s){return String(s||"").toLowerCase().replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(w=>w.length>=3&&!STOP.has(w))}
function show(text){const box=$("siWordsBox"),cov=$("siCover");
 if(!text){box.hidden=true;cov.hidden=true;return}
 $("siWords").textContent=text;box.hidden=false;
 const said=new Set(words(text)),v=read(),items=[];
 const add=(label,val)=>{if(!val)return;const w=words(val);if(!w.length)return;const hit=w.some(x=>said.has(x));items.push(`<li class="${hit?"yes":"no"}">${hit?"&#10003;":"&#9675;"} ${esc(label)}</li>`)};
 F.forEach(f=>{if(!f.say)return;if(f.group){add("Family",[v.father,v.mother,v.sib].join(" "));return}add(f.label,v[f.id])});
 $("siCoverList").innerHTML=items.join("");cov.hidden=!items.length}
window.WWSelfIntro={F,read,plan,words,show};
})();
