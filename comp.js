/* Wisdom & Words: Reading Comprehension questions. After a story, students answer 9 questions on it:
   main idea, three details, two inferences, two word meanings in context (one mark each, chosen from
   four answers) and one answer in their own words (two marks, marked by the key ideas it contains).
   Marked at once on the phone, with every right answer explained and short feedback. No sign-in needed.
   The score can be sent to the teacher's results form, like the other sections. Each new test gives a passage
   this phone hasn't had a test on yet, from all the stories and the extra passages at that level. */
{
const STORIES=window.WWStories||[],DATA=window.WWComp||{},RD=window.WWReading;
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const KEY="wwcomp-v1",START=new Date(2026,11,18),SALT="|story-comp",OF=10;
// 10 marks: all 9 questions (question 9 is worth 2). 5 marks: one question for each skill (1, 2, 5, 7 and 9), 1 mark each.
const WM=window.WWMarks,moNow=()=>WM?WM.get("comp"):10,QSET={10:[0,1,2,3,4,5,6,7,8],5:[0,1,4,6,8]},own2=mo=>mo===5?1:2;
const FORM={url:"https://docs.google.com/forms/d/e/1FAIpQLSf27nGBTSaXPm3oNCUIg54UTl640V_PtsIEx2Mp-8rW4gA6oQ/formResponse",e:{test:"977527692",day:"1554008553",name:"1813018062",roll:"1110208532",score:"353327640",of:"594372418",wrong:"2007703375",code:"1942176083"}};
const LVN={basic:"Basic",moderate:"Moderate",advanced:"Advanced"};
// question types, in the same order for every story, so the teacher's "most missed" list means the same skill
const TYPE=["main","detail","detail","detail","infer","infer","vocab","vocab","own"];
const TN={main:"Main idea",detail:"Detail",infer:"Inference",vocab:"Word meaning",own:"Your own words"};
const SK=[["main","Main idea",[1]],["detail","Details",[2,3,4]],["infer","Inference",[5,6]],["vocab","Word meaning",[7,8]],["own","Own words",[9]]];
const BANDS=["Excellent","Good","Satisfactory","Needs Improvement"],bandIx=s=>s>=9?0:s>=7?1:s>=5?2:3;
function ck(s,salt){let h=7;for(const ch of s+salt)h=(h*31+ch.charCodeAt(0))%1679616;return h.toString(36).toUpperCase().padStart(4,"0")}
function day(){const m=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.max(1,Math.round((m(new Date())-m(START))/864e5)+1)}
const words=t=>String(t||"").trim().split(/\s+/).filter(w=>/[a-z0-9]/i.test(w)).length;

let C={name:"",roll:"",a:{},hist:[],seen:{},cnt:{}};
try{const v=JSON.parse(localStorage.getItem(KEY)||"null");if(v&&typeof v==="object")C=Object.assign(C,v)}catch(e){}
if(!C.a||typeof C.a!=="object")C.a={};if(!Array.isArray(C.hist))C.hist=[];if(!C.seen||typeof C.seen!=="object")C.seen={};if(!C.cnt||typeof C.cnt!=="object")C.cnt={};
for(const [id,r] of Object.entries(C.a))if(r&&r.res&&!C.seen[id])C.seen[id]=r.res.at||1; // tests done before this change
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(C))}catch(e){}};
const cur=()=>{const st=RD&&RD.st;return st?STORIES.find(s=>s.id===st.story&&s.level===st.level)||null:null};
const rec=id=>C.a[id]||(C.a[id]={c:[],t:"",res:null});

/* the answer in their own words: one mark for each key idea it contains, up to 2 */
function markOwn(text,groups){
 const t=" "+String(text||"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ")+" ";
 const found=groups.map(g=>g.some(k=>{k=k.toLowerCase().replace(/[’']/g,"");return k.includes(" ")?t.includes(" "+k):new RegExp("\\s"+k.replace(/[^a-z0-9]/g,"")).test(t)}));
 const n=found.filter(Boolean).length;
 return{marks:words(text)<4?Math.min(n,1):Math.min(2,n),found};
}
function grade(s,r,mo){
 mo=mo===5?5:10;const set=QSET[mo],on=i=>set.includes(i),O2=own2(mo);
 const Q=DATA[s.id];const per=Q.q.map((q,i)=>on(i)&&r.c[i]===q[2]?1:0);
 const own=markOwn(r.t,Q.sa[2]);own.marks=Math.min(O2,own.marks);per.push(own.marks);
 const total=per.reduce((a,b)=>a+b,0),wrong=[];per.forEach((m,i)=>{if(on(i)&&m<(i===8?O2:1))wrong.push(i+1)});
 const skills=SK.map(([k,n,qs])=>{qs=qs.filter(q=>on(q-1));return{k,n,got:qs.reduce((a,q)=>a+per[q-1],0),of:qs.reduce((a,q)=>a+(q===9?O2:1),0),miss:qs.filter(q=>wrong.includes(q))}}).filter(x=>x.of);
 return{story:s.id,level:s.level,title:s.title,per,total,of:mo,qs:set.map(i=>i+1),wrong,skills,own,at:Date.now(),n:(C.cnt[s.level]||0)+1};
}

/* feedback from the marks (no sign-in needed) */
function feedback(R){
 const S=Object.fromEntries(R.skills.map(x=>[x.k,x])),qn=a=>a.length===1?"question "+a[0]:"questions "+a.slice(0,-1).join(", ")+" and "+a[a.length-1];
 const G={main:"You found the main idea of the story.",detail:"You picked out the facts from the story correctly.",infer:"You read between the lines and worked out what the story suggests.",vocab:"You worked out the meaning of words from the sentences around them.",own:"Your answer in your own words covered the key ideas."};
 const I={main:"For the main idea, think about what the whole story is about, not just one part of it. The title and the last few lines often help.",
  detail:`For ${qn(S.detail.miss)}, find the sentence in the story that gives the answer before you choose.`,
  infer:`For ${qn(S.infer.miss)}, the answer isn't written word for word. Ask yourself why a person acts or feels the way they do.`,
  vocab:`For ${qn(S.vocab.miss)}, read the whole sentence around the word and try each choice in its place.`,
  own:`In your own answer, ${R.own.marks===0?"use ideas from the story to explain":"add one more idea from the story"}. Compare it with the model answer under question 9.`};
 const T={main:"Before you look at the questions, say what the story is about in one sentence.",detail:"As you read, notice names, numbers and places, so you can find facts quickly later.",
  infer:"Stop at the end of each paragraph and ask: why did this happen, and how does the person feel?",vocab:"Keep a word list: write each new word with the sentence it came from and its meaning.",
  own:"Answer in a full sentence that uses the words of the question, then add a reason from the story."};
 const order=["main","detail","infer","vocab","own"].filter(k=>S[k]),full=order.filter(k=>S[k].got===S[k].of),part=order.filter(k=>S[k].got<S[k].of);
 const good=full.slice(0,2).map(k=>G[k]);
 if(good.length<2){const best=part.filter(k=>S[k].got>0).sort((a,b)=>S[b].got/S[b].of-S[a].got/S[a].of)[0];if(best)good.push(`You got ${S[best].got} of ${S[best].of} marks for ${S[best].n.toLowerCase()}.`)}
 if(!good.length)good.push("You finished every question. Read the explanations below to see how each answer is found.");
 const weak=part.slice().sort((a,b)=>S[a].got/S[a].of-S[b].got/S[b].of||order.indexOf(a)-order.indexOf(b));
 const fix=weak.slice(0,2).map(k=>I[k]);
 if(!fix.length)fix.push(R.level==="advanced"?"Try another Advanced story to keep this level.":"Try a story at the next level up.");
 if(fix.length<2)fix.push(R.total===(R.of||OF)?"Read the story aloud and record it, to practise your reading pace too.":R.level==="advanced"?"Answer the questions for another Advanced story to keep this level.":"When you score 9 or 10 again, try a story at the next level up.");
 return{good:good.slice(0,2),fix:fix.slice(0,2),tip:weak.length?T[weak[0]]:"Read one new story every few days, and answer the questions before you look back at the text."};
}

function formLink(R){
 const d=day(),nm=String(C.name||"").replace(/[|;\n\r]/g," ").replace(/\s+/g," ").trim().slice(0,50),RO=R.of||OF,sc=Math.max(0,Math.min(RO,R.total)),w=R.wrong.join(",");
 const F=feedback(R),own=String((C.a[R.story]||{}).t||"").replace(/[|\n\r]+/g," ").replace(/\s+/g," ").trim().slice(0,240);
 const det=`${R.title}; ${RO===5?"5-mark test (questions 1, 2, 5, 7 and 9); ":""}Missed: ${R.wrong.length?R.wrong.map(q=>"Q"+q+" "+TN[TYPE[q-1]].toLowerCase()).join(", "):"none"}; `+R.skills.map(x=>`${x.n} ${x.got}/${x.of}`).join(", ")+
  ` | Own words answer (${R.per[8]}/${own2(RO)}): "${own}" | Went well: ${F.good.join(" ")} | To improve: ${F.fix.join(" ")} | Tip: ${F.tip}`;
 const v={test:`Comprehension: ${LVN[R.level]}: ${R.title}`,day:String(d),name:nm,roll:String(C.roll||"").trim().slice(0,20),score:String(sc),of:String(RO),wrong:det.slice(0,1400),code:`CMP|${d}|${nm}|${sc}/${RO}|W:${w}|${ck(d+"|"+nm.toLowerCase()+"|"+sc+"|"+w,SALT)}`};
 const p=new URLSearchParams();for(const k in v)p.append("entry."+FORM.e[k],v[k]);p.append("submit","Submit");return FORM.url+"?"+p.toString();
}

/* ---------- markup: a new step after the story ---------- */
const after=$("#rdStoryStep");if(!after||!RD)throw new Error("Story Reading isn't on this page");
const li=document.createElement("li");li.className="gs";li.id="cmStep";
li.innerHTML=`<h3>Check your understanding</h3>
 <p class="small" id="cmIntro"></p>
 <div class="rubw" id="cmMoBox" style="margin-top:10px"><h4>How the marks work</h4><div id="cmMo"></div><div id="cmMoTab"></div></div>
 <form id="cmForm" novalidate></form>
 <div id="cmCard" hidden aria-live="polite"></div>
 <div id="cmHist"></div>`;
after.after(li);
function drawMo(mo){const t=$("#cmMoTab");if(!t)return;t.innerHTML=WM?WM.table(mo,mo===5?[["1. Main idea","Choose the answer that says what the whole passage is about.","1"],["2. Detail","Find the fact in the passage.","1"],["5. Inference","Work out what the passage suggests but doesn't say.","1"],["7. Word meaning","Work out a word's meaning from the sentence around it.","1"],["9. Your own words","Write one or two sentences: 1 mark when your answer has a key idea from the passage.","1"]]:[["1. Main idea","Choose the answer that says what the whole passage is about.","1"],["2 to 4. Details","Find each fact in the passage.","3"],["5 and 6. Inference","Work out what the passage suggests but doesn't say.","2"],["7 and 8. Word meaning","Work out each word's meaning from the sentence around it.","2"],["9. Your own words","Write one or two sentences: 1 mark for each key idea from the passage, up to 2.","2"]],{head:"Question",total:mo===5?"5 questions, one for each skill, 1 mark each. Questions 1, 2, 5 and 7 have four choices and one right answer.":"9 questions. Questions 1 to 8 have four choices and one right answer, 1 mark each; question 9 is worth 2."}):""}
if(WM)WM.control($("#cmMo"),"comp",()=>draw(),"Choose what your teacher asks for, before you answer.");

function qHTML(s,r,R){
 const Q=DATA[s.id],done=!!R,mo=R?(R.of||OF):moNow(),set=QSET[mo],O2=own2(mo);
 const mc=Q.q.map((q,i)=>{if(!set.includes(i))return"";const ch=r.c[i],ok=done&&ch===q[2];
  return`<fieldset class="cmq${done?(ok?" ok":" no"):""}" data-q="${i}"><legend><b>${i+1}.</b> ${esc(q[0])} <span class="cmt">${TN[TYPE[i]]}</span></legend>
  ${q[1].map((o,j)=>`<label class="cmo${done&&j===q[2]?" right":""}${done&&j===ch&&j!==q[2]?" wrongc":""}"><input type="radio" name="cm${i}" value="${j}"${ch===j?" checked":""}${done?" disabled":""}><span>${"ABCD"[j]}. ${esc(o)}</span></label>`).join("")}
  ${done?`<p class="cmwhy">${ok?"<b>Right.</b>":`<b>${ch==null?"Not answered.":"Not quite."}</b> The answer is ${"ABCD"[q[2]]}.`} ${esc(q[3])}</p>`:""}</fieldset>`}).join("");
 const sa=Q.sa,m=R?R.per[8]:0,full=m>=O2;
 return mc+`<fieldset class="cmq${done?(full?" ok":m===1?" half":" no"):""}"><legend><b>9.</b> ${esc(sa[0])} <span class="cmt">${TN.own} · ${O2===1?"1 mark":"2 marks"}</span></legend>
  <label class="small" for="cmOwn">Write one or two sentences.</label><textarea id="cmOwn" maxlength="600"${done?" readonly":""}>${esc(r.t||"")}</textarea>
  ${done?`<p class="cmwhy"><b>${m} out of ${O2}.</b> ${full?"Your answer has the key ideas.":m===1?"Your answer has one of the two key ideas.":"Your answer is missing the key ideas."} <b>A model answer:</b> ${esc(sa[1])}</p><p class="small">The page looks for the key ideas in your words. Your teacher can read your answer too.</p>`:""}</fieldset>
 ${done?"":`<div class="fgrid"><div class="fld"><label for="cm_name">Full name</label><input id="cm_name" autocomplete="name" maxlength="50" value="${esc(C.name)}"></div><div class="fld"><label for="cm_roll">Roll number</label><input id="cm_roll" autocomplete="off" maxlength="20" value="${esc(C.roll)}"></div></div>
 <div class="talkrow"><button type="submit" class="btn" id="cmSubmit">Check my answers</button><span class="err" id="cmErr" role="alert"></span></div>`}`;
}
function draw(){
 const s=cur(),form=$("#cmForm");
 if(!s||!DATA[s.id]){li.hidden=true;return}
 li.hidden=false;const r=rec(s.id),R=r.res&&r.res.story===s.id?r.res:null;
 const NX={basic:"moderate",moderate:"advanced"}[s.level],PN=RD&&RD.PASSN||6,RO=R?(R.of||OF):moNow(),PNo=Math.ceil(PN*RO/10-1e-9);
 $("#cmIntro").textContent=R?`You scored ${R.total} out of ${RO} on "${s.title}".`+(NX?(R.total>=PNo?` You scored ${RD&&RD.PASS_MARK||60}% or more, so the ${LVN[NX]} level is open for you.`:` Score ${PNo} or more out of ${RO} on a ${LVN[s.level]} story to open the ${LVN[NX]} level.`):"")+` The right answers are explained under each question. To take the test again, tap Take a new test: you get a new passage.`:(note?note+" ":"")+`Read "${s.title}" above, or listen to it, then answer ${RO===5?"these 5 questions (one for each skill: numbers 1, 2, 5, 7 and 9)":"these 9 questions"}. You can look back at the passage while you answer. ${RO} marks.`;note="";
 const mb=$("#cmMoBox");mb.hidden=!!R;if(!R)drawMo(RO);
 form.innerHTML=qHTML(s,r,R);drawCard();drawHist();
}
function drawCard(){
 const box=$("#cmCard"),s=cur(),r=s&&C.a[s.id],R=r&&r.res;
 if(!R||!s||R.story!==s.id){box.hidden=true;box.innerHTML="";return}
 const RO=R.of||OF,b=bandIx(Math.round(R.total*10/RO)),C2=2*Math.PI*54,F=feedback(R),tone=b<=1?"ok":b===2?"mid":"low";
 box.innerHTML=`<div class="sc-top"><div class="dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="54" fill="none" stroke="var(--tint)" stroke-width="12"/><circle cx="66" cy="66" r="54" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C2*R.total/RO} ${C2}" transform="rotate(-90 66 66)"/></svg><div><b>${R.total}</b><span>out of ${RO}</span></div></div>
 <div><h3>${esc(BANDS[b])}</h3><p class="who">${esc(C.name||"Your name")}${C.roll?" · "+esc(C.roll):""}</p><p>${esc(s.title)} · ${LVN[s.level]} comprehension</p><p><span class="pill ${tone}">${R.n>1?LVN[s.level]+" test "+R.n:"First "+LVN[s.level]+" test"}</span></p></div></div>
 <h4>Marks by skill</h4><div class="crit">${R.skills.map(x=>`<div class="cr"><div class="crh"><b>${esc(x.n)}</b><span>${x.got}<small>/${x.of}</small></span></div><div class="crb"><i style="width:${x.got/x.of*100}%"></i></div></div>`).join("")}</div>
 <div class="rdfb" style="margin-top:16px;padding:12px 16px;border-left:4px solid var(--gold);background:var(--tint);border-radius:8px"><h4>Feedback</h4><div class="two" style="margin-top:0"><div><h4>What went well</h4><ul>${F.good.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div><div><h4>To improve</h4><ul>${F.fix.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div><p><b>Tip for next time:</b> ${esc(F.tip)}</p><p class="small">Written by the page from your answers.</p></div>
 <div class="fgrid"><div class="fld"><label for="cm_name">Full name</label><input id="cm_name" autocomplete="name" maxlength="50" value="${esc(C.name)}"></div><div class="fld"><label for="cm_roll">Roll number</label><input id="cm_roll" autocomplete="off" maxlength="20" value="${esc(C.roll)}"></div></div>
 <div class="acts"><a class="btn" id="cmSend" href="${esc(formLink(R))}" target="_blank" rel="noopener">Send my score to teacher</a><button type="button" class="btn alt" id="cmNew">Take a new test (new passage)</button><button type="button" class="btn alt" id="cmNext">Choose another story</button></div>
 <p class="err" id="cmSendErr" role="alert"></p><p class="small" id="cmSent"></p>`;
 box.hidden=false;
}
function drawHist(){
 const h=C.hist;$("#cmHist").innerHTML=h.length?`<div class="rubw"><h3>My comprehension scores on this device</h3><ul class="rdh">${h.map(x=>`<li><span>${esc(x.d)}</span><b>${esc(x.t)}</b><span>${esc(x.l)}</span><span>${x.m}/${x.o||OF}</span></li>`).join("")}</ul></div>`:"";
}

/* ---------- events ---------- */
li.addEventListener("change",e=>{const s=cur();if(!s)return;const r=rec(s.id);if(r.res)return;
 const f=e.target.closest("fieldset[data-q]");if(f&&e.target.type==="radio"){r.c[+f.dataset.q]=+e.target.value;save()}});
li.addEventListener("input",e=>{const s=cur();if(!s)return;
 if(e.target.id==="cmOwn"&&!rec(s.id).res){rec(s.id).t=e.target.value.slice(0,600);save();return}
 if(e.target.id==="cm_name"||e.target.id==="cm_roll"){C[e.target.id==="cm_name"?"name":"roll"]=e.target.value;save();
  const R=rec(s.id).res,a=$("#cmSend");if(R&&a)a.href=formLink(R)}});
$("#cmForm").addEventListener("submit",e=>{e.preventDefault();const s=cur();if(!s)return;const r=rec(s.id),err=$("#cmErr");
 const SET=QSET[moNow()],miss=DATA[s.id].q.map((q,i)=>SET.includes(i)&&r.c[i]==null?i+1:0).filter(Boolean);
 if(miss.length){err.textContent=`Answer ${miss.length===1?"question "+miss[0]:"questions "+miss.join(", ")} first.`;const f=li.querySelector(`fieldset[data-q="${miss[0]-1}"]`);f&&f.scrollIntoView({block:"center",behavior:"smooth"});return}
 if(words(r.t)<3){err.textContent="Write your answer to question 9 in a sentence or two first.";$("#cmOwn").focus();return}
 r.res=grade(s,r,moNow());C.cnt[s.level]=r.res.n;C.seen[s.id]=r.res.at;C.best=C.best||{};C.best[s.level]=Math.max(+C.best[s.level]||0,Math.round(r.res.total*10/r.res.of)); // best kept out of 10, for unlocking levels
 C.hist=[{d:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"}),t:s.title,l:LVN[s.level],m:r.res.total,o:r.res.of}].concat(C.hist).slice(0,8);
 save();if(RD&&RD.levels)RD.levels();draw();$("#cmCard").scrollIntoView({behavior:"smooth",block:"start"});
});
li.addEventListener("click",e=>{const s=cur();if(!s)return;
 if(e.target.closest("#cmSend")){if(!String(C.name).trim()||!String(C.roll).trim()){e.preventDefault();$("#cmSendErr").textContent="Write your full name and roll number first.";const n=$("#cmCard #"+(String(C.name).trim()?"cm_roll":"cm_name"));n&&n.focus();return}
  $("#cmSendErr").textContent="";$("#cmSent").textContent="Your score opened in a new tab. If you see a Google Form, it has been sent. Your teacher needs it only once.";return}
 if(e.target.closest("#cmNew")){const P=pickNew(s.level,s.id);if(!P)return;C.a[P.s.id]={c:[],t:"",res:null};save();
  note=P.repeat?`You have done a test on every ${LVN[s.level]} passage on this phone, so this is the one you did longest ago. You could also try the next level.`:`A new ${LVN[s.level]} passage for your new test. Read it first, then answer the questions below it.`;
  RD.select(P.s.id);draw();const t=$("#rdStoryStep");t&&t.scrollIntoView({behavior:"smooth",block:"start"});return}
 if(e.target.closest("#cmNext")){const l=$("#rdList");l&&l.scrollIntoView({behavior:"smooth",block:"center"})}
});
/* a new test: a passage at the same level that this phone hasn't had a test on, chosen at random;
   when every one has been done, the one done longest ago */
function pickNew(level,not){
 const all=STORIES.filter(s=>s.level===level&&DATA[s.id]&&s.id!==not);if(!all.length)return null;
 const fresh=all.filter(s=>!C.seen[s.id]);
 if(fresh.length)return{s:fresh[Math.floor(Math.random()*fresh.length)],repeat:false};
 return{s:all.slice().sort((a,b)=>C.seen[a.id]-C.seen[b.id])[0],repeat:true};
}
let note="";
// the story changes when a level or story is chosen above
for(const id of ["#rdLv","#rdList"]){const el=$(id);el&&el.addEventListener("click",()=>setTimeout(draw,0))}
draw();
window.WWComp2=Object.freeze({markOwn,grade:(s,r)=>grade(s,r),feedback,formLink,ck,day,get C(){return C},draw,pickNew});
}
