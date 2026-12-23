/* Wisdom & Words: Phonetics Lab Exam. A marked lab test for internal or external labs, from the teacher's
   100 words (plabdata.js). Three parts, 5 or 10 items each, 1 mark per item:
   A. Read the phonetic transcription aloud. Judged by the browser's own speech recognition: the mark is given
      when it hears the word the transcription stands for. On computers the answer is also recorded, so the
      examiner can listen and change the mark. Where the browser has no speech recognition, the answer is only
      recorded and the examiner marks it.
   B. Tap the stressed syllable. Exact.
   C. Choose the tone: falling, rising, rising-falling or falling-rising. Exact.
   An examiner makes an exam link (title, internal or external, items per part, a PIN). Students open the link,
   take the test, the examiner checks the pronunciation marks with the PIN, and the score goes to the
   teacher's results sheet (Google Form, test "Phonetics Lab Exam: ...", code PLX). */
{
const G=window.GDAPI,D=window.WWLabData;if(!G||!D)throw new Error("gdapi.js and plabdata.js must load first");
const {esc,clamp}=G,$=s=>document.querySelector(s),root=$("#plx");
const KEY="wwplx-v1",START=new Date(2026,11,23),RULES="v1";
const UA=navigator.userAgent||"";
const MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const IOS=/iPhone|iPad|iPod/i.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const SRC=window.SpeechRecognition||window.webkitSpeechRecognition||null;
const TOP=(()=>{try{return window.self===window.top}catch(e){return false}})();
const CANREC=!!(TOP&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
const mid=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());
const dayNo=()=>Math.max(1,Math.round((mid(new Date())-START)/864e5)+1);
const TN=D.TONES,TK=["f","r","rf","fr"];
const BANDS=[[90,"Excellent"],[75,"Very good"],[60,"Good"],[40,"Satisfactory"],[0,"Needs more practice"]];
const band=p=>BANDS.find(b=>p>=b[0])[1];
const nuc=s=>esc(s).replace(/\*([^*]+)\*/g,"<b>$1</b>");
const plain=s=>String(s).replace(/\*/g,"");
const wlabel=w=>w[0]+(w[4]?" ("+w[4]+")":"");

/* ---------- small helpers ---------- */
function hash(s){let h=2166136261>>>0;for(const ch of String(s)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h}
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function shuffle(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const newId=()=>{const c="ABCDEFGHJKMNPQRSTUVWXYZ23456789";let s="";const u=new Uint32Array(6);(window.crypto||{getRandomValues:x=>x.map(()=>Math.random()*4e9)}).getRandomValues(u);u.forEach(v=>s+=c[v%c.length]);return s};
const pinHash=(pin,id)=>G.ck(String(pin).trim()+"|"+id,"|plx-pin");
const b64e=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const b64d=s=>{try{s=String(s).replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return JSON.parse(decodeURIComponent(escape(atob(s))))}catch(e){return null}};
const tidy=(s,n)=>String(s||"").replace(/[|;\n\r\t]+/g," ").replace(/\s+/g," ").trim().slice(0,n);
const okN=n=>n===0||n===5||n===10;

/* ---------- the test's settings: from an exam link, or the student's own practice choice ---------- */
function readCfg(){
 const q=new URLSearchParams(location.search).get("e");if(!q)return null;
 const c=b64d(q);if(!c||c.v!==1||!/^[A-Z0-9]{6}$/.test(c.id||""))return{bad:true};
 const n=x=>okN(+x)?+x:5;
 return{exam:true,id:c.id,t:tidy(c.t,60)||"Phonetics lab",k:c.k==="E"?"E":"I",a:n(c.a),b:n(c.b),c:n(c.c),s:c.s?1:0,r:clamp(+c.r||2,1,3),w:c.w?1:0,o:clamp(+c.o||0,0,100),h:String(c.h||""),q:c.q?1:0,p:c.p===0?0:1,l:c.l==="en-GB"?"en-GB":"en-IN"};
}
const kindName=c=>c.exam?(c.k==="E"?"External":"Internal"):"Practice";
const total=c=>c.a+c.b+c.c;

/* ---------- choosing the items ---------- */
/* h: what this student had in earlier attempts ({n, A:[], B:[], C:[]}). A repeat gets a fresh shuffle and,
   as far as the pool allows, words and sentences the student hasn't had yet; unused ones come first. */
function makeSet(c,who,h){
 h=h||{n:0,A:[],B:[],C:[]};
 const r=rng(hash(c.id+"|"+(c.s?"same":String(who||"").toLowerCase())+"|"+(h.n||0)));
 const fresh=(pool,used,n)=>{const a=shuffle(pool.filter(i=>!used.includes(i)),r),b=shuffle(pool.filter(i=>used.includes(i)),r);return a.concat(b).slice(0,n)};
 const all=D.WORDS.map((_,i)=>i),A=fresh(all,h.A||[],c.a);
 const multi=all.filter(i=>D.WORDS[i][2].length>1&&!A.includes(i)),B=fresh(multi,h.B||[],c.b);
 const pools=TK.map(k=>fresh(D.INTO.map((x,i)=>x[1]===k?i:-1).filter(i=>i>=0),h.C||[],99)),per=Math.floor(c.c/4),C=[];
 TK.forEach((_,t)=>C.push(...pools[t].slice(0,per)));
 shuffle([0,1,2,3],r).slice(0,c.c-per*4).forEach(t=>C.push(pools[t][per]));
 return{A,B,C:shuffle(C,r)};
}
/* remember what was used; once a whole pool has been seen, start that pool again */
function noteUsed(h,set){
 const add=(k,list,size)=>{let u=(h[k]||[]).concat(list);if(new Set(u).size>=size)u=list.slice();h[k]=[...new Set(u)]};
 add("A",set.A,D.WORDS.length);add("B",set.B,D.WORDS.filter(w=>w[2].length>1).length);add("C",set.C,D.INTO.length);h.n=(h.n||0)+1;return h;
}
/* ---------- saved attempts (on this device) ---------- */
let S={};try{S=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){S={}}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
let cfg=readCfg(),at=null,view="home",busy=false,who=null,editing=false;
const keyOf=(c,roll)=>(c&&c.exam?"x:"+c.id:"p")+":"+String(roll||"").trim().toLowerCase();
function attemptFor(c){return who?S[keyOf(c,who.roll)]:null}
function putAttempt(a){S[keyOf(a.cfg,a.roll)]=a;save()}

/* recordings: kept in this browser (IndexedDB) so the examiner can play them after a reload */
const IDB=(()=>{let p=null;const open=()=>p||(p=new Promise((ok,no)=>{try{const q=indexedDB.open("wwplx",1);q.onupgradeneeded=()=>q.result.createObjectStore("rec");q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)}catch(e){no(e)}}));
 const tx=(m,f)=>open().then(db=>new Promise((ok,no)=>{const t=db.transaction("rec",m),s=t.objectStore("rec"),r=f(s);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error)}));
 return{put:(k,v)=>tx("readwrite",s=>s.put(v,k)).catch(()=>{}),get:k=>tx("readonly",s=>s.get(k)).catch(()=>null),del:k=>tx("readwrite",s=>s.delete(k)).catch(()=>{})}})();
const recKey=(a,i)=>a.uid+":"+i;

/* ---------- styles ---------- */
const css=document.createElement("style");css.textContent=`
#plx .ipa{font-family:"Noto Sans","Segoe UI","Lucida Sans Unicode","Arial Unicode MS",sans-serif}
.lxp{margin-top:18px;background:var(--paper);border:1px solid var(--line);border-top:4px solid var(--gold);border-radius:12px;padding:16px clamp(14px,2.4vw,24px)}
.lxp h3{font-size:21px;color:var(--accent);margin:0 0 6px}
.lxp h4{font-size:17px;color:var(--accent);margin:16px 0 4px}
.lxrow{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px}
.lxseg{display:inline-flex;border:1.5px solid var(--accent);border-radius:99px;overflow:hidden}
.lxseg button{min-height:46px;min-width:58px;padding:6px 14px;border:0;background:transparent;color:var(--accent);font-weight:700;font-size:16px}
.lxseg button[aria-pressed=true]{background:var(--accent);color:var(--onaccent)}
.lxset{display:grid;gap:12px;margin-top:10px}
.lxset>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 14px;align-items:center;background:var(--tint);border-radius:10px;padding:10px 12px}
.lxset small{grid-column:1/-1;color:var(--soft);font-size:14px}
.lxset b{font-size:17px}
.lxset input,.lxset select{min-height:46px;font-size:17px;padding:6px 10px;border:1.5px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)}
.lxset input.wide{width:min(100%,360px)}
.lxprog{display:flex;gap:6px;margin:18px 0 0;flex-wrap:wrap}
.lxprog span{flex:1 1 90px;text-align:center;padding:8px 6px;border-radius:8px;background:var(--tint);color:var(--soft);font-weight:700;font-size:14px}
.lxprog span.on{background:var(--accent);color:var(--onaccent)}
.lxprog span.done{background:var(--good);color:#fff}
.lxq{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-top:10px}
.lxq .qn{font-weight:700;color:var(--soft);font-size:14px}
.lxq .tr{font-size:clamp(28px,7vw,38px);line-height:1.2;margin:4px 0 6px;color:var(--ink);word-break:break-word}
.lxq .wd{font-size:22px;font-weight:700;margin:4px 0 8px}
.lxq .ctx{color:var(--soft);font-style:italic;margin:0 0 6px}
.lxq .sn{font-size:21px;margin:2px 0 8px}
.lxq .sn b{color:var(--accent);text-decoration:underline;text-decoration-thickness:2px}
.lxq.ok{border-left:5px solid var(--good)}.lxq.no{border-left:5px solid #c0392b}.lxq.wait{border-left:5px solid var(--gold)}
.lxsay{display:inline-flex;align-items:center;gap:10px;min-height:56px;padding:10px 22px;border-radius:99px;border:0;background:var(--accent);color:var(--onaccent);font-size:19px;font-weight:700}
.lxsay.live{background:#c0392b;color:#fff;animation:lxpulse 1.3s infinite}
.lxsay[disabled]{opacity:.5}
@keyframes lxpulse{50%{box-shadow:0 0 0 8px rgb(192 57 43/.25)}}
.lxst{margin:8px 0 0;font-size:16px;min-height:1.2em}
.lxsyl,.lxtn{display:flex;flex-wrap:wrap;gap:8px}
.lxsyl button,.lxtn button{min-height:50px;padding:6px 14px;border-radius:8px;border:1.5px solid var(--line);background:var(--tint);color:var(--ink);font-size:20px}
.lxtn button{font-size:16px;display:inline-flex;align-items:center;gap:8px}
.lxtn button b{font-size:22px}
.lxsyl button[aria-pressed=true],.lxtn button[aria-pressed=true]{border-color:var(--accent);background:var(--accent);color:var(--onaccent)}
.lxfoot{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:18px}
.lxwarn{color:#c0392b;font-weight:700}
.lxcard{margin-top:16px;background:var(--paper);border:1px solid var(--line);border-top:6px solid var(--accent);border-radius:14px;padding:clamp(16px,3vw,30px)}
.lxcard h3{font-size:clamp(24px,3vw,32px);color:var(--accent);margin:0}
.lxtop{display:flex;flex-wrap:wrap;gap:18px;align-items:center}
.lxbig{font-family:Cinzel,Georgia,serif;font-size:46px;font-weight:700;color:var(--accent);line-height:1}
.lxbig small{font-size:20px;color:var(--soft)}
.lxparts{display:grid;gap:10px;margin-top:14px}
.lxparts div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;background:var(--tint);border-radius:8px;padding:10px 12px}
.lxparts span{font-family:Cinzel,Georgia,serif;font-weight:700;font-size:22px;color:var(--accent)}
.lxparts small{grid-column:1/-1;color:var(--soft);font-size:14px}
.lxtbl{width:100%;border-collapse:collapse;margin-top:8px;font-size:15px}
.lxtbl th,.lxtbl td{border-bottom:1px solid var(--line);padding:7px 6px;text-align:left;vertical-align:top}
.lxtbl th{color:var(--soft);font-size:13px;text-transform:uppercase;letter-spacing:.03em}
.lxtbl td.m{font-weight:700;white-space:nowrap}
.lxtbl .ipa{font-size:17px}
.lxok{color:var(--good)}.lxno{color:#c0392b}.lxwt{color:var(--gold)}
.lxex{display:inline-flex;gap:4px}
.lxex button,.lxplay{min-height:40px;min-width:44px;padding:2px 10px;border-radius:8px;border:1.5px solid var(--line);background:var(--tint);color:var(--ink);font-size:16px;font-weight:700}
.lxex button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--onaccent)}
.lxrub{width:100%;border-collapse:collapse;margin-top:8px;font-size:15px}
.lxrub th,.lxrub td{border:1px solid var(--line);padding:8px;text-align:left;vertical-align:top}
.lxrub th{background:var(--tint)}
.lxlink{width:100%;font-size:14px;padding:8px;border:1.5px solid var(--line);border-radius:8px;background:var(--tint);color:var(--ink);word-break:break-all;min-height:46px}
.lxsig{display:none}
.lxwho{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;background:var(--tint);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-top:12px;font-size:15px}
.lxwhob{display:flex;gap:8px}
.lxwho .mini{min-height:40px;padding:4px 12px;border-radius:8px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-weight:700;font-size:14px}
.lxlog select,.lxlog input{min-height:48px;font-size:17px}
.lxlog input[hidden]{display:none}
#plx input.pin{-webkit-text-security:disc;letter-spacing:.2em}
@media(max-width:600px){.lxtbl .hide-s{display:none}.lxset>div{grid-template-columns:minmax(0,1fr)}}
@media print{body *{visibility:hidden}#lxSheet,#lxSheet *{visibility:visible}#lxSheet{position:absolute;left:0;top:0;width:100%;border:0;box-shadow:none}
 #lxSheet .noprint{display:none!important}.lxsig{display:block;margin-top:40px}.lxsig div{display:flex;justify-content:space-between;gap:30px;margin-top:40px}.lxsig span{flex:1;border-top:1px solid #000;padding-top:4px;font-size:14px}}
`;document.head.appendChild(css);

/* ---------- speech recognition and recording ---------- */
const VAR=w=>{const b=w.toLowerCase(),o=[b];(D.ALT[b]||[]).forEach(x=>o.push(x));return o};
const nw=s=>String(s||"").toLowerCase().replace(/[^a-z' ]+/g," ").replace(/\s+/g," ").trim();
function heardOk(word,alts){const vs=VAR(word).map(nw);return alts.some(a=>{const t=nw(a),toks=t.split(" "),flat=t.replace(/ /g,"");return vs.some(v=>toks.includes(v)||flat===v.replace(/ /g,"")||(" "+t+" ").includes(" "+v+" "))})}
let SRbroken=false,cur=null;
function canHear(){return !!(SRC&&TOP&&!SRbroken)}
function mode(){return canHear()?(CANREC&&!MOBILE?"both":"hear"):(CANREC?"rec":"none")}
function pickMime(){if(!window.MediaRecorder||!MediaRecorder.isTypeSupported)return"";for(const t of(IOS?["audio/mp4","audio/webm"]:["audio/webm;codecs=opus","audio/webm","audio/mp4"]))if(MediaRecorder.isTypeSupported(t))return t;return""}
/* One answer: listens up to 6 s (recording too on computers). Resolves {alts,err,blob}. */
function listen(lang,onState){return new Promise(async done=>{
 const m=mode();let stream=null,mr=null,chunks=[],alts=[],err="",ended=false,recDone=null,timer=null;
 const finish=async()=>{if(ended)return;ended=true;clearTimeout(timer);let blob=null;
  if(mr&&mr.state!=="inactive"){recDone=new Promise(r=>{mr.onstop=r});try{mr.stop()}catch(e){}}
  if(recDone)await Promise.race([recDone,new Promise(r=>setTimeout(r,1500))]);
  if(chunks.length)blob=new Blob(chunks,{type:(mr&&mr.mimeType)||pickMime()||"audio/webm"});
  if(stream)stream.getTracks().forEach(t=>t.stop());cur=null;done({alts,err,blob})};
 cur={stop:()=>{if(sr)try{sr.stop()}catch(e){}else finish()}};
 let sr=null;
 if(m==="both"||m==="rec"){try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});const mt=pickMime();mr=new MediaRecorder(stream,mt?{mimeType:mt}:undefined);mr.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};mr.start()}catch(e){if(m==="rec"){err=e&&e.name==="NotAllowedError"?"not-allowed":"no-mic";return finish()}stream=null;mr=null}}
 if(m==="both"||m==="hear"){try{sr=new SRC();sr.lang=lang;sr.continuous=false;sr.interimResults=false;sr.maxAlternatives=10;
   sr.onresult=e=>{for(let i=0;i<e.results.length;i++)for(let j=0;j<e.results[i].length;j++){const t=e.results[i][j].transcript;if(t&&!alts.includes(t.trim()))alts.push(t.trim())}};
   sr.onerror=e=>{err=e.error||"error"};sr.onend=()=>finish();sr.start()}catch(e){err="start";sr=null;if(!mr)return finish()}}
 onState&&onState(true);
 timer=setTimeout(()=>{if(sr)try{sr.stop()}catch(e){}else finish()},m==="rec"?5000:6500);
})}

/* ---------- drawing ---------- */
function shell(inner,bar){root.innerHTML=`${bar?whoBar():""}<a class="back" href="index.html">&larr; All sections</a><h2 id="plxH">Phonetics Lab Exam</h2>${inner}`}
const segs=(id,val,opts)=>`<span class="lxseg" role="group" id="${id}">${opts.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${String(v)===String(val)}">${esc(l)}</button>`).join("")}</span>`;
const segVal=id=>{const b=root.querySelector(`#${id} button[aria-pressed=true]`);return b?b.dataset.v:null};
/* ---------- student login: name, roll number, branch, year, email ID, college ---------- */
const LKEY="wwplx-login",PKEY="ww-student",YEARS=["I","II","III","IV"],BRANCHES=["CSE","CSE (AI & ML)","CSE (Data Science)","CSE (Cyber Security)","AI & DS","IT","ECE","EEE","Mechanical","Civil","Chemical"];
const okMail=s=>/^[^\s@|]+@[^\s@|]+\.[a-z]{2,}$/i.test(String(s||"").trim());
const getJ=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}};
const loginOk=v=>!!v&&tidy(v.name,50).length>=2&&tidy(v.roll,20).length>=1&&tidy(v.branch,40).length>=2&&YEARS.includes(v.year)&&okMail(v.email)&&tidy(v.college,80).length>=3;
who=getJ(LKEY);if(!loginOk(who))who=null;
function loginBox(){
 const v=who||getJ(PKEY)||{},br=tidy(v.branch,40),known=BRANCHES.includes(br);
 return`<div class="lxp" id="lgBox"><h3>${who?"Change your details":"Student login"}</h3><p class="small">${who?"Correct anything that's wrong, then save.":"Log in with your details before you start. They go on your result sheet and to your teacher with your marks."}</p>
 <div class="fgrid lxlog">
  <div class="fld"><label for="lgName">Name of the student</label><input id="lgName" autocomplete="name" maxlength="50" value="${esc(v.name||"")}"></div>
  <div class="fld"><label for="lgRoll">Roll number</label><input id="lgRoll" autocomplete="off" autocapitalize="characters" maxlength="20" value="${esc(v.roll||"")}"></div>
  <div class="fld"><label for="lgBr">Branch</label><select id="lgBr"><option value="">Choose your branch</option>${BRANCHES.map(b=>`<option${b===br?" selected":""}>${esc(b)}</option>`).join("")}<option value="__other"${br&&!known?" selected":""}>Other (write it below)</option></select><input id="lgBrO" maxlength="40" placeholder="Write your branch" aria-label="Your branch" value="${esc(br&&!known?br:"")}"${br&&!known?"":" hidden"}></div>
  <div class="fld"><label for="lgYr">Year</label><select id="lgYr"><option value="">Choose your year</option>${YEARS.map(y=>`<option value="${y}"${v.year===y?" selected":""}>Year ${y}</option>`).join("")}</select></div>
  <div class="fld"><label for="lgMail">Email ID</label><input id="lgMail" type="email" autocomplete="email" maxlength="80" value="${esc(v.email||"")}"></div>
  <div class="fld"><label for="lgCol">Name of the college</label><input id="lgCol" autocomplete="organization" maxlength="80" value="${esc(v.college||"")}"></div>
 </div>
 <div class="lxfoot"><button type="button" class="btn" id="lgGo">${who?"Save my details":"Log in"}</button>${who?`<button type="button" class="btn alt" id="lgCancel">Cancel</button>`:""}<span class="lxwarn" id="lgErr" role="alert"></span></div></div>`}
function whoBar(){if(!who)return"";return`<div class="lxwho"><span>Logged in: <b>${esc(who.name)}</b> · Roll ${esc(who.roll)} · ${esc(who.branch)}, Year ${esc(who.year)} · ${esc(who.college)} · ${esc(who.email)}</span><span class="lxwhob"><button type="button" class="mini" id="lgEdit">Change details</button><button type="button" class="mini" id="lgOut">Log out</button></span></div>`}
function redraw(){if(view==="intro")drawIntro();else drawHome()}
root.addEventListener("change",e=>{if(e.target.id==="lgBr"){const o=$("#lgBrO");o.hidden=e.target.value!=="__other";if(!o.hidden)o.focus()}});
root.addEventListener("click",e=>{const id=e.target.id;
 if(id==="lgGo"){const bs=$("#lgBr").value,v={name:tidy($("#lgName").value,50),roll:tidy($("#lgRoll").value,20),branch:bs==="__other"?tidy($("#lgBrO").value,40):tidy(bs,40),year:$("#lgYr").value,email:String($("#lgMail").value||"").trim().toLowerCase().slice(0,80),college:tidy($("#lgCol").value,80)};
  const bad=v.name.length<2?["lgName","Write your full name."]:!v.roll?["lgRoll","Write your roll number."]:v.branch.length<2?[bs==="__other"?"lgBrO":"lgBr","Choose your branch."]:!YEARS.includes(v.year)?["lgYr","Choose your year."]:!okMail(v.email)?["lgMail","This email ID doesn't look right. It should be like name@gmail.com."]:v.college.length<3?["lgCol","Write your college's name."]:null;
  if(bad){$("#lgErr").textContent=bad[1];const f=$("#"+bad[0]);if(f)f.focus();return}
  who=v;editing=false;try{localStorage.setItem(LKEY,JSON.stringify(v));localStorage.setItem(PKEY,JSON.stringify(Object.assign(getJ(PKEY)||{},v)))}catch(x){}
  if(view==="intro"){const old=attemptFor(cfg);if(old){at=old;return go()}}redraw();return}
 if(id==="lgEdit"){editing=true;redraw();const b=$("#lgBox");if(b&&b.scrollIntoView)b.scrollIntoView({block:"start"});return}
 if(id==="lgCancel"){editing=false;redraw();return}
 if(id==="lgOut"){who=null;editing=false;at=null;try{localStorage.removeItem(LKEY);localStorage.removeItem(PKEY)}catch(x){}redraw();return}
});
function rubric(c){
 if(!c.a&&!c.b&&!c.c)return`<p class="lxwarn">Choose at least one part to see its marks.</p>`;
 const rows=[];
 if(c.a)rows.push(["A. Reading phonetic transcription aloud",c.a,`You see a word written in phonetic symbols (British English) and say it. 1 mark when the word is said clearly enough to be heard as that word: every sound in the right order. ${c.r} ${c.r>1?"tries":"try"} per word. Checked by the browser's speech recognition; the examiner can listen and change the mark.`]);
 if(c.b)rows.push(["B. Word stress marking",c.b,"Tap the syllable that carries the main (primary) stress in British English. 1 mark for the right syllable. Checked against the answer key."]);
 if(c.c)rows.push(["C. Intonation marking",c.c,"Read the sentence and its situation, and choose the tone on the underlined word: falling ↘, rising ↗, rising-falling ↗↘ or falling-rising ↘↗. 1 mark for the right tone. Checked against the answer key."]);
 return`<table class="lxrub"><thead><tr><th>Part</th><th>Marks</th><th>How it is marked</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td>${r[1]}</td><td>${esc(r[2])}</td></tr>`).join("")}<tr><td><b>Total</b></td><td><b>${total(c)}</b></td><td>${c.o?`Scaled to ${c.o} lab marks on the result sheet. `:""}Grade from the percentage: Excellent 90 to 100, Very good 75 to 89, Good 60 to 74, Satisfactory 40 to 59, Needs more practice below 40.</td></tr></tbody></table>`;
}
function hearNote(){const m=mode();
 if(m==="both")return"Your browser listens to each word and the page records it, so your examiner can play it back.";
 if(m==="hear")return`Your ${MOBILE?"phone":"browser"} listens to each word. The recording isn't kept on ${MOBILE?"phones":"this browser"}, so your examiner checks by listening as you speak, if they want to.`;
 if(m==="rec")return"This browser can't turn speech into words, so each word is only recorded, and your examiner marks it. Chrome or Safari can check words straight away.";
 return"This browser can't use the microphone. Open this page in Chrome (Android, computer) or Safari (iPhone) for Part A.";}

/* home: practice choice + examiner set-up */
function drawHome(){
 view="home";const p=attemptFor({exam:false});
 const pc=p&&p.base?p.base:{a:5,b:5,c:5},opt=[[0,"Leave out"],[5,"5"],[10,"10"]];
 shell(`<p class="sub">A marked lab test from the SPEAK SMART list of 100 words: read phonetic transcriptions aloud, mark word stress, and mark intonation. One mark for each right answer. Take one part, two or all three: your result covers just the parts you take. Teachers can set it up as an internal or external lab exam and send students the link.</p>
 ${!who||editing?loginBox():""}
 <div class="lxp"><h3>Practise the lab test</h3><p class="small">Choose the parts you want and how many items in each. For example, take only Part A, or Parts A and B.</p>
 <div class="lxset">
  <div><b>A. Read the phonetic transcription aloud</b>${segs("prA",pc.a,opt)}</div>
  <div><b>B. Mark the stressed syllable</b>${segs("prB",pc.b,opt)}</div>
  <div><b>C. Mark the intonation</b>${segs("prC",pc.c,opt)}</div>
 </div>
 <div class="lxfoot"><button type="button" class="btn" id="prGo">Start a practice test</button>${p&&p.fin?`<button type="button" class="btn alt" id="prLast">See my last result</button>`:p?`<button type="button" class="btn alt" id="prLast">Carry on with my test</button>`:""}<span class="lxwarn" id="prErr" role="alert"></span></div>
 <p class="small">${esc(hearNote())}</p></div>
 <details class="lxp" id="exSet"><summary><b>For examiners: set up a lab exam</b></summary>
 <p class="small" style="margin-top:8px">Choose the parts and items, then share the exam link with your students (WhatsApp, the class group, or on the board). Each student gets different words from the 100, unless you choose the same set for everyone. Students can't send their marks until you've checked their pronunciation marks with your PIN, if you choose that.</p>
 <div class="lxset">
  <div><b>Exam title</b><input class="wide" id="exT" maxlength="60" placeholder="For example: Communication Skills Lab, Internal 1"></div>
  <div><b>Exam</b>${segs("exK","I",[["I","Internal"],["E","External"]])}</div>
  <div><b>A. Phonetic transcriptions to read aloud</b>${segs("exA",10,[[0,"None"],[5,"5"],[10,"10"]])}</div>
  <div><b>B. Words for stress marking</b>${segs("exB",10,[[0,"None"],[5,"5"],[10,"10"]])}</div>
  <div><b>C. Sentences for intonation</b>${segs("exC",10,[[0,"None"],[5,"5"],[10,"10"]])}</div>
  <div><b>Students choose which parts to take</b>${segs("exPc",1,[[1,"Yes"],[0,"No, all parts"]])}<small>Yes: a student can take Part A only, A and B, or all three, and is marked out of the parts taken.</small></div>
  <div><b>Questions</b>${segs("exS",0,[[0,"Different for each student"],[1,"Same for everyone"]])}<small>Different sets make copying harder. Every set has the same number of items and marks.</small></div>
  <div><b>Tries for each spoken word</b>${segs("exR",2,[[1,"1"],[2,"2"],[3,"3"]])}</div>
  <div><b>Show the word with its transcription</b>${segs("exW",0,[[0,"No"],[1,"Yes"]])}<small>No: students read the symbols only, which tests transcription. Yes: easier, it tests pronunciation only.</small></div>
  <div><b>Speech recognition accent</b>${segs("exL","en-IN",[["en-IN","Indian English"],["en-GB","British English"]])}<small>Indian English suits most students. British English is stricter.</small></div>
  <div><b>Lab marks out of (optional)</b><input id="exO" type="number" min="0" max="100" inputmode="numeric" placeholder="For example 20"><small>The result sheet then also shows the mark scaled to this total.</small></div>
  <div><b>Examiner PIN</b><input id="exP" class="pin" type="text" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="4 to 8 digits"><small>You type it on a student's phone to check and change their pronunciation marks. Keep it to yourself.</small></div>
  <div><b>Students send marks only after your check</b>${segs("exQ",1,[[1,"Yes"],[0,"No"]])}</div>
 </div>
 <div class="lxfoot"><button type="button" class="btn" id="exGo">Make the exam link</button><span class="lxwarn" id="exErr" role="alert"></span></div>
 <div id="exOut"></div></details>
 <div class="lxp"><h3>How the marks work</h3><p class="small" id="rubFor">For the parts and items you choose above.</p><div id="rubBox">${rubric({a:pc.a,b:pc.b,c:pc.c,r:2,o:0})}</div><p class="small" style="margin-top:8px">Parts B and C are marked exactly. Part A uses the speech recognition built into the browser (Google's in Chrome, Apple's in Safari): your voice goes to that service to be turned into words, and the mark is given when it hears the right word. It understands Indian accents well and forgives small slips, so it is a fair check that the word is clear, not a judge of perfect British sounds or of stress. Noise, speaking very softly, or a word said too fast can lose a mark that was earned; that is why the examiner can listen and change it.</p></div>`,true);
}
/* the marks table follows the student's choice of parts and items */
function liveRubric(){const box=$("#rubBox");if(!box)return;let c;
 if(view==="intro"&&cfg){const tk=k=>{const v=segVal("tk"+k.toUpperCase());return v==null?cfg[k]:+v};c=Object.assign({},cfg,{a:tk("a"),b:tk("b"),c:tk("c")});const t=$("#rubTot");if(t)t.textContent=total(c)+" marks"}
 else c={a:+segVal("prA"),b:+segVal("prB"),c:+segVal("prC"),r:2,o:0};
 box.innerHTML=rubric(c)}
function examLink(o){return location.origin+location.pathname+"?e="+b64e(o)}
root.addEventListener("click",e=>{
 const sb=e.target.closest(".lxseg button");if(sb){sb.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===sb)));if(/^(pr|tk)[ABC]$/.test(sb.parentElement.id))liveRubric();return}
 const id=e.target.id;
 if(id==="prGo"){if(!who){$("#prErr").textContent="Log in first.";const f=$("#lgName");if(f)f.focus();return}
  const c={exam:false,id:newId(),t:"Practice",k:"P",a:+segVal("prA"),b:+segVal("prB"),c:+segVal("prC"),s:0,r:2,w:0,o:0,h:"",q:0,p:1,l:"en-IN"};
  if(!c.a&&!c.b&&!c.c){$("#prErr").textContent="Choose at least one part.";return}startAttempt(c,{a:c.a,b:c.b,c:c.c});return}
 if(id==="prLast"){at=attemptFor({exam:false});if(at){cfg=at.cfg;go()}return}
 if(id==="exGo"){
  const pin=$("#exP").value.trim(),a=+segVal("exA"),b=+segVal("exB"),c=+segVal("exC"),o=clamp(Math.round(+$("#exO").value||0),0,100);
  const er=$("#exErr");er.textContent="";
  if(!a&&!b&&!c){er.textContent="Choose at least one part.";return}
  if(!/^\d{4,8}$/.test(pin)){er.textContent="Choose a PIN of 4 to 8 digits.";$("#exP").focus();return}
  const exid=newId(),t=tidy($("#exT").value,60)||"Phonetics lab";
  const o2={v:1,id:exid,t,k:segVal("exK"),a,b,c,s:+segVal("exS"),r:+segVal("exR"),w:+segVal("exW"),o,h:pinHash(pin,exid),q:+segVal("exQ"),p:+segVal("exPc"),l:segVal("exL")};
  const url=examLink(o2),msg=`${t} (${o2.k==="E"?"External":"Internal"} lab exam): open this link on your phone, fill in your details and start when the examiner says.\n${url}`;
  $("#exOut").innerHTML=`<div class="lxp"><h3>Exam link ready</h3><p>Exam code <b>${exid}</b> · ${a+b+c} marks · ${o2.k==="E"?"External":"Internal"}</p><textarea class="lxlink" id="exUrl" readonly rows="3">${esc(url)}</textarea>
  <div class="lxfoot"><button type="button" class="btn" id="exCopy">Copy the link</button><a class="btn alt" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Share on WhatsApp</a><a class="btn alt" href="${esc(url)}" target="_blank" rel="noopener">Open it</a></div><p class="small" id="exCopied" role="status"></p>
  <p class="small">Remember your PIN: it isn't shown again, and it only works with this link. Results arrive in your Results dashboard as "Phonetics Lab Exam: ${esc(o2.k==="E"?"External":"Internal")} · ${esc(t)}". The PIN stops students changing their own marks on their phones; a student who knows coding could still get round it, so keep the check on devices you can see.</p></div>`;
  return}
 if(id==="exCopy"){const u=$("#exUrl");u.select();let okc=false;try{okc=document.execCommand("copy")}catch(x){}if(navigator.clipboard)navigator.clipboard.writeText(u.value).then(()=>{$("#exCopied").textContent="Copied."}).catch(()=>{});else $("#exCopied").textContent=okc?"Copied.":"Select the link and copy it.";if(okc)$("#exCopied").textContent="Copied.";return}
});

/* exam intro */
function drawIntro(){
 view="intro";const c=cfg,old=attemptFor(c),opt=n=>[[0,"Leave out"],[n,"Take ("+n+" marks)"]];
 const choose=who&&!editing&&!old&&c.p&&[c.a,c.b,c.c].filter(Boolean).length>1;
 shell(`<div class="lxp"><h3>${esc(c.t)}</h3><p><b>${kindName(c)} lab exam</b> · <span id="rubTot">${total(c)} marks</span> · exam code ${esc(c.id)}</p><div id="rubBox">${rubric(old&&old.cfg?old.cfg:c)}</div></div>
 ${!who||editing?loginBox():`<div class="lxp"><h3>${old?(old.fin?"Your result is ready":"Carry on with your exam"):"Before you start"}</h3>
 ${choose?`<p>Choose the parts you want to take. You are marked out of the parts you take.</p><div class="lxset">
  ${c.a?`<div><b>A. Read the phonetic transcription aloud</b>${segs("tkA",c.a,opt(c.a))}</div>`:""}
  ${c.b?`<div><b>B. Mark the stressed syllable</b>${segs("tkB",c.b,opt(c.b))}</div>`:""}
  ${c.c?`<div><b>C. Mark the intonation</b>${segs("tkC",c.c,opt(c.c))}</div>`:""}</div>`:""}
 ${old?"":`<ul class="small" style="margin:12px 0 0;padding-left:20px">
 ${c.a?`<li>Part A needs the microphone. Sit in a quiet place, hold the phone 20 to 30 cm from your mouth, tap <b>Say it</b>, say the word once clearly, and wait for the result.</li><li>${esc(hearNote())}</li>`:""}
 <li>Each part is locked when you submit it. After each part you can go on to the next, or finish and see your result.</li><li>Your answers stay on this device until you send your marks.</li></ul>`}
 <div class="lxfoot"><button type="button" class="btn" id="inGo">${old?(old.fin?"See my result":"Carry on with my exam"):"Start the exam"}</button><span class="lxwarn" id="inErr" role="alert"></span></div></div>`}`,true);
}
root.addEventListener("click",e=>{if(e.target.id!=="inGo")return;
 if(!who){$("#inErr").textContent="Log in first.";return}
 const old=attemptFor(cfg);if(old){at=old;go();return}
 const c=cfg,tk=k=>{const v=segVal("tk"+k.toUpperCase());return v==null?c[k]:+v};
 const take={a:tk("a"),b:tk("b"),c:tk("c")};
 if(!take.a&&!take.b&&!take.c){$("#inErr").textContent="Choose at least one part.";return}
 startAttempt(c,take);
});

function startAttempt(c,take){
 const e=Object.assign({},c,take),hk="h:"+keyOf(c,who.roll),hist=S[hk]||{n:0,A:[],B:[],C:[]},set=makeSet(e,who.roll||who.email,hist);
 S[hk]=noteUsed(hist,set);
 at={uid:c.id+"-"+Date.now().toString(36),cfg:e,base:{a:c.a,b:c.b,c:c.c},name:who.name,roll:who.roll,who:Object.assign({},who),set,part:e.a?"A":e.b?"B":"C",started:Date.now(),fin:0,
  A:set.A.map(()=>({tries:0,heard:[],ok:null,rec:false,ro:false,ex:null})),B:set.B.map(()=>null),C:set.C.map(()=>null),done:{A:!e.a,B:!e.b,C:!e.c},exam:null,sent:false};
 cfg=c;putAttempt(at);if(window.scrollTo)window.scrollTo(0,0);go();
}
function go(){if(!at)return cfg&&cfg.exam?drawIntro():drawHome();if(at.fin)return drawResult();({A:drawA,B:drawB,C:drawC,M:drawMid})[at.part]()}
function prog(){const c=at.cfg,L=[["A","A. Say it",c.a],["B","B. Stress",c.b],["C","C. Intonation",c.c],["R","Result",1]].filter(x=>x[2]);
 return`<div class="lxprog" aria-label="Parts">${L.map(([k,l])=>`<span class="${k===at.part?"on":at.done[k]||(k==="R"&&at.fin)?"done":""}">${esc(l)}</span>`).join("")}</div>`}
function head(){return`<p class="small" style="margin:6px 0 0">${esc(kindName(at.cfg))}${at.cfg.exam?" · "+esc(at.cfg.t):""} · ${esc(at.name||"")}${at.roll?" · Roll "+esc(at.roll):""}</p>`+prog()}

/* Part A */
function aState(i){const x=at.A[i];if(x.ok===true)return["ok","✓ Heard as the right word: 1 mark."];
 if(x.ro&&x.ok===null)return["wait","Recorded. Your examiner marks this one."];
 if(x.ok===false)return["no",`✗ Not heard as the right word${x.heard.length?` (heard “${esc(x.heard[x.heard.length-1])}”)`:""}. 0 marks.`];
 if(x.tries)return["",`Heard “${esc(x.heard[x.heard.length-1]||"")}”, which isn't the word. ${at.cfg.r-x.tries} ${at.cfg.r-x.tries>1?"tries":"try"} left.`];
 return["",""]}
const aDone=x=>x.ok!==null||x.ro;
function drawA(){
 const c=at.cfg,m=mode();
 shell(head()+`<div class="lxp"><h3>Part A. Read the phonetic transcription aloud</h3><p>Each line is a word written in British phonetic symbols. ${c.w?"The word is shown too. ":""}Tap <b>${m==="rec"?"Record":"Say it"}</b>, say the word once, clearly, and wait. ˈ marks the stressed syllable.</p><p class="small">${esc(hearNote())}</p></div>
 ${at.set.A.map((wi,i)=>{const w=D.WORDS[wi],x=at.A[i],[cls,txt]=aState(i),fin=aDone(x);
  return`<div class="lxq ${cls}" id="qa${i}"><div class="qn">${i+1} of ${at.set.A.length}</div><div class="tr ipa">/${esc(w[1])}/</div>${c.w?`<div class="wd">${esc(w[0])}</div>`:""}
  ${fin||m==="none"?"":`<button type="button" class="lxsay" data-a="${i}">🎙 ${m==="rec"?"Record":"Say it"}</button>`}
  <p class="lxst" id="sa${i}" role="status">${txt}</p></div>`}).join("")}
 <div class="lxfoot"><button type="button" class="btn" id="aGo">Submit Part A</button><span class="lxwarn" id="aErr" role="alert"></span></div>`);
}
root.addEventListener("click",async e=>{
 const b=e.target.closest("button.lxsay");if(!b||at==null||at.fin)return;
 if(b.classList.contains("live")){if(cur)cur.stop();return}
 if(busy)return;busy=true;const i=+b.dataset.a,x=at.A[i],w=D.WORDS[at.set.A[i]],st=$("#sa"+i);
 root.querySelectorAll("button.lxsay").forEach(o=>{if(o!==b)o.disabled=true});
 const m=mode();
 const r=await listen(at.cfg.l,on=>{b.classList.add("live");b.innerHTML="■ Stop";st.textContent=m==="rec"?"Recording… say the word now.":"Listening… say the word now."});
 busy=false;root.querySelectorAll("button.lxsay").forEach(o=>o.disabled=false);
 b.classList.remove("live");b.innerHTML="🎙 "+(m==="rec"?"Record":"Say it");
 if(r.err==="not-allowed"||r.err==="service-not-allowed"||r.err==="no-mic"){
  if(r.err==="service-not-allowed"&&IOS){SRbroken=true;st.textContent="Speech recognition is off on this iPhone. Turn on Settings > General > Keyboard > Enable Dictation, or tap Say it again to record for your examiner.";drawASoon();return}
  st.innerHTML=`<span class="lxwarn">The microphone isn't allowed.</span> Allow it for this site in your browser's settings (the lock or ⓘ next to the address), then tap again.`;return}
 if(r.err==="network"||r.err==="language-not-supported"||r.err==="start"){SRbroken=true;st.textContent="Speech recognition isn't working here just now"+(CANREC?", so the page will record your answer for your examiner. Tap again.":".");drawASoon();return}
 if(r.blob){x.rec=true;IDB.put(recKey(at,i),r.blob)}
 if(m==="rec"){if(!r.blob){st.textContent="Nothing was recorded. Tap Record and speak again.";return}x.ro=true;putAttempt(at);drawA();return}
 if(!r.alts.length){st.textContent=r.err==="aborted"?"Stopped. Tap Say it again.":"Nothing was heard. Speak a little louder and closer, then tap again. This didn't use up a try.";putAttempt(at);return}
 x.tries++;x.heard.push(r.alts[0].slice(0,40));
 if(heardOk(w[0],r.alts))x.ok=true;else if(x.tries>=at.cfg.r)x.ok=false;
 putAttempt(at);drawA();
 const q=$("#qa"+i);if(q&&q.scrollIntoView&&x.ok!==null){const nx=$("#qa"+(i+1));if(nx)nx.scrollIntoView({block:"center",behavior:"smooth"})}
});
function drawASoon(){putAttempt(at);setTimeout(drawA,1800)}
let confirmK=null;
function submitPart(k,left,errEl,next){
 if(left>0&&confirmK!==k){confirmK=k;errEl.textContent=`${left} not answered yet. Tap Submit again to submit anyway; those get 0.`;return}
 confirmK=null;at.done[k]=true;
 if(k==="A")at.A.forEach(x=>{if(x.ok===null&&!x.ro)x.ok=false});
 const nx=next();if(nx==="R"){at.part="R";at.fin=Date.now()}else{at.part="M";at.next=nx}putAttempt(at);if(window.scrollTo)window.scrollTo(0,0);go();
}
const PN={A:"Part A: reading transcription aloud",B:"Part B: word stress",C:"Part C: intonation"};
function drawMid(){
 const M=marks(),c=at.cfg,nx=at.next,lines=[];
 if(at.done.A&&c.a)lines.push(`<div><b>A. Reading transcription aloud</b><span>${M.sa}/${c.a}</span>${M.wait?`<small>${M.wait} waiting for the examiner's mark.</small>`:""}</div>`);
 if(at.done.B&&c.b)lines.push(`<div><b>B. Word stress</b><span>${M.sb}/${c.b}</span></div>`);
 const left=["A","B","C"].filter(k=>!at.done[k]&&c[k.toLowerCase()]);
 shell(head()+`<div class="lxp"><h3>Part ${{A:"A",B:"B",C:"C"}[["A","B","C"].filter(k=>at.done[k]&&c[k.toLowerCase()]).pop()]} submitted</h3><p>Your marks so far:</p><div class="lxparts">${lines.join("")}</div>
 <p style="margin-top:14px">You can go on to ${left.map(k=>esc(PN[k])).join(", then ")}, or finish now and get your result for the parts you've done.</p>
 <div class="lxfoot"><button type="button" class="btn" id="mGo">Go on to ${esc(PN[nx])} (${c[nx.toLowerCase()]} marks)</button><button type="button" class="btn alt" id="mFin">Finish and see my result</button></div></div>`);
}
root.addEventListener("click",e=>{if(!at||at.part!=="M")return;
 if(e.target.id==="mGo"){at.part=at.next;delete at.next;putAttempt(at);if(window.scrollTo)window.scrollTo(0,0);go();return}
 if(e.target.id==="mFin"){["A","B","C"].forEach(K=>{const k=K.toLowerCase();if(!at.done[K]){at.cfg[k]=0;at.set[K]=[];at[K]=[];at.done[K]=true}});
  at.part="R";delete at.next;at.fin=Date.now();putAttempt(at);if(window.scrollTo)window.scrollTo(0,0);go()}
});
const nextAfter=k=>()=>{const c=at.cfg;if(k==="A")return c.b?"B":c.c?"C":"R";if(k==="B")return c.c?"C":"R";return"R"};
root.addEventListener("click",e=>{if(e.target.id!=="aGo")return;if(busy)return;submitPart("A",at.A.filter(x=>!aDone(x)).length,$("#aErr"),nextAfter("A"))});

/* Part B */
function drawB(){
 shell(head()+`<div class="lxp"><h3>Part B. Mark the stressed syllable</h3><p>Tap the syllable that is said strongest (the primary stress) in British English.</p></div>
 ${at.set.B.map((wi,i)=>{const w=D.WORDS[wi];return`<div class="lxq"><div class="qn">${i+1} of ${at.set.B.length}</div><div class="wd">${esc(wlabel(w))}</div><div class="lxsyl" role="group" aria-label="Syllables of ${esc(w[0])}">${w[2].map((s,k)=>`<button type="button" data-b="${i}" data-k="${k}" aria-pressed="${at.B[i]===k}">${esc(s)}</button>`).join("")}</div></div>`}).join("")}
 <div class="lxfoot"><button type="button" class="btn" id="bGo">Submit Part B</button><span class="lxwarn" id="bErr" role="alert"></span></div>`);
}
/* Part C */
function drawC(){
 shell(head()+`<div class="lxp"><h3>Part C. Mark the intonation</h3><p>Read each sentence and its situation. Choose how the voice moves on the <b>underlined</b> word.</p><p class="small">↘ Falling · ↗ Rising · ↗↘ Rising-falling · ↘↗ Falling-rising</p></div>
 ${at.set.C.map((si,i)=>{const s=D.INTO[si];return`<div class="lxq"><div class="qn">${i+1} of ${at.set.C.length}</div><p class="ctx">${esc(s[2])}</p><div class="sn">${nuc(s[0])}</div><div class="lxtn" role="group" aria-label="Tone">${TK.map(k=>`<button type="button" data-c="${i}" data-k="${k}" aria-pressed="${at.C[i]===k}"><b>${TN[k].a}</b>${esc(TN[k].n)}</button>`).join("")}</div></div>`}).join("")}
 <div class="lxfoot"><button type="button" class="btn" id="cGo">Submit Part C</button><span class="lxwarn" id="cErr" role="alert"></span></div>`);
}
root.addEventListener("click",e=>{
 const b=e.target.closest("[data-b],[data-c]");
 if(b&&at&&!at.fin){if(b.dataset.b!=null)at.B[+b.dataset.b]=+b.dataset.k;else at.C[+b.dataset.c]=b.dataset.k;putAttempt(at);confirmK=null;
  b.parentElement.querySelectorAll("button").forEach(o=>o.setAttribute("aria-pressed",String(o===b)));return}
 if(e.target.id==="bGo")submitPart("B",at.B.filter(v=>v==null).length,$("#bErr"),nextAfter("B"));
 if(e.target.id==="cGo")submitPart("C",at.C.filter(v=>v==null).length,$("#cErr"),nextAfter("C"));
});

/* ---------- marks ---------- */
function marks(a){
 a=a||at;const c=a.cfg;
 const A=a.A.map((x,i)=>{const v=x.ex!=null?x.ex:x.ok===true?1:x.ok===false?0:null;return{v,wait:v==null}});
 const B=a.B.map((k,i)=>k!=null&&k===D.WORDS[a.set.B[i]][3]?1:0);
 const C=a.C.map((k,i)=>k!=null&&k===D.INTO[a.set.C[i]][1]?1:0);
 const sa=A.reduce((s,x)=>s+(x.v||0),0),sb=B.reduce((s,v)=>s+v,0),sc=C.reduce((s,v)=>s+v,0);
 const score=sa+sb+sc,of=total(c),pc=of?Math.round(score/of*100):0;
 return{A,B,C,sa,sb,sc,score,of,pc,wait:A.filter(x=>x.wait).length,band:band(pc),scaled:c.o?Math.round(score/of*c.o*2)/2:null};
}
function formLink(){
 const a=at,M=marks(),c=a.cfg,d=dayNo(),nm=tidy(a.name,50),sc=clamp(M.score,0,99),of=M.of;
 const wrongA=a.set.A.filter((_,i)=>M.A[i].v===0).map(i=>D.WORDS[i][0]),wrongB=a.set.B.filter((_,i)=>!M.B[i]).map(i=>D.WORDS[i][0]),wrongC=a.set.C.filter((_,i)=>!M.C[i]).length;
 const ex=a.exam?`examiner ${tidy(a.exam.name,30)} checked, ${a.exam.changed} changed`:"not checked by examiner";
 const det=[`ID ${c.id}`,`parts taken ${["a","b","c"].filter(k=>c[k]).map(k=>k.toUpperCase()).join("+")}`,c.a?`Pronunciation ${M.sa}/${c.a}${wrongA.length?" (missed "+wrongA.join(", ")+")":""}${M.wait?", "+M.wait+" not marked":""}`:"",c.b?`Stress ${M.sb}/${c.b}${wrongB.length?" (missed "+wrongB.join(", ")+")":""}`:"",c.c?`Intonation ${M.sc}/${c.c}${wrongC?" ("+wrongC+" wrong)":""}`:"",`${M.pc}% ${M.band}`,c.o?`lab marks ${M.scaled}/${c.o}`:"",ex,`time ${Math.max(1,Math.round(((a.fin||Date.now())-a.started)/60000))} min`,`rules ${RULES}`].filter(Boolean).join("; ");
 const test=c.exam?`Phonetics Lab Exam: ${kindName(c)} · ${tidy(c.t,50)}`:"Phonetics Lab Exam: Practice";
 const w=a.who||{},packed=[tidy(a.roll,20),String(w.email||"").trim(),tidy(w.college,80),tidy(w.branch,40),YEARS.includes(w.year)?w.year:""].join(" | ");
 const v={test,day:String(d),name:nm,roll:w.email?packed:tidy(a.roll,20),score:String(sc),of:String(of),wrong:det.slice(0,480),code:`PLX|${d}|${nm}|${sc}/${of}|W:|${G.ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|phon-lab")}`};
 const q=new URLSearchParams();for(const k in v)q.append("entry."+G.FORM.e[k],v[k]);q.append("submit","Submit");return G.FORM.url+"?"+q.toString();
}

/* ---------- result, examiner check, sending ---------- */
let exOpen=false,exDraft=null;
function drawResult(){
 view="result";const a=at,c=a.cfg,M=marks(),mustCheck=c.exam&&c.a>0&&(c.q||M.wait>0)&&!a.exam,canSend=!mustCheck&&String(a.name).trim().length>1;
 const mk=(v,wait)=>wait?`<span class="lxwt">Examiner</span>`:v?`<span class="lxok">1</span>`:`<span class="lxno">0</span>`;
 const when=new Date(a.fin||Date.now());
 shell(head()+`<div class="lxcard" id="lxSheet">
 <div class="lxtop"><div class="lxbig">${M.score}<small> / ${M.of}</small></div><div><h3>${esc(c.exam?c.t:"Practice test")}</h3><p style="margin:4px 0 0"><b>${esc(a.name||"")}</b>${a.roll?" · Roll "+esc(a.roll):""}</p>${a.who?`<p class="small" style="margin:2px 0 0">${esc(a.who.branch)}, Year ${esc(a.who.year)} · ${esc(a.who.college)} · ${esc(a.who.email)}</p>`:""}<p class="small" style="margin:2px 0 0">${kindName(c)} · Parts taken: ${["a","b","c"].filter(k=>c[k]).map(k=>k.toUpperCase()).join(", ")} · ${when.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})} · code ${esc(c.id)} · ${M.pc}% · <b>${esc(M.band)}</b>${M.scaled!=null?` · Lab marks <b>${M.scaled} / ${c.o}</b>`:""}</p></div></div>
 <div class="lxparts">${c.a?`<div><b>A. Reading transcription aloud</b><span>${M.sa}/${c.a}</span><small>${M.wait?(c.exam?`${M.wait} waiting for the examiner. `:`${M.wait} recorded but not marked: this browser can't check speech. `):""}${a.exam?`Checked by ${esc(a.exam.name)}${a.exam.changed?`, ${a.exam.changed} mark${a.exam.changed>1?"s":""} changed`:""}.`:"Marked by the browser's speech recognition."}</small></div>`:""}
 ${c.b?`<div><b>B. Word stress</b><span>${M.sb}/${c.b}</span><small>Marked exactly.</small></div>`:""}${c.c?`<div><b>C. Intonation</b><span>${M.sc}/${c.c}</span><small>Marked exactly.</small></div>`:""}</div>
 ${c.a?`<h4 class="phgrp" style="margin-top:18px">A. Reading transcription aloud</h4><table class="lxtbl"><thead><tr><th>Transcription</th><th>Word</th><th class="hide-s">Heard</th><th>Mark</th><th class="noprint"></th></tr></thead><tbody>${a.set.A.map((wi,i)=>{const w=D.WORDS[wi],x=a.A[i];return`<tr><td class="ipa">/${esc(w[1])}/</td><td>${esc(wlabel(w))}</td><td class="hide-s">${x.heard.length?x.heard.map(h=>"“"+esc(h)+"”").join(", "):x.rec?"recorded":"–"}</td><td class="m" id="am${i}">${mk(M.A[i].v,M.A[i].wait)}${x.ex!=null&&x.ex!==(x.ok===true?1:x.ok===false?0:null)?` <small class="small">examiner</small>`:""}</td><td class="noprint"><button type="button" class="lxplay" data-hear="${esc(w[0])}" aria-label="Hear ${esc(w[0])}">🔊</button></td></tr>`}).join("")}</tbody></table>`:""}
 ${c.b?`<h4 class="phgrp" style="margin-top:18px">B. Word stress</h4><table class="lxtbl"><thead><tr><th>Word</th><th>Your answer</th><th>Right answer</th><th>Mark</th></tr></thead><tbody>${a.set.B.map((wi,i)=>{const w=D.WORDS[wi],k=a.B[i],sy=w[2],show=j=>sy.map((s,n)=>n===j?"<b>"+esc(s.toUpperCase())+"</b>":esc(s)).join("·");return`<tr><td>${esc(wlabel(w))}</td><td>${k==null?"–":show(k)}</td><td>${show(w[3])} <span class="ipa small">/${esc(w[1])}/</span></td><td class="m">${mk(M.B[i])}</td></tr>`}).join("")}</tbody></table>`:""}
 ${c.c?`<h4 class="phgrp" style="margin-top:18px">C. Intonation</h4><table class="lxtbl"><thead><tr><th>Sentence</th><th>Yours</th><th>Right</th><th>Mark</th></tr></thead><tbody>${a.set.C.map((si,i)=>{const s=D.INTO[si],k=a.C[i];return`<tr><td>${nuc(s[0])}<br><small class="small">${esc(s[2])}${M.C[i]?"":" "+esc(TN[s[1]].why)}</small></td><td>${k?TN[k].a+" "+esc(TN[k].n):"–"}</td><td>${TN[s[1]].a} ${esc(TN[s[1]].n)}</td><td class="m">${mk(M.C[i])}</td></tr>`}).join("")}</tbody></table>`:""}
 <div class="lxsig"><p class="small">Marking: ${esc("1 mark per item. Part A judged by browser speech recognition, checked by the examiner; Parts B and C against the answer key.")}</p><div><span>Student's signature</span><span>Examiner's signature${a.exam?": "+esc(a.exam.name):""}</span><span>Date</span></div></div>
 ${c.exam&&c.a?`<div class="noprint">${drawExam()}</div>`:""}
 <div class="lxfoot noprint">${c.exam?`<button type="button" class="btn alt" id="lxOut">Log out for the next student</button>`:""}${canSend?`<a class="btn" id="lxSend" href="${esc(formLink())}" target="_blank" rel="noopener">Send my marks to the teacher</a>`:""}<button type="button" class="btn alt" id="lxPrint">Print the result sheet</button>${c.exam?"":`<button type="button" class="btn alt" id="lxNew">Start a new practice test</button>`}</div>
 <p class="small noprint" id="lxSent" role="status">${mustCheck?"Your examiner checks your pronunciation marks first. Then you can send your marks.":M.wait?`${M.wait} spoken answer${M.wait>1?"s are":" is"} waiting for the examiner's mark. Then you can send your marks.`:a.sent?"✓ Sent to your teacher's results sheet.":""}</p>
 </div>`);
}
function drawExam(){
 const a=at;if(!exOpen)return`<details class="lxp" style="margin-top:18px"${a.exam?"":" open"}><summary><b>Examiner check</b>${a.exam?` · done by ${esc(a.exam.name)}`:""}</summary>
  <p class="small">For the examiner only. Type your name and the exam PIN to listen to the spoken answers and change Part A marks.</p>
  <div class="lxset"><div><b>Examiner's name</b><input class="wide" id="xName" maxlength="40" value="${esc(a.exam?a.exam.name:"")}"></div><div><b>PIN</b><input id="xPin" class="pin" type="text" inputmode="numeric" maxlength="8" autocomplete="off"></div></div>
  <div class="lxfoot"><button type="button" class="btn" id="xOpen">Open the examiner check</button><span class="lxwarn" id="xErr" role="alert"></span></div></details>`;
 const d=exDraft;
 return`<div class="lxp" style="margin-top:18px"><h3>Examiner check</h3><p class="small">Play each answer where it was recorded, and set the mark. The browser's mark is shown first.</p>
 <table class="lxtbl"><thead><tr><th>Word</th><th>Browser heard</th><th>Play</th><th>Mark</th></tr></thead><tbody>${a.set.A.map((wi,i)=>{const w=D.WORDS[wi],x=a.A[i];return`<tr><td><b>${esc(wlabel(w))}</b><br><span class="ipa small">/${esc(w[1])}/</span></td><td>${x.heard.length?x.heard.map(h=>"“"+esc(h)+"”").join(", "):"–"}<br><small class="small">${x.ok===true?"browser: 1":x.ok===false?"browser: 0":"not marked"}</small></td><td>${x.rec?`<button type="button" class="lxplay" data-play="${i}">▶</button>`:`<small class="small">not recorded</small>`}</td><td><span class="lxex" role="group" aria-label="Mark for ${esc(w[0])}"><button type="button" data-x="${i}" data-v="1" aria-pressed="${d[i]===1}">1</button><button type="button" data-x="${i}" data-v="0" aria-pressed="${d[i]===0}">0</button></span></td></tr>`}).join("")}</tbody></table>
 <div class="lxfoot"><button type="button" class="btn" id="xSave">Save the examiner check</button>${a.cfg.exam?`<button type="button" class="btn alt" id="xRetake">Let this student start again</button>`:""}<span class="lxwarn" id="xErr" role="alert"></span></div><audio id="xAud" controls hidden></audio></div>`;
}
let retakeArm=false;
root.addEventListener("click",async e=>{
 const id=e.target.id;
 if(id==="xOpen"){const nm=tidy($("#xName").value,40),pin=$("#xPin").value.trim();
  if(nm.length<2){$("#xErr").textContent="Write your name.";return}
  if(!at.cfg.h||pinHash(pin,at.cfg.id)!==at.cfg.h){$("#xErr").textContent="That PIN isn't right for this exam.";return}
  exOpen=true;exDraft=at.A.map(x=>x.ex!=null?x.ex:x.ok===true?1:x.ok===false?0:null);at._xn=nm;drawResult();const p=$("#xSave");if(p&&p.scrollIntoView)p.scrollIntoView({block:"center"});return}
 const xb=e.target.closest("[data-x]");if(xb){exDraft[+xb.dataset.x]=+xb.dataset.v;xb.parentElement.querySelectorAll("button").forEach(o=>o.setAttribute("aria-pressed",String(o===xb)));return}
 const pb=e.target.closest("[data-play]");if(pb){const blob=await IDB.get(recKey(at,+pb.dataset.play)),au=$("#xAud");if(!blob){pb.textContent="–";pb.title="This recording isn't on this device";return}if(au.src)URL.revokeObjectURL(au.src);au.src=URL.createObjectURL(blob);au.hidden=false;try{await au.play()}catch(x){}return}
 if(id==="xSave"){if(exDraft.some(v=>v==null)){$("#xErr").textContent="Give every word a mark.";return}
  let ch=0;at.A.forEach((x,i)=>{const was=x.ok===true?1:x.ok===false?0:null;if(was!==exDraft[i])ch++;x.ex=exDraft[i]});
  at.exam={name:at._xn||"Examiner",at:Date.now(),changed:ch};delete at._xn;at.sent=false;exOpen=false;putAttempt(at);drawResult();return}
 if(id==="xRetake"){if(!retakeArm){retakeArm=true;e.target.textContent="Tap again: this student's answers will be cleared";return}
  retakeArm=false;at.A.forEach((_,i)=>IDB.del(recKey(at,i)));delete S[keyOf(at.cfg,at.roll)];save();exOpen=false;at=null;drawIntro();return}
 if(id==="lxPrint"){try{window.print()}catch(x){}return}
 if(id==="lxNew"){at=null;drawHome();return}
 if(id==="lxOut"){who=null;at=null;exOpen=false;try{localStorage.removeItem(LKEY);localStorage.removeItem(PKEY)}catch(x){}drawIntro();return}
 if(id==="lxSend"){at.sent=true;putAttempt(at);setTimeout(()=>{const s=$("#lxSent");if(s)s.textContent="✓ Sent to your teacher's results sheet."},300)}
 const hb=e.target.closest("[data-hear]");if(hb&&window.speechSynthesis){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(hb.dataset.hear);u.lang="en-GB";u.rate=.9;speechSynthesis.speak(u)}catch(x){}}
});

/* ---------- start ---------- */
function start(){
 if(cfg&&cfg.bad){shell(`<div class="lxp"><h3>This exam link doesn't work</h3><p>Part of the link may be missing. Ask your examiner to send it again, or <a href="lab.html">open the practice test</a>.</p></div>`);return}
 if(cfg&&cfg.exam){const old=attemptFor(cfg);if(old&&old.fin){at=old;return go()}return drawIntro()}
 drawHome();
}
start();
window.WWLab={noteUsed,get who(){return who},makeSet,heardOk,marks,readCfg,b64e,b64d,pinHash,formLink:()=>formLink(),get at(){return at},mode,dayNo};
}
