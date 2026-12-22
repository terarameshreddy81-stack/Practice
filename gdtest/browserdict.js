/* Wisdom & Words: speech-to-text from the browser itself (Chrome, Edge, Safari), for pages that run on the
   practice website, outside claude.ai. Same shape as claude.ai's dictation: start, stop, onFinal, onPartial, onState. */
window.WWBrowserDict=function(lang){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return null;
 const P=[],F=[],S=[],em=(a,x)=>a.forEach(f=>{try{f(x)}catch(e){}});let rec=null,want=false;
 const sub=a=>f=>{a.push(f);return()=>{const i=a.indexOf(f);if(i>=0)a.splice(i,1)}};
 function make(){const r=new R();r.lang=lang||"en-IN";r.interimResults=true;r.continuous=true;
  r.onresult=e=>{let p="";for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)em(F,{text:" "+x[0].transcript.trim()});else p+=x[0].transcript}em(P,{text:p})};
  r.onend=()=>{if(want){try{r.start();return}catch(e){}}rec=null;want=false;em(P,{text:""});em(S,{state:"idle",reason:"stopped"})};
  return r}
 return{
  start(){return new Promise((res,rej)=>{if(rec){res();return}const r=make();let ok=false;
   r.onstart=()=>{ok=true;rec=r;want=true;em(S,{state:"listening"});res()};
   r.onerror=e=>{if(!ok){want=false;rec=null;em(S,{state:"idle",reason:"not_granted"});rej({code:e.error==="not-allowed"||e.error==="service-not-allowed"?"not_granted":"upstream_error",message:e.error||""})}};
   em(S,{state:"starting"});try{r.start()}catch(e){rej({code:"upstream_error",message:String(e)})}})},
  stop(){want=false;return new Promise(res=>{if(!rec){res();return}const r=rec;const t=setTimeout(res,1500);S.push(function f(x){if(x.state==="idle"){clearTimeout(t);res();const i=S.indexOf(f);if(i>=0)S.splice(i,1)}});try{r.stop()}catch(e){res()}})},
  active(){return!!rec},onPartial:sub(P),onFinal:sub(F),onState:sub(S)};
};
