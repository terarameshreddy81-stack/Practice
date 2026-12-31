/* Wisdom & Words: the optional camera in the Live GD & Debate Rooms.
   Each student may turn on the camera on their own phone. The video is read on that phone only, four times a second, by
   Google's MediaPipe Face Landmarker (Apache 2.0, stored with the website in mp/). No picture or video is saved or sent:
   at the end only a few numbers go to the host's phone (how much of the time the face was in view and up, about how many
   nods while others spoke, how often the student smiled). The room's rules use them to move at most two marks by 1.
   It can't see where a student looks in the room, so it never claims eye contact. */
(function(){
const BASE=new URL(window.WW_MP||"mp/",document.baseURI).href;
let fl=null,loading=null,stream=null,video=null,timer=null,busy=false,st=null,base=[],win=[],lastT=0,getState=null,state="off",why="";
const fresh=()=>({n:0,seen:0,smile:0,spk:{n:0,seen:0,up:0},lis:{n:0,seen:0,up:0,nods:0,smile:0}});

function webgl(){try{const c=document.createElement("canvas");return!!(c.getContext("webgl2")||c.getContext("webgl"))}catch(e){return false}}
async function load(){
 if(fl)return fl;if(loading)return loading;
 loading=(async()=>{
  const V=window.__wwVisionForTests||await import(BASE+"vision_bundle.mjs"); // the test hook is never set on the site
  const files=await V.FilesetResolver.forVisionTasks(BASE+"wasm");
  const opt=d=>({baseOptions:{modelAssetPath:BASE+"face_landmarker.task",delegate:d},runningMode:"VIDEO",numFaces:1,outputFaceBlendshapes:true,
   minFaceDetectionConfidence:0.4,minFacePresenceConfidence:0.4});
  let m=null;
  if(webgl())try{m=await V.FaceLandmarker.createFromOptions(files,opt("GPU"))}catch(e){m=null}
  if(!m)m=await V.FaceLandmarker.createFromOptions(files,opt("CPU"));
  fl=m;return m})();
 try{return await loading}catch(e){loading=null;throw e}
}
const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};

function step(){
 if(busy||!video||!fl||!st||!getState)return;const g0=getState();if(!g0||!g0.live)return;
 if(!video.videoWidth||video.readyState<2)return;
 busy=true;
 try{
  let t=performance.now();if(t<=lastT)t=lastT+1;lastT=t;
  const r=fl.detectForVideo(video,t),sp=!!g0.speaking,g=sp?st.spk:st.lis;
  st.n++;g.n++;
  const lm=r&&r.faceLandmarks&&r.faceLandmarks[0];
  if(!lm){win=[];return}
  st.seen++;g.seen++;
  const b={};((r.faceBlendshapes&&r.faceBlendshapes[0]||{}).categories||[]).forEach(c=>b[c.categoryName]=c.score);
  // how far down the nose sits between the eyes and the chin: it grows when the head tips down
  const eye=(lm[33].y+lm[263].y)/2,ratio=(lm[1].y-eye)/Math.max(0.01,lm[152].y-eye);
  if(base.length<240)base.push(ratio);
  const ref=base.length>=12?med(base):null;
  const eyesDown=((b.eyeLookDownLeft||0)+(b.eyeLookDownRight||0))/2>0.5;
  const down=eyesDown||(ref!=null&&ratio-ref>0.12);
  if(!down)g.up++;
  const smile=((b.mouthSmileLeft||0)+(b.mouthSmileRight||0))/2>0.35;if(smile){st.smile++;if(!sp)st.lis.smile++}
  // a nod: the head dips and comes back up within about 2 seconds, while someone else speaks
  if(!sp){win.push(ratio);if(win.length>8)win.shift();
   if(win.length>=4){const lo=Math.min(...win),hi=Math.max(...win),iHi=win.lastIndexOf(hi),last=win[win.length-1];
    if(hi-lo>0.06&&iHi<win.length-1&&iHi>0&&last-lo<0.03&&win.indexOf(lo)<iHi){st.lis.nods++;win=[]}}}
  else win=[];
 }catch(e){}finally{busy=false}
}

const RoomCam={
 // what the phone can do: "ok", or why not
 can(){return navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?"ok":"none"},
 state(){return state},why(){return why},stream(){return stream},
 async start(gs){
  if(stream)return true;getState=gs;state="starting";why="";let got=false;
  try{
   if(RoomCam.can()!=="ok"){const e=new Error("none");e.code="none";throw e}
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:640},height:{ideal:480}},audio:false});got=true;
   const v=document.createElement("video");v.muted=true;v.playsInline=true;v.setAttribute("playsinline","");v.srcObject=stream;try{await v.play()}catch(e){}video=v;
   await load();
   if(!stream)return false; // turned off while loading
   st=st||fresh();clearInterval(timer);timer=setInterval(step,250);state="on";return true;
  }catch(e){
   RoomCam.off();state="off";
   why=got?"The face reader couldn't load on this phone. You can carry on without the camera; you won't lose marks."
    :e&&e.name==="NotAllowedError"?"The camera wasn't allowed. You can carry on without it; you won't lose marks."
    :e&&(e.name==="NotFoundError"||e.code==="none")?"This phone or browser has no camera this page can use. You can carry on without it."
    :"The camera couldn't start. Close other apps using it and try again, or carry on without it.";
   return false}
 },
 // stop the camera; keep the numbers so far (used at the end of a GD)
 stop(){clearInterval(timer);timer=null;if(stream)stream.getTracks().forEach(t=>{try{t.stop()}catch(e){}});stream=null;if(video)video.srcObject=null;video=null;if(state==="on"||state==="starting")state="done"},
 // turn the camera off and forget the numbers: nothing about the camera is used
 off(){RoomCam.stop();st=null;base=[];win=[];state="off"},
 on(){return state==="on"},
 // the numbers only: shares of the time, and counts
 stats(){if(!st)return null;const f=(a,b)=>b?Math.round(a/b*100)/100:0;
  return{n:st.n,seen:f(st.seen,st.n),smile:f(st.smile,st.seen),spk:{n:st.spk.seen,up:f(st.spk.up,st.spk.seen)},lis:{n:st.lis.seen,up:f(st.lis.up,st.lis.seen),nods:st.lis.nods,smile:f(st.lis.smile,st.lis.seen)}}},
 _step:step,_reset(){st=null;base=[];win=[]},_inject(f,v,gs){fl=f;video=v;getState=gs;st=st||fresh();state="on"} // for tests
};
window.RoomCam=RoomCam;
})();
