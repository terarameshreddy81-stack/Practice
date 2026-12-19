/* Wisdom & Words: the shared helpers the hub's gd.js gives other sections (names, marks, the results form),
   for pages that run outside the hub. Values are the same as in gd.js, so scores reach the same results sheet. */
{
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const BANDS=[{n:"Excellent",lo:9,hi:10},{n:"Good",lo:7,hi:8},{n:"Satisfactory",lo:5,hi:6},{n:"Needs Improvement",lo:1,hi:4}];
const bandIx=s=>s>=9?0:s>=7?1:s>=5?2:3;
const dur2=t=>{t=Math.round(t||0);const m=Math.floor(t/60),s=t%60;return m?(m+" min"+(s?" "+s+" s":"")):s+" s"};
const words=s=>String(s||"").toLowerCase().match(/[a-z0-9']+/g)||[];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const GD_START=new Date(2026,11,17);
function day(){const m=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.max(1,Math.round((m(new Date())-m(GD_START))/864e5)+1)}
function ck(s,salt){let h=7;for(const ch of s+salt)h=(h*31+ch.charCodeAt(0))%1679616;return h.toString(36).toUpperCase().padStart(4,"0")}
const FORM={url:"https://docs.google.com/forms/d/e/1FAIpQLSf27nGBTSaXPm3oNCUIg54UTl640V_PtsIEx2Mp-8rW4gA6oQ/formResponse",e:{test:"977527692",day:"1554008553",name:"1813018062",roll:"1110208532",score:"353327640",of:"594372418",wrong:"2007703375",code:"1942176083"}};
window.GDAPI=Object.freeze({BANDS,bandIx,dur2,esc,clamp,words,day,ck,FORM});
}
