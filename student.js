/* Wisdom & Words: the student types their name and roll number once on this website. Every section's
   name and roll number boxes are filled in from it, and a change in any of them updates all the others.
   Kept only in this browser, on this device. */
{
const KEY="ww-student",NAME=["sname","gd_name","jam_name","ph_name","rd_name","cm_name","fName","ww_name"],ROLL=["sroll","gd_roll","jam_roll","ph_roll","rd_roll","cm_roll","fRoll","ww_roll"];
const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){return{}}};
const put=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}};
let busy=false;
function fill(){const v=get();if(busy)return;busy=true;
 [[NAME,v.name],[ROLL,v.roll]].forEach(([ids,val])=>{if(!val)return;ids.forEach(id=>{const e=document.getElementById(id);if(e&&!e.value&&!e.readOnly&&!e.disabled){e.value=val;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))}})});
 busy=false}
document.addEventListener("input",e=>{if(busy)return;const id=e.target&&e.target.id;if(!id)return;
 const v=get();if(NAME.includes(id))v.name=String(e.target.value).slice(0,50);else if(ROLL.includes(id))v.roll=String(e.target.value).slice(0,20);else return;put(v)},true);
window.WWStudent={get,put,fill};
let t=null;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(fill,60)}).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",fill);else fill();
setTimeout(fill,400);
}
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
