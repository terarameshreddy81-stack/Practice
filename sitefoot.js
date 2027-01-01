/* Wisdom & Words: the foot of every page. Shows how many visits the website has had and a feedback box.
   Visits: one shared count for the whole website, kept by the free Abacus counting service
   (abacus.jasoncameron.dev). A browser adds one visit the first time it opens any page in a sitting
   (a tab that stays open counts once); other pages in that sitting only read the count.
   The service gets the usual details of any web request (IP address, browser) and this counter's name, nothing else.
   Feedback: a star rating and a comment go to the teacher's results sheet through the same Google Form as the
   scores, as test "Feedback: <page>", score = stars out of 5, comment in the Wrong questions column. Counting
   started on 24 Dec 2026.
   Reviews (31 Dec 2026): reviews.json, copied by hand or by a scheduled task from the results sheet, is shown as
   "Student reviews" above the box: average stars and count from all feedback, and the comments (first name only)
   of students who left "Show my review on this website" ticked. That choice travels in the code as W:P. */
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
#wwFoot.after{border-top:0;margin-top:0;padding-top:4px}
#wwFoot .wwrev{max-width:900px}
#wwFoot .wwavg{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:6px 0 10px}
#wwFoot .wwavg b{font-size:34px;line-height:1;color:var(--accent,#8c1427)}
#wwFoot .wwst{color:#e2a72e;letter-spacing:2px;font-size:20px;white-space:nowrap}
#wwFoot .wwst i{color:#c9b8b0;font-style:normal}
#wwFoot .wwlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin:0;padding:0;list-style:none}
#wwFoot .wwlist li{background:var(--paper,#fff);border:1px solid var(--line,#e3d6c6);border-radius:10px;padding:12px 14px}
#wwFoot .wwlist q{display:block;margin:6px 0;font-size:15.5px;line-height:1.45;quotes:none;overflow-wrap:anywhere}
#wwFoot .wwmore{margin-top:10px;font:inherit;font-weight:700;font-size:15px;border-radius:8px;padding:8px 14px;cursor:pointer;border:2px solid var(--accent,#8c1427);background:transparent;color:var(--accent,#8c1427)}
#wwFoot .wwpub{display:flex;gap:8px;align-items:flex-start;font-weight:400;margin-top:10px}
#wwFoot .wwpub input{width:auto;flex:none;margin-top:4px}`;

function build(){
 if(document.getElementById("wwFoot"))return;
 const st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
 const box=document.createElement("section");box.id="wwFoot";box.setAttribute("aria-label","Visits and feedback");
 box.innerHTML=`<div class="wwfw">
 <div class="wwvis" id="wwVis" aria-live="polite"><span>Visits to this website:</span> <b id="wwVisN">…</b></div>
 <section class="wwrev" id="wwRev" aria-labelledby="wwRevH" hidden><h2 id="wwRevH">Student reviews</h2><div id="wwRevBody"></div></section>
 <form class="wwfb" id="wwFb" novalidate>
  <h2>Your feedback</h2>
  <p>Tell your teacher what helps you and what could be better.</p>
  <fieldset class="wwstars" id="wwStars"><legend>How useful is this website? <span class="small">(tap a star)</span></legend>
   ${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" aria-label="${n} star${n>1?"s":""}" aria-pressed="false">★</button>`).join("")}</fieldset>
  <label for="wwFbText">Your comments <span class="small">(optional)</span></label>
  <textarea id="wwFbText" rows="3" maxlength="350" placeholder="What did you like? What should be improved?"></textarea>
  <label class="wwpub"><input type="checkbox" id="wwFbPub" checked> <span>Show my stars, comment and first name in Student reviews on this website. <span class="small">Untick to send it to your teacher only.</span></span></label>
  <div id="wwFbWho"></div>
  <button type="submit" class="wwsend" id="wwFbGo">Send feedback</button>
  <div class="wwmsg" id="wwFbMsg" role="status"></div>
 </form></div>`;
 const ft=document.querySelector("body > footer, footer");
 if(ft&&ft.parentNode)ft.parentNode.insertBefore(box,ft.nextSibling);else document.body.appendChild(box);
 if(ft&&ft.parentNode)box.classList.add("after");
 // keep the box clear of anything fixed to the bottom of the screen (the Submit bar on the daily tests, the Chat with RR button)
 const pad=()=>{let h=0;document.querySelectorAll("body *").forEach(e=>{if(box.contains(e))return;const c=getComputedStyle(e);if(c.position==="fixed"&&c.display!=="none"&&c.visibility!=="hidden"){const r=e.getBoundingClientRect();if(r.height>0&&r.height<200&&r.width>60&&innerHeight-r.bottom>=-2&&innerHeight-r.bottom<48)h=Math.max(h,r.height+(innerHeight-r.bottom))}});box.style.paddingBottom=h?(h+30)+"px":""};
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
  const pub=box.querySelector("#wwFbPub").checked?"P":"";
  const vals={test:"Feedback: "+pg,day:d,name,roll,score:stars,of:5,wrong:text,code:`FDB|${d}|${name}|${stars}/5|W:${pub}|${ck(d+"|"+name.toLowerCase()+"|"+stars+"|"+pub,"|site-feedback")}`};
  const q=new URLSearchParams();for(const k in vals)q.append("entry."+FORM.e[k],vals[k]);
  const go=box.querySelector("#wwFbGo");go.disabled=true;msg("Sending…");
  try{await fetch(FORM.url,{method:"POST",mode:"no-cors",body:q});
   try{localStorage.setItem(FKEY,JSON.stringify({s:sig,t:Date.now()}))}catch(x){}
   msg(pub?"Thank you. Your feedback has been sent to your teacher. Your review shows in Student reviews once it has been checked, usually within a day.":"Thank you. Your feedback has been sent to your teacher only.");box.querySelector("#wwFbText").value="";stars=0;paint()}
  catch(x){msg("It couldn't be sent. Check your internet connection and try again.",true)}
  finally{go.disabled=false}});
 count();reviews();
}
/* Student reviews: reviews.json lists only reviews whose writers chose to show them, with first names only. */
const STAR=n=>{n=Math.max(0,Math.min(5,Math.round(n)));return `<span class="wwst" aria-hidden="true">${"★".repeat(n)}<i>${"★".repeat(5-n)}</i></span>`};
/* Live reviews (1 Jan 2027): the teacher's "public student reviews" Google Sheet holds only what may be shown
   (date, page, first name or "A student", stars, shared comment), worked out by a formula from the results sheet's
   "Public reviews" tab. It is read here through Google's sheet feed, so a new shared review shows within minutes.
   If the feed can't be read, the page falls back to reviews.json. */
const LIVE_SHEET="1WO-navKsJm8u3fzFwPkGY7H_vCKkxOWYRq9B8cxMvXY";
function liveReviews(){return new Promise(res=>{let done=false;const cb="wwRevCb"+Date.now().toString(36),sc=document.createElement("script");
 const end=v=>{if(done)return;done=true;try{delete window[cb]}catch(e){window[cb]=undefined}sc.remove();res(v)};
 window[cb]=o=>{try{if(!o||o.status!=="ok"||!o.table)return end(null);const lab=o.table.cols.map(c=>String(c.label||"").trim().toLowerCase());
   const ix=k=>lab.indexOf(k),I={date:ix("date"),page:ix("page"),name:ix("name"),stars:ix("stars"),comment:ix("comment")};if(I.stars<0||I.comment<0)return end(null);
   const val=(r,k)=>{const c=I[k]>=0&&r.c?r.c[I[k]]:null;return c&&c.v!=null?c.v:""};
   const rows=(o.table.rows||[]).map(r=>({date:String(val(r,"date")).slice(0,20),page:String(val(r,"page")).slice(0,40),name:String(val(r,"name")).slice(0,30),stars:Math.round(+val(r,"stars")),text:String(val(r,"comment")).slice(0,350)})).filter(x=>x.stars>=1&&x.stars<=5);
   if(!rows.length)return end(null);const avg=Math.round(rows.reduce((t,x)=>t+x.stars,0)/rows.length*10)/10;
   end({count:rows.length,average:avg,reviews:rows.filter(x=>x.text||x.name).map(x=>({...x,name:x.name||"A student"}))})}catch(e){end(null)}};
 sc.src="https://docs.google.com/spreadsheets/d/"+LIVE_SHEET+"/gviz/tq?sheet=reviews&headers=1&tqx=out:json;responseHandler:"+cb+"&t="+Math.floor(Date.now()/6e4);
 sc.onerror=()=>end(null);setTimeout(()=>end(null),7000);document.head.appendChild(sc)})}
async function reviews(){const sec=document.getElementById("wwRev"),body=document.getElementById("wwRevBody");if(!sec)return;
 let j=await liveReviews();
 if(!j){try{const r=await fetch("reviews.json?t="+Math.floor(Date.now()/6e5),{cache:"no-store"});if(!r.ok)throw 0;j=await r.json()}catch(e){return}}
 const list=(Array.isArray(j.reviews)?j.reviews:[]).filter(x=>x&&x.stars>=1&&x.stars<=5).slice(0,60),n=+j.count||0,avg=+j.average||0;
 if(!n&&!list.length)return;
 const card=x=>`<li>${STAR(x.stars)}<span class="small"> ${esc(x.stars)} of 5</span>${x.text?`<q>${esc(String(x.text).slice(0,350))}</q>`:""}<div class="small"><b>${esc(String(x.name||"A student").slice(0,30))}</b>${x.page?" · "+esc(String(x.page).slice(0,40)):""}${x.date?" · "+esc(String(x.date).slice(0,20)):""}</div></li>`;
 const SHOW=3;
 body.innerHTML=(n?`<div class="wwavg"><b>${avg.toFixed(1)}</b><span>${STAR(avg)}<br><span class="small">Average of ${n} student rating${n>1?"s":""}</span></span></div>`:"")+
  (list.length?`<ul class="wwlist" id="wwRevList">${list.slice(0,SHOW).map(card).join("")}</ul>${list.length>SHOW?`<button type="button" class="wwmore" id="wwRevMore">Show all ${list.length} reviews</button>`:""}`:`<p class="small">Comments that students choose to share will show here once they have been checked.</p>`);
 const mb=document.getElementById("wwRevMore");if(mb)mb.addEventListener("click",()=>{document.getElementById("wwRevList").innerHTML=list.map(card).join("");mb.remove()});
 sec.hidden=false}
async function count(){const n=document.getElementById("wwVisN"),vis=document.getElementById("wwVis");
 let first=false;try{first=!sessionStorage.getItem(SKEY)}catch(e){first=true}
 try{const r=await fetch(API+(first?"hit/":"get/")+NS+"/"+KEY,{cache:"no-store"});if(!r.ok)throw 0;const j=await r.json();
  if(typeof j.value!=="number")throw 0;if(first)try{sessionStorage.setItem(SKEY,"1")}catch(e){}
  n.textContent=j.value.toLocaleString("en-IN")}
 catch(e){vis.hidden=true}}
window.WWFootCount=count;
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();
