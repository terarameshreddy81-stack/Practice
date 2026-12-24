/* Wisdom & Words: one way of giving marks for GD, JAM & Impromptu, Reading & News and Reading Comprehension.
   Like the Phonetics Lab Exam, every result is out of 5 or out of 10, never 20, 30 or 50.
   The student (or the teacher, with ?mo=5 or ?mo=10 in the link) picks 5 or 10; the choice is kept on this device
   for each test. Each criterion is still judged from 1 to 10 on the teacher's band rubric, and counts for an equal
   share of the 5 or 10 marks. Criteria that can't be marked (for example Clarity and Content without the words)
   are left out and the others are scaled to the same total, and the result says so. */
{
const OK=[5,10],DEF=10;
const url=(()=>{try{const v=+new URLSearchParams(location.search).get("mo");return OK.includes(v)?v:0}catch(e){return 0}})();
const key=t=>"ww-mo-"+t;
function get(t){if(url)return url;let v=0;try{v=+localStorage.getItem(key(t))}catch(e){}return OK.includes(v)?v:DEF}
function set(t,v){v=+v;if(!OK.includes(v)||url)return;try{localStorage.setItem(key(t),String(v))}catch(e){}}
const locked=()=>!!url;
// points out of `of` (the rubric's own total) to whole marks out of mo, rounded half up
function conv(p,of,mo){if(!of)return 0;const x=Math.round(Math.max(0,Math.min(of,+p||0))/of*mo+1e-9);return Math.max(0,Math.min(mo,x))}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const each=(mo,n)=>{const v=mo/n;return Math.abs(v-Math.round(v))<1e-9?String(Math.round(v)):String(Math.round(v*10)/10)};
const mk=n=>n==="1"?"1 mark":n+" marks";
if(!document.getElementById("wwmoCss")){const s=document.createElement("style");s.id="wwmoCss";s.textContent=`
.wwmo{margin:10px 0 4px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}
.wwmo .lab{font-weight:700;color:var(--accent)}
.wwseg{display:inline-flex;border:1.5px solid var(--accent);border-radius:99px;overflow:hidden}
.wwseg button{min-height:44px;min-width:60px;padding:6px 14px;border:0;background:transparent;color:var(--accent);font-weight:700;font-size:16px;cursor:pointer}
.wwseg button[aria-pressed=true]{background:var(--accent);color:var(--onaccent,#fff)}
.wwseg button:disabled{cursor:default}
table.wwrub{width:100%;border-collapse:collapse;margin:10px 0 6px;font-size:15px}
@media (max-width:520px){table.wwrub{font-size:14px}.wwrub th,.wwrub td{padding:6px 6px}.wwrub td:first-child{width:30%}}
.wwrub th,.wwrub td{border:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top}
.wwrub th{background:var(--tint)}.wwrub td.n{text-align:center;font-weight:700;white-space:nowrap}
.wwrub tr.tot td{background:var(--tint)}
.wwfinal{display:block;font-size:14px;color:var(--soft);margin-top:2px}
`;document.head.appendChild(s)}
/* The marks table, like the lab exam's "How the marks work". rows: [name, how it is judged] */
function table(mo,rows,o){o=o||{};const n=rows.length,e=each(mo,n);
 return`<table class="wwrub"><thead><tr><th>${esc(o.head||"Criterion")}</th><th>Marks</th><th>How it is marked</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td class="n">${r[2]!=null?esc(r[2]):e}</td><td>${esc(r[1])}</td></tr>`).join("")}<tr class="tot"><td><b>Total</b></td><td class="n">${mo}</td><td>${esc(o.total||`Each is judged 1 to 10 on the bands below and counts for ${mk(e)}. Add the ${n} (${n*10} in all), divide by ${n*10/mo} and round to a whole mark.`)}${o.partial?" "+esc(o.partial):""}</td></tr></tbody></table>`}
/* The 5 or 10 choice, drawn into el. onChange(mo) runs after a change. */
function control(el,t,onChange,note){if(!el)return;
 const draw=()=>{const mo=get(t);el.innerHTML=`<div class="wwmo"><span class="lab" id="wwmoL_${esc(t)}">Marks out of</span><span class="wwseg" role="group" aria-labelledby="wwmoL_${esc(t)}">${OK.map(v=>`<button type="button" data-mo="${v}" aria-pressed="${v===mo}"${url?" disabled":""}>${v}</button>`).join("")}</span><span class="small">${url?"Your teacher set this test for "+mo+" marks.":esc(note||"Choose what your teacher asks for. You can change it before you send.")}</span></div>`};
 draw();el.addEventListener("click",e=>{const b=e.target.closest("button[data-mo]");if(!b||url)return;set(t,+b.dataset.mo);draw();onChange&&onChange(get(t))})}
/* a line for the result: "6 out of 10" with where it came from */
function from(p,of,n,N){return`From the rubric: ${p} of ${of}`+(n<N?` (${n} of ${N} criteria marked; the others are left out, and these are scaled to the same total)`:"")}
window.WWMarks=Object.freeze({get,set,locked,conv,table,control,from,each,OK});
}
