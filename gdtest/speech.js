/* Wisdom & Words: reads a pasted transcript. Takes YouTube's "Show transcript" text (a time such as 0:05
   on its own line or before the words), caption files (SRT or VTT: 00:00:05,000 --> 00:00:09,000), or plain
   typed words. WWListen below tries to turn a playing video's own sound into words with the browser's
   speech service (Chrome or Edge on a computer only); where that is refused, the pasted transcript is the way. */
{
const count=t=>String(t||"").trim().split(/\s+/).filter(w=>/[a-z0-9]/i.test(w)).length;
const T=s=>{const p=String(s).trim().replace(",",".").split(":").map(Number);if(p.some(x=>!isFinite(x)))return null;return p.reduce((a,x)=>a*60+x,0)};
const ONE=/^\s*((?:\d{1,2}:)?\d{1,2}:\d{2})\s*$/,LEAD=/^\s*\[?((?:\d{1,2}:)?\d{1,2}:\d{2})\]?\s+(.+)$/,CUE=/^\s*((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s*-->\s*((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)/;
const clean=t=>String(t).replace(/<[^>]*>/g," ").replace(/\[(music|applause|laughter|inaudible|noise)\]/gi," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim();
function parse(text){
 const L=String(text||"").replace(/\r/g,"").split("\n"),out=[];let cur=null;
 const push=()=>{if(cur&&clean(cur.text)){cur.text=clean(cur.text);out.push(cur)}cur=null};
 for(const raw of L){const l=raw.trim();if(!l||/^WEBVTT/i.test(l)||/^(NOTE|STYLE)\b/.test(l))continue;
  let m=l.match(CUE);if(m){push();cur={s:T(m[1]),e:T(m[2]),text:""};continue}
  if(/^\d+$/.test(l)&&!cur)continue; // SRT cue number
  if(/^\d+ (?:hours?|minutes?|seconds?)(?:,? \d+ (?:minutes?|seconds?))*$/i.test(l)||/^[·•]$/.test(l))continue; // YouTube's spoken time labels
  m=l.match(ONE);if(m){push();cur={s:T(m[1]),e:null,text:""};continue}
  m=l.match(LEAD);if(m&&!/-->/.test(l)){push();cur={s:T(m[1]),e:null,text:m[2]};continue}
  if(/^\d+$/.test(l))continue;
  if(cur)cur.text+=" "+l;else out.push({s:null,e:null,text:clean(l)});
 }
 push();
 const timed=out.filter(x=>x.s!=null);
 if(timed.length>=2&&timed.length>=out.length*0.8){
  timed.sort((a,b)=>a.s-b.s);
  timed.forEach((x,i)=>{if(x.e==null||x.e<=x.s){const n=timed[i+1];x.e=n?Math.max(x.s+0.5,n.s):x.s+Math.max(2,count(x.text)*0.4)}x.s=Math.round(x.s*10)/10;x.e=Math.round(x.e*10)/10});
  return{timed:true,lines:timed,text:timed.map(x=>x.text).join(" ")};
 }
 return{timed:false,lines:[],text:clean(out.map(x=>x.text).join(" "))};
}
function at(lines,t){if(!lines)return null;for(const x of lines)if(t>=x.s&&t<x.e+0.3)return x;return null}
window.WWWords=Object.freeze({parse,at,count});
}

/* Words from the video's own sound, as it plays. Uses SpeechRecognition.start(track) with the video's audio
   track, so no microphone is used. Chrome and Edge 135+ on a computer. Real time only. */
{
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const ua=navigator.userAgent||"";
const PHONE=/Android|iPhone|iPad|iPod|Mobile/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const capOf=v=>v&&(v.captureStream||v.mozCaptureStream);
const count=t=>String(t||"").trim().split(/\s+/).filter(w=>/[a-z0-9]/i.test(w)).length;
function ok(v){return false} // switched off: claude.ai's page frame refuses the browser's speech service; Live Caption is suggested instead
function why(c){return({
 phone:"On a phone, the browser can't turn a video's sound into words.",
 browser:"This browser can't turn a video's sound into words. Open this page on a computer in Chrome or Edge.",
 nosound:"The video's sound couldn't be read. Check that the video has sound.",
 "not-allowed":"The browser didn't allow the video's sound to be turned into words on this page.",
 "service-not-allowed":"The browser didn't allow the video's sound to be turned into words on this page.",
 "audio-capture":"The browser couldn't take the sound from the video.",
 network:"The browser's speech service couldn't be reached. Check the internet connection and try again.",
 start:"The browser couldn't start turning the sound into words.",
 none:"No words were heard. The sound may be too quiet or unclear."
})[c]||"The browser couldn't turn the sound into words."}
function run(v,o){ // call from the viewer's tap; resolves {lines,err,to}
 o=o||{};let stopped=false,fatal=false,rec=null,track=null,startT=null,restarts=0,lang=o.lang||"en-IN",err=null,fin;
 const lines=o.keep?o.keep.slice():[];
 const done=new Promise(r=>fin=r);
 const end=()=>{if(!fin)return;const f=fin;fin=null;v.removeEventListener("ended",onEnded);v.removeEventListener("seeked",onSeek);try{v.pause()}catch(e){}
  f({lines,err:lines.length?null:(err||"none"),to:v.currentTime,code:err})};
 const onEnded=()=>{stopped=true;try{rec&&rec.stop()}catch(e){end()}setTimeout(end,4000)};
 const onSeek=()=>{const t=v.currentTime;for(let i=lines.length-1;i>=0;i--)if(lines[i].s>=t-0.5)lines.splice(i,1);startT=null};
 if(!SR){err="browser";end();return{done,stop(){}}}
 if(PHONE){err="phone";end();return{done,stop(){}}}
 const cap=capOf(v);if(!cap){err="browser";end();return{done,stop(){}}}
 v.addEventListener("ended",onEnded);v.addEventListener("seeked",onSeek);
 const p=v.play();if(p&&p.catch)p.catch(()=>{});
 function begin(){
  rec=new SR();rec.lang=lang;rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
  rec.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i],t=String(r[0]&&r[0].transcript||"").trim();if(!t)continue;
   if(r.isFinal){const now=v.currentTime,L={s:Math.round(Math.max(0,startT!=null?startT:now-count(t)*0.4)*10)/10,e:Math.round(now*10)/10,text:t};startT=null;lines.push(L);o.onFinal&&o.onFinal(L,lines)}
   else{if(startT==null)startT=Math.max(0,v.currentTime-1);o.onLive&&o.onLive(t,v.currentTime)}}};
  rec.onerror=e=>{const c=e.error;if(c==="no-speech"||c==="aborted")return;
   if(c==="language-not-supported"&&lang!=="en-US"){lang="en-US";return}
   err=c;fatal=true};
  rec.onend=()=>{if(stopped||fatal||v.ended||++restarts>300){end();return}setTimeout(begin,120)};
  try{rec.start(track)}catch(e){err="start";fatal=true;end()}
 }
 const getTrack=()=>new Promise((res,rej)=>{let s;try{s=cap.call(v)}catch(e){return rej(e)}
  const t=s.getAudioTracks()[0];if(t)return res(t);
  const to=setTimeout(()=>rej(new Error("nosound")),5000);
  s.addEventListener("addtrack",e=>{if(e.track.kind==="audio"){clearTimeout(to);res(e.track)}})});
 getTrack().then(t=>{track=t;if(!stopped)begin();else end()},()=>{err="nosound";end()});
 return{done,stop(){stopped=true;try{rec?rec.stop():end()}catch(e){end()}setTimeout(end,4000)}};
}
window.WWListen=Object.freeze({ok,why,run,count});
}

