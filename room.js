/* Wisdom & Words: Live GD and Debate rooms on separate phones (room.html).
   One student creates a room and gets a 6-letter code; friends type the code on their own phones and join.
   Phones talk to each other directly (WebRTC, through PeerJS). PeerJS's free public server only introduces the
   phones to each other: it sees the room code and the phones' internet addresses, never the words.
   Every phone writes down only its own owner's words, and only while that person holds the floor.
   No sound is sent between phones or recorded: everyone must be able to hear each other, in one room or on a call.
   Marks come from the page's own rules (room-core.js), out of 5 or 10 like the rest of the website. */
(function(){
"use strict";
const C=window.RoomCore,G=window.GDAPI,WM=window.WWMarks;if(!C||!G)return;
const root=document.getElementById("room");
const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
const esc=G.esc,clamp=C.clamp,tidy=C.tidy,dur=C.dur2;
const mmss=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
const me=()=>{try{return(window.WWProfile&&window.WWProfile.get())||JSON.parse(localStorage.getItem("ww-student")||"{}")||{}}catch(e){return{}}};
const ls={get(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
/* one seat per tab: a reload keeps it, a second tab gets its own */
let KEY=(()=>{let k=null;try{k=sessionStorage.getItem("wwroom-key")}catch(e){}if(!k){k="k"+Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);try{sessionStorage.setItem("wwroom-key",k)}catch(e){}}return k})();
const setKey=k=>{KEY=k;try{sessionStorage.setItem("wwroom-key",k)}catch(e){}};
const dbDay=()=>{const m=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.max(1,Math.round((m(new Date())-m(new Date(2026,11,31)))/864e5)+1)};
const RUB=k=>k==="gd"?C.GD_RUB:C.DB_RUB;
const HUB="https://claude.ai/artifact/FQS7mWReLqJtfVE5bheEhx"; // the Student Practice Hub, where the Live GD Room (#gdlive) and Live Debate Room (#debate) run with Claude
const BANDS=G.BANDS;

/* ---------- the network: PeerJS, or a stand-in that tests give ---------- */
const PEER_OPTS={debug:0,config:{iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]}};
const PeerNet={
 host(code,h){let peer,conns=new Map(),dead=false;
  const open=()=>{peer=new window.Peer(C.peerId(code),PEER_OPTS);
   peer.on("open",()=>h.open&&h.open());
   peer.on("connection",c=>{c.on("open",()=>{conns.set(c.peer,c);h.join&&h.join(c.peer)});c.on("data",d=>h.msg&&h.msg(c.peer,d));c.on("close",()=>{conns.delete(c.peer);h.leave&&h.leave(c.peer)});c.on("error",()=>{})});
   peer.on("disconnected",()=>{if(!dead)try{peer.reconnect()}catch(e){}});
   peer.on("error",e=>{const t=e&&e.type;if(t==="unavailable-id"){h.err&&h.err("taken");try{peer.destroy()}catch(x){}if(!dead)setTimeout(open,5000)}else if(t==="network"||t==="server-error"||t==="socket-error"||t==="socket-closed")h.err&&h.err("net");else if(t==="browser-incompatible")h.err&&h.err("browser")})};
  open();
  return{send(id,m){const c=conns.get(id);if(c&&c.open)try{c.send(m)}catch(e){}},all(m){conns.forEach(c=>{if(c.open)try{c.send(m)}catch(e){}})},close(){dead=true;try{peer&&peer.destroy()}catch(e){}}};
 },
 join(code,h){let peer=new window.Peer(PEER_OPTS),conn=null,dead=false;
  peer.on("open",()=>{conn=peer.connect(C.peerId(code),{reliable:true});
   conn.on("open",()=>h.open&&h.open());conn.on("data",d=>h.msg&&h.msg(d));conn.on("close",()=>{if(!dead)h.close&&h.close()});conn.on("error",()=>{})});
  peer.on("error",e=>{const t=e&&e.type;if(t==="peer-unavailable")h.err&&h.err("noroom");else if(t==="browser-incompatible")h.err&&h.err("browser");else h.err&&h.err("net")});
  return{send(m){if(conn&&conn.open)try{conn.send(m)}catch(e){}},close(){dead=true;try{peer.destroy()}catch(e){}}};
 }};
const Net=()=>window.RoomNet||PeerNet;
const netOK=()=>!!window.RoomNet||(!!window.Peer&&!!window.RTCPeerConnection);

/* ---------- speech in ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let srOK=!!SR;
function Mic(h){let rec=null,want=false,lang="en-IN",fails=0;
 function begin(){if(!SR||!srOK)return false;try{rec=new SR()}catch(e){srOK=false;h.state&&h.state("no");return false}
  rec.lang=lang;rec.continuous=true;rec.interimResults=true;
  rec.onresult=e=>{let part="";for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i],t=String(r[0]&&r[0].transcript||"").trim();if(!t)continue;if(r.isFinal){fails=0;h.final(t)}else part+=(part?" ":"")+t}h.partial(part)};
  rec.onerror=e=>{const c=e&&e.error;if(c==="no-speech"||c==="aborted")return;if(c==="language-not-supported"&&lang!=="en-US"){lang="en-US";return}
   if(c==="not-allowed"||c==="service-not-allowed"||c==="audio-capture"){srOK=false;want=false;h.state&&h.state("no");return}if(++fails>4){want=false;h.state&&h.state("no")}};
  rec.onend=()=>{rec=null;h.partial("");if(want)setTimeout(()=>{if(want&&!rec)begin()},150)};
  try{rec.start();return true}catch(e){rec=null;return false}}
 return{start(){want=true;if(rec)return true;return begin()},stop(){want=false;try{rec&&rec.stop()}catch(e){}},get on(){return want}}}

/* ---------- sounds ---------- */
let actx=null;const unlock=()=>{try{if(!actx&&(window.AudioContext||window.webkitAudioContext))actx=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}};
function beep(hi){try{if(!actx)return;const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=hi?880:520;g.gain.value=0.08;o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+(hi?0.5:0.18))}catch(e){}}

/* ---------- state on this phone ---------- */
let role=null,net=null,code="",S=null,V=null,recvAt=0,tAt=0,warned={},dirty=false,lastSent=0,mic=null,capT=0,retry=null,status0="";
const hostNow=()=>!S?0:S.el+(S.phase==="live"?(performance.now()-tAt)/1000:0);
const view=()=>role==="host"?S:V;
const viewNow=()=>{const v=view();if(!v)return 0;if(role==="host")return hostNow();return v.el+(v.phase==="live"?(performance.now()-recvAt)/1000:0)};
const who=id=>{const v=view();return v&&v.people.find(p=>p.id===id)||{name:"?"}};
const mine=()=>{const v=view();return v&&v.floor&&v.floor.who===KEY};

/* ---------- host ---------- */
function hostAct(from,m){if(!S)return;const t=hostNow();const fx=C.act(S,from,m,t);handleFx(fx,t);dirty=true;if(m.t==="part"&&S.floor&&S.floor.who===from)net&&net.all({t:"cap",who:from,text:S.floor.text,live:tidy(m.text,300)});}
function handleFx(fx,t){fx.forEach(e=>{
 if(e==="started"){tAt=performance.now();S.el=0;beep(false)}
 else if(e==="paused"){S.el=t}
 else if(e==="resumed"){tAt=performance.now()}
 else if(e==="timeup"||e==="bell2")beep(true);
 else if(e==="bell1")beep(false);
 else if(e==="next")beep(false);
 else if(e==="end"){S.el=Math.max(S.el,t);const b=camFinal();if(b!==undefined){S.body=S.body||{};S.body[KEY]=b}S.endAt=Date.now();S.res=C.results(S);ls.set("wwroom-last",{at:Date.now(),code,S,key:KEY});drawCam()}
 else if(e==="rebody"){if(S.res&&S.endAt&&Date.now()-S.endAt<30000){S.res=C.results(S);ls.set("wwroom-last",{at:Date.now(),code,S,key:KEY})}}
});
}
function hostPause(){if(S.phase!=="live")return;hostAct(KEY,{t:"pause"})}
function hostResume(){if(S.phase!=="paused")return;hostAct(KEY,{t:"resume"});tAt=performance.now()}
function broadcast(force){if(!S||!net)return;const n=performance.now();if(!force&&!dirty&&n-lastSent<3000)return;if(!force&&dirty&&n-lastSent<200)return;dirty=false;lastSent=n;net.all({t:"state",s:C.snap(S,hostNow())});persistHost();render()}
function persistHost(){if(role!=="host"||!S)return;if(S.phase==="ended")ls.set("wwroom-host",null);else ls.set("wwroom-host",{code,S:Object.assign({},S,{el:hostNow(),phase:S.phase==="live"?"paused":S.phase}),at:Date.now()})}
let loopT=null;
function startHost(c,state){role="host";code=c;S=state;tAt=performance.now();warned={};dirty=true;persistHost();
 net=Net().host(code,{open(){status0="";render()},join(){dirty=true},leave(id){const k=peers[id];if(k){hostAct(k,{t:"bye"});delete peers[id]}},msg(id,m){if(!m||typeof m!=="object")return;
   // a guest speaks only for their own seat: their key is fixed at hello
   if(m.t==="hello"){peers[id]=tidy(m.key,40)||id;hostAct(peers[id],m);net.send(id,{t:"state",s:C.snap(S,hostNow())});return}
   const k=peers[id];if(!k)return;if(m.t==="bye"){hostAct(k,m);return}
   if(["side","take","startsp","final","part","done","endsp","body"].includes(m.t)){hostAct(k,m);if(m.t!=="part")broadcast(m.t==="body")}},
  err(e){status0=e==="taken"?"Opening the room again… (this can take a minute after a reload)":e==="browser"?"This browser can't open rooms. Use Chrome or Edge.":"Can't reach the room service. Check the internet connection.";render()}});
 const peers={};
 clearInterval(loopT);loopT=setInterval(()=>{if(!S)return;const t=hostNow(),fx=C.tick(S,t,warned);if(fx.length){handleFx(fx,t);dirty=true}broadcast();tickUI()},250);
 render();
}
/* ---------- guest ---------- */
function startGuest(c){role="guest";code=c;V=null;status0="Joining room "+code+"…";render();
 const go=()=>{try{net&&net.close()}catch(e){}
  net=Net().join(code,{open(){status0="";net.send({t:"hello",key:KEY,name:tidy(me().name,40)||"Student"});clearTimeout(retry);retry=null},
   msg(m){if(!m||typeof m!=="object")return;if(m.t==="state"&&m.s){const was=V;
    if(optAt&&V&&V.floor&&V.floor.who===KEY&&m.s.phase==="live"&&!m.s.floor&&performance.now()-optAt<1500){m.s.floor=V.floor;m.s.itemT0=V.itemT0}else if(m.s.floor&&m.s.floor.who===KEY)optAt=0;
    V=m.s;recvAt=performance.now();onState(was);render()}else if(m.t==="cap"){showCap(m.who,m.text,m.live)}},
   close(){status0="Lost the connection to the room. Trying again…";render();if(!retry)retry=setTimeout(()=>{retry=null;go()},3000)},
   err(e){status0=e==="noroom"?"No open room has the code "+code+". Check the code with the person who created it.":e==="browser"?"This browser can't join rooms. Use Chrome or Edge.":"Can't reach the room. Check the internet connection. Trying again…";render();if(e!=="noroom"&&e!=="browser"&&!retry)retry=setTimeout(()=>{retry=null;go()},4000)}});
 };go();
 clearInterval(loopT);loopT=setInterval(tickUI,250);
}
function onState(was){
 const v=V;if(!v)return;
 if(mic&&mic.on&&!(v.floor&&v.floor.who===KEY&&v.phase==="live"))mic.stop();
 if(v.floor&&v.floor.who===KEY&&v.phase==="live"&&mic&&!mic.on&&srOK)mic.start();
 const prev=was&&was.phase;if(prev!=="ended"&&v.phase==="ended"){ls.set("wwroom-last",{at:Date.now(),code,S:v,key:KEY});const b=camFinal();if(b!==undefined&&net)net.send({t:"body",b});drawCam()}
 if(was&&was.ci!==v.ci&&v.kind==="debate")beep(false);
 if(was&&!was.closing&&v.closing)beep(true);
}
/* ---------- my actions, host or guest ---------- */
/* ---------- the optional camera (roomcam.js): read on this phone, only numbers are shared ---------- */
const CAM=window.RoomCam||null;let camT=null;
function camState(){const v=view();return{live:!!v&&v.phase==="live",speaking:!!(v&&v.floor&&v.floor.who===KEY)}}
function camFinal(){if(!CAM)return undefined;const st=CAM.state();if(st==="off")return undefined;const b=CAM.stats();CAM.stop();clearInterval(camT);camT=null;return b?C.cleanBody(b):null}
function camOn(){if(!CAM)return;const v=view();if(v&&v.phase==="ended")return;CAM.start(camState).then(ok=>{drawCam();if(ok){clearInterval(camT);camT=setInterval(()=>{if(CAM.on()&&role==="guest"&&net)net.send({t:"body",b:CAM.stats()})},15000)}});drawCam()}
function camOff(){if(!CAM)return;const had=CAM.state()!=="off";CAM.off();clearInterval(camT);camT=null;const v=view();if(had&&v&&v.phase!=="lobby")send({t:"body",b:null});camMsg="Camera off. Its numbers were deleted, and your marks come from your words and turns only.";drawCam()}
let camMsg="";
function drawCam(){const box=$("#rmCamBox");if(!box)return;const v=view(),st=CAM?CAM.state():"none",live=v&&v.phase!=="lobby";
 let h;
 if(!CAM||CAM.can()!=="ok")h=`<p class="small">${live?"":"<b>Camera:</b> "}This phone or browser has no camera this page can use, so you'll be marked on your words and turns.</p>`;
 else if(st==="on")h=`<div class="camrow"><video id="rmSelf" class="selfv" muted playsinline></video><span class="small">Camera on. It is read on this phone only; just a few numbers go to the scorecard.</span><button type="button" class="mini" data-a="camoff">Turn camera off</button></div>`;
 else if(st==="starting")h=`<p class="small">Starting the camera and the face reader… (the first time can take a little while)</p>`;
 else if(st==="done")h=`<p class="small">The camera is off. Its numbers went to the scorecard.</p>`;
 else h=live?`<div class="camrow"><button type="button" class="mini" data-a="camon">Turn on my camera</button><span class="small">${esc(CAM.why()||camMsg||"Optional. Counts head up, nods and smiles; read on this phone only.")}</span></div>`
  :`<h3>Camera <span class="small">(optional, each person on their own phone)</span></h3>
   <ul class="limits small"><li>Turn it on and this phone reads your face 4 times a second: is your face in view, is your head up or looking down, nods while others speak, smiles.</li><li>The video is never saved or sent. At the end, only those numbers go to the host's phone and the scorecard.</li><li>The numbers can move Clarity and Listening (in a debate, Language and Conduct) by 1 mark at most, and only when they are clear. With the camera off you are marked on words and turns, with nothing taken off.</li><li>It can't see where you look in the room, so it never judges eye contact. Keep the phone flat or propped up so it sees your face.</li></ul>
   <div class="acts"><button type="button" class="mini" data-a="camon">Turn on my camera</button></div>${CAM.why()?`<p class="msg" role="status">${esc(CAM.why())}</p>`:camMsg?`<p class="msg" role="status">${esc(camMsg)}</p>`:""}`;
 setH(box,h);const vv=$("#rmSelf");if(vv&&CAM&&CAM.stream()&&vv.srcObject!==CAM.stream()){vv.srcObject=CAM.stream();try{const p=vv.play();p&&p.catch&&p.catch(()=>{})}catch(e){}}}
function send(m){if(role==="host")hostAct(KEY,m),broadcast(true);else net&&net.send(m)}
function ensureMic(){if(!SR||!srOK)return;if(!mic)mic=Mic({final:t=>{send({t:"final",text:t})},partial:t=>{const n=performance.now();if(n-capT>300||!t){capT=n;send({t:"part",text:t})}showCap(KEY,(view().floor&&view().floor.text)||"",t)},state:s=>{if(s==="no"){const st=$("#rmStatus");if(st)st.textContent="This phone didn't let the page hear you. Type your words in the box, or tap the microphone on your keyboard, then tap Done."}}});mic.start()}
let optAt=0;
function optimistic(item){const v=view();if(role==="guest"&&v){optAt=performance.now();v.floor={who:KEY,t0:viewNow(),text:"",cut:false,item};if(item!=null)v.itemT0=viewNow();render()}}
function take(){unlock();const v=view();if(!v||v.phase!=="live")return;if(mine()){done();return}ensureMic();send({t:"take"});optimistic();const ta=$("#rmType");if(ta)ta.value=""}
function done(){if(mic)mic.stop();const ta=$("#rmType"),typed=ta?tidy(ta.value,2000):"";if(ta)ta.value="";send({t:view().kind==="debate"?"endsp":"done",typed});const v=view();if(role==="guest"&&v&&v.floor&&v.floor.who===KEY){v.floor=null;render()}}
function startSp(){unlock();const v=view();if(!v||v.phase!=="live"||v.floor)return;const it=v.agenda[v.ci];if(!it||it.who!==KEY)return;ensureMic();send({t:"startsp"});optimistic(v.ci);const ta=$("#rmType");if(ta)ta.value=""}

/* ---------- screens ---------- */
function startView(){
 const q=new URLSearchParams(location.search),rc=C.cleanCode(q.get("r")||""),h=ls.get("wwroom-host"),last=ls.get("wwroom-last");
 root.innerHTML=`<a class="back" href="index.html">&larr; All sections</a><h2>Live GD &amp; Debate Rooms</h2>
 <p class="sub">Hold a live group discussion or a debate with friends, each on their own phone, or with AI classmates when no friend is free. In a room with friends, one person creates it and the others join with its code. Everyone gets a scorecard and feedback at the end.</p>
 ${netOK()?"":`<p class="msg bad">This browser can't run live rooms. Open this page in Chrome or Edge.</p>`}
 ${h&&Date.now()-h.at<6*3600e3?`<div class="panel"><h3>Your room ${esc(h.code)} is still open</h3><p>${esc(h.S.setup.topic)} · ${h.S.log.length} lines so far. Reopen it so your friends can carry on.</p><div class="acts"><button type="button" class="btn" data-a="reopen">Reopen room ${esc(h.code)}</button><button type="button" class="btn alt" data-a="drop">Close it</button></div></div>`:""}
 <div class="intro">
 <div class="panel aipanel"><h3>No friend free? Practise with AI</h3>
  <p>Hold a GD with 2 to 6 AI classmates played by Claude. They speak aloud, reply to what you say and invite you in. Or debate a motion against AI speakers. You can pause, resume or stop, and at the end Claude marks you on your teacher's rubric with feedback, and you can send the score to your teacher.</p>
  <div class="acts"><a class="btn" href="${HUB}#gdlive" target="_blank" rel="noopener">GD with AI classmates</a><a class="btn alt" href="${HUB}#debate" target="_blank" rel="noopener">Debate with AI speakers</a></div>
  <p class="small">These open the Student Practice Hub on claude.ai, because the AI classmates are Claude and Claude runs only there. Sign in to Claude (a free account works) and allow Claude when it asks. Each GD uses your own Claude limits, so a free account may run out after one or two long GDs in a day. For live words, open it in Chrome; in the Claude app, type or use your keyboard's microphone.</p></div>
 <div class="panel"><h3>Join a room</h3><p class="small">Type the code the room's creator gives you.</p>
  <div class="talkrow"><input id="rmCode" maxlength="7" autocomplete="off" autocapitalize="characters" placeholder="K7MPQ3" aria-label="Room code" value="${esc(rc)}" style="max-width:10em;text-transform:uppercase;font-size:22px;letter-spacing:.12em"><button type="button" class="btn" data-a="join">Join</button></div><p class="err" id="rmJoinErr" role="alert"></p></div>
 <div class="panel"><h3>Create a room</h3>
  <div class="modes"><label class="mode"><input type="radio" name="rmKind" value="gd" checked><span><b>Group discussion</b><span class="small">Everyone discusses a topic, 5 to 15 minutes.</span></span></label><label class="mode"><input type="radio" name="rmKind" value="debate"><span><b>Debate</b><span class="small">For and against a motion, with timed speeches.</span></span></label></div>
  <div id="rmSet"></div>
  <div class="talkrow"><button type="button" class="btn" data-a="create">Create the room</button><span class="err" id="rmErr" role="alert"></span></div></div>
 <div class="panel"><h3>Before you start</h3><ul class="limits small">
  <li>Everyone must hear each other: sit in one room, or join a voice call on another device. The room sends words, not sound.</li>
  <li>Each person speaks only after tapping <b>I want to speak</b> on their own phone, and taps <b>Done</b> after. Only the person holding the floor has their words written down, so phones in one room don't write down each other.</li>
  <li>Live words work in Chrome on Android and in Chrome or Edge on a computer. Elsewhere, type, or use the microphone on your phone's keyboard.</li>
  <li>Phones connect directly. A free public service (PeerJS) introduces them: it sees the room code and the phones' internet addresses, never the words. Phones on the same Wi-Fi connect best; some mobile networks block direct connections.</li>
  <li>No sound is recorded. The record is a transcript with times, kept on the phones in the room.</li>
  <li>Marks come from the page's rules on the words, turns and timing, so parts judged from words stop at 8 of 10. Voice can't be judged. Each person may turn on their own camera for a rough body-language check, read on their phone only.</li>
 </ul></div>
 ${last&&last.S&&last.S.res?`<div class="panel"><h3>Your last room</h3><p>${esc(last.S.setup.topic)}</p><button type="button" class="mini" data-a="last">Show its scorecards again</button></div>`:""}
 </div>`;
 drawSet("gd");
 $$("input[name=rmKind]").forEach(r=>r.addEventListener("change",()=>drawSet(r.value)));
}
function drawSet(kind){const isGD=kind==="gd",cfg=ls.get("wwroom-cfg-"+kind)||{};
 $("#rmSet").innerHTML=`<div class="fld" style="margin-top:12px"><label for="rmTopic">${isGD?"GD topic":"Motion"}</label><input id="rmTopic" maxlength="140" value="${esc(cfg.topic||"")}" placeholder="${isGD?"For example: Should AI replace teachers?":"For example: This house would make voting compulsory"}"></div>
 <div class="acts" style="margin-top:8px"><button type="button" class="mini" data-a="pick">Pick one for me</button></div>
 <div class="fgrid">${isGD?`<div class="fld"><label for="rmMins">How long</label><select id="rmMins">${[5,8,10,15].map(m=>`<option value="${m}"${(cfg.mins||10)==m?" selected":""}>${m} minutes</option>`).join("")}</select></div>`
  :`<div class="fld"><label for="rmLen">Main speech length</label><select id="rmLen">${[[60,"1 minute"],[90,"1½ minutes"],[120,"2 minutes"],[180,"3 minutes"]].map(([v,t])=>`<option value="${v}"${(cfg.len||90)==v?" selected":""}>${t}</option>`).join("")}</select></div>
   <label class="chk"><input type="checkbox" id="rmQ"${cfg.q===false?"":" checked"}><span>A question round: each side asks the other one question</span></label>`}</div>
 <div id="rmMo"></div>
 <details class="panel" style="margin-top:12px"><summary><b>DOs and DON'Ts</b></summary>${dosHTML(kind)}</details>`;
 if(WM)WM.control($("#rmMo"),kind==="gd"?"gd":"debate",null,"for everyone in the room");}
function dosHTML(kind){const D=C.DOS[kind];return`<div class="dd"><div class="do"><h4>DO</h4><ul>${D.dos.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div><div class="dont"><h4>DON'T</h4><ul>${D.donts.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div>`}
function create(){
 const kind=($("input[name=rmKind]:checked")||{}).value||"gd",topic=tidy(($("#rmTopic")||{}).value,140),err=$("#rmErr");
 if(!netOK()){err.textContent="This browser can't run live rooms. Use Chrome or Edge.";return}
 if(topic.length<6){err.textContent=kind==="gd"?"Please write a GD topic, or tap Pick one for me.":"Please write a motion, or tap Pick one for me.";return}
 const setup={topic,mo:WM?WM.get(kind==="gd"?"gd":"debate"):10};
 if(kind==="gd")setup.mins=+($("#rmMins")||{}).value||10;else{setup.len=+($("#rmLen")||{}).value||90;setup.q=!!($("#rmQ")||{}).checked;setup.team=3}
 ls.set("wwroom-cfg-"+kind,Object.assign({},setup));unlock();
 const host={id:KEY,name:tidy(me().name,40)||"Host",on:true};if(kind==="debate")host.side="P";
 startHost(C.newCode(),C.room(kind,setup,host));
}
function render(){
 const v=view();
 if(!v){if(role==="guest"){root.innerHTML=`<a class="back" href="room.html">&larr; Leave</a><h2>Room ${esc(code)}</h2><p class="msg" role="status">${esc(status0)}</p>`;return}return}
 if(v.phase==="lobby"){lobby(v);drawCam();return}
 if(v.phase==="ended"&&v.res)return results(v);
 if(!$("#rmLive")||root.dataset.code!==code){liveView(v);drawCam()}
 drawLive(v);
}
let lobbyKey="";
function lobby(v){
 const lk=code+JSON.stringify(v.people)+status0+role;if(lk===lobbyKey&&root.querySelector(".bigcode,.lobbywait"))return;lobbyKey=lk;
 const isGD=v.kind==="gd",host=role==="host",side=id=>{const p=v.people.find(q=>q.id===id);return p&&p.side};
 const link=location.origin+location.pathname+"?r="+code;
 root.dataset.code="";
 root.innerHTML=`<a class="back" href="room.html" data-a="leave">&larr; Leave</a><h2>${isGD?"GD room":"Debate room"} ${esc(code)}</h2>
 <p class="topic">${isGD?"Topic":"Motion"}: ${esc(v.setup.topic)}</p>
 ${status0?`<p class="msg" role="status">${esc(status0)}</p>`:""}
 ${host?`<div class="panel"><h3>Ask your friends to join</h3><p>Room code</p><p class="bigcode">${esc(code)}</p><p class="small">On their phones they open this website, tap Live GD &amp; Debate Rooms, and type the code. Or send them this link:</p><p class="small"><b>${esc(link)}</b></p><div class="acts"><button type="button" class="mini" data-a="copylink">Copy the link</button></div><p class="msg" id="rmCopied" role="status"></p></div>`:`<p class="msg lobbywait">You're in. Waiting for ${esc(v.people[0].name)} to start.</p>`}
 <div class="panel"><h3>In the room (${v.people.length})</h3>
  <ul class="who">${v.people.map((p,i)=>`<li><b>${esc(p.name)}</b>${p.id===KEY?" (you)":""}${i===0?" · host":""}${p.on===false?" · disconnected":""}${isGD?"":` · <span class="sd">${p.side==="P"?"For":p.side==="O"?"Against":"Watching"}</span>${host||p.id===KEY?` <select data-side="${esc(p.id)}" aria-label="${esc(p.name)}'s side"><option value="P"${p.side==="P"?" selected":""}>For</option><option value="O"${p.side==="O"?" selected":""}>Against</option><option value="X"${p.side==="X"?" selected":""}>Watch only</option></select>`:""}`}</li>`).join("")}</ul>
  ${isGD?"":`<p class="small">Up to 3 speakers a side speak in turn; the first speaker on each side also asks and answers in the question round and gives the reply speech.</p>`}
 </div>
 <div class="panel" id="rmCamBox"></div>
 <details class="panel"><summary><b>DOs and DON'Ts</b></summary>${dosHTML(v.kind)}</details>
 ${host?`<div class="talkrow"><button type="button" class="btn" data-a="start"${v.people.length<2?" disabled":""}>Start the ${isGD?"GD":"debate"}</button><span class="small">${v.people.length<2?"Waiting for at least one friend to join.":""}</span><span class="err" id="rmErr" role="alert"></span></div>`:""}`;
}
function liveView(v){
 const isGD=v.kind==="gd",host=role==="host";root.dataset.code=code;
 root.innerHTML=`<div id="rmLive"><div class="top"><span class="clock" id="rmClock">0:00</span><span class="state" id="rmState">Live</span><span class="small">Room ${esc(code)}</span>
  ${host?`<span class="ctl"><button type="button" class="mini" data-a="pause" id="rmPause">Pause</button><button type="button" class="mini" data-a="stop">Stop and get scorecards</button></span>`:`<span class="ctl small">Only ${esc(v.people[0].name)} can pause or stop.</span>`}</div>
 <p class="topic">${isGD?"Topic":"Motion"}: ${esc(v.setup.topic)}</p>
 <div id="rmCamBox"></div>
 ${isGD?"":`<ol class="agenda" id="rmAg"></ol><div class="talkrow"><span class="count" id="rmCount"></span><span class="small" id="rmCountL"></span></div>`}
 <div class="seats" id="rmSeats"></div>
 <div class="floor" id="rmFloor"></div>
 <p class="status" id="rmStatus" role="status"></p>
 <div class="cap" id="rmCap" aria-live="polite"><b></b> <span></span> <span class="int"></span></div>
 <div class="typed fld"><label for="rmType">Your words, if live words don't work <span class="small">(tap the box, then the microphone on your keyboard, and speak; or type)</span></label><textarea id="rmType" maxlength="2000" rows="3"></textarea></div>
 <div id="rmDlg"></div>
 <ol class="trn" id="rmTrn" aria-label="Transcript"></ol>
 <details class="panel" style="margin-top:14px"><summary><b>DOs and DON'Ts</b></summary>${dosHTML(v.kind)}</details></div>`;
}
function line(v,x){const p=who(x.who);return`<li class="${x.who===KEY?"you":""}"><time>${mmss(x.t0)}</time><b>${esc(p.name)}${x.cut?`<span class="tag">cut in</span>`:""}${x.over?`<span class="tag">${esc(x.over)}</span>`:""}</b><p>${esc(x.text)}</p></li>`}
let shown=-1;
function drawLive(v){
 const isGD=v.kind==="gd",fl=v.floor&&v.floor.who,st=$("#rmState");
 if(st){st.textContent=v.phase==="paused"?"Paused":"Live";st.className="state"+(v.phase==="paused"?" p":"")}
 const pb=$("#rmPause");if(pb)pb.textContent=v.phase==="paused"?"Resume":"Pause";
 const talk={};v.people.forEach(p=>talk[p.id]={n:0,s:0});v.log.forEach(x=>{if(talk[x.who]){talk[x.who].n++;talk[x.who].s+=Math.max(0,(x.t1||x.t0)-x.t0)}});
 setH($("#rmSeats"),v.people.filter(p=>isGD||p.side!=="X").map(p=>`<div class="seat${fl===p.id?" on":""}${p.side?" side-"+p.side:""}${p.id===KEY?" you":""}"><b>${esc(p.name)}${p.id===KEY?" (you)":""}</b><span>${p.side==="P"?"For · ":p.side==="O"?"Against · ":""}${talk[p.id].n} ${talk[p.id].n===1?"turn":"turns"} · ${dur(talk[p.id].s)}${p.on===false?" · disconnected":""}</span></div>`).join(""));
 const F=$("#rmFloor");
 if(isGD){const m=fl===KEY;setH(F,`<button type="button" class="btn${m?" live":""}" data-a="take"${v.phase!=="live"?" disabled":""} aria-pressed="${m}">${m?"Done speaking":"I want to speak"}</button><span class="small">${m?"Speak now. Tap Done when you finish your point.":fl?esc(who(fl).name)+" has the floor. Tapping now cuts in, so wait for a pause.":"The floor is open."}</span>`)}
 else{const it=v.agenda[v.ci];if(!it)setH(F,"");else if(it.who===KEY){setH(F,fl===KEY?`<button type="button" class="btn live" data-a="endsp">End my speech</button><span class="small">You have the floor: ${esc(it.label)}.</span>`:`<button type="button" class="btn" data-a="startsp"${v.phase!=="live"?" disabled":""}>Start my speech</button><span class="small">Your turn: ${esc(it.label)}, ${dur(it.secs)}. Gather your points, then tap.</span>`)}
  else setH(F,`<span class="small">${fl?esc(who(fl).name)+" is speaking":"Waiting for "+esc(who(it.who).name)+" to start"}: ${esc(it.label)}. Note their points.</span>`);
  setH($("#rmAg"),v.agenda.map((a,i)=>`<li class="${i===v.ci?"now":i<v.ci?"done":""}"><span>${i<v.ci?"✓ ":""}${esc(a.label)}</span><span>${esc(who(a.who).name)}${a.who===KEY?" (you)":""}</span><span class="t">${dur(a.secs)}</span></li>`).join(""))}
 if(v.log.length!==shown){shown=v.log.length;const T=$("#rmTrn");T.innerHTML=v.log.map(x=>line(v,x)).join("")||`<li><time>0:00</time><b>Transcript</b><p>Every turn appears here with its time.</p></li>`;T.scrollTop=T.scrollHeight}
 if(v.floor){showCap(v.floor.who,v.floor.text,"")}
 const S2=$("#rmStatus");if(S2&&!S2.dataset.hold)S2.textContent=status0||(v.phase==="paused"?"Paused. The clock has stopped.":v.closing?(v.floor?"Time is up. Please finish your point.":"Time is up. One person may sum up the discussion now."):"");
 tickUI();
}
function setH(el,h){if(el&&el._h!==h){el._h=h;el.innerHTML=h}}
function showCap(id,text,live){const c=$("#rmCap");if(!c)return;c.querySelector("b").textContent=id?who(id).name+":":"";c.children[1].textContent=text||"";c.children[2].textContent=live||""}
function tickUI(){const v=view();if(!v||v.phase==="lobby"||v.phase==="ended")return;const t=viewNow(),ce=$("#rmClock");
 if(ce)ce.innerHTML=v.kind==="gd"?`${mmss(t)} <small>of ${v.setup.mins}:00</small>`:mmss(t);
 if(v.kind==="debate"){const it=v.agenda[v.ci],ct=$("#rmCount"),cl=$("#rmCountL");if(!it||!ct)return;
  if(v.itemT0!=null&&v.floor){const left=it.secs-(t-v.itemT0);ct.textContent=(left<0?"+":"")+mmss(Math.abs(left));ct.classList.toggle("warn",left<15);cl.textContent=left<0?"Over time: finish now":left<15?"Wrap up":"left in this speech"}
  else{ct.textContent=mmss(it.secs);ct.classList.remove("warn");cl.textContent="for the next speech"}}}
function linkFor(v,id,r,nm,roll){
 const kind=v.kind,T=C.total(kind,r),MO=v.setup.mo||10,pts=clamp(T.t,0,T.of),sc=WM?WM.conv(pts,T.of,MO):Math.round(pts/T.of*MO),m=v.res.M.P[id],n=tidy(nm,50),topic=tidy(v.setup.topic,60);
 const R=RUB(kind),L=R.filter(x=>r.cat[x.k]&&r.cat[x.k].s!=null),p=v.people.find(q=>q.id===id)||{};
 const det=(L.map(x=>x.short+" "+r.cat[x.k].s+"/10").join("; ")+(L.length<5?"; "+R.filter(x=>!L.includes(x)).map(x=>x.short).join(" and ")+" not marked":"")+"; rubric total "+pts+" of "+T.of+" = "+sc+" of "+MO+`; Live ${kind==="gd"?"GD":"debate"} room on separate phones, ${v.people.length} in the room; rules v1, page's own marks${r.body&&r.body.ok?" with camera numbers"+(Object.keys(r.body.adj).length?" ("+Object.keys(r.body.adj).map(k=>(r.body.adj[k]>0?"+1 ":"−1 ")+k).join(", ")+")":""):""}; spoke ${dur(m.sec)} in ${m.turns} ${m.turns===1?"turn":"turns"}, ${m.words} words, of a ${dur(v.res.M.dur)} ${kind==="gd"?"GD":"debate"}`+(p.side==="P"?"; side Proposition":p.side==="O"?"; side Opposition":"")+(r.good.length?"; Went well: "+r.good.join(" "):"")+(r.imp.length?" To improve: "+r.imp.join(" "):"")).slice(0,1600);
 const d=kind==="gd"?G.day():dbDay();
 const val=kind==="gd"?{test:"GD: "+topic+" (live room)",day:String(d),name:n,roll:tidy(roll,20),score:String(sc),of:String(MO),wrong:det,code:`GDS|${d}|${n}|${sc}/${MO}|W:|${G.ck(d+"|"+n.toLowerCase()+"|"+sc+"|","|gd-video")}`}
  :{test:"Debate: "+topic,day:String(d),name:n,roll:tidy(roll,20),score:String(sc),of:String(MO),wrong:det,code:`DBT|${d}|${n}|${sc}/${MO}|W:|${G.ck(d+"|"+n.toLowerCase()+"|"+sc+"|","|debate-live")}`};
 const q=new URLSearchParams();for(const k in val)q.append("entry."+G.FORM.e[k],val[k]);q.append("submit","Submit");return G.FORM.url+"?"+q.toString();
}
function band(t,of){const a=of?t/of*10:0;return a>=9?["Excellent","ok"]:a>=7?["Good","ok"]:a>=5?["Satisfactory","mid"]:["Needs Improvement","low"]}
function card(v,p,own){const r=v.res.marks[p.id]||{cat:{},good:[],imp:[]},T=C.total(v.kind,r),MO=v.setup.mo||10,sc=T.of?(WM?WM.conv(T.t,T.of,MO):0):0,[bl,bc]=band(T.t,T.of),m=v.res.M.P[p.id]||{turns:0,sec:0,words:0},pr=me();
 return`<div class="person${own?" me":""}"><div class="ph"><div><b>${esc(p.name)}${own?" (you)":""}</b>${p.side==="P"?' <span class="small">Proposition</span>':p.side==="O"?' <span class="small">Opposition</span>':""}<p class="small">${m.turns} ${m.turns===1?"turn":"turns"} · ${dur(m.sec)} · ${m.words} words${m.cut?` · cut in ${m.cut}×`:""}</p></div><span class="ptot">${T.of?sc:"–"}<small>/${MO}</small></span></div>
 ${T.of?`<span class="pill ${bc}">${bl}</span><p class="small">From the rubric: ${T.t} of ${T.of}${T.n<5?` (${T.n} of 5 criteria marked; the others are left out and these are scaled)`:""}</p>`:""}
 ${RUB(v.kind).map(x=>{const c=r.cat[x.k]||{};return`<div class="pm"><span>${esc(x.name)}</span><b>${c.s==null?"–<small> not marked</small>":c.s+"<small>/10</small>"}</b></div><p class="why">${esc(c.why||"")}</p>`}).join("")}
 ${r.body?`<div class="fb camfb"><b>${r.body.ok?"Body language (camera on "+(own?"your":"their")+" phone)":"Camera"}</b>${r.body.lines.map(t=>`<span>${esc(t)}</span>`).join("")}<span class="small">Measured on the phone from face position only, so it can miss things; it can't see where you look in the room.</span></div>`:""}
 ${r.good.length||r.imp.length?`<div class="fb">${r.good.length?`<b>Went well</b>${r.good.map(t=>`<span>${esc(t)}</span>`).join("")}`:""}${r.imp.length?`<b>To improve</b>${r.imp.map(t=>`<span>${esc(t)}</span>`).join("")}`:""}</div>`:""}
 ${own&&T.of?`<div class="acts"><a class="btn" href="${esc(linkFor(v,p.id,r,pr.name||p.name,pr.roll||""))}" target="_blank" rel="noopener">Send my score to teacher</a></div><p class="small">Sends with your saved details. Everyone sends their own score from their own phone.</p>`:""}</div>`}
let resShown=null;
function results(v,force){
 if(!force&&resShown===v.res.at+code&&root.querySelector(".res"))return;resShown=v.res.at+code;
 if(mic)mic.stop();const res=v.res,isGD=v.kind==="gd",P=v.people.filter(p=>isGD||p.side!=="X"),MO=v.setup.mo||10;
 const rows=P.map(p=>{const m=res.M.P[p.id]||{turns:0,sec:0,share:0,words:0},T=C.total(v.kind,res.marks[p.id]||{}),sc=T.of&&WM?WM.conv(T.t,T.of,MO):"–";return`<tr><td><b>${esc(p.name)}</b>${p.id===KEY?" (you)":""}${p.side==="P"?'<br><span class="small">For</span>':p.side==="O"?'<br><span class="small">Against</span>':""}</td><td class="n">${T.of?sc+"/"+MO:"–"}</td><td class="n">${m.turns}</td><td class="n hide">${m.words}</td><td><div class="share"><i style="width:${Math.round(clamp(m.share,0,1)*100)}%"></i></div><span class="small">${Math.round(m.share*100)}% · ${dur(m.sec)}</span></td></tr>`}).join("");
 const mineP=P.find(p=>p.id===KEY),others=P.filter(p=>p.id!==KEY);
 root.dataset.code="";
 root.innerHTML=`<a class="back" href="room.html" data-a="leave">&larr; Live rooms</a><div class="res"><h3>${isGD?"Group scorecard":"Debate scorecard"}</h3>
  <p class="who">${esc(v.setup.topic)}</p><p class="small">Room ${esc(code)} · ${dur(res.M.dur)} · ${P.length} speakers</p>
  ${res.sides&&res.sides.P!=null&&res.sides.O!=null?`<div class="verdict"><b>${res.sides.P===res.sides.O?"The two sides scored the same":res.sides.P>res.sides.O?"The Proposition scored higher on the page's marks":"The Opposition scored higher on the page's marks"}</b><p style="margin:4px 0 0" class="small">Average out of 10: For ${res.sides.P}, Against ${res.sides.O}. This adds up each speaker's marks; it isn't a judge's decision on who argued better.</p></div>`:""}
  <table class="gtab"><thead><tr><th>Speaker</th><th class="n">Marks</th><th class="n">Turns</th><th class="n hide">Words</th><th>Share of the talk</th></tr></thead><tbody>${rows}</tbody></table>
  <h4>For the group</h4><ul>${res.group.map(t=>`<li>${esc(t)}</li>`).join("")||"<li>Well shared.</li>"}</ul>
  <h4>${mineP?"Your scorecard":"Scorecards"}</h4><div class="people">${mineP?card(v,mineP,true):""}${others.map(p=>card(v,p,false)).join("")}</div>
  <div class="acts"><button type="button" class="btn alt" data-a="copy">Copy the transcript</button><a class="btn" href="room.html" data-a="leave">New room</a></div><p class="msg" id="rmCopied" role="status"></p>
  <details class="panel" style="margin-top:14px"><summary><b>Full transcript</b></summary><ol class="trn">${v.log.map(x=>line(v,x)).join("")}</ol></details>
  <p class="small hownote">Marked by the page's own rules from the transcript: turns, speaking time, cut-ins, timing, and simple word checks such as linking phrases, examples and fillers. Parts judged only from words stop at 8 of 10; a camera can add 1, up to 9. For Claude's marking, use the Live GD Room in the Student Practice Hub on claude.ai.</p></div>`;
}

/* ---------- taps ---------- */
root.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
 if(a==="join"){const c=C.cleanCode($("#rmCode").value),er=$("#rmJoinErr");if(c.length!==6){er.textContent="A room code has 6 letters and numbers.";return}if(!netOK()){er.textContent="This browser can't join rooms. Use Chrome or Edge.";return}unlock();startGuest(c)}
 else if(a==="create")create();
 else if(a==="pick"){const k=($("input[name=rmKind]:checked")||{}).value,L=k==="debate"?C.DB_MOTIONS:C.GD_TOPICS,i=$("#rmTopic");let t;do{t=L[Math.floor(Math.random()*L.length)]}while(L.length>1&&t===i.value);i.value=t}
 else if(a==="reopen"){const h=ls.get("wwroom-host");if(h){unlock();setKey(h.S.people[0].id);startHost(h.code,h.S)}}
 else if(a==="drop"){ls.set("wwroom-host",null);startView()}
 else if(a==="last"){const l=ls.get("wwroom-last");if(l){code=l.code;role="viewer";if(l.key)setKey(l.key);V=l.S;results(V,true)}}
 else if(a==="start"){hostAct(KEY,{t:"start"});const er=$("#rmErr");if(S.phase!=="live"&&er){er.textContent="Put at least one person on each side.";return}broadcast(true)}
 else if(a==="camon"){camMsg="";camOn()}
 else if(a==="camoff")camOff();
 else if(a==="take")take();
 else if(a==="startsp")startSp();
 else if(a==="endsp")done();
 else if(a==="pause"){if(S.phase==="live")hostPause();else hostResume();broadcast(true)}
 else if(a==="stop"){const box=$("#rmDlg");box.innerHTML=`<div class="dlg"><p>End the ${S.kind==="gd"?"GD":"debate"} for everyone and show the scorecards?</p><div class="acts"><button type="button" class="btn" data-a="stopyes">Yes, end it</button><button type="button" class="btn alt" data-a="stopno">No, carry on</button></div></div>`}
 else if(a==="stopyes"){$("#rmDlg").innerHTML="";const ta=$("#rmType");hostAct(KEY,{t:"stop",typed:mine()&&ta?ta.value:""});broadcast(true)}
 else if(a==="stopno"){$("#rmDlg").innerHTML=""}
 else if(a==="copylink"){const t=location.origin+location.pathname+"?r="+code,o=$("#rmCopied");(navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).then(()=>o.textContent="Link copied.",()=>o.textContent="Copy it from above.")}
 else if(a==="copy"){const v=view();if(!v)return;const t=`${v.kind==="gd"?"GD":"Debate"}: ${v.setup.topic}\nRoom ${code}\n\n`+v.log.map(x=>`[${mmss(x.t0)}] ${who(x.who).name}: ${x.text}`).join("\n"),o=$("#rmCopied");(navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).then(()=>o.textContent="Transcript copied.",()=>o.textContent="This browser didn't allow copying.")}
 else if(a==="leave"){if(role==="guest"&&net){try{net.send({t:"bye"})}catch(x){}try{net.close()}catch(x){}}if(role==="host"&&S&&S.phase!=="ended"){e.preventDefault();const box=root.querySelector(".back");box.insertAdjacentHTML("afterend",`<div class="dlg"><p>You host this room. If you leave, it closes for everyone.</p><div class="acts"><button type="button" class="btn" data-a="closeroom">Close the room</button></div></div>`);return}}
 else if(a==="closeroom"){if(CAM)CAM.off();const n=net;role=null;S=null;net=null;clearInterval(loopT);ls.set("wwroom-host",null);try{n&&n.close()}catch(x){}location.href="room.html"}
});
root.addEventListener("change",e=>{const s=e.target;if(s.dataset&&s.dataset.side){const id=s.dataset.side;if(role==="host")hostAct(KEY,{t:"side",id,side:s.value}),broadcast(true);else send({t:"side",side:s.value})}});
addEventListener("pagehide",()=>{if(role==="guest"&&net)try{net.send({t:"bye"})}catch(e){}if(CAM)CAM.off();persistHost()});
window.WWRoom={get state(){return view()},get role(){return role},get code(){return code},get KEY(){return KEY}};
startView();
})();
