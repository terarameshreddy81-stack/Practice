/* Wisdom & Words: GD Video Scorecard. Runs inside the Student Practice Hub (#gd). */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const BANDS=[{n:"Excellent",lo:9,hi:10},{n:"Good",lo:7,hi:8},{n:"Satisfactory",lo:5,hi:6},{n:"Needs Improvement",lo:1,hi:4}];
const RUB=[
 {k:"part",name:"Participation",short:"Participation",max:10,b:["Actively leads, encourages others","Regularly contributes","Occasional input","Rarely participates"]},
 {k:"clarity",name:"Clarity of Expression",short:"Clarity",max:10,b:["Expresses ideas clearly, logically","Mostly clear, minor lapses","Sometimes unclear","Difficult to understand"]},
 {k:"listen",name:"Listening Skills",short:"Listening",max:10,b:["Listens attentively, responds appropriately","Generally attentive","Sometimes inattentive","Ignores others"]},
 {k:"team",name:"Teamwork/Respect",short:"Teamwork",max:10,b:["Always respectful, values others’ opinions","Mostly respectful","Sometimes respectful","Disrespectful/disruptive"]},
 {k:"content",name:"Content Relevance",short:"Content",max:10,b:["Highly relevant, insightful points","Mostly relevant","Somewhat relevant","Off-topic/irrelevant"]}
];
const TOTAL=RUB.reduce((a,x)=>a+x.max,0),MARKING="https://terarameshreddy81-stack.github.io/Practice/marking.html",RULES=2;
const WM=window.WWMarks;if(!WM)throw new Error("marks.js must load first");
const GD_HOW=[["Participation","How much and how often you spoke, and if you started, brought others in or summed up."],["Clarity of Expression","Clear, linked sentences with few fillers. Needs your words."],["Listening Skills","Responding to others and letting them finish. Stops at 8 of 10, as it comes from your own record of your turns."],["Teamwork/Respect","Respect, credit for others' points, polite disagreement. Stops at 8 of 10, as it comes from your own record of your turns."],["Content Relevance","Relevant, thoughtful points on the topic. Needs your words."]];
const GD_PART="If a criterion can't be marked (Clarity and Content need your words), the others are scaled to the same total, and your result says so.";
const marked=R=>RUB.filter(x=>R.cat[x.k]&&R.cat[x.k].score!=null),outOf=R=>marked(R).reduce((a,x)=>a+x.max,0); // parts that couldn't be marked are left out, never given a mark
const bandIx=s=>s>=9?0:s>=7?1:s>=5?2:3;
const KINDS=[["new","Gave a new point"],["start","Started the GD"],["build","Agreed and added to a point"],["disagree","Disagreed politely"],["invite","Brought someone else in"],["summary","Summarised the discussion"]];
const SELF=[["L","I looked at each speaker and nodded while others spoke"],["L","I didn't play with my phone, pen or hair while others spoke"],["T","I let others finish before I started speaking"],["T","I named or credited others' points, like \"As Priya said…\""],["T","When I disagreed, I did it politely, without raising my voice"]];
const FORM={url:"https://docs.google.com/forms/d/e/1FAIpQLSf27nGBTSaXPm3oNCUIg54UTl640V_PtsIEx2Mp-8rW4gA6oQ/formResponse",e:{test:"977527692",day:"1554008553",name:"1813018062",roll:"1110208532",score:"353327640",of:"594372418",wrong:"2007703375",code:"1942176083"}};
const GD_START=new Date(2026,11,17),KEY="wwgd-v2";
const STOP=new Set("the a an and or of to in on for is are be with as by at it its this that from should we our not can will than more less vs versus about into their there have has".split(" "));
const FILL=["um","umm","uh","er","ah","hmm","like","basically","actually","you know","i mean","so so","kind of","sort of"];
const POLITE=["i agree","good point","valid point","i respect","with due respect","rightly said","rightly pointed","building on","adding to","i would like to add","what do you think","would you like to","let us hear","as \\w+ said","as \\w+ mentioned"];
const RUDE=["you are wrong","you're wrong","nonsense","stupid","shut up","rubbish","be quiet","let me speak","listen to me","you don't know"];
const LINK=["because","however","therefore","moreover","furthermore","on the other hand","in addition","for example","for instance","firstly","secondly","finally","although","whereas","as a result","in conclusion","to sum up","i agree","i disagree","building on","adding to"];

const ls={get(){try{return JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){return null}},set(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}}};
const blank=()=>({name:"",roll:"",topic:"",n:"8",seat:"",mark:null,turns:[],dur:0,file:"",self:[],res:null,ai:null,sent:false,auto:null});
let st=Object.assign(blank(),ls.get()||{});
const save=()=>{ls.set(st)};
let sample=null,url=null,on=null,base=null,busy=false;

const fmt=t=>{t=Math.max(0,Math.round(t||0));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
const dur2=t=>{t=Math.round(t||0);const m=Math.floor(t/60),s=t%60;return m?(m+" min"+(s?" "+s+" s":"")):s+" s"};
const parseT=s=>{const m=String(s).trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/);if(!m)return NaN;return m[2]==null?+m[1]:(+m[1])*60+(+m[2])};
const words=s=>String(s||"").toLowerCase().match(/[a-z0-9']+/g)||[];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const r1=x=>Math.round(x);

/* ---------- details ---------- */
const F=["name","roll","topic","n","seat"];
function fillForm(){F.forEach(k=>{const e=$("#gd_"+k);if(e)e.value=st[k]||""});$("#gdSelf").innerHTML=SELF.map(([,t],i)=>`<label class="chk"><input type="checkbox" id="gd_self${i}"${st.self[i]?" checked":""}> <span>${esc(t)}</span></label>`).join("")}
F.forEach(k=>$("#gd_"+k).addEventListener("input",e=>{st[k]=e.target.value;save()}));
$("#gdSelf").addEventListener("change",e=>{const m=e.target.id.match(/gd_self(\d)/);if(m){st.self[+m[1]]=e.target.checked;save()}});

/* ---------- video ---------- */
const vid=$("#gdVid");
function vmsg(t,bad){const e=$("#gdVmsg");e.textContent=t;e.classList.toggle("bad",!!bad)}
$("#gdFile").addEventListener("change",e=>{
 const f=e.target.files&&e.target.files[0];if(!f)return;
 if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);
 const id=f.name+"|"+f.size,other=st.file&&st.file!==id&&st.turns.length;
 st.file=id;save();on=null;base=null;$("#gdStill").hidden=true;
 vid.src=url;vid.hidden=false;$("#gdWork").hidden=false;
 vmsg("Opening "+f.name+"…");
 $("#gdOther").hidden=!other;
 drawTalk();
});
vid.addEventListener("loadedmetadata",()=>{
 st.dur=isFinite(vid.duration)?vid.duration:0;save();
 const m=st.dur/60;
 vmsg(st.dur?("Video ready: "+dur2(st.dur)+" long."+(m<5?" That is short for a GD; the scorecard works best on 10 to 15 minutes.":m>30?" That is long; mark only the GD part.":"")):"Video ready.");
 drawTurns();drawBar();
});
vid.addEventListener("error",()=>{if(!vid.getAttribute("src"))return;vmsg("This phone can't play that video file. Try a video saved from your camera app, or ask a friend to send it as MP4.",true)});
vid.addEventListener("timeupdate",()=>{drawHead();if(on!=null)$("#gdNow").textContent="Speaking since "+fmt(on)+" · now "+fmt(vid.currentTime)});

/* ---------- mark yourself ---------- */
function ring(ctx,w,h,m){if(!m)return;const x=m.x*w,y=m.y*h,r=Math.max(w,h)*0.07,lw=Math.max(3,w/180);
 ctx.lineWidth=lw+4;ctx.strokeStyle="rgba(40,5,10,.9)";ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke();
 ctx.lineWidth=lw;ctx.strokeStyle="#f0cf7a";ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke()}
function grab(maxW){if(!vid.videoWidth)return null;const s=Math.min(1,maxW/vid.videoWidth),c=document.createElement("canvas");c.width=Math.round(vid.videoWidth*s);c.height=Math.round(vid.videoHeight*s);c.getContext("2d").drawImage(vid,0,0,c.width,c.height);return c}
function drawStill(){const c=$("#gdStill");if(!base)return;c.width=base.width;c.height=base.height;const x=c.getContext("2d");x.drawImage(base,0,0);ring(x,c.width,c.height,st.mark);c.hidden=false;
 $("#gdMarkMsg").textContent=st.mark?"Got it. The gold ring shows you. Tap again to move it.":"Now tap on yourself in this picture."}
$("#gdSnap").addEventListener("click",()=>{if(!vid.videoWidth){$("#gdMarkMsg").textContent="Open your GD video first (step 2).";return}vid.pause();base=grab(960);drawStill()});
$("#gdStill").addEventListener("click",e=>{const r=e.currentTarget.getBoundingClientRect();st.mark={x:clamp((e.clientX-r.left)/r.width,0,1),y:clamp((e.clientY-r.top)/r.height,0,1)};save();drawStill()});

/* ---------- turns ---------- */
function norm(){let T=st.turns.filter(t=>isFinite(t.s)&&isFinite(t.e)).map(t=>t.e<t.s?Object.assign(t,{s:t.e,e:t.s}):t).sort((a,b)=>a.s-b.s);
 const out=[];for(const t of T){const p=out[out.length-1];if(p&&t.s<=p.e+1){p.e=Math.max(p.e,t.e);p.text=[p.text,t.text].filter(Boolean).join(" ")}else out.push(t)}st.turns=out}
function addTurn(s,e){if(e<s)[s,e]=[e,s];if(e-s<2){$("#gdNow").textContent="That turn was under 2 seconds, so it wasn't added.";return}
 st.turns.push({s:Math.round(s*10)/10,e:Math.round(e*10)/10,kind:!st.turns.length&&s<=Math.max(30,(st.dur||0)*0.05)?"start":"new",text:""});norm();st.res=null;st.ai=null;save();drawTurns();drawBar();$("#gdNow").textContent="Turn saved: "+fmt(s)+" to "+fmt(e)+". Keep watching."}
function drawTalk(){const b=$("#gdTalk");b.textContent=on==null?"I'm speaking now":"I stopped speaking";b.classList.toggle("live",on!=null);b.setAttribute("aria-pressed",on!=null)}
$("#gdTalk").addEventListener("click",()=>{
 if(!vid.getAttribute("src")){$("#gdNow").textContent="Open your GD video first (step 2).";return}
 const t=vid.currentTime;
 if(on==null){on=t;if(vid.paused)vid.play().catch(()=>{});$("#gdNow").textContent="Speaking since "+fmt(t)}
 else{const s=on;on=null;addTurn(s,t)}
 drawTalk();
});
function drawBar(){const d=st.dur||Math.max(60,...st.turns.map(t=>t.e));$("#gdBar").innerHTML=st.turns.map(t=>`<i style="left:${t.s/d*100}%;width:${Math.max(.4,(t.e-t.s)/d*100)}%"></i>`).join("")+`<b id="gdHead"></b>`;drawHead()}
function drawHead(){const h=$("#gdHead"),d=st.dur;if(h&&d)h.style.left=clamp(vid.currentTime/d*100,0,100)+"%"}
function drawTurns(){
 const L=$("#gdTurns");
 $("#gdCount").textContent=st.turns.length?st.turns.length+(st.turns.length===1?" turn":" turns")+" · "+dur2(st.turns.reduce((a,t)=>a+t.e-t.s,0))+" of speaking":"No turns marked yet.";
 L.innerHTML=st.turns.map((t,i)=>`<li class="turn" data-i="${i}">
  <div class="th"><b>Turn ${i+1}</b><span class="tt"><input aria-label="Turn ${i+1} start (minutes:seconds)" data-f="s" value="${fmt(t.s)}" inputmode="numeric"> to <input aria-label="Turn ${i+1} end (minutes:seconds)" data-f="e" value="${fmt(t.e)}" inputmode="numeric"> <span class="small">(${dur2(t.e-t.s)})</span></span>
  <span class="tb"><button type="button" class="mini" data-a="play">Replay</button><button type="button" class="mini" data-a="del" aria-label="Delete turn ${i+1}">Delete</button></span></div>
  <label class="small" for="gdk${i}">In this turn I mainly…</label><select id="gdk${i}" data-f="kind">${KINDS.map(([k,l])=>`<option value="${k}"${t.kind===k?" selected":""}>${l}</option>`).join("")}</select>
  <label class="small" for="gdx${i}">What I said <span class="wc">${words(t.text).length} words</span></label>
  <textarea id="gdx${i}" data-f="text" rows="3" placeholder="Replay this turn, then type what you said, or tap the microphone on your keyboard and say it again in the same words.">${esc(t.text)}</textarea></li>`).join("");
}
$("#gdTurns").addEventListener("input",e=>{const li=e.target.closest(".turn");if(!li)return;const t=st.turns[+li.dataset.i],f=e.target.dataset.f;if(!t||!f)return;
 if(f==="text"){t.text=e.target.value.slice(0,3000);li.querySelector(".wc").textContent=words(t.text).length+" words"}
 else if(f==="kind")t.kind=e.target.value;
 else{const v=parseT(e.target.value);e.target.classList.toggle("badin",!isFinite(v));if(isFinite(v))t[f]=st.dur?Math.min(v,st.dur):v}
 st.res=null;st.ai=null;save();});
$("#gdTurns").addEventListener("change",e=>{if(e.target.dataset.f==="s"||e.target.dataset.f==="e"){norm();save();drawTurns();drawBar()}});
$("#gdTurns").addEventListener("click",e=>{const b=e.target.closest("button[data-a]");if(!b)return;const i=+b.closest(".turn").dataset.i,t=st.turns[i];if(!t)return;
 if(b.dataset.a==="del"){st.turns.splice(i,1);st.res=null;st.ai=null;save();drawTurns();drawBar()}
 else if(vid.getAttribute("src")){vid.currentTime=t.s;vid.play().catch(()=>{});vid.scrollIntoView({block:"center",behavior:"smooth"})}
 else $("#gdNow").textContent="Open your GD video again to replay a turn.";});
$("#gdClear").addEventListener("click",()=>{if($("#gdClear").dataset.sure!=="1"){$("#gdClear").dataset.sure="1";$("#gdClear").textContent="Tap again to delete all turns";setTimeout(()=>{$("#gdClear").dataset.sure="";$("#gdClear").textContent="Clear all turns"},4000);return}
 st.turns=[];on=null;st.res=null;st.ai=null;$("#gdOther").hidden=true;save();drawTurns();drawBar();drawTalk();$("#gdClear").dataset.sure="";$("#gdClear").textContent="Clear all turns"});

/* ---------- instant scoring ---------- */
function measure(){
 const T=st.turns.slice().sort((a,b)=>a.s-b.s),n=T.length,N=clamp(+st.n||8,2,20);
 const dur=st.dur||Math.max(60,...T.map(t=>t.e)),len=T.map(t=>t.e-t.s),talk=len.reduce((a,b)=>a+b,0);
 const W=T.map(t=>words(t.text)),all=W.flat(),txt=T.map(t=>String(t.text||"").toLowerCase()).join(" \n ");
 const kinds={};T.forEach(t=>{const k=t.kind==="summary"&&t.e<dur*0.75?"new":t.kind==="start"&&t!==T[0]?"new":t.kind;kinds[k]=(kinds[k]||0)+1});
 const thirds=new Set(T.map(t=>Math.min(2,Math.floor((t.s+t.e)/2/dur*3)))).size;
 return{T,n,N,dur,talk,share:talk/dur,fair:1/N,avg:n?talk/n:0,longest:n?Math.max(...len):0,first:n?T[0].s:null,W,all,txt,kinds,thirds,
  late:T.some(t=>t.e>=dur*0.85)||!!kinds.summary,opened:n?T[0].s<=Math.max(30,dur*0.05):false};
}
function count(txt,list){let c=0;for(const w of list){const re=new RegExp("\\b"+w.replace(/ /g,"\\s+")+"\\b","g");c+=(txt.match(re)||[]).length}return c}
function instant(){
 const M=measure(),c={},pct=x=>Math.round(x*100)+"%",sc=f=>clamp(Math.round(1+9*clamp(f,0,1)),1,10),tn=n=>n===1?"once":n+" times";
 const r=M.share/M.fair,k=M.kinds,resp=(k.build||0)+(k.disagree||0),inv=k.invite||0;
 const selfL=[0,1].filter(i=>st.self[i]).length,selfT=[2,3,4].filter(i=>st.self[i]).length;
 const tw=M.all.length,enough=tw>=20,few="Too few words entered. Type what you said in each turn for a fair mark.";
 // Participation: share of time, number of turns, leading and encouraging others
 let f=M.n?(r<0.7?0.4*r/0.7:r<=1.8?0.4:Math.max(0.3,0.4-(r-1.8)*0.05))+(M.n>=3?0.25:M.n===2?0.15:0.07)+(M.opened?0.12:M.first<=M.dur*0.2?0.06:0)+Math.min(0.1,((k.new||0)+(k.start||0))*0.04)+Math.min(0.13,(inv+(k.summary||0))*0.07):0;
 c.part={score:sc(f),note:M.n?`You spoke ${tn(M.n)} for ${dur2(M.talk)}, ${pct(M.share)} of the GD; a fair share for ${M.N} people is about ${pct(M.fair)}.${M.opened?" You spoke early.":""}${inv?` You brought others in ${tn(inv)}.`:""}`:"No turns were marked."};
 // Clarity of Expression: from the words entered
 const fill=count(M.txt,FILL),links=LINK.filter(w=>count(M.txt,[w])>0).length;
 const sents=String(M.T.map(t=>t.text).join(". ")).split(/[.!?]+/).map(s=>words(s).length).filter(x=>x>0),avgS=sents.length?sents.reduce((a,b)=>a+b,0)/sents.length:0;
 const big=M.all.filter(w=>w.length>3),vary=big.length?new Set(big).size/big.length:0;
 f=((tw?Math.max(0,6-Math.max(0,fill/tw*100-2)):0)+Math.min(6,links*1.2)+(avgS>=8&&avgS<=25?4:avgS<8?avgS/2:2)+(vary>=0.6?4:vary/0.6*4))/20;
 c.clarity=enough?{score:Math.min(8,sc(f)),note:`From the words you entered: ${fill} filler ${fill===1?"word":"words"} (like "um" or "basically"), ${links} different linking phrases, about ${Math.round(avgS)} words a sentence. Your voice can't be heard here, so a count stops at 8.`}:{score:null,note:"Not marked: "+few};
 // Listening Skills: responding to others, staying in the discussion, own check
 f=M.n?0.55*Math.min(1,resp/M.n/0.5)+Math.min(0.1,inv*0.05)+M.thirds/3*0.1+0.25*selfL/2:0;
 c.listen={score:Math.min(8,sc(f)),note:M.n?`${resp} of your ${M.n} ${M.n===1?"turn":"turns"} answered or built on someone else's point. You spoke in ${M.thirds} of the 3 parts of the GD. Your own check: ${selfL} of 2 listening habits. This comes from your own record, so it stops at 8.`:"No turns were marked."};
 // Teamwork / Respect: fair share, short turns, polite language, own check
 const pol=count(M.txt,POLITE),rude=RUDE.filter(w=>count(M.txt,[w])>0);
 f=M.n?(r<=1.8?0.2:Math.max(0,0.2-(r-1.8)*0.1))+(M.longest<=150?0.1:M.longest<=240?0.05:0)+Math.min(0.15,resp*0.05)+Math.min(0.1,inv*0.05)+Math.min(0.1,pol*0.04)+0.35*selfT/3-0.15*rude.length:0;
 c.team={score:Math.min(8,sc(f)),note:M.n?`${r>1.8?"You spoke much more than a fair share.":"You kept to a fair share of the time."}${pol?` You used ${pol} polite or linking ${pol===1?"phrase":"phrases"} like "I agree" or "building on".`:""} Your own check: ${selfT} of 3 respect habits (your own record, so it stops at 8).${rude.length?` Some words may sound rude: "${rude[0]}".`:""}`:"No turns were marked."};
 // Content Relevance: on-topic, developed points with examples
 const pts=M.W.filter(w=>w.length>=12).length;
 const ex=M.T.filter(t=>/\b(for example|for instance|such as|e\.g|according to|survey|report|study|data|percent|statistics|crore|lakh)\b|\d/i.test(t.text||"")).length;
 const kw=[...new Set(words(st.topic).filter(w=>w.length>3&&!STOP.has(w)))];
 const hits=kw.filter(w=>M.all.some(x=>x.startsWith(w.slice(0,Math.max(4,w.length-2))))).length;
 const avgPt=pts?M.W.filter(w=>w.length>=12).reduce((s,w)=>s+w.length,0)/pts:0;
 f=Math.min(0.3,pts*0.1)+Math.min(0.2,ex*0.1)+(kw.length?0.35*Math.min(1,hits/Math.min(3,kw.length)):0.15)+0.15*Math.min(1,avgPt/25);
 c.content=enough?{score:Math.min(8,sc(f)),note:`${pts} developed ${pts===1?"point":"points"}, ${ex} with an example or fact${kw.length?`, ${hits} of the topic's key words used`:""}. A word count stops at 8.`}:{score:null,note:"Not marked: "+few};
 const good=[],imp=[];
 if(M.opened)good.push("You took the initiative early in the discussion.");
 if(r>=0.7&&r<=1.8)good.push("You took a fair share of the speaking time.");
 if(resp)good.push("You responded to other speakers, which shows you were listening.");
 if(inv)good.push("You brought other members into the discussion.");
 if(ex)good.push("You backed your points with examples or facts.");
 if(k.summary)good.push("You helped the group by summarising.");
 if(!M.n)imp.push("Mark every turn you spoke in step 4, then check again.");
 if(r<0.7&&M.n)imp.push(`Speak a little more: aim for about ${pct(M.fair)} of the time, in 4 to 6 short turns.`);
 if(r>1.8)imp.push("You spoke much more than others. Keep turns short and invite quieter members in.");
 if(M.longest>150)imp.push(`Your longest turn ran ${dur2(M.longest)}. Keep each turn under 1 to 1½ minutes.`);
 if(!M.opened&&M.n)imp.push("Try to speak in the first minute: open with a definition of the topic or a clear stand.");
 if(!resp&&M.n)imp.push("Link to what others said: \"Building on Rahul's point…\", \"I see it differently because…\".");
 if(rude.length)imp.push("Disagree with the idea, not the person: \"I see it differently because…\".");
 if(!inv&&M.n)imp.push("Bring a quiet member in once: \"Ananya, what do you think?\"");
 if(!ex&&enough)imp.push("Add one example, figure or real case to each point.");
 if(kw.length&&enough&&hits<Math.min(2,kw.length))imp.push("Keep coming back to the topic's key words so every point stays relevant.");
 if(enough&&fill/tw>0.03)imp.push("Cut filler words like \"basically\" and \"um\": pause instead.");
 if(!enough&&M.n)imp.push("Enter what you said in each turn so clarity and content can be marked fairly.");
 return{v:RULES,cat:c,total:RUB.reduce((s,x)=>s+(c[x.k].score||0),0),good:good.slice(0,5),imp:imp.slice(0,5),plan:[],M:{n:M.n,talk:M.talk,share:M.share,fair:M.fair,first:M.first,longest:M.longest,dur:M.dur,tw}};
}

/* ---------- scorecard ---------- */
function band(p,n){const a=p/(n||RUB.length);return a>=9?["Excellent","ok"]:a>=7?["Good","ok"]:a>=5?["Satisfactory","mid"]:["Needs Improvement","low"]}
function day(){const m=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.max(1,Math.round((m(new Date())-m(GD_START))/864e5)+1)}
function ck(s,salt){let h=7;for(const ch of s+salt)h=(h*31+ch.charCodeAt(0))%1679616;return h.toString(36).toUpperCase().padStart(4,"0")}
function formLink(R){
 const d=day(),nm=String(st.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50),OF=outOf(R),pts=clamp(Math.round(R.total),0,OF),MO=WM.get("gd"),sc=WM.conv(pts,OF,MO);
 const topic=String(st.topic||"Group discussion").replace(/[\n\r|]/g," ").replace(/\s+/g," ").trim().slice(0,60);
 const det=marked(R).map(x=>x.short+" "+R.cat[x.k].score+"/"+x.max).join("; ")+(marked(R).length<RUB.length?"; "+RUB.filter(x=>!marked(R).includes(x)).map(x=>x.short).join(" and ")+" not marked: no words":"")+"; rubric total "+pts+" of "+OF+" = "+sc+" of "+MO+"; "+(st.ai?"AI scored, kept close to the measured marks":"Instant score")+"; rules v2"+"; spoke "+dur2(R.M.talk)+" in "+R.M.n+(R.M.n===1?" turn":" turns")+" of a "+dur2(R.M.dur)+" GD; group of "+(st.n||"?");
 const v={test:"GD: "+topic,day:String(d),name:nm,roll:String(st.roll||"").trim().slice(0,20),score:String(sc),of:String(MO),wrong:det,code:`GDS|${d}|${nm}|${sc}/${MO}|W:|${ck(d+"|"+nm.toLowerCase()+"|"+sc+"|","|gd-video")}`};
 const p=new URLSearchParams();for(const k in v)p.append("entry."+FORM.e[k],v[k]);p.append("submit","Submit");return FORM.url+"?"+p.toString();
}
function drawCard(){
 const R=st.ai||st.res,box=$("#gdCard");if(!R){box.hidden=true;return}
 const pts=R.total,OF=outOf(R)||TOTAL,[bl,bc]=band(pts,marked(R).length),M=R.M,d=M.dur||1,MO=WM.get("gd"),p=WM.conv(pts,OF,MO);
 const off=326.7*(1-p/MO);
 box.innerHTML=`<div class="sc-top"><div class="dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" stroke-width="10"/><circle cx="60" cy="60" r="52" fill="none" stroke="var(--gold)" stroke-width="10" stroke-linecap="round" stroke-dasharray="326.7" stroke-dashoffset="${off}" transform="rotate(-90 60 60)"/></svg><div><b>${p}</b><span>out of ${MO}</span></div></div>
 <div><h3>GD scorecard</h3><p class="small">${esc(WM.from(pts,OF,marked(R).length,RUB.length))}.</p><p class="who">${esc(st.name)}${st.roll?" · "+esc(st.roll):""}</p><p class="small">${esc(st.topic||"Group discussion")} · group of ${esc(st.n)} · ${new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}</p>
 <p><span class="pill ${bc}">${bl}</span> <span class="pill">${st.ai?"Scored by AI":"Instant score"}</span></p></div></div>
 <div class="facts4"><div><span>Spoke for</span><b>${dur2(M.talk)}</b></div><div><span>Share of GD</span><b>${Math.round(M.share*100)}%</b><small>fair share ${Math.round(M.fair*100)}%</small></div><div><span>Turns</span><b>${M.n}</b></div><div><span>First spoke at</span><b>${M.first==null?"–":fmt(M.first)}</b></div></div>
 <div class="tl" aria-label="Your turns across the GD">${(st.turns||[]).map(t=>`<i style="left:${t.s/d*100}%;width:${Math.max(.5,(t.e-t.s)/d*100)}%"></i>`).join("")}</div><div class="tlx small"><span>0:00</span><span>Your turns in gold</span><span>${fmt(d)}</span></div>
 <h4>Marks on the rubric</h4><div class="crit">${RUB.map(x=>{const c=R.cat[x.k]||{score:null,note:"Not marked."};if(c.score==null)return`<div class="cr"><div class="crh"><b>${esc(x.name)}</b><span>–<small> not marked</small></span></div><p class="small">${esc(c.note)}</p></div>`;const bi=bandIx(c.score);return`<div class="cr"><div class="crh"><b>${esc(x.name)}</b><span>${c.score}<small> / ${x.max} · ${BANDS[bi].n}</small></span></div><div class="crb"><i style="width:${c.score/x.max*100}%"></i></div>${bandsHTML(x,bi)}<p class="small">${esc(c.note)}</p></div>`}).join("")}</div>
 <div class="two"><div><h4>What went well</h4><ul>${(R.good.length?R.good:["You completed a GD and reviewed it. That is the first step."]).map(g=>`<li>${esc(g)}</li>`).join("")}</ul></div><div><h4>To improve</h4><ul>${(R.imp.length?R.imp:["Keep practising: aim for 4 to 6 short, well-linked turns."]).map(g=>`<li>${esc(g)}</li>`).join("")}</ul></div></div>
 ${R.plan&&R.plan.length?`<h4>Practise before your next GD</h4><ol>${R.plan.map(g=>`<li>${esc(g)}</li>`).join("")}</ol>`:""}
 <div class="acts"><a class="btn" id="gdSend" href="${esc(formLink(R))}" target="_blank" rel="noopener">Send my score to teacher</a>${sample&&!st.ai?`<button type="button" class="btn alt" id="gdAI">Get AI feedback</button>`:""}<button type="button" class="btn alt" id="gdEdit">Change my turns</button></div>
 <p class="small" id="gdAImsg" role="status"></p>
 <p class="small" id="gdSent">${st.sent?"✓ Score sent. If you changed anything after sending, send again.":"Sending opens a Google page for a moment to record your score."}</p>
 <p class="small hownote">${st.ai?"Claude marked this on your teacher's rubric from your words, your turn times, your own check"+(st.ai.pics?" and still pictures of you from the video.":"."):"Instant score on your teacher's rubric: participation is measured from the turns you marked; clarity and content come from the words you entered; listening and teamwork use your turns and your own check. The page can't hear the video, so enter your words as closely as you can."} ${marked(R).length<RUB.length?"Clarity and Content need what you said in each turn, so they are not marked: your "+MO+" marks come from the other criteria, scaled up. Add your words to be marked on all five.":""} Listening and Teamwork come from your own record of your turns, so they stop at 8. ${st.ai?"Claude's marks are kept within 2 marks of the page's own (3 for Clarity and Content), so the two never tell different stories.":""} <a href="${MARKING}#gd" target="_blank" rel="noopener">How your marks are worked out</a></p>`;
 box.hidden=false;
}
$("#gdCard").addEventListener("click",e=>{
 if(e.target.id==="gdSend"){st.sent=true;save();setTimeout(()=>{const s=$("#gdSent");if(s)s.textContent="✓ Score sent. If you changed anything after sending, send again."},300)}
 if(e.target.id==="gdEdit"){const m=$("#gdMan");if(m)m.open=true;$("#gdS4").scrollIntoView({behavior:"smooth"})}
 if(e.target.id==="gdAI")runAI();
});
$("#gdGo").addEventListener("click",()=>{
 const err=$("#gdErr");
 if(!String(st.name).trim()||!String(st.roll).trim()){err.textContent="Write your name and roll number in step 1.";$("#gd_"+(String(st.name).trim()?"roll":"name")).focus();return}
 if(!st.turns.length){err.textContent="Mark at least one turn when you spoke (step 4).";return}
 if(on!=null){addTurn(on,vid.currentTime);on=null;drawTalk()}
 err.textContent="";st.res=instant();st.ai=null;st.sent=false;save();drawCard();$("#gdCard").scrollIntoView({behavior:"smooth"});
});

/* ---------- AI feedback ---------- */
function seek(t){return new Promise((res,rej)=>{const to=setTimeout(()=>rej(new Error("seek")),8000);vid.addEventListener("seeked",()=>{clearTimeout(to);setTimeout(res,120)},{once:true});vid.currentTime=t})}
async function frames(max){
 if(!vid.videoWidth||max<1)return{blobs:[],times:[]};
 const T=st.turns,d=st.dur||vid.duration,times=[];
 const sp=T.map(t=>(t.s+t.e)/2),nS=Math.min(sp.length,Math.max(1,max-2));
 for(let i=0;i<nS;i++)times.push({t:sp[Math.floor(i*sp.length/nS)],speaking:true});
 const gaps=[];let prev=0;T.forEach(t=>{if(t.s-prev>20)gaps.push((prev+t.s)/2);prev=t.e});if(d-prev>20)gaps.push((prev+d)/2);
 for(let i=0;i<Math.min(gaps.length,max-times.length);i++)times.push({t:gaps[Math.floor(i*gaps.length/Math.min(gaps.length,max-times.length))],speaking:false});
 times.sort((a,b)=>a.t-b.t);
 const keep=vid.currentTime,blobs=[],ok=[];vid.pause();let fails=0;
 for(const x of times){if(fails>=2)break;try{await seek(clamp(x.t,0,d-0.2));const c=grab(1280);if(!c)continue;ring(c.getContext("2d"),c.width,c.height,st.mark);
   const b=await new Promise(r=>c.toBlob(r,"image/jpeg",0.82));if(b){blobs.push(b);ok.push(x)}}catch(e){fails++}}
 try{vid.currentTime=keep}catch(e){}
 return{blobs,times:ok};
}
async function runAI(){
 if(busy||!sample)return;busy=true;
 const b=$("#gdAI"),m=$("#gdAImsg");b.disabled=true;
 try{
  let lim=null;try{lim=await sample.limits()}catch(e){}
  const can=!!(lim&&lim.images)&&!!st.mark&&!!vid.videoWidth;
  let F={blobs:[],times:[]};
  if(can){m.textContent="Taking pictures of you from the video…";F=await frames(Math.min(8,lim.images.maxCount||8))}
  const R=st.res||instant();
  m.textContent="Claude is reading your GD. This can take up to a minute…";
  const turns=st.turns.map((t,i)=>`Turn ${i+1} (${fmt(t.s)} to ${fmt(t.e)}, ${Math.round(t.e-t.s)} s; student says they mainly: ${(KINDS.find(k=>k[0]===t.kind)||["",""])[1]}): ${String(t.text||"(nothing entered)").slice(0,1500)}`).join("\n");
  const pic=F.blobs.length?`\nYou also get ${F.blobs.length} still pictures from the GD video, in time order. The student is the person inside the gold ring. ${F.times.map((x,i)=>`Picture ${i+1}: at ${fmt(x.t)}, while the student was ${x.speaking?"speaking":"listening"}.`).join(" ")} Use them for Listening Skills and Teamwork/Respect: does the student look at and follow the speaker, stay attentive, and behave respectfully? If the ringed person is not clearly visible, ignore the pictures.`:`\nNo pictures are available.`;
  const self=SELF.map(([,t],i)=>`- ${t}: ${st.self[i]?"yes":"not ticked"}`).join("\n");
  const rub=RUB.map(x=>`- ${x.k} (${x.name}): ${BANDS.map((B,i)=>`${B.n} ${B.lo}-${B.hi}: ${x.b[i]}`).join("; ")}`).join("\n");
  const mk=marked(R),inst=mk.map(x=>`${x.k} ${R.cat[x.k].score}`).join(", "),noW=RUB.filter(x=>!mk.includes(x)).map(x=>x.k);
  const prompt=`You are a strict, fair examiner marking an engineering student's group discussion (GD) in an Indian college, for practice, on the teacher's rubric. Marks must follow evidence; your written feedback can be encouraging, in simple English.
GD topic: ${st.topic||"not given"}. Group size: ${st.n} people. GD length: ${dur2(R.M.dur)}.
Measured from the turns the student marked: spoke ${dur2(R.M.talk)} in ${R.M.n} turns (${Math.round(R.M.share*100)}% of the GD; fair share ${Math.round(R.M.fair*100)}%), first spoke at ${R.M.first==null?"never":fmt(R.M.first)}, longest turn ${dur2(R.M.longest)}.
The student's own record of what they said in each turn (typed or voice-typed by them afterwards, so it may be shortened; do not mark spelling or typing slips):
${turns}
The student's own check of how they listened and worked with the group:
${self}
${pic}
Teacher's rubric. Give each criterion a whole number from 1 to 10 using these bands:
${rub}
For clarity you cannot hear the audio: judge from the words entered, and say so briefly in the note.
Rules for fair marks: base each mark only on evidence above (the measured turns, the words entered, the pictures) and name that evidence in the note. Give 9 or 10 only when everything in the Excellent description is clearly shown; when unsure between two bands, choose the lower one. Do not reward length or politeness on their own. The student's own check and the kind of each turn are the student's own claims: they can support a mark but cannot by themselves earn more than 8. ${noW.length?`The student entered too few words, so do NOT mark ${noW.join(" or ")}: give score 0 for ${noW.length>1?"them":"it"}.`:""}
The page's instant marks from the same evidence are: ${inst}. Your mark for each part is kept within 2 of these (3 for clarity and content), so explain any difference in the note.
Reply with only JSON:
{"scores":{"part":{"score":0,"note":""},"clarity":{"score":0,"note":""},"listen":{"score":0,"note":""},"team":{"score":0,"note":""},"content":{"score":0,"note":""}},"strengths":[""],"improve":[""],"plan":[""]}
Each note is one sentence that refers to something the student actually said or did. strengths and improve: 2 to 4 items each; improve items say exactly what to do or say next time. plan: 3 short practice steps for the next GD.`;
  const opts={modelTier:"default"};if(F.blobs.length)opts.images=F.blobs;
  const d=await sample.json(prompt,opts);
  const s=d&&d.scores||{},cat={};
  RUB.forEach(x=>{const v=s[x.k],base=R.cat[x.k];
   if(!base||base.score==null){cat[x.k]={score:null,note:base?base.note:"Not marked."};return} // not marked by the page: Claude doesn't mark it either
   const w=x.k==="clarity"||x.k==="content"?3:2,top=x.k==="listen"||x.k==="team"?8:x.max;
   if(!v||typeof v.score!=="number"||!isFinite(v.score))cat[x.k]=Object.assign({},base);
   else cat[x.k]={score:clamp(Math.floor(v.score),Math.max(1,base.score-w),Math.min(top,base.score+w)),note:String(v.note||"").slice(0,300)}});
  const arr=a=>(Array.isArray(a)?a:[]).map(x=>String(x).slice(0,260)).filter(Boolean).slice(0,4);
  st.ai={v:RULES,cat,total:RUB.reduce((t,x)=>t+(cat[x.k].score||0),0),good:arr(d.strengths),imp:arr(d.improve),plan:arr(d.plan).slice(0,3),M:R.M,pics:F.blobs.length};
  if(!st.ai.good.length)st.ai.good=R.good;if(!st.ai.imp.length)st.ai.imp=R.imp;
  st.sent=false;save();drawCard();
  $("#gdAImsg").textContent=(F.blobs.length?"AI feedback added, using your words and "+F.blobs.length+" pictures of you.":can?"AI feedback added from your words.":"AI feedback added from your words. To include pictures of how you listen, open your video and tap yourself in step 4, then check again.")+" Send your new score to your teacher.";
 }catch(e){
  const c=e&&e.code;if(b)b.disabled=false;
  m.textContent=c==="not_granted"?"AI feedback needs your permission. Tap the button again and choose Allow.":c==="rate_limited"?"Too many requests right now. Try again in a few minutes.":c==="image_rejected"?"The pictures from this video couldn't be used. Try again without step 4, or with another video.":c==="session_expired"?"Sign in to Claude again, then try.":"AI feedback couldn't be finished. Your instant scorecard still counts. You can try again.";
 }finally{busy=false}
}

/* ---------- boot ---------- */
function bandsHTML(x,on){return`<div class="bands">${BANDS.map((B,i)=>`<div${i===on?' class="on"':""}><b>${i===on?"✓ ":""}${B.n} (${B.lo}–${B.hi})</b>${esc(x.b[i])}</div>`).join("")}</div>`}
function drawRub(){const MO=WM.get("gd"),e=WM.each(MO,RUB.length);$("#gdRub").innerHTML=RUB.map(x=>`<li><b>${esc(x.name)}</b><span>${e}</span>${bandsHTML(x,-1)}</li>`).join("")+`<li class="rubtot"><b>Total</b><span>${MO}</span></li>`;
 const t=$("#gdMoTab");if(t)t.innerHTML=WM.table(MO,GD_HOW,{partial:GD_PART})}
WM.control($("#gdMo"),"gd",()=>{drawRub();drawCard();window.dispatchEvent(new CustomEvent("wwmo",{detail:"gd"}))});
if(st.res&&st.res.v!==RULES&&st.turns&&st.turns.length){try{st.res=instant()}catch(e){st.res=null}}if(st.ai&&st.ai.v!==RULES)st.ai=null; // marked with the old rules: mark again
drawRub();fillForm();drawTurns();drawBar();drawTalk();drawCard();
if(st.turns.length&&!vid.getAttribute("src"))vmsg("Your marked turns are saved on this phone. Open the same video again to replay them or add more.");
(async()=>{const C=window.claude;if(!C||!C.use)return;try{sample=await C.use("sample")}catch(e){sample=null}
 $("#gdAInote").textContent=sample?"Signed in to Claude? After your instant score you can also get AI feedback, which also looks at pictures of you speaking and listening.":"";drawCard()})();
window.GDAPI=Object.freeze({get st(){return st},save,RUB,BANDS,TOTAL,MARKING,instant,marked,outOf,bandIx,fmt,dur2,esc,clamp,words,day,ck,FORM,
 apply(fn){fn(st);st.res=null;st.ai=null;save();fillForm();drawTurns();drawBar();drawCard();if(base)drawStill()},
 video:()=>vid});
window.addEventListener("claude:export",e=>{try{e.detail.setRows("#gdTurns",st.turns.map((t,i)=>({Turn:i+1,Start:fmt(t.s),End:fmt(t.e),"Mainly":(KINDS.find(k=>k[0]===t.kind)||["",""])[1],"What I said":t.text||""})))}catch(x){}});
}
