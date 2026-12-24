/* Wisdom & Words: Listening Skills Test. Students listen to a recorded story, news report or professional
   speech at Basic, Moderate or Advanced level, in three stages:
   1. Pre-listening: the situation, a prediction (not marked) and the key words (marked).
   2. While-listening: the recording plays a set number of times; questions in the order of the audio
      (choose the answer, true or false, fill in the missing word).
   3. Post-listening: main idea, inference, the speaker's purpose and attitude (marked), the prediction
      checked, and a short written response (not marked, it goes on the result sheet).
   The test is out of 5 or 10 marks, 1 mark per question, always the same split:
   10 marks = 2 pre + 5 while + 3 post; 5 marks = 1 pre + 3 while + 1 post. Everything marked is marked
   exactly against the answer key, on the student's own device. Teachers make an exam link (internal or
   external) the same way as the Phonetics Lab Exam, and marks go to the teacher's results sheet
   (Google Form, test "Listening Test: ...", code LST). Recordings are MP3 files in ltaudio/. */
{
const G=window.GDAPI,D=window.WWListenData;if(!G||!D)throw new Error("gdapi.js and ltestdata.js must load first");
const {esc,clamp}=G,$=s=>document.querySelector(s),root=$("#lst");
const KEY="wwlst-v1",START=new Date(2026,11,24),RULES="v3",AUDV="3";
const BANDS=[[90,"Excellent"],[75,"Very good"],[60,"Good"],[40,"Satisfactory"],[0,"Needs more practice"]];
const band=p=>BANDS.find(b=>p>=b[0])[1];
const SPLIT={10:{pre:2,wh:5,post:3},5:{pre:1,wh:3,post:1}};
const STN={pre:"Pre-listening",wh:"While-listening",post:"Post-listening"};
const LV=["basic","moderate","advanced"],KD=["story","news","speech","curious"];
const byId=id=>D.P.find(p=>p.id===id);
const pidOf=(lv,kd)=>lv[0]+"-"+kd;
/* voices: four recorded voices (the same on every phone), the device's own Indian English voices, and the
   teacher's own (cloned) voice, which appears once its recordings are in ltaudio/teacher/. */
const VO=D.VOICES,TV=D.TEACHER||{n:"Your teacher",files:[]};
const hasT=p=>!!(p&&TV.files&&TV.files.includes(p.id));
const isIn=k=>k==="in"||String(k||"").startsWith("in:");
const mapOld=(p,k)=>{const g=p.voice[1]==="m"?"m":"f";if(k==="gb")return g==="f"?"bf_emma":"bm_george";if(k==="us")return g==="f"?"af_heart":"am_michael";if(k==="cl")return"tr";return k};
const defVoice=p=>mapOld(p,p.voice[0]==="b"?"gb":"us");
const okV=(p,k)=>{k=mapOld(p,k);return isIn(k)||VO.some(v=>v.k===k)||(k==="tr"&&hasT(p))};
const normV=(p,k)=>{k=mapOld(p,k);return okV(p,k)?k:defVoice(p)};
const vName=k=>isIn(k)?"Indian English"+(k.length>3?" ("+k.slice(3)+")":" (this phone's voice)"):k==="tr"?TV.n+" (teacher's own voice)":k==="st"?"each student chooses":(v=>v?`${v.n} (${v.a}, ${v.g})`:String(k))(VO.find(v=>v.k===k));
const audFile=(p,k)=>k==="tr"?"teacher/"+p.id:p.id+"-"+k;
function inVoices(){let v=[];try{v=speechSynthesis.getVoices()||[]}catch(e){}const seen={};return v.filter(x=>/^en[-_]IN/i.test(x.lang)&&!seen[x.name]&&(seen[x.name]=1))}
function voiceSelect(id,p,sel,student){
 sel=student&&sel==="st"?"st":normV(p,sel);const o=(k,l,dis)=>`<option value="${esc(k)}"${k===sel?" selected":""}${dis?" disabled":""}>${esc(l)}</option>`;
 const iv=inVoices();
 return`<span class="lxvrow"><select id="${id}" class="lxvs" aria-label="Voice">
 <optgroup label="Recorded voices (the same on every phone)">${VO.map(v=>o(v.k,`${v.n} (${v.a}, ${v.g})`)).join("")}</optgroup>
 <optgroup label="Indian English (read by the phone itself)">${o("in","Best Indian English voice on the phone")}${iv.map(v=>o("in:"+v.name,v.name)).join("")}</optgroup>
 <optgroup label="Teacher's own voice">${o("tr",TV.n+(hasT(p)?"":" (not recorded yet)"),!hasT(p))}</optgroup>
 ${student?`<optgroup label="Exam">${o("st","Each student chooses")}</optgroup>`:""}</select><button type="button" class="lxhear" data-hear="${id}">▶ Hear it</button></span>`}

/* ---------- small helpers (same as the Phonetics Lab Exam) ---------- */
function hash(s){let h=2166136261>>>0;for(const ch of String(s)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h}
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function shuffle(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const newId=()=>{const c="ABCDEFGHJKMNPQRSTUVWXYZ23456789";let s="";const u=new Uint32Array(6);(window.crypto||{getRandomValues:x=>x.map(()=>Math.random()*4e9)}).getRandomValues(u);u.forEach(v=>s+=c[v%c.length]);return s};
const pinHash=(pin,id)=>G.ck(String(pin).trim()+"|"+id,"|lst-pin");
const b64e=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const b64d=s=>{try{s=String(s).replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return JSON.parse(decodeURIComponent(escape(atob(s))))}catch(e){return null}};
const tidy=(s,n)=>String(s||"").replace(/[|;\n\r\t]+/g," ").replace(/\s+/g," ").trim().slice(0,n);
const mid=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());
const dayNo=()=>Math.max(1,Math.round((mid(new Date())-START)/864e5)+1);
const wc=t=>String(t||"").trim().split(/\s+/).filter(w=>/[a-z0-9]/i.test(w)).length;
const mmss=t=>{t=Math.max(0,Math.round(t||0));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};

/* ---------- marking a written gap: exact against the key, small slips forgiven ---------- */
const norm=s=>String(s||"").toLowerCase().replace(/[’']/g,"").replace(/[-–]/g," ").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim().replace(/^(the|a|an) /,"");
function lev(a,b){if(Math.abs(a.length-b.length)>1)return 2;const m=a.length,n=b.length;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function gapOk(ans,keys){const a=norm(ans);if(!a)return false;return keys.some(k=>{const kk=norm(k);return a===kk||a.replace(/ /g,"")===kk.replace(/ /g,"")||(kk.length>=5&&!/\d/.test(kk)&&lev(a,kk)<=1)})}

/* ---------- the test's settings: from an exam link, or the student's own practice choice ---------- */
function readCfg(){
 const q=new URLSearchParams(location.search).get("e");if(!q)return null;
 const c=b64d(q);if(!c||c.v!==1||!/^[A-Z0-9]{6}$/.test(c.id||"")||!byId(c.p))return{bad:true};
 const p=byId(c.p);
 return{exam:true,id:c.id,t:tidy(c.t,60)||"Listening test",k:c.k==="E"?"E":"I",p:c.p,m:c.m===5?5:10,pl:clamp(+c.pl||D.LEVELS[p.lv].plays,1,3),s:c.s?1:0,au:c.au==="x"?"x":"s",o:clamp(+c.o||0,0,100),h:String(c.h||""),ans:c.ans===0?0:1,v:c.vc==="st"?"st":normV(p,c.vc)};
}
function readRoom(){const q=new URLSearchParams(location.search).get("room");if(!q)return null;const c=b64d(q);if(!c||!byId(c.p))return{bad:true};const p=byId(c.p);return{p:c.p,pl:clamp(+c.pl||2,1,3),t:tidy(c.t,60),v:normV(p,c.vc)}}
const kindName=c=>c.exam?(c.k==="E"?"External":"Internal"):"Practice";
const pName=p=>`${D.LEVELS[p.lv].n} · ${D.KINDS[p.kind]}`;

/* ---------- choosing the questions ---------- */
/* h: what this student had before on this passage ({n, pre:[], wh:[], post:[]}). A repeat gets questions the
   student hasn't had yet first, and the answer options in a new order. While-listening questions always stay
   in the order they come in the recording. */
function makeSet(c,who,h){
 h=h||{n:0,pre:[],wh:[],post:[]};const p=byId(c.p),N=SPLIT[c.m];
 const r=rng(hash(c.id+"|"+c.p+"|"+(c.s?"same":String(who||"").toLowerCase())+"|"+(h.n||0)));
 const pick=(k,n)=>{const all=p[k].map((_,i)=>i),u=h[k]||[];return shuffle(all.filter(i=>!u.includes(i)),r).concat(shuffle(all.filter(i=>u.includes(i)),r)).slice(0,n)};
 const pre=pick("pre",N.pre),wh=pick("wh",N.wh).sort((a,b)=>a-b),post=pick("post",N.post);
 const ord=(k,list)=>list.map(i=>{const q=p[k][i];return q.t==="mcq"?shuffle(q.o.map((_,j)=>j),r):null});
 const predOrd=shuffle(p.pred.o.map((_,j)=>j),r);
 return{pre,wh,post,o:{pre:ord("pre",pre),wh:ord("wh",wh),post:ord("post",post)},pred:predOrd};
}
function noteUsed(h,set,p){
 ["pre","wh","post"].forEach(k=>{let u=(h[k]||[]).concat(set[k]);if(new Set(u).size>=p[k].length)u=set[k].slice();h[k]=[...new Set(u)]});h.n=(h.n||0)+1;return h;
}

/* ---------- saved attempts (on this device) ---------- */
let S={};try{S=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){S={}}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
let cfg=readCfg(),room=readRoom(),at=null,view="home",who=null,editing=false,confirmK=null;
const keyOf=(c,roll)=>(c&&c.exam?"x:"+c.id:"p:"+(c?c.p:""))+":"+String(roll||"").trim().toLowerCase();
function attemptFor(c){return who?S[keyOf(c,who.roll)]:null}
function putAttempt(a){S[keyOf(a.cfg,a.roll)]=a;S["last:"+String(a.roll).toLowerCase()]=keyOf(a.cfg,a.roll);save()}
const lastPractice=()=>{if(!who)return null;const k=S["last:"+String(who.roll).trim().toLowerCase()];const a=k&&S[k];return a&&!a.cfg.exam?a:null};

/* ---------- styles ---------- */
const css=document.createElement("style");css.textContent=`
.lxp{margin-top:18px;background:var(--paper);border:1px solid var(--line);border-top:4px solid var(--gold);border-radius:12px;padding:16px clamp(14px,2.4vw,24px)}
.lxp h3{font-size:21px;color:var(--accent);margin:0 0 6px}
.lxp h4{font-size:17px;color:var(--accent);margin:16px 0 4px}
.lxseg{display:inline-flex;flex-wrap:wrap;border:1.5px solid var(--accent);border-radius:22px;overflow:hidden}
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
.lxq .qt{font-size:19px;margin:4px 0 8px;color:var(--ink)}
.lxq.nm{border-style:dashed}
.lxopt{display:grid;gap:8px}
.lxopt button{min-height:50px;padding:8px 14px;border-radius:8px;border:1.5px solid var(--line);background:var(--tint);color:var(--ink);font-size:17px;text-align:left;line-height:1.35}
.lxopt.tf{grid-template-columns:1fr 1fr}
.lxopt button[aria-pressed=true]{border-color:var(--accent);background:var(--accent);color:var(--onaccent)}
.lxgap{min-height:50px;font-size:18px;padding:8px 12px;border:1.5px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink);width:min(100%,320px)}
.lxta{width:100%;min-height:120px;font-size:17px;padding:10px;border:1.5px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink);font-family:inherit}
.lxfoot{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:18px}
.lxwarn{color:#c0392b;font-weight:700}
.lxctx{font-size:18px;background:var(--tint);border-left:5px solid var(--gold);border-radius:8px;padding:10px 14px;margin:10px 0 0}
.lxplayer{position:sticky;top:0;z-index:5;background:var(--paper);border:1.5px solid var(--accent);border-radius:14px;padding:12px 14px;margin-top:14px;box-shadow:0 4px 14px rgb(0 0 0/.08)}
.lxplayer .row{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}
.lxplay{display:inline-flex;align-items:center;gap:10px;min-height:56px;padding:10px 24px;border-radius:99px;border:0;background:var(--accent);color:var(--onaccent);font-size:19px;font-weight:700}
.lxplay[disabled]{opacity:.45}
.lxbar{flex:1 1 160px;height:12px;background:var(--tint);border-radius:99px;overflow:hidden;min-width:120px}
.lxbar i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s linear}
.lxtime{font-variant-numeric:tabular-nums;font-weight:700;color:var(--soft)}
.lxplays{font-weight:700}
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
.lxok{color:var(--good)}.lxno{color:#c0392b}
.lxrub{width:100%;border-collapse:collapse;margin-top:8px;font-size:15px}
.lxrub th,.lxrub td{border:1px solid var(--line);padding:8px;text-align:left;vertical-align:top}
.lxrub th{background:var(--tint)}
.lxlink{width:100%;font-size:14px;padding:8px;border:1.5px solid var(--line);border-radius:8px;background:var(--tint);color:var(--ink);word-break:break-all;min-height:46px}
.lxtr p{margin:0 0 10px;font-size:17px;line-height:1.6}
.lxsig{display:none}
.lxvrow{display:inline-flex;flex-wrap:wrap;gap:8px;align-items:center}
.lxvs{min-height:46px;font-size:16px;padding:6px 10px;border:1.5px solid var(--accent);border-radius:8px;background:var(--paper);color:var(--ink);max-width:100%}
.lxhear{min-height:46px;padding:6px 14px;border-radius:8px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-weight:700;font-size:15px}
.lxwho{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;background:var(--tint);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-top:12px;font-size:15px}
.lxwhob{display:flex;gap:8px}
.lxwho .mini{min-height:40px;padding:4px 12px;border-radius:8px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-weight:700;font-size:14px}
.lxlog select,.lxlog input{min-height:48px;font-size:17px}
.lxlog input[hidden]{display:none}
#lst input.pin{-webkit-text-security:disc;letter-spacing:.2em}
@media(max-width:600px){.lxtbl .hide-s{display:none}.lxset>div{grid-template-columns:minmax(0,1fr)}.lxopt.tf{grid-template-columns:1fr}}
@media print{body *{visibility:hidden}#lxSheet,#lxSheet *{visibility:visible}#lxSheet{position:absolute;left:0;top:0;width:100%;border:0;box-shadow:none}
 #lxSheet .noprint{display:none!important}.lxsig{display:block;margin-top:40px}.lxsig div{display:flex;justify-content:space-between;gap:30px;margin-top:40px}.lxsig span{flex:1;border-top:1px solid #000;padding-top:4px;font-size:14px}}
`;document.head.appendChild(css);

function shell(inner,bar){root.innerHTML=`${bar?whoBar():""}<a class="back" href="index.html">&larr; All sections</a><h2 id="lstH">Listening Skills Test</h2>${inner}`}
const segs=(id,val,opts)=>`<span class="lxseg" role="group" id="${id}">${opts.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${String(v)===String(val)}">${esc(l)}</button>`).join("")}</span>`;
const segVal=id=>{const b=root.querySelector(`#${id} button[aria-pressed=true]`);return b?b.dataset.v:null};

/* ---------- student login: the same details as the Phonetics Lab Exam ---------- */
const LKEY="wwlst-login",PKEY="ww-student",YEARS=["I","II","III","IV"],BRANCHES=["CSE","CSE (AI & ML)","CSE (Data Science)","CSE (Cyber Security)","AI & DS","IT","ECE","EEE","Mechanical","Civil","Chemical"];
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
 if(id==="lgOut"){who=null;editing=false;at=null;stopAudio();try{localStorage.removeItem(LKEY);localStorage.removeItem(PKEY)}catch(x){}redraw();return}
});

/* ---------- how the marks work ---------- */
function rubric(m,pl,lv){
 const N=SPLIT[m],L=lv?D.LEVELS[lv]:null;
 const rows=[["1. Pre-listening",N.pre,`Before the recording: read the situation and make a prediction (not marked), then choose the meaning of ${N.pre>1?N.pre+" key words":"a key word"} you will hear. 1 mark for each right meaning.`],
  ["2. While-listening",N.wh,`Listen to the recording${pl?` (it plays ${pl} time${pl>1?"s":""})`:""} and answer as you listen: choose the answer, say true or false, or write the missing word. 1 mark for each right answer. A written answer is right when it is the word you hear; a one-letter spelling slip in a longer word is accepted, and numbers can be written in words or figures.`],
  ["3. Post-listening",N.post,`After the recording: questions on the main idea, what the speaker suggests but doesn't say, the purpose and the attitude. 1 mark for each right answer. Then you check your prediction and write a short response: these are not marked, and your teacher can read your response on the result sheet.`]];
 return`<table class="lxrub"><thead><tr><th>Stage</th><th>Marks</th><th>How it is marked</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td>${r[1]}</td><td>${esc(r[2])}</td></tr>`).join("")}<tr><td><b>Total</b></td><td><b>${m}</b></td><td>Every mark is checked against the answer key on your own device, so the same answers always get the same marks. Grade from the percentage: Excellent 90 to 100, Very good 75 to 89, Good 60 to 74, Satisfactory 40 to 59, Needs more practice below 40.${L?` ${esc(L.n)} level: ${esc(L.words)}, ${esc(L.pace)}.`:""}</td></tr></tbody></table>`;
}

/* ---------- home: practice choice + examiner set-up ---------- */
function passageInfo(lv,kd){const p=byId(pidOf(lv,kd));return p?`<b>${esc(p.title)}</b> · ${esc(D.LEVELS[lv].words)}, ${esc(D.LEVELS[lv].pace)}, plays ${D.LEVELS[lv].plays} times`:""}
function drawHome(){
 view="home";const lp=lastPractice(),pc=lp?lp.cfg:{m:10,p:"b-story"},pp=byId(pc.p)||byId("b-story");
 const lvO=LV.map(l=>[l,D.LEVELS[l].n]),kdO=KD.map(k=>[k,D.KINDS[k]]),mO=[[5,"5 marks"],[10,"10 marks"]];
 shell(`<p class="sub">Listen to a story, a news report, a professional speech or a curious-world talk, in an Indian, British or American English voice, and answer questions before, while and after you listen. Three levels: Basic, Moderate and Advanced. The test is out of 5 or 10 marks, 1 mark for each right answer. Teachers can set it up as an internal or external lab exam and send students the link.</p>
 ${!who||editing?loginBox():""}
 <div class="lxp"><h3>Practise the listening test</h3><p class="small">Use earphones or a quiet room. Choose the level, the kind of recording and the marks.</p>
 <div class="lxset">
  <div><b>Level</b>${segs("prL",pp.lv,lvO)}</div>
  <div><b>Kind of recording</b>${segs("prK",pp.kind,kdO)}</div>
  <div><b>Marks</b>${segs("prM",pc.m,mO)}<small id="prInfo">${passageInfo(pp.lv,pp.kind)}</small></div>
  <div><b>Voice</b><span id="prVw">${voiceSelect("prV",pp,lastAcc()||defVoice(pp))}</span><small>The recorded voices sound the same on every phone. Indian English voices are the phone's own, so they differ from phone to phone.</small></div>
 </div>
 <div class="lxfoot"><button type="button" class="btn" id="prGo">Start the test</button>${lp?`<button type="button" class="btn alt" id="prLast">${lp.fin?"See my last result":"Carry on with my test"}</button>`:""}<span class="lxwarn" id="prErr" role="alert"></span></div></div>
 <details class="lxp" id="exSet"><summary><b>For examiners: set up a lab exam</b></summary>
 <p class="small" style="margin-top:8px">Choose the recording and the marks, then share the exam link with your students (WhatsApp, the class group, or on the board). Students can play the recording on their own phones with earphones, or you can play it once for the whole room from your own device.</p>
 <div class="lxset">
  <div><b>Exam title</b><input class="wide" id="exT" maxlength="60" placeholder="For example: Communication Skills Lab, Internal 1"></div>
  <div><b>Exam</b>${segs("exK","I",[["I","Internal"],["E","External"]])}</div>
  <div><b>Level</b>${segs("exL","basic",lvO)}</div>
  <div><b>Kind of recording</b>${segs("exKd","story",kdO)}<small id="exInfo">${passageInfo("basic","story")}</small></div>
  <div><b>Marks</b>${segs("exM",10,mO)}<small>10 marks: 2 pre-listening, 5 while-listening, 3 post-listening. 5 marks: 1, 3 and 1.</small></div>
  <div><b>Voice</b><span id="exVw">${voiceSelect("exV",byId("b-story"),"bf_emma",true)}</span><small>Indian English is read by each phone's own voice; for the room, by the lab computer's voice. "Each student chooses" works when students play it on their phones.</small></div>
  <div><b>Who plays the recording</b>${segs("exAu","s",[["s","Each student, on their phone"],["x","I play it for the room"]])}<small>For the room, you get a "Play for the room" link to open on the lab computer with speakers.</small></div>
  <div><b>Times the recording plays</b>${segs("exPl",3,[[1,"1"],[2,"2"],[3,"3"]])}<small>Suggested: Basic 3, Moderate 2, Advanced 2.</small></div>
  <div><b>Questions</b>${segs("exS",0,[[0,"Different for each student"],[1,"Same for everyone"]])}<small>Different sets make copying harder. Every set has the same number of questions and marks.</small></div>
  <div><b>Show answers and the transcript on the result</b>${segs("exAns",1,[[1,"Yes"],[0,"No, marks only"]])}<small>No keeps the answers hidden while others are still taking the test.</small></div>
  <div><b>Lab marks out of (optional)</b><input id="exO" type="number" min="0" max="100" inputmode="numeric" placeholder="For example 20"><small>The result sheet then also shows the mark scaled to this total.</small></div>
  <div><b>Examiner PIN</b><input id="exP" class="pin" type="text" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="4 to 8 digits"><small>You type it on a student's phone to let that student start again. Keep it to yourself.</small></div>
 </div>
 <div class="lxfoot"><button type="button" class="btn" id="exGo">Make the exam link</button><span class="lxwarn" id="exErr" role="alert"></span></div>
 <div id="exOut"></div>
 <details style="margin-top:14px"><summary><b>Your own voice in the list</b></summary>
 <p class="small">Students' phones can't make a cloned voice while they listen: the voice model is large and needs a computer. So your cloned voice works as recordings made once, on your computer:</p>
 <ol class="small"><li>Download the passages below as a text file.</li><li>Open <a href="listen/" target="_blank" rel="noopener">Listen: Books Read Aloud</a> on your computer, make your cloned voice in My voice studio, add the text file as your own book, and make the audiobook pack.</li><li>Send the pack (the zip file it saves, with one recording for each page) to Claude. Your voice then becomes a choice in the list for every student.</li></ol>
 <div class="lxfoot"><button type="button" class="btn alt" id="exTxt">Download the passages for the voice studio</button></div>
 <p class="small">${(TV.files||[]).length?`Your voice is ready for ${TV.files.length} of ${D.P.length} passages.`:"Your voice hasn't been recorded yet, so it shows as \"not recorded yet\" in the list."}</p></details></details>
 <div class="lxp"><h3>How the marks work</h3><p class="small">For the marks you choose above.</p><div id="rubBox">${rubric(pc.m,D.LEVELS[pp.lv].plays,pp.lv)}</div></div>`,true);
}
function liveHome(){
 const l=segVal("prL"),k=segVal("prK"),m=+segVal("prM"),pv=selVal("prV"),P=byId(pidOf(l,k)),w=$("#prVw");if(w&&P)w.innerHTML=voiceSelect("prV",P,pv);
 const ew=$("#exVw"),ev=selVal("exV"),EP=byId(pidOf(segVal("exL")||"basic",segVal("exKd")||"story"));if(ew&&EP)ew.innerHTML=voiceSelect("exV",EP,ev,true);const i=$("#prInfo");if(i)i.innerHTML=passageInfo(l,k);
 const b=$("#rubBox");if(b)b.innerHTML=rubric(m,D.LEVELS[l].plays,l);
 const el=segVal("exL"),ek=segVal("exKd"),x=$("#exInfo");if(x&&el)x.innerHTML=passageInfo(el,ek);
}
function examLink(o){return location.origin+location.pathname+"?e="+b64e(o)}
root.addEventListener("click",e=>{
 const sb=e.target.closest(".lxseg button");if(sb){sb.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===sb)));
  if(sb.parentElement.id==="exL"){const pl={basic:3,moderate:2,advanced:2}[sb.dataset.v];root.querySelectorAll("#exPl button").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.v===pl)))}
  if(view==="home")liveHome();return}
 const id=e.target.id;
 if(id==="prGo"){if(!who){$("#prErr").textContent="Log in first.";const f=$("#lgName");if(f)f.focus();return}
  const p=pidOf(segVal("prL"),segVal("prK")),c={exam:false,id:"P"+p.toUpperCase().replace("-",""),t:"Practice",k:"P",p,m:+segVal("prM"),pl:D.LEVELS[byId(p).lv].plays,s:0,au:"s",o:0,h:"",ans:1,v:selVal("prV")};
  setLastAcc(c.v);const old=attemptFor(c);if(old&&!old.fin&&old.cfg.m===c.m){at=old;cfg=c;return go()}
  startAttempt(c);return}
 if(id==="prLast"){at=lastPractice();if(at){cfg=at.cfg;go()}return}
 if(id==="exGo"){
  const pin=$("#exP").value.trim(),o=clamp(Math.round(+$("#exO").value||0),0,100),er=$("#exErr");er.textContent="";
  if(!/^\d{4,8}$/.test(pin)){er.textContent="Choose a PIN of 4 to 8 digits.";$("#exP").focus();return}
  const exid=newId(),t=tidy($("#exT").value,60)||"Listening test",p=pidOf(segVal("exL"),segVal("exKd"));
  const o2={v:1,id:exid,t,k:segVal("exK"),p,m:+segVal("exM"),pl:+segVal("exPl"),s:+segVal("exS"),au:segVal("exAu"),o,h:pinHash(pin,exid),ans:+segVal("exAns"),vc:selVal("exV")};
  if(o2.au==="x"&&o2.vc==="st")o2.vc=defVoice(byId(p));
  const url=examLink(o2),P=byId(p),msg=`${t} (${o2.k==="E"?"External":"Internal"} listening exam): open this link on your phone, fill in your details and start when the examiner says.${o2.au==="s"?" Bring earphones.":""}\n${url}`;
  const roomUrl=location.origin+location.pathname+"?room="+b64e({p,pl:o2.pl,t,vc:o2.vc});
  $("#exOut").innerHTML=`<div class="lxp"><h3>Exam link ready</h3><p>Exam code <b>${exid}</b> · ${o2.m} marks · ${o2.k==="E"?"External":"Internal"} · ${esc(pName(P))}: "${esc(P.title)}" · ${o2.vc==="st"?"students choose the voice":esc(vName(o2.vc))}</p><textarea class="lxlink" id="exUrl" readonly rows="3">${esc(url)}</textarea>
  <div class="lxfoot"><button type="button" class="btn" id="exCopy">Copy the link</button><a class="btn alt" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Share on WhatsApp</a><a class="btn alt" href="${esc(url)}" target="_blank" rel="noopener">Open it</a></div><p class="small" id="exCopied" role="status"></p>
  ${o2.au==="x"?`<h4>Play for the room</h4><p class="small">Open this on the lab computer with speakers. Students first do the pre-listening stage on their phones; when they reach while-listening, play the recording ${o2.pl} time${o2.pl>1?"s":""}.</p><div class="lxfoot"><a class="btn" href="${esc(roomUrl)}" target="_blank" rel="noopener">Open "Play for the room"</a></div>`:""}
  <p class="small">Remember your PIN: it isn't shown again, and it only works with this link. Results arrive in your Results dashboard as "Listening Test: ${esc(o2.k==="E"?"External":"Internal")} · ${esc(t)}".</p></div>`;
  return}
 if(id==="exTxt"){const txt=D.P.map((p,i)=>`Passage ${i+1}: ${p.title}\n\n`+p.text.join("\n\n")).join("\n\n[[page]]\n\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/plain"}));a.download="Listening test passages.txt";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);return}
 if(id==="exCopy"){const u=$("#exUrl");u.select();let okc=false;try{okc=document.execCommand("copy")}catch(x){}if(navigator.clipboard)navigator.clipboard.writeText(u.value).then(()=>{$("#exCopied").textContent="Copied."}).catch(()=>{});else $("#exCopied").textContent=okc?"Copied.":"Select the link and copy it.";if(okc)$("#exCopied").textContent="Copied.";return}
});

/* hear a few seconds of the chosen voice (the title of the chosen recording) */
let PV=null;
function hearVoice(id){const k=selVal(id);if(!k||k==="st")return;const P=id==="prV"?byId(pidOf(segVal("prL"),segVal("prK"))):id==="exV"?byId(pidOf(segVal("exL"),segVal("exKd"))):byId(cfg.p);if(!P)return;
 try{if(PV){PV.pause();PV=null}speechSynthesis&&speechSynthesis.cancel()}catch(e){}
 if(isIn(k)){try{const u=new SpeechSynthesisUtterance(P.title+". "+P.text[0].split(/(?<=[.!?])\s/)[0]),v=indianVoice(k);u.lang="en-IN";if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}return}
 PV=new Audio(audUrl(audFile(P,k)));PV.play().catch(()=>{});const a=PV;setTimeout(()=>{try{a.pause()}catch(e){}},4500)}
root.addEventListener("click",e=>{const b=e.target.closest("[data-hear]");if(b&&b.classList.contains("lxhear")){e.stopImmediatePropagation();hearVoice(b.dataset.hear)}},true);
root.addEventListener("change",e=>{if(e.target.id==="prV")setLastAcc(e.target.value)});
try{if(window.speechSynthesis){const re=()=>["prV","exV","tkV"].forEach(id=>{const el=document.getElementById(id);if(!el)return;const w=el.closest(".lxvrow").parentElement,P=id==="prV"?byId(pidOf(segVal("prL"),segVal("prK"))):id==="exV"?byId(pidOf(segVal("exL"),segVal("exKd"))):byId(cfg.p);if(P)w.innerHTML=voiceSelect(id,P,el.value,id==="exV")});
 speechSynthesis.addEventListener?speechSynthesis.addEventListener("voiceschanged",re):(speechSynthesis.onvoiceschanged=re)}}catch(e){}

/* ---------- exam intro ---------- */
function drawIntro(){
 view="intro";const c=cfg,old=attemptFor(c),P=byId(c.p);
 shell(`<div class="lxp"><h3>${esc(c.t)}</h3><p><b>${kindName(c)} listening exam</b> · ${c.m} marks · ${esc(pName(P))} · exam code ${esc(c.id)}</p><div id="rubBox">${rubric(c.m,c.au==="x"?0:c.pl,P.lv)}</div></div>
 ${!who||editing?loginBox():`<div class="lxp"><h3>${old?(old.fin?"Your result is ready":"Carry on with your exam"):"Before you start"}</h3>
 ${!old&&c.v==="st"&&c.au!=="x"?`<div class="lxset"><div><b>Choose the voice</b>${voiceSelect("tkV",P,defVoice(P))}<small>The recorded voices sound the same on every phone. Indian English voices are the phone's own.</small></div></div>`:""}
 ${old?"":`<ul class="small" style="margin:12px 0 0;padding-left:20px">
 ${c.au==="x"?`<li>Your examiner plays the recording for the whole room, ${c.pl} time${c.pl>1?"s":""}. Do the pre-listening stage first and wait for the recording.</li>`:`<li>Put your earphones in. The recording plays ${c.pl} time${c.pl>1?"s":""}; you can pause it, but you can't skip back.</li>`}
 <li>Each stage is locked when you submit it. You can't go back to an earlier stage.</li><li>Your answers stay on this device until you send your marks.</li></ul>`}
 <div class="lxfoot"><button type="button" class="btn" id="inGo">${old?(old.fin?"See my result":"Carry on with my exam"):"Start the exam"}</button><span class="lxwarn" id="inErr" role="alert"></span></div></div>`}`,true);
}
root.addEventListener("click",e=>{if(e.target.id!=="inGo")return;
 if(!who){$("#inErr").textContent="Log in first.";return}
 const old=attemptFor(cfg);if(old){at=old;go();return}
 startAttempt(cfg,selVal("tkV"));
});

function startAttempt(c,pick){
 const P=byId(c.p),hk="h:"+(c.exam?"x:"+c.id:"p:"+c.p)+":"+String(who.roll).trim().toLowerCase(),hist=S[hk]||{n:0,pre:[],wh:[],post:[]},set=makeSet(c,who.roll||who.email,hist);
 S[hk]=noteUsed(hist,set,P);
 at={uid:c.id+"-"+Date.now().toString(36),cfg:Object.assign({},c),name:who.name,roll:who.roll,who:Object.assign({},who),set,stage:"pre",started:Date.now(),fin:0,
  pred:null,pre:set.pre.map(()=>null),wh:set.wh.map(()=>null),post:set.post.map(()=>null),refl:"",plays:0,heard:0,sent:false,acc:normV(P,c.v==="st"?pick:c.v)};
 cfg=c;putAttempt(at);if(window.scrollTo)window.scrollTo(0,0);go();
}
function go(){stopAudio();if(!at)return cfg&&cfg.exam?drawIntro():drawHome();if(at.fin)return drawResult();({pre:drawPre,wh:drawWh,post:drawPost})[at.stage]()}
function prog(){const L=[["pre","1. Pre-listening"],["wh","2. While-listening"],["post","3. Post-listening"],["R","Result"]],ord=["pre","wh","post","R"],cur=at.fin?3:ord.indexOf(at.stage);
 return`<div class="lxprog" aria-label="Stages">${L.map(([k,l],i)=>`<span class="${i===cur&&!at.fin?"on":i<cur||at.fin?"done":""}">${esc(l)}</span>`).join("")}</div>`}
function head(){const P=byId(at.cfg.p);return`<p class="small" style="margin:6px 0 0">${esc(kindName(at.cfg))}${at.cfg.exam?" · "+esc(at.cfg.t):""} · ${esc(pName(P))} · ${at.cfg.m} marks · ${esc(vName(accOf(at)))} · ${esc(at.name||"")}${at.roll?" · Roll "+esc(at.roll):""}</p>`+prog()}

/* ---------- one question ---------- */
function qHTML(k,i,n){
 const P=byId(at.cfg.p),q=P[k][at.set[k][i]],val=at[k][i],ord=at.set.o[k][i],nm=`${k}-${i}`;
 let body="";
 if(q.t==="mcq")body=`<div class="lxopt" role="group" aria-label="Answers">${ord.map(j=>`<button type="button" data-q="${nm}" data-v="${j}" aria-pressed="${val===j}">${esc(q.o[j])}</button>`).join("")}</div>`;
 else if(q.t==="tf")body=`<div class="lxopt tf" role="group" aria-label="True or false">${[[1,"True"],[0,"False"]].map(([v,l])=>`<button type="button" data-q="${nm}" data-v="${v}" aria-pressed="${val===v}">${l}</button>`).join("")}</div>`;
 else body=`<label class="small" for="g-${nm}">Write the missing word${/\d|number/i.test(q.q)?" or number":""}:</label><br><input class="lxgap" id="g-${nm}" data-g="${nm}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" value="${esc(val||"")}">`;
 const lab=q.t==="tf"?"True or false?":q.t==="gap"?"Fill in the gap":"Choose the answer";
 return`<div class="lxq"><div class="qn">${i+1} of ${n} · ${lab} · 1 mark</div><div class="qt">${esc(q.q)}</div>${body}</div>`;
}
const answered=v=>v!=null&&String(v).trim()!=="";
root.addEventListener("click",e=>{const b=e.target.closest("[data-q]");if(!b||!at||at.fin)return;
 const [k,i]=b.dataset.q.split("-");if(k==="pred")at.pred=+b.dataset.v;else at[k][+i]=+b.dataset.v;putAttempt(at);confirmK=null;
 b.parentElement.querySelectorAll("button").forEach(o=>o.setAttribute("aria-pressed",String(o===b)))});
root.addEventListener("input",e=>{const g=e.target.dataset&&e.target.dataset.g;if(g&&at&&!at.fin){const [k,i]=g.split("-");at[k][+i]=e.target.value.slice(0,30);putAttempt(at);confirmK=null}
 if(e.target.id==="refl"&&at&&!at.fin){at.refl=e.target.value.slice(0,1200);putAttempt(at);const w=$("#reflN");if(w)w.textContent=wc(at.refl)+" words"}});

function submitStage(k,errEl,extra){
 const left=at[k].filter(v=>!answered(v)).length;
 if(extra&&confirmK!==k+"x"){const m=extra();if(m){confirmK=k+"x";errEl.textContent=m;return}}
 if(left>0&&confirmK!==k){confirmK=k;errEl.textContent=`${left} not answered yet. Tap Submit again to submit anyway; ${left>1?"those get":"that gets"} 0.`;return}
 confirmK=null;stopAudio();
 if(k==="pre")at.stage="wh";else if(k==="wh")at.stage="post";else{at.fin=Date.now()}
 putAttempt(at);if(window.scrollTo)window.scrollTo(0,0);go();
}

/* ---------- stage 1: pre-listening ---------- */
function drawPre(){
 const P=byId(at.cfg.p),n=at.set.pre.length;
 shell(head()+`<div class="lxp"><h3>1. Pre-listening</h3><p>Get ready to listen. You'll hear: <b>${esc(D.KINDS[P.kind])}</b>, "<b>${esc(P.title)}</b>".</p><p class="lxctx">${esc(P.ctx)}</p></div>
 <div class="lxq nm"><div class="qn">Prediction · not marked</div><div class="qt">${esc(P.pred.q)}</div><div class="lxopt" role="group" aria-label="Your prediction">${at.set.pred.map(j=>`<button type="button" data-q="pred-0" data-v="${j}" aria-pressed="${at.pred===j}">${esc(P.pred.o[j])}</button>`).join("")}</div><p class="small" style="margin:8px 0 0">You'll see after listening whether you were right.</p></div>
 <div class="lxp"><h4 style="margin-top:0">Key words you will hear</h4><p class="small" style="margin:0">Knowing these words helps you follow the recording.</p></div>
 ${at.set.pre.map((_,i)=>qHTML("pre",i,n)).join("")}
 <div class="lxfoot"><button type="button" class="btn" id="preGo">Submit and go to listening</button><span class="lxwarn" id="preErr" role="alert"></span></div>`);
 preload();
}
root.addEventListener("click",e=>{if(e.target.id==="preGo")submitStage("pre",$("#preErr"),()=>at.pred==null?"Make your prediction first: it isn't marked, but it helps you listen. Tap Submit again to go on without one.":null)});

/* ---------- the recording: plays a set number of times, pause allowed, no skipping ---------- */
let AU=null,tick=null;
const audUrl=id=>`ltaudio/${id}.mp3?v=${AUDV}`;
const accOf=a=>normV(byId(a.cfg.p),a.acc||"");
const selVal=id=>{const e=document.getElementById(id);return e?e.value:null};
const LKA="wwlst-acc",lastAcc=()=>{try{return localStorage.getItem(LKA)||""}catch(e){return""}},setLastAcc=v=>{try{localStorage.setItem(LKA,v)}catch(e){}};
function getAudio(id){if(AU&&AU._id===id)return AU;stopAudio(true);AU=new Audio();AU.preload="auto";AU._id=id;AU.src=audUrl(id);return AU}
function preload(){const p=byId(at.cfg.p),acc=accOf(at);if(isIn(acc)){try{speechSynthesis.getVoices()}catch(e){}return}try{getAudio(audFile(p,acc)).load()}catch(e){}}
/* one call for every player: a recording, or the device's Indian English voice */
function wireSource(p,acc,o){if(isIn(acc))return wireSpeech(p,o,acc);o.id=audFile(p,acc);return wirePlayer(o)}
/* ---------- Indian English: the device's own voice, a sentence at a time (pause and carry on are safe on every phone) ---------- */
let SP=null;
function sentencesOf(p){const out=[p.title+"."];p.text.forEach(par=>{const raw=par.split(/(?<=[.!?]"?)\s+(?=["A-Z])/);raw.forEach(r=>{if(out.length&&/\b(Mr|Mrs|Dr|Ms)\.$/.test(out[out.length-1]))out[out.length-1]+=" "+r;else out.push(r)})});return out.filter(x=>x.trim())}
function indianVoice(k){const en=inVoices();if(k&&k.length>3){const w=en.find(x=>x.name===k.slice(3));if(w)return w}const rank=x=>(/natural|neural|online/i.test(x.name)?0:/google/i.test(x.name)?1:2);return en.sort((a,b)=>rank(a)-rank(b))[0]||null}
function wireSpeech(p,o,k){
 const btn=$("#plBtn"),bar=$("#plBar"),tm=$("#plTime"),msg=$("#plMsg"),nEl=$("#plN");if(!btn)return;
 const S2=window.speechSynthesis;if(!S2||!window.SpeechSynthesisUtterance){msg.innerHTML=`<span class="lxwarn">This browser can't read aloud. Choose British or American English.</span>`;btn.disabled=true;return}
 stopAudio(true);const L=sentencesOf(p),rate={basic:.85,moderate:.95,advanced:1}[p.lv]||1;let idx=0,playing=false,started=false;SP={stop:()=>{playing=false;try{S2.cancel()}catch(e){}}};
 const draw=()=>{bar.style.width=Math.round(idx/L.length*100)+"%";tm.textContent=`${Math.min(idx+(playing?1:0),L.length)} / ${L.length} sentences`;nEl.textContent=o.label(o.getUsed(),o.limit,started);
  const left=o.limit-o.getUsed();btn.disabled=!playing&&!started&&left<=0;btn.textContent=playing?"❚❚ Pause":started?"▶ Carry on":left>0?(o.getUsed()?"▶ Play again":"▶ Play"):"Played"};
 const say=()=>{if(!playing)return;if(idx>=L.length){playing=false;started=false;idx=0;draw();if(o.onEnd)o.onEnd();return}
  const u=new SpeechSynthesisUtterance(L[idx]),v=indianVoice(k);u.lang="en-IN";if(v)u.voice=v;u.rate=rate;
  u.onend=()=>{if(!playing)return;idx++;draw();setTimeout(say,idx>=L.length?0:350)};u.onerror=e=>{if(e&&e.error==="interrupted"||e&&e.error==="canceled")return;playing=false;msg.innerHTML=`<span class="lxwarn">The phone's voice stopped. Tap Carry on to go on.</span>`;draw()};
  try{S2.speak(u)}catch(e){playing=false;draw()}};
 btn.onclick=()=>{
  if(playing){playing=false;try{S2.cancel()}catch(e){}draw();return}
  if(!started){if(o.getUsed()>=o.limit){draw();return}o.setUsed(o.getUsed()+1);started=true;idx=0}
  msg.textContent=indianVoice(k)?(k.length>3&&indianVoice(k).name!==k.slice(3)?"That voice isn't on this device, so it uses another Indian English voice.":""):"This device has no Indian English voice, so it reads with its own English voice. For the same voice on every phone, choose a recorded voice.";
  try{S2.cancel()}catch(e){}playing=true;draw();say()};
 try{S2.onvoiceschanged=()=>{}}catch(e){}
 if(tick)clearInterval(tick);tick=setInterval(()=>{if(!document.body.contains(btn)){clearInterval(tick);tick=null;if(SP)SP.stop()}},500);draw();
}
function stopAudio(drop){if(SP){SP.stop();SP=null}if(tick){clearInterval(tick);tick=null}if(AU){try{AU.pause()}catch(e){}if(drop){AU.removeAttribute("src");try{AU.load()}catch(e){}AU=null}}}
function playerHTML(limit,used,label){return`<div class="lxplayer" id="pl"><div class="row"><button type="button" class="lxplay" id="plBtn">▶ Play</button><div class="lxbar" aria-hidden="true"><i id="plBar"></i></div><span class="lxtime" id="plTime">0:00</span></div>
 <p class="small" style="margin:8px 0 0"><span class="lxplays" id="plN">${label(used,limit)}</span> <span id="plMsg" role="status"></span></p></div>`}
function wirePlayer(o){
 // o: {id, limit, getUsed(), setUsed(n), label(used,limit), onEnd()}
 const btn=$("#plBtn"),bar=$("#plBar"),tm=$("#plTime"),msg=$("#plMsg"),nEl=$("#plN");if(!btn)return;
 const a=getAudio(o.id);let playing=false;
 const draw=()=>{const d=a.duration||0,t=a.currentTime||0;bar.style.width=(d?Math.min(100,t/d*100):0)+"%";tm.textContent=mmss(t)+(d?" / "+mmss(d):"");nEl.textContent=o.label(o.getUsed(),o.limit,playing||(a.currentTime>0&&!a.ended));
  const left=o.limit-o.getUsed();btn.disabled=!playing&&a.currentTime===0&&left<=0;btn.textContent=playing?"❚❚ Pause":a.currentTime>0&&!a.ended?"▶ Carry on":left>0?(o.getUsed()?"▶ Play again":"▶ Play"):"Played";};
 a.onended=()=>{playing=false;a.currentTime=0;draw();if(o.onEnd)o.onEnd()};
 a.onerror=()=>{playing=false;msg.innerHTML=`<span class="lxwarn">The recording didn't load. Check the internet and tap Play to try again.</span>`;draw()};
 a.onwaiting=()=>{msg.textContent="Loading…"};a.onplaying=()=>{msg.textContent=""};
 btn.onclick=async()=>{
  if(playing){a.pause();playing=false;draw();return}
  if(a.error){a.src=audUrl(o.id);a.load();}
  const fresh=!(a.currentTime>0&&!a.ended);
  if(fresh){if(o.getUsed()>=o.limit){draw();return}o.setUsed(o.getUsed()+1)}
  try{await a.play();playing=true;msg.textContent=""}catch(err){playing=false;if(fresh)o.setUsed(o.getUsed()-1);msg.innerHTML=`<span class="lxwarn">Tap Play again to start the recording.</span>`}
  draw()};
 if(tick)clearInterval(tick);tick=setInterval(()=>{if(document.body.contains(btn))draw();else{clearInterval(tick);tick=null}},300);draw();
}

/* ---------- stage 2: while-listening ---------- */
function drawWh(){
 const c=at.cfg,P=byId(c.p),n=at.set.wh.length,room=c.au==="x";
 const label=(u,l,busy)=>busy?`Play ${u} of ${l}.`:u>=l?`The recording has played ${l} time${l>1?"s":""}. Finish your answers.`:`Play ${u+1} of ${l}.`;
 shell(head()+`<div class="lxp"><h3>2. While-listening</h3>${room?`<p>Your examiner plays the recording for the whole room, ${c.pl} time${c.pl>1?"s":""}. Listen and answer the questions as you go.</p>`:`<p>Tap <b>Play</b> and answer the questions as you listen. They come in the same order as the recording. It plays <b>${c.pl} time${c.pl>1?"s":""}</b>; you can pause it, but you can't skip back.</p>`}<p class="small" style="margin:0">"${esc(P.title)}" · ${esc(D.LEVELS[P.lv].words)}</p></div>
 ${room?"":playerHTML(c.pl,at.plays,label)}
 ${at.set.wh.map((_,i)=>qHTML("wh",i,n)).join("")}
 <div class="lxfoot"><button type="button" class="btn" id="whGo">Submit while-listening</button><span class="lxwarn" id="whErr" role="alert"></span></div>`);
 if(!room)wireSource(P,accOf(at),{limit:c.pl,getUsed:()=>at.plays,setUsed:v=>{at.plays=v;putAttempt(at)},label,onEnd:()=>{at.heard=(at.heard||0)+1;putAttempt(at)}});
}
root.addEventListener("click",e=>{if(e.target.id==="whGo")submitStage("wh",$("#whErr"),()=>{if(at.cfg.au==="x")return null;
 return at.plays?null:"You haven't played the recording yet. Tap Submit again only if you want to submit without listening."})});

/* ---------- stage 3: post-listening ---------- */
function drawPost(){
 const P=byId(at.cfg.p),n=at.set.post.length;
 shell(head()+`<div class="lxp"><h3>3. Post-listening</h3><p>Think about the whole recording: what it means, what the speaker suggests, and why.</p></div>
 ${at.set.post.map((_,i)=>qHTML("post",i,n)).join("")}
 <div class="lxq nm"><div class="qn">Your prediction · not marked</div><div class="qt">Before listening you thought: <b>${at.pred==null?"(no prediction)":esc(P.pred.o[at.pred])}</b></div><p style="margin:0">${at.pred===0?"✓ You were right.":`It was: <b>${esc(P.pred.o[0])}</b>`}</p></div>
 <div class="lxq nm"><div class="qn">Your response · not marked · your teacher can read it</div><label class="qt" for="refl" style="display:block">${esc(P.refl)}</label><textarea class="lxta" id="refl" maxlength="1200">${esc(at.refl||"")}</textarea><p class="small" id="reflN" style="margin:4px 0 0">${wc(at.refl)} words</p></div>
 <div class="lxfoot"><button type="button" class="btn" id="postGo">Submit and see my result</button><span class="lxwarn" id="postErr" role="alert"></span></div>`);
}
root.addEventListener("click",e=>{if(e.target.id==="postGo")submitStage("post",$("#postErr"),()=>wc(at.refl)<5?"Your response isn't marked, but your teacher reads it. Write 2 or 3 sentences, or tap Submit again to finish without it.":null)});

/* ---------- marks ---------- */
function right(q,v){if(!answered(v))return false;if(q.t==="mcq")return +v===0;if(q.t==="tf")return (+v===1)===q.a;return gapOk(v,q.a)}
function marks(a){
 a=a||at;const P=byId(a.cfg.p),R={};let score=0;
 ["pre","wh","post"].forEach(k=>{R[k]=a.set[k].map((qi,i)=>right(P[k][qi],a[k][i])?1:0);R["s"+k]=R[k].reduce((s,v)=>s+v,0);score+=R["s"+k]});
 const of=a.cfg.m,pc=of?Math.round(score/of*100):0;
 return Object.assign(R,{score,of,pc,band:band(pc),scaled:a.cfg.o?Math.round(score/of*a.cfg.o*2)/2:null});
}
const ansText=(q,v)=>!answered(v)?"–":q.t==="mcq"?q.o[+v]:q.t==="tf"?(+v===1?"True":"False"):String(v);
const keyText=q=>{if(q.t==="mcq")return q.o[0];if(q.t==="tf")return q.a?"True":"False";const w=q.a[0],d=q.a.find(x=>/^\d+$/.test(x));return w.replace(/^\w/,ch=>ch.toUpperCase())+(d&&d!==w?" ("+d+")":"")};
function formLink(){
 const a=at,M=marks(),c=a.cfg,P=byId(c.p),d=dayNo(),nm=tidy(a.name,50),sc=clamp(M.score,0,99),of=M.of;
 const missed=k=>a.set[k].map((qi,i)=>M[k][i]?null:"Q"+(i+1)).filter(Boolean);
 const st=k=>`${STN[k]} ${M["s"+k]}/${a.set[k].length}${missed(k).length?" (missed "+missed(k).join(", ")+")":""}`;
 let det=[`ID ${c.id}`,`${D.LEVELS[P.lv].n} ${D.KINDS[P.kind].toLowerCase()} "${P.title}"`,st("pre"),st("wh"),st("post"),`${M.pc}% ${M.band}`,c.o?`lab marks ${M.scaled}/${c.o}`:"",c.au==="x"?"played for the room":`played ${a.plays} of ${c.pl}`,`voice ${vName(accOf(a))}`,`prediction ${a.pred===0?"right":a.pred==null?"none":"wrong"}`,`time ${Math.max(1,Math.round(((a.fin||Date.now())-a.started)/60000))} min`,`rules ${RULES}`].filter(Boolean).join("; ");
 const r=tidy(a.refl,400);if(r)det+=`; response (${wc(a.refl)} words): `+r;
 const test=c.exam?`Listening Test: ${kindName(c)} · ${tidy(c.t,50)}`:`Listening Test: Practice · ${D.LEVELS[P.lv].n} · ${D.KINDS[P.kind]}`;
 const w=a.who||{},packed=[tidy(a.roll,20),String(w.email||"").trim(),tidy(w.college,80),tidy(w.branch,40),YEARS.includes(w.year)?w.year:""].join(" | ");
 const v={test,day:String(d),name:nm,roll:w.email?packed:tidy(a.roll,20),score:String(sc),of:String(of),wrong:det.slice(0,480),code:`LST|${d}|${nm}|${sc}/${of}|W:|${G.ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|listen-test")}`};
 const q=new URLSearchParams();for(const k in v)q.append("entry."+G.FORM.e[k],v[k]);q.append("submit","Submit");return G.FORM.url+"?"+q.toString();
}

/* ---------- result, transcript, sending ---------- */
function drawResult(){
 view="result";const a=at,c=a.cfg,P=byId(c.p),M=marks(),show=c.ans!==0,when=new Date(a.fin||Date.now());
 const mk=v=>v?`<span class="lxok">1</span>`:`<span class="lxno">0</span>`;
 const table=k=>`<h4 style="margin-top:18px">${STN[k]}</h4><table class="lxtbl"><thead><tr><th>Question</th><th>Your answer</th>${show?"<th>Right answer</th>":""}<th>Mark</th></tr></thead><tbody>${a.set[k].map((qi,i)=>{const q=P[k][qi];return`<tr><td>${esc(q.q)}${show&&!M[k][i]?`<br><small class="small">${esc(q.why)}</small>`:""}</td><td>${esc(ansText(q,a[k][i]))}</td>${show?`<td>${esc(keyText(q))}</td>`:""}<td class="m">${mk(M[k][i])}</td></tr>`}).join("")}</tbody></table>`;
 shell(head()+`<div class="lxcard" id="lxSheet">
 <div class="lxtop"><div class="lxbig">${M.score}<small> / ${M.of}</small></div><div><h3>${esc(c.exam?c.t:"Listening practice test")}</h3><p style="margin:4px 0 0"><b>${esc(a.name||"")}</b>${a.roll?" · Roll "+esc(a.roll):""}</p>${a.who?`<p class="small" style="margin:2px 0 0">${esc(a.who.branch)}, Year ${esc(a.who.year)} · ${esc(a.who.college)} · ${esc(a.who.email)}</p>`:""}<p class="small" style="margin:2px 0 0">${kindName(c)} · ${esc(pName(P))}: "${esc(P.title)}" · ${when.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})} · code ${esc(c.id)} · ${M.pc}% · <b>${esc(M.band)}</b>${M.scaled!=null?` · Lab marks <b>${M.scaled} / ${c.o}</b>`:""}</p></div></div>
 <div class="lxparts">${["pre","wh","post"].map(k=>`<div><b>${STN[k]}</b><span>${M["s"+k]}/${a.set[k].length}</span><small>${{pre:"Key words before listening.",wh:c.au==="x"?"Answered while the examiner played the recording.":`${esc(vName(accOf(a)))}, played ${a.plays} of ${c.pl} time${c.pl>1?"s":""}.`,post:"Main idea, inference, purpose and attitude."}[k]} Marked exactly against the answer key.</small></div>`).join("")}</div>
 ${table("pre")}${table("wh")}${table("post")}
 <h4 style="margin-top:18px">Prediction (not marked)</h4><p style="margin:0">${a.pred==null?"No prediction made.":esc(P.pred.o[a.pred])} ${a.pred===0?`<span class="lxok">✓ right</span>`:a.pred==null?"":`<span class="small">(It was: ${esc(P.pred.o[0])})</span>`}</p>
 <h4 style="margin-top:18px">Response (not marked)</h4><p class="small" style="margin:0">${esc(P.refl)}</p><p style="margin:6px 0 0;white-space:pre-wrap">${a.refl?esc(a.refl):"–"}</p><p class="small" style="margin:2px 0 0">${wc(a.refl)} words</p>
 ${show?`<details class="lxp noprint" id="trBox"><summary><b>Listen again with the transcript</b></summary>${playerHTML(99,0,()=> "Play as often as you like now.")}<div class="lxtr" style="margin-top:12px">${P.text.map(t=>`<p>${esc(t)}</p>`).join("")}</div></details>`:`<p class="small noprint" style="margin-top:14px">Your examiner has chosen to keep the answers and the transcript hidden for this exam.</p>`}
 <div class="lxsig"><p class="small">Marking: 1 mark per question, ${SPLIT[c.m].pre} pre-listening, ${SPLIT[c.m].wh} while-listening and ${SPLIT[c.m].post} post-listening, all against the answer key. Prediction and response not marked.</p><div><span>Student's signature</span><span>Examiner's signature</span><span>Date</span></div></div>
 ${c.exam?`<details class="lxp noprint" style="margin-top:18px"><summary><b>Examiner only: let this student start again</b></summary><p class="small">Clears this student's answers on this device so they can take the exam again with new questions.</p><div class="lxset"><div><b>PIN</b><input id="xPin" class="pin" type="text" inputmode="numeric" maxlength="8" autocomplete="off"></div></div><div class="lxfoot"><button type="button" class="btn alt" id="xRetake">Let this student start again</button><span class="lxwarn" id="xErr" role="alert"></span></div></details>`:""}
 <div class="lxfoot noprint">${c.exam?`<button type="button" class="btn alt" id="lxOut">Log out for the next student</button>`:""}<a class="btn" id="lxSend" href="${esc(formLink())}" target="_blank" rel="noopener">Send my marks to the teacher</a><button type="button" class="btn alt" id="lxPrint">Print the result sheet</button>${c.exam?"":`<button type="button" class="btn alt" id="lxNew">Take another listening test</button>`}</div>
 <p class="small noprint" id="lxSent" role="status">${a.sent?"✓ Sent to your teacher's results sheet.":""}</p>
 </div>`);
 const tb=$("#trBox");if(tb)tb.addEventListener("toggle",()=>{if(tb.open&&!tb._w){tb._w=1;let u=0;wireSource(P,accOf(a),{limit:99,getUsed:()=>u,setUsed:v=>{u=v},label:()=>"Play as often as you like now."})}else if(!tb.open)stopAudio()});
}
let retakeArm=false;
root.addEventListener("click",e=>{
 const id=e.target.id;
 if(id==="xRetake"){const pin=$("#xPin").value.trim();if(!at.cfg.h||pinHash(pin,at.cfg.id)!==at.cfg.h){$("#xErr").textContent="That PIN isn't right for this exam.";return}
  if(!retakeArm){retakeArm=true;e.target.textContent="Tap again: this student's answers will be cleared";return}
  retakeArm=false;delete S[keyOf(at.cfg,at.roll)];save();at=null;drawIntro();return}
 if(id==="lxPrint"){try{window.print()}catch(x){}return}
 if(id==="lxNew"){at=null;stopAudio(true);drawHome();return}
 if(id==="lxOut"){who=null;at=null;stopAudio(true);try{localStorage.removeItem(LKEY);localStorage.removeItem(PKEY)}catch(x){}drawIntro();return}
 if(id==="lxSend"){at.sent=true;putAttempt(at);setTimeout(()=>{const s=$("#lxSent");if(s)s.textContent="✓ Sent to your teacher's results sheet."},300)}
});

/* ---------- the examiner's "Play for the room" page ---------- */
function drawRoom(){
 if(room.bad){shell(`<div class="lxp"><h3>This link doesn't work</h3><p>Part of the link may be missing. Make the exam link again.</p></div>`);return}
 const P=byId(room.p);let used=0;
 shell(`<div class="lxp"><h3>Play for the room${room.t?": "+esc(room.t):""}</h3><p>${esc(pName(P))}: "<b>${esc(P.title)}</b>" · ${esc(D.LEVELS[P.lv].words)} · ${esc(vName(room.v))}${isIn(room.v)?", read by this computer":""}</p><p class="small">Check the speakers before the exam. Play the recording when the students reach While-listening. Each play from the start counts; pausing and carrying on does not. If something goes wrong, open this link again to reset the count. The transcript is kept hidden.</p></div>
 ${playerHTML(room.pl,0,(u,l)=>u>=l?`Played ${l} time${l>1?"s":""}.`:`Play ${Math.min(u+1,l)} of ${l}.`)}`);
 wireSource(P,room.v,{limit:room.pl,getUsed:()=>used,setUsed:v=>{used=v},label:(u,l,busy)=>busy?`Play ${u} of ${l}.`:u>=l?`Played ${l} time${l>1?"s":""}.`:`Play ${u+1} of ${l}.`});
}

/* ---------- start ---------- */
function start(){
 if(room)return drawRoom();
 if(cfg&&cfg.bad){shell(`<div class="lxp"><h3>This exam link doesn't work</h3><p>Part of the link may be missing. Ask your examiner to send it again, or <a href="listening.html">open the practice test</a>.</p></div>`);return}
 if(cfg&&cfg.exam){const old=attemptFor(cfg);if(old&&old.fin){at=old;return go()}return drawIntro()}
 drawHome();
}
start();
window.WWListen={audFile,vName,normV,voiceSelect,sentencesOf,makeSet,noteUsed,gapOk,marks,readCfg,b64e,b64d,pinHash,formLink:()=>formLink(),get at(){return at},get who(){return who},dayNo,SPLIT};
}
