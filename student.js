/* Wisdom & Words: the student types their name and roll number once on this website. Every section's
   name and roll number boxes are filled in from it, and a change in any of them updates all the others.
   Kept only in this browser, on this device. */
{
const KEY="ww-student",NAME=["sname","gd_name","jam_name","ph_name","rd_name","fName","ww_name"],ROLL=["sroll","gd_roll","jam_roll","ph_roll","rd_roll","fRoll","ww_roll"];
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
