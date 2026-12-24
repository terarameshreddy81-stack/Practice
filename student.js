/* Wisdom & Words: student details. Before any section opens, the student gives their full name, email ID and
   college (and roll number, if they have one). They are kept on this device, so a student enters them once,
   fill every section's name and roll number boxes, and go with every score sent to the teacher's results sheet
   (packed into the sheet's Roll number column as "roll | email | college | branch | year"). Branch and year were added on 21 Dec 2026;
   a student whose saved details have no branch or year is asked for just those once. */
(()=>{if(window.WWProfile)return;
const KEY="ww-student",ROLL_ENTRY="entry.1110208532",FR=/docs\.google\.com\/forms\/.*formResponse/;
const NAME=["sname","gd_name","jam_name","ph_name","rd_name","cm_name","fName","ww_name"],ROLL=["sroll","gd_roll","jam_roll","ph_roll","rd_roll","cm_roll","fRoll","ww_roll"],MAIL=["fMail"];
const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){return{}}};
const put=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}};
const tidy=(s,n)=>String(s||"").replace(/[|\n\r\t]+/g," ").replace(/\s+/g," ").trim().slice(0,n);
const okMail=s=>/^[^\s@|]+@[^\s@|]+\.[a-z]{2,}$/i.test(String(s||"").trim());
const YEARS=["I","II","III","IV"],BRANCHES=["CSE","CSE (AI & ML)","CSE (Data Science)","CSE (Cyber Security)","AI & DS","IT","ECE","EEE","Mechanical","Civil","Chemical"];
const hasBY=v=>tidy(v.branch,40).length>=2&&YEARS.includes(v.year);
const complete=v=>tidy(v.name,50).length>=2&&okMail(v.email)&&tidy(v.college,80).length>=3&&hasBY(v);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let busy=false;
function setField(e,val,force){if(!e||e.readOnly||e.disabled)return;if(e.value&&!force)return;if(e.value===val)return;e.value=val;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))}
function fill(old){const v=get();if(busy)return;busy=true;
 [[NAME,v.name,old&&old.name],[ROLL,v.roll,old&&old.roll],[MAIL,v.email,old&&old.email]].forEach(([ids,val,was])=>{if(!val)return;ids.forEach(id=>{const e=document.getElementById(id);if(e)setField(e,val,!!old&&(e.value===was))})});
 busy=false}
document.addEventListener("input",e=>{if(busy)return;const id=e.target&&e.target.id;if(!id)return;
 const v=get();if(NAME.includes(id))v.name=tidy(e.target.value,50);else if(ROLL.includes(id))v.roll=tidy(e.target.value,20);else if(MAIL.includes(id)&&okMail(e.target.value))v.email=String(e.target.value).trim().toLowerCase();else return;put(v);bar()},true);

/* Every score link to the Google Form carries the email and college in the Roll number answer. */
function pack(href){try{if(!FR.test(href))return href;const v=get();if(!v.email&&!v.college)return href;const u=new URL(href);
 const cur=u.searchParams.get(ROLL_ENTRY)||"",roll=tidy(cur.split(" | ")[0],20)||tidy(v.roll,20),parts=[roll,v.email||"",tidy(v.college,80)];
 if(v.branch||v.year)parts.push(tidy(v.branch,40),YEARS.includes(v.year)?v.year:"");const want=parts.join(" | ");
 if(cur===want)return href;u.searchParams.set(ROLL_ENTRY,want);return u.toString()}catch(e){return href}}
function packAll(){document.querySelectorAll('a[href*="formResponse"]').forEach(a=>{const h=pack(a.href);if(h!==a.href)a.setAttribute("href",h)})}
const onClick=e=>{const a=e.target&&e.target.closest&&e.target.closest("a");if(a&&a.href&&FR.test(a.href)){const h=pack(a.href);if(h!==a.href)a.setAttribute("href",h)}};
window.addEventListener("click",onClick,true);window.addEventListener("click",onClick,false);

/* The form that asks for the details, and the line that shows them. */
const WWLOGO=(()=>{try{return new URL("logo.jpg",document.currentScript.src).href}catch(e){return "logo.jpg"}})();
const CSS=`#wwGate{position:fixed;inset:0;z-index:2147483000;background:rgba(30,12,14,.62);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 14px;font-family:inherit}
#wwGate[hidden]{display:none}
#wwGate .wwg{background:#fffdf8;color:#2b1d1f;max-width:440px;width:100%;border-radius:14px;padding:0 20px 18px;box-shadow:0 18px 50px rgba(0,0,0,.35);margin:auto 0;overflow:hidden}
#wwGate .wwhead{display:flex;gap:14px;align-items:center;margin:0 -20px 16px;padding:18px 20px;background:radial-gradient(120% 140% at 0% 0%,#a01b33 0%,#6e0c1c 55%,#4a0812 100%);border-bottom:4px solid #f0cf7a;color:#fff8ea}
#wwGate .wwhead img{flex:none;width:68px;height:68px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 3px #f0cf7a,0 0 0 5px #4a0812,0 6px 16px rgba(0,0,0,.35)}
#wwGate .wwhead .wweb{font-family:Cinzel,Georgia,serif;font-weight:700;font-size:12.5px;letter-spacing:.02em;color:#f0cf7a}
#wwGate .wwhead .wwtt{font-family:Cinzel,Georgia,serif;font-weight:700;font-size:21px;line-height:1.15;color:#fff}
#wwGate .wwhead .wwtag{font-family:"Cormorant Garamond",Georgia,serif;font-style:italic;font-weight:600;font-size:16px;color:#f0cf7a}
#wwGate h2{margin:0 0 6px;font-size:22px;line-height:1.25;color:#7a1f2b}
#wwGate p{margin:0 0 12px;font-size:15px;line-height:1.45}
#wwGate label{display:block;font-weight:700;font-size:15px;margin:12px 0 4px}
#wwGate label small{font-weight:400;color:#6b5b5d}
#wwGate input,#wwGate select{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px 12px;border:1.5px solid #c9b8b0;border-radius:8px;background:#fff;color:#2b1d1f}
#wwGate input[hidden]{display:none}
#wwGate select{appearance:auto}
#wwGate input:focus,#wwGate select:focus{outline:3px solid #e2b04a;border-color:#7a1f2b}
#wwGate input[aria-invalid=true],#wwGate select[aria-invalid=true]{border-color:#b3261e}
#wwGate .wwerr{color:#b3261e;font-size:14px;margin:4px 0 0;min-height:0}
#wwGate .wwnote{font-size:13.5px;color:#5c4a4c;background:#f6efe4;border-radius:8px;padding:9px 11px;margin:14px 0 0}
#wwGate .wwrow{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
#wwGate button{font:inherit;font-weight:700;font-size:16px;border-radius:8px;padding:12px 18px;cursor:pointer;border:2px solid #7a1f2b;touch-action:manipulation}
#wwGate .go{background:#7a1f2b;color:#fff;flex:1 1 auto}
#wwGate .no{background:#fff;color:#7a1f2b}
#wwBar{font-size:13.5px;line-height:1.4;background:#f6efe4;color:#3b2a2c;border-bottom:1px solid #e3d6c6;padding:6px 14px;text-align:center}
#wwBar b{font-weight:700}
#wwBar button{font:inherit;font-size:13.5px;background:none;border:0;color:#7a1f2b;text-decoration:underline;cursor:pointer;padding:2px 4px;margin-left:4px}
html.wwlock,html.wwlock body{overflow:hidden}`;
let gate=null,prevFocus=null;
function css(){if(document.getElementById("wwCSS"))return;const st=document.createElement("style");st.id="wwCSS";st.textContent=CSS;document.head.appendChild(st)}
function build(){if(gate)return;css();
 gate=document.createElement("div");gate.id="wwGate";gate.hidden=true;gate.setAttribute("role","dialog");gate.setAttribute("aria-modal","true");gate.setAttribute("aria-labelledby","wwGateH");
 gate.innerHTML=`<form class="wwg" novalidate><div class="wwhead"><img src="${WWLOGO}" alt="Wisdom &amp; Words logo" width="68" height="68"><div><div class="wweb">Wisdom &amp; Words · by RR</div><div class="wwtt">Student Practice Hub</div><div class="wwtag">Learn. Speak. Grow.</div></div></div><h2 id="wwGateH">Your details</h2><p>Please fill these in before you start. You enter them once on this device.</p>
<label for="wwgName">Full name</label><input id="wwgName" autocomplete="name" maxlength="50" required><p class="wwerr" id="wwgNameE"></p>
<label for="wwgMail">Email ID</label><input id="wwgMail" type="email" inputmode="email" autocomplete="email" maxlength="80" required placeholder="name@example.com"><p class="wwerr" id="wwgMailE"></p>
<label for="wwgCol">College</label><input id="wwgCol" autocomplete="organization" maxlength="80" required placeholder="Your college's name"><p class="wwerr" id="wwgColE"></p>
<label for="wwgBr">Branch</label><select id="wwgBr" required><option value="">Choose your branch</option>${BRANCHES.map(b=>`<option>${esc(b)}</option>`).join("")}<option value="__other">Other (write it below)</option></select><input id="wwgBrO" maxlength="40" placeholder="Write your branch, for example MBA" aria-label="Your branch" hidden><p class="wwerr" id="wwgBrE"></p>
<label for="wwgYr">Year</label><select id="wwgYr" required><option value="">Choose your year</option>${YEARS.map(y=>`<option value="${y}">Year ${y}</option>`).join("")}</select><p class="wwerr" id="wwgYrE"></p>
<label for="wwgRoll">Roll number <small>(if you have one)</small></label><input id="wwgRoll" autocomplete="off" maxlength="20">
<p class="wwnote">Your name, email ID, college, branch and year go to your teacher's results sheet with your scores.</p>
<div class="wwrow"><button type="submit" class="go">Save and start</button><button type="button" class="no" id="wwgCancel" hidden>Cancel</button></div></form>`;
 document.body.appendChild(gate);
 const f=gate.querySelector("form"),$=id=>gate.querySelector("#"+id);
 f.addEventListener("submit",e=>{e.preventDefault();
  const n=tidy($("wwgName").value,50),m=String($("wwgMail").value).trim().toLowerCase(),c=tidy($("wwgCol").value,80),r=tidy($("wwgRoll").value,20);
  const bs=$("wwgBr").value,b=bs==="__other"?tidy($("wwgBrO").value,40):bs,y=$("wwgYr").value;
  const errs=[["wwgName",n.length<2?"Please write your full name.":""],["wwgMail",!m?"Please write your email ID.":!okMail(m)?"This email ID doesn't look right. It should be like name@gmail.com.":""],["wwgCol",c.length<3?"Please write your college's name.":""],[bs==="__other"?"wwgBrO":"wwgBr",!bs?"Please choose your branch.":b.length<2?"Please write your branch.":""],["wwgYr",YEARS.includes(y)?"":"Please choose your year."]];
  let first=null;$("wwgBrO").removeAttribute("aria-invalid");errs.forEach(([id,t])=>{$(id).setAttribute("aria-invalid",String(!!t));$((id==="wwgBrO"?"wwgBr":id)+"E").textContent=t;if(t&&!first)first=$(id)});
  if(first){first.focus();return}
  const old=get(),v=Object.assign({},old,{name:n,email:m,college:c,roll:r,branch:b,year:y});put(v);close();fill(old);packAll();bar()});
 $("wwgBr").addEventListener("change",()=>{const o=$("wwgBr").value==="__other";$("wwgBrO").hidden=!o;if(o)$("wwgBrO").focus()});
 $("wwgCancel").addEventListener("click",()=>{if(complete(get()))close()});
 gate.addEventListener("keydown",e=>{if(e.key==="Escape"&&complete(get()))close();if(e.key==="Tab"){const q=[...gate.querySelectorAll("input:not([hidden]),select,button:not([hidden])")],i=q.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();q[q.length-1].focus()}else if(!e.shiftKey&&i===q.length-1){e.preventDefault();q[0].focus()}}})}
function open(edit){build();if(!gate.hidden)return;const v=get(),$=id=>gate.querySelector("#"+id);
 $("wwgName").value=v.name||"";$("wwgMail").value=v.email||"";$("wwgCol").value=v.college||"";$("wwgRoll").value=v.roll||"";
 const vb=tidy(v.branch,40),known=BRANCHES.includes(vb);$("wwgBr").value=!vb?"":known?vb:"__other";$("wwgBrO").value=known?"":vb;$("wwgBrO").hidden=!vb||known;$("wwgYr").value=YEARS.includes(v.year)?v.year:"";
 gate.querySelectorAll("[aria-invalid]").forEach(e=>e.removeAttribute("aria-invalid"));
 const onlyBY=!edit&&!hasBY(v)&&complete(Object.assign({},v,{branch:"xx",year:"I"}));
 gate.querySelectorAll(".wwerr").forEach(e=>e.textContent="");$("wwgCancel").hidden=!(edit&&complete(v));
 gate.querySelector("h2").textContent=edit?"Change your details":onlyBY?"Add your branch and year":"Your details";
 gate.querySelector("h2").nextElementSibling.textContent=onlyBY?"Please choose your branch and year. Your other details are already filled in.":"Please fill these in before you start. You enter them once on this device.";
 gate.querySelector(".go").textContent=edit?"Save":"Save and start";
 prevFocus=document.activeElement;gate.hidden=false;document.documentElement.classList.add("wwlock");
 setTimeout(()=>{const first=[$("wwgName"),$("wwgMail"),$("wwgCol"),$("wwgBr"),$("wwgYr")].find(e=>!e.value)||$("wwgName");try{first.focus({preventScroll:true})}catch(e){}},60)}
function close(){if(!gate)return;gate.hidden=true;document.documentElement.classList.remove("wwlock");try{prevFocus&&prevFocus.focus&&prevFocus.focus({preventScroll:true})}catch(e){}}
/* The teacher's own view of a test (claude.ai pages) needs no student details. */
const teacherView=()=>{const t=document.getElementById("teacher");return !!(t&&!t.classList.contains("hide")&&!t.hidden&&t.offsetParent!==null)};
function bar(){const v=get();let b=document.getElementById("wwBar");if(!complete(v)||teacherView()){if(b&&!b.hidden)b.hidden=true;return}css();
 if(!b){b=document.createElement("div");b.id="wwBar";document.body.insertBefore(b,document.body.firstChild)}
 const h=`<span>You: <b>${esc(v.name)}</b> · ${esc(v.college)} · ${esc(tidy(v.branch,40))}, Year ${esc(v.year)} · ${esc(v.email)}</span><button type="button" id="wwBarEd">Change details</button>`;
 if(b.hidden)b.hidden=false;if(b.dataset.h!==h){b.dataset.h=h;b.innerHTML=h;b.querySelector("#wwBarEd").addEventListener("click",()=>open(true))}}
function check(){if(!document.body)return;const v=get();
 if(teacherView()){if(gate&&!gate.hidden&&!complete(v))close();bar();return}
 if(!complete(v))open(false);bar()}
window.WWProfile={get,put,fill,complete,open:()=>open(true),pack};
window.WWStudent=window.WWStudent||{get,put,fill};
let t=null;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(()=>{fill();packAll();if(!gate||gate.hidden)check()},80)}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden","href"]});
const start=()=>{fill();packAll();check()};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
setTimeout(()=>{fill();packAll();check()},400);
})();

/* Wisdom & Words: send once. Each tap on a link that sends a score to the teacher's Google Form adds a row to the results sheet.
If this phone already sent exactly the same score, the first tap only asks; a second tap within 6 seconds sends it again. */
(()=>{if(window.__wwOnce)return;window.__wwOnce=1;
const K="ww-sent",isSend=a=>a&&a.href&&/docs\.google\.com\/forms\/.*formResponse/.test(a.href);
const h=s=>{let x=5381;for(let i=0;i<s.length;i++)x=(x*33^s.charCodeAt(i))>>>0;return x.toString(36)};
const get=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return {}}};
const put=m=>{try{const now=Date.now(),e=Object.entries(m).filter(([,t])=>now-t<30*864e5).sort((a,b)=>b[1]-a[1]).slice(0,300);localStorage.setItem(K,JSON.stringify(Object.fromEntries(e)))}catch(e){}};
document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a");if(!isSend(a)||a.classList.contains("subBtn"))return;
  const k=h(a.href),m=get();if(!m[k]||a.dataset.wwArm)return;
  e.preventDefault();e.stopImmediatePropagation();a.dataset.wwArm="1";const was=a.textContent;a.textContent="Already sent. Tap again to send once more";
  setTimeout(()=>{if(a.isConnected&&a.dataset.wwArm){delete a.dataset.wwArm;a.textContent=was}},6000)},true);
window.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a");if(!isSend(a)||e.defaultPrevented)return;
  const m=get();m[h(a.href)]=Date.now();put(m);if(a.dataset.wwArm){delete a.dataset.wwArm;setTimeout(()=>{if(a.isConnected&&/^Already sent/.test(a.textContent))a.textContent="Sent again"},50)}});
})();
