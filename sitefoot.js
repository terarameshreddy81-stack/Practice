/* Wisdom & Words: the foot of every page. Shows how many visits the website has had and a feedback box.
   Visits: one shared count for the whole website, kept by the free Abacus counting service
   (abacus.jasoncameron.dev). A browser adds one visit the first time it opens any page in a sitting
   (a tab that stays open counts once); other pages in that sitting only read the count.
   The service gets the usual details of any web request (IP address, browser) and this counter's name, nothing else.
   Feedback: a star rating and a comment go to the teacher's results sheet through the same Google Form as the
   scores, as test "Feedback: <page>", score = stars out of 5, comment in the Wrong questions column. Counting
   started on 24 Dec 2026. */
(()=>{if(window.WWFoot)return;window.WWFoot=1;
const NS="terarameshreddy81-stack.github.io",KEY="practice-visits",API="https://abacus.jasoncameron.dev/";
const FORM={url:"https://docs.google.com/forms/d/e/1FAIpQLSf27nGBTSaXPm3oNCUIg54UTl640V_PtsIEx2Mp-8rW4gA6oQ/formResponse",e:{test:"977527692",day:"1554008553",name:"1813018062",roll:"1110208532",score:"353327640",of:"594372418",wrong:"2007703375",code:"1942176083"}};
const START=new Date(2026,11,24),SKEY="ww-visit-counted",FKEY="ww-feedback-last";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tidy=(s,n)=>String(s||"").replace(/[|\n\r\t]+/g," ").replace(/\s+/g," ").trim().slice(0,n);
function ck(s,salt){let h=7;for(const ch of s+salt)h=(h*31+ch.charCodeAt(0))%1679616;return h.toString(36).toUpperCase().padStart(4,"0")}
function day(){const m=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.max(1,Math.round((m(new Date())-m(START))/864e5)+1)}
const prof=()=>{try{return JSON.parse(localStorage.getItem("ww-student")||"{}")||{}}catch(e){return{}}};
const PAGES={"":"Home","index.html":"Home","english.html":"English Daily Test","cjp.html":"C, Java & Python Daily Test","mock.html":"Mock Interview","phonetics.html":"Phonetics Lab","lab.html":"Phonetics Lab Exam","listening.html":"Listening Skills Test","reading.html":"Reading & News","story.html":"Reading Comprehension","qbank.html":"Question Bank Answers","roju.html":"Roju English","marking.html":"How marks are worked out"};
const page=()=>{const f=(location.pathname.split("/").pop()||"").toLowerCase();return PAGES[f]||tidy(f.replace(/\.html?$/,""),40)||"Home"};

const CSS=`#wwFoot{border-top:3px solid var(--gold,#b8891f);margin-top:32px;padding:22px 0 30px;font-family:inherit;color:var(--ink,#2a0f14);background:transparent}
#wwFoot .wwfw{max-width:1180px;margin:0 auto;padding:0 max(5vw,16px);display:grid;gap:18px}
#wwFoot .wwvis{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:16px;color:var(--soft,#6e5a5d)}
#wwFoot .wwvis b{font-size:22px;color:var(--accent,#8c1427);font-variant-numeric:tabular-nums}
#wwFoot .wwfb{background:var(--paper,#fff);border:1px solid var(--line,#e3d6c6);border-top:4px solid var(--gold,#b8891f);border-radius:12px;padding:16px 18px;max-width:640px}
#wwFoot h2{font-family:Cinzel,Georgia,serif;font-size:20px;margin:0 0 4px;color:var(--accent,#8c1427)}
#wwFoot p{margin:0 0 10px;font-size:15px;line-height:1.45}
#wwFoot .wwstars{display:flex;gap:4px;margin:4px 0 10px;border:0;padding:0}
#wwFoot .wwstars legend{font-weight:700;font-size:15px;margin-bottom:4px;padding:0}
#wwFoot .wwstars button{font-size:30px;line-height:1;background:none;border:0;padding:4px 4px;cursor:pointer;color:#c9b8b0;touch-action:manipulation}
#wwFoot .wwstars button.on{color:#e2a72e}
#wwFoot label{display:block;font-weight:700;font-size:15px;margin:6px 0 4px}
#wwFoot textarea,#wwFoot input{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;border:1.5px solid #c9b8b0;border-radius:8px;background:var(--bg,#fffdf8);color:inherit}
#wwFoot .wwsend{margin-top:12px;font:inherit;font-weight:700;font-size:16px;border-radius:8px;padding:11px 18px;cursor:pointer;border:2px solid var(--accent,#8c1427);background:var(--accent,#8c1427);color:var(--onaccent,#fff)}
#wwFoot .wwsend[disabled]{opacity:.6;cursor:default}
#wwFoot .wwmsg{font-size:15px;margin-top:8px;min-height:1em}
#wwFoot .wwmsg.bad{color:#b3261e}
#wwFoot .small{font-size:13.5px;color:var(--soft,#6e5a5d)}
#wwFoot.after{border-top:0;margin-top:0;padding-top:4px}`;

function build(){
 if(document.getElementById("wwFoot"))return;
 const st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
 const box=document.createElement("section");box.id="wwFoot";box.setAttribute("aria-label","Visits and feedback");
 box.innerHTML=`<div class="wwfw">
 <div class="wwvis" id="wwVis" aria-live="polite"><span>Visits to this website:</span> <b id="wwVisN">…</b></div>
 <form class="wwfb" id="wwFb" novalidate>
  <h2>Your feedback</h2>
  <p>Tell your teacher what helps you and what could be better. Your feedback goes only to your teacher.</p>
  <fieldset class="wwstars" id="wwStars"><legend>How useful is this website? <span class="small">(tap a star)</span></legend>
   ${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" aria-label="${n} star${n>1?"s":""}" aria-pressed="false">★</button>`).join("")}</fieldset>
  <label for="wwFbText">Your comments <span class="small">(optional)</span></label>
  <textarea id="wwFbText" rows="3" maxlength="350" placeholder="What did you like? What should be improved?"></textarea>
  <div id="wwFbWho"></div>
  <button type="submit" class="wwsend" id="wwFbGo">Send feedback</button>
  <div class="wwmsg" id="wwFbMsg" role="status"></div>
 </form></div>`;
 const ft=document.querySelector("body > footer, footer");
 if(ft&&ft.parentNode)ft.parentNode.insertBefore(box,ft.nextSibling);else document.body.appendChild(box);
 if(ft&&ft.parentNode)box.classList.add("after");
 // keep the box clear of a bar fixed to the bottom of the screen (the Submit bar on the daily tests)
 const pad=()=>{let h=0;document.querySelectorAll("body *").forEach(e=>{if(box.contains(e))return;const c=getComputedStyle(e);if(c.position==="fixed"&&c.display!=="none"&&c.visibility!=="hidden"){const r=e.getBoundingClientRect();if(r.height>0&&r.height<200&&r.width>innerWidth*.6&&Math.abs(r.bottom-innerHeight)<4)h=Math.max(h,r.height)}});box.style.paddingBottom=h?(h+30)+"px":""};
 setTimeout(pad,300);setTimeout(pad,2000);addEventListener("resize",()=>setTimeout(pad,100));
 let stars=0;const sb=[...box.querySelectorAll("#wwStars button")];
 const paint=()=>sb.forEach(b=>{const on=+b.dataset.n<=stars;b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(+b.dataset.n===stars))});
 sb.forEach(b=>b.addEventListener("click",()=>{stars=+b.dataset.n;paint();msg("")}));
 const who=()=>{const v=prof(),w=box.querySelector("#wwFbWho");
  if(tidy(v.name,50).length>=2){w.innerHTML=`<p class="small" style="margin-top:8px">Sent as <b>${esc(tidy(v.name,50))}</b>${v.college?" · "+esc(tidy(v.college,80)):""}.</p>`}
  else if(!w.querySelector("input")){w.innerHTML=`<label for="wwFbName">Your name <span class="small">(optional)</span></label><input id="wwFbName" maxlength="50" autocomplete="name">`}};
 who();
 const m=box.querySelector("#wwFbMsg");function msg(t,bad){m.textContent=t;m.classList.toggle("bad",!!bad)}
 box.querySelector("#wwFb").addEventListener("submit",async e=>{e.preventDefault();
  if(!stars){msg("Please tap a star first.",true);return}
  const text=tidy(box.querySelector("#wwFbText").value,350),v=prof(),ni=box.querySelector("#wwFbName");
  const name=tidy(v.name,50)||tidy(ni&&ni.value,50)||"Anonymous",d=day(),pg=page();
  const sig=[pg,stars,text].join("|");try{const l=JSON.parse(localStorage.getItem(FKEY)||"{}");if(l.s===sig&&Date.now()-l.t<6e5){msg("Thank you. This feedback was already sent.");return}}catch(x){}
  const parts=[tidy(v.roll,20),v.email||"",tidy(v.college,80)];if(v.branch||v.year)parts.push(tidy(v.branch,40),["I","II","III","IV"].includes(v.year)?v.year:"");
  const roll=(v.email||v.college)?parts.join(" | "):tidy(v.roll,20);
  const vals={test:"Feedback: "+pg,day:d,name,roll,score:stars,of:5,wrong:text,code:`FDB|${d}|${name}|${stars}/5|W:|${ck(d+"|"+name.toLowerCase()+"|"+stars+"|","|site-feedback")}`};
  const q=new URLSearchParams();for(const k in vals)q.append("entry."+FORM.e[k],vals[k]);
  const go=box.querySelector("#wwFbGo");go.disabled=true;msg("Sending…");
  try{await fetch(FORM.url,{method:"POST",mode:"no-cors",body:q});
   try{localStorage.setItem(FKEY,JSON.stringify({s:sig,t:Date.now()}))}catch(x){}
   msg("Thank you. Your feedback has been sent to your teacher.");box.querySelector("#wwFbText").value="";stars=0;paint()}
  catch(x){msg("It couldn't be sent. Check your internet connection and try again.",true)}
  finally{go.disabled=false}});
 count();
}
async function count(){const n=document.getElementById("wwVisN"),vis=document.getElementById("wwVis");
 let first=false;try{first=!sessionStorage.getItem(SKEY)}catch(e){first=true}
 try{const r=await fetch(API+(first?"hit/":"get/")+NS+"/"+KEY,{cache:"no-store"});if(!r.ok)throw 0;const j=await r.json();
  if(typeof j.value!=="number")throw 0;if(first)try{sessionStorage.setItem(SKEY,"1")}catch(e){}
  n.textContent=j.value.toLocaleString("en-IN")}
 catch(e){vis.hidden=true}}
window.WWFootCount=count;
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();
