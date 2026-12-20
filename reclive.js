/* Wisdom & Words: adds "Record here" (the microphone, where the browser allows it) next to a page's
   file-based recorder, and hands the finished recording to that page's own file input. */
window.WWRecLive=function(o){ // o: {before: element to put the button before, input: file input, label, maxS, msg(text,bad), onStart(), onStop()}
 if(window.self!==window.top||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder||!o.before||!o.input)return null;
 const IOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 const b=document.createElement("button");b.type="button";b.className="btn";const label="🎙 "+(o.label||"Record here");b.textContent=label;o.before.before(b);
 const st=document.createElement("style");st.textContent=".btn.reclive{background:#c0392b;color:#fff}";document.head.appendChild(st);
 let rec=null;
 function level(stream){const L={now:0,max:0,ok:false,close(){}};try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return L;const ac=new AC(),an=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(an);an.fftSize=1024;const buf=new Float32Array(1024);
  const iv=setInterval(()=>{L.ok=ac.state==="running";an.getFloatTimeDomainData(buf);let s=0;for(const v of buf)s+=v*v;L.now=Math.sqrt(s/1024);L.max=Math.max(L.max,L.now)},100);L.close=()=>{clearInterval(iv);try{ac.close()}catch(e){}};if(ac.resume)ac.resume().catch(()=>{})}catch(e){}return L}
 b.addEventListener("click",async()=>{
  if(rec){rec.stop();return}
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}})}
  catch(e){o.msg(e&&(e.name==="NotAllowedError"||e.name==="SecurityError")?"The microphone isn't allowed. Allow it in the browser's address bar or site settings, or use the other button.":"No microphone was found. Use the other button.",true);return}
  const types=IOS?["audio/mp4","audio/webm;codecs=opus","audio/webm"]:["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg"],type=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
  let mr;try{mr=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());o.msg("This browser can't record here. Use the other button.",true);return}
  const parts=[],t0=Date.now(),L=level(stream);let tick,cap;
  const end=()=>{clearInterval(tick);clearTimeout(cap);L.close();stream.getTracks().forEach(t=>t.stop());b.textContent=label;b.classList.remove("reclive");rec=null;try{o.onStop&&o.onStop()}catch(e){}};
  mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
  mr.onstop=()=>{const heard=L.ok?L.max:1;end();const tp=mr.mimeType||type||"audio/webm",ext=/mp4/.test(tp)?"m4a":/ogg/.test(tp)?"ogg":"weba";
   const f=new File(parts,"my-recording."+ext,{type:tp.split(";")[0]});if(!f.size){o.msg("Nothing was recorded. Try again.",true);return}
   if(heard<0.01)o.msg("The microphone heard almost nothing. Check that no other app is using it, then record again.",true);
   try{const dt=new DataTransfer();dt.items.add(f);o.input.files=dt.files}catch(e){Object.defineProperty(o.input,"files",{configurable:true,get:()=>[f]})}
   o.input.dispatchEvent(new Event("change",{bubbles:true}))};
  mr.start(1000);rec={stop:()=>{if(mr.state!=="inactive")mr.stop()}};b.classList.add("reclive");try{o.onStart&&o.onStart()}catch(e){}
  const show=()=>{const s=Math.floor((Date.now()-t0)/1000);b.textContent=`■ Stop (${Math.floor(s/60)}:${String(s%60).padStart(2,"0")})`;o.msg(!L.ok?"🔴 Recording… tap Stop when you finish.":L.now>0.02?"🔴 Recording, and the microphone hears you. Tap Stop when you finish.":"🔴 Recording… the microphone isn't hearing much yet. Speak up, or move closer.")};
  show();tick=setInterval(show,500);cap=setTimeout(()=>rec&&rec.stop(),(o.maxS||300)*1000);
 });
 return b;
};
