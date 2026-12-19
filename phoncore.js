/* Wisdom & Words: Phonetics Lab, sound measurements (no page code).
   Needs readcore.js (window.WWRead) for loudness, speech-and-pause finding and voice pitch.
   The page can't hear words: the hub's frame refuses the microphone and speech recognition,
   so everything here is measured from the sound of a recording the student opens, and is a rough estimate:
   vowel quality from the first two resonances (formants), vowel length, how far a diphthong glides,
   the hiss or puff of air at the start of a word, which syllable is loudest, and how the voice rises or falls. */
(function(root){
"use strict";
const R=root.WWRead,SR=16000;
const q=(arr,p)=>{if(!arr.length)return NaN;const s=Float64Array.from(arr).sort();return s[Math.min(s.length-1,Math.max(0,Math.floor(p*s.length)))]};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:NaN;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const bark=f=>26.81*f/(1960+f)-0.53;

/* ---------- signal basics ---------- */
function down2(x){const n=x.length>>1,y=new Float32Array(n);for(let i=0;i<n;i++)y[i]=(x[2*i]+x[2*i+1])/2;return y}
function resample(x,from,to){ // box-average when going down, nearest when going up
 if(from===to)return x;const r=from/to,n=Math.floor(x.length/r),y=new Float32Array(n);
 for(let i=0;i<n;i++){const a=Math.floor(i*r),b=Math.max(a+1,Math.floor((i+1)*r));let s=0;for(let j=a;j<b&&j<x.length;j++)s+=x[j];y[i]=s/(b-a)}return y;
}
function fft(re,im){ // in place, length a power of two
 const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);
  for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let j=0;j<len/2;j++){const k=i+j,l=k+len/2,tr=re[l]*cr-im[l]*ci,ti=re[l]*ci+im[l]*cr;re[l]=re[k]-tr;im[l]=im[k]-ti;re[k]+=tr;im[k]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}
}
const HANN256=Float32Array.from({length:256},(_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/255));
function bands(x16){ // every 5 ms: low (<800 Hz), high (>2 kHz) loudness in dB, and the centre of the hiss (1 to 8 kHz)
 const hop=80,n=Math.max(0,Math.floor((x16.length-256)/hop)),lo=new Float32Array(n),hi=new Float32Array(n),cen=new Float32Array(n),re=new Float32Array(256),im=new Float32Array(256);
 for(let f=0;f<n;f++){const o=f*hop;for(let i=0;i<256;i++){re[i]=x16[o+i]*HANN256[i];im[i]=0}fft(re,im);
  let L=0,H=0,cw=0,cs=0;for(let k=1;k<128;k++){const p=re[k]*re[k]+im[k]*im[k],fr=k*62.5;if(fr<800)L+=p;if(fr>=2000)H+=p;if(fr>=1000){cw+=p*fr;cs+=p}}
  lo[f]=10*Math.log10(L+1e-12);hi[f]=10*Math.log10(H+1e-12);cen[f]=cs>0?cw/cs:0}
 return{lo,hi,cen,hop:hop/SR};
}

/* ---------- vowel resonances (formants) by linear prediction ---------- */
const HAMM200=Float32Array.from({length:200},(_,i)=>0.54-0.46*Math.cos(2*Math.PI*i/199));
function levinson(r,p){const a=new Float64Array(p+1);a[0]=1;let e=r[0];for(let i=1;i<=p;i++){let acc=r[i];for(let j=1;j<i;j++)acc+=a[j]*r[i-j];const k=-acc/e,t=a.slice();for(let j=1;j<i;j++)a[j]=t[j]+k*t[i-j];a[i]=k;e*=1-k*k;if(!(e>0))return null}return a}
function frameFormants(x8,o){ // one 25 ms frame at 8000 samples a second
 const W=200,P=10,y=new Float64Array(W);if(o<1||o+W>x8.length)return null;
 for(let i=0;i<W;i++)y[i]=(x8[o+i]-0.97*x8[o+i-1])*HAMM200[i];
 const r=new Float64Array(P+1);for(let k=0;k<=P;k++){let s=0;for(let i=k;i<W;i++)s+=y[i]*y[i-k];r[k]=s}
 if(!(r[0]>1e-7))return null;r[0]*=1.0001;
 const a=levinson(r,P);if(!a)return null;
 const N=400,sp=new Float64Array(N);
 for(let k=0;k<N;k++){const w=Math.PI*k/N;let re=0,im=0;for(let i=0;i<=P;i++){re+=a[i]*Math.cos(w*i);im-=a[i]*Math.sin(w*i)}sp[k]=-Math.log(re*re+im*im)}
 const pk=[];for(let k=2;k<N-1;k++)if(sp[k]>sp[k-1]&&sp[k]>=sp[k+1])pk.push(k*4000/N);
 const f1=pk.find(f=>f>=180&&f<=1150);if(f1==null)return null;
 const f2=pk.find(f=>f>f1+180&&f>=550&&f<=3000);if(f2==null)return null;
 return[f1,f2];
}
function formants(x8,t0,t1){ // median over the stretch
 const A=[],B=[];for(let o=Math.floor(t0*8000);o+200<=Math.ceil(t1*8000);o+=80){const f=frameFormants(x8,o);if(f){A.push(f[0]);B.push(f[1])}}
 if(A.length<2)return null;return[q(A,0.5),q(B,0.5)];
}

/* ---------- finding the words in a recording ---------- */
async function study(x16,o){
 o=o||{};const x8=down2(x16),E=R.envelope(x8),S=R.segmentSpeech(E.env);
 if(!S)return{fail:"quiet",dur:x16.length/SR};
 let seg=S.seg.map(r=>r.slice());
 const n=o.words;
 if(n&&seg.length>n){while(seg.length>n){let k=0,g=1e9;for(let i=1;i<seg.length;i++){const d=seg[i][0]-seg[i-1][1];if(d<g){g=d;k=i}}seg[k-1][1]=seg[k][1];seg.splice(k,1)}}
 const P=await R.pitchTrack(x8,seg.map(r=>[Math.max(0,r[0]-0.15),r[1]+0.05]),o);
 const B=bands(x16),db=S.db,fr=Math.floor;
 const gapHi=[];{let w=0;for(let f=0;f<B.hi.length;f++){const t=f*B.hop;while(w<seg.length&&seg[w][1]<t-0.06)w++;const inW=w<seg.length&&t>=seg[w][0]-0.3&&t<=seg[w][1]+0.06;if(!inW)gapHi.push(B.hi[f])}}
 const bgHi=gapHi.length>=10?q(gapHi,0.5):q(Array.from(B.hi),0.1);
 const words=seg.map((r,wi)=>{
  const s=r[0],e=r[1],vi=[],vl=i=>{const f=Math.min(B.lo.length-1,Math.floor(i*0.01/B.hop));return f>=0&&B.lo[f]>B.hi[f]-6};
  for(let i=fr(s*100);i<Math.min(db.length,Math.ceil(e*100));i++)if(vl(i)&&(P.f0[fr(i/2)]>0||P.f0[fr(i/2)-1]>0||P.f0[fr(i/2)+1]>0))vi.push(i);
  let vowel=null;
  if(vi.length>=3){
   let pk=vi[0];for(const i of vi)if(db[i]>db[pk])pk=i;
   const lo=fr(s*100),hi=Math.min(db.length,Math.ceil(e*100))-1;
   const run=th=>{let a=pk,b=pk;while(a-1>=lo&&db[a-1]>=db[pk]-th&&vl(a-1))a--;while(b+1<=hi&&db[b+1]>=db[pk]-th&&vl(b+1))b++;return[a/100,(b+1)/100]};
   const r6=run(6),r10=run(10);vowel={s:r10[0],e:r10[1],dur:r10[1]-r10[0],core:r6,peak:db[pk]};
  }
  // the start of the word: hiss, burst, aspiration, voicing
  const prevEnd=wi?seg[wi-1][1]+0.05:0,a=Math.max(prevEnd,s-0.3),vt=vowel?vowel.s:s+0.05;
  const fa=Math.max(0,fr(a/B.hop)),fv=Math.min(B.hi.length-1,fr(vt/B.hop));
  let vLow=-1e9,vHi=-1e9;if(vowel)for(let f=fr(vowel.core[0]/B.hop);f<=Math.min(B.hi.length-1,fr(vowel.core[1]/B.hop));f++){vLow=Math.max(vLow,B.lo[f]);vHi=Math.max(vHi,B.hi[f])}
  let on=-1;for(let f=fa;f<fv;f++)if(B.hi[f]>bgHi+12&&B.hi[f+1]>bgHi+12){on=f;break}
  let vOn=fv;if(vowel){for(let f=Math.max(fa,on<0?fa:on);f<=fv+20&&f<B.lo.length;f++)if(B.lo[f]>=vLow-12){vOn=f;break}}
  let pre=false;if(on>=0)for(let f=Math.max(fa,on-20);f<on;f++)if(B.lo[f]>=vLow-25&&B.lo[f]>B.hi[f]+6)pre=true;
  let noise=0,mx=-1e9,mxAt=on,cw=0,cn=0,voi=0;
  if(on>=0){for(let f=on;f<vOn;f++){if(B.hi[f]>bgHi+12){noise++;if(B.hi[f]>mx){mx=B.hi[f];mxAt=f}if(f>=on+2||vOn-on<6){cw+=B.cen[f];cn++}if(B.lo[f]>=vLow-25)voi++}}}
  const ms=v=>Math.round(v*B.hop*1000);
  return{s,e,vowel,onset:on<0?null:{noise:ms(noise),vot:ms(vOn-on),rise:ms(mxAt-on),cen:cn?Math.round(cw/cn):0,rel:vHi>-1e8?mx-vHi:null,abr:on>=0&&Math.max(B.hi[on],B.hi[on+1]||-1e9,B.hi[on+2]||-1e9)>=mx-6,voiced:noise?voi/noise:0,pre}};
 });
 const v=Array.from(P.f0).filter(z=>z>0);
 return{dur:x16.length/SR,x8,words,f0:P.f0,f0med:v.length?q(v,0.5):0,db,seg};
}

/* ---------- checking one sound ---------- */
const REF={"iː":[285,2250],"ɪ":[380,1900],"e":[520,1750],"æ":[700,1550],"ʌ":[640,1250],"ɑː":[680,1080],"ɒ":[560,900],"ɔː":[440,720],"ʊ":[400,1250],"uː":[310,1150],"ɜː":[530,1420],"ə":[500,1450]};
const DREF={"eɪ":[[500,1750],[380,2050]],"aɪ":[[750,1300],[400,1950]],"ɔɪ":[[460,800],[400,1900]],"əʊ":[[520,1300],[420,1000]],"aʊ":[[750,1300],[450,950]],"ɪə":[[380,1950],[520,1500]]};
const LONG=new Set(["iː","ɑː","ɔː","uː","ɜː"]);
const scaleOf=f0=>f0>260?1.25:f0>165?1.16:1; // women's and children's resonances are higher
const toB=f=>[bark(f[0]),bark(f[1])];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const ramp=(v,lo,hi)=>clamp((v-lo)/(hi-lo),0,1);

function checkVowel(St,snd){
 const k=scaleOf(St.f0med),sc=f=>[f[0]*k,f[1]*k],T=toB(sc(REF[snd.s])),C=snd.cs?toB(sc(REF[snd.cs])):null;
 const wt=(snd.s==='ʊ'||snd.s==='uː')?0.25:1,D=(a,b)=>Math.hypot(a[0]-b[0],wt*(a[1]-b[1])); // how far forward /ʊ/ and /uː/ sit varies a lot between speakers, so mostly height and length count
 const tw=St.words.slice(0,3),cw=snd.cs?St.words[3]:null,per=[],notes=[];
 const F=w=>{if(!w||!w.vowel)return null;const v=w.vowel,L=v.core[1]-v.core[0],f=formants(St.x8,v.core[0]+L*0.3,v.core[1]-L*0.3)||formants(St.x8,v.core[0],v.core[1]);return f?{f,b:toB(f),dur:v.dur}:null};
 const tm=tw.map(F),cm=F(cw);
 tm.forEach((m,i)=>{if(!m){per.push({ok:null,txt:"Couldn't measure the vowel"});return}
  const dt=D(m.b,T),dc=C?D(m.b,C):dt+1.5,p=dc/(dt+dc);
  per.push({ok:ramp(p,0.38,0.62),f:m.f,dur:m.dur,txt:C?(p>=0.55?`Closer to /${snd.s}/ than to /${snd.cs}/`:p>=0.45?`Between /${snd.s}/ and /${snd.cs}/`:`Closer to /${snd.cs}/`):(dt<1.2?`Close to /${snd.s}/`:"Some way from the usual sound")})});
 const got=per.filter(x=>x.ok!=null);if(!got.length)return{score:null,per,notes:["The vowels couldn't be measured. Record again in a quiet place, a little louder, with a clear pause between words."]};
 const qual=mean(got.map(x=>x.ok));let rel=null,len=null;
 if(cm&&C){
  const ok=tm.filter(Boolean),mb=[mean(ok.map(m=>m.b[0]))-cm.b[0],wt*(mean(ok.map(m=>m.b[1]))-cm.b[1])],eb=[T[0]-C[0],wt*(T[1]-C[1])],mm=Math.hypot(...mb),me=Math.hypot(...eb);
  if(mm<0.3){rel=0.15;notes.push(`Your /${snd.s}/ words and the word for /${snd.cs}/ sounded almost the same. Make the difference bigger.`)}
  else{const cos=(mb[0]*eb[0]+mb[1]*eb[1])/(mm*me);rel=ramp(cos,-0.1,0.75);notes.push(cos>=0.5?`Your /${snd.s}/ and /${snd.cs}/ are different in the right direction.`:`Your /${snd.s}/ and /${snd.cs}/ differ, but not in the usual direction.`)}
  if(LONG.has(snd.s)!==LONG.has(snd.cs)){
   const r=mean(ok.map(m=>m.dur))/cm.dur;
   if(LONG.has(snd.s)){len=r>=1.15?1:r>=1.02?0.5:0.1;notes.push(len===1?`You held /${snd.s}/ longer than /${snd.cs}/: good.`:`Hold /${snd.s}/ longer: it was about as long as /${snd.cs}/.`)}
   else{len=r<=0.87?1:r<=0.98?0.5:0.1;notes.push(len===1?`You kept /${snd.s}/ shorter than /${snd.cs}/: good.`:`Keep /${snd.s}/ short: it was about as long as /${snd.cs}/.`)}
  }
 }else if(snd.cs)notes.push(St.words[3]?`The vowel in ${snd.c?snd.c.replace(/\|/g,""):"the fourth word"} couldn't be measured, so only the first three words were compared with the usual sound.`:"The fourth word wasn't found, so only the first three words were compared with the usual sound.");
 const s=len!=null?0.35*qual+0.35*rel+0.3*len:rel!=null?0.5*qual+0.5*rel:qual;
 return{score:clamp(Math.round(1+9*s),1,10),per,notes,chart:{T:sc(REF[snd.s]),C:snd.cs?sc(REF[snd.cs]):null,pts:tm.map(m=>m&&m.f),cpt:cm&&cm.f}};
}
function checkDiph(St,snd){
 const ref=DREF[snd.s],k=scaleOf(St.f0med),eb=[bark(ref[1][0]*k)-bark(ref[0][0]*k),bark(ref[1][1]*k)-bark(ref[0][1]*k)],me=Math.hypot(...eb),per=[],notes=[];
 St.words.slice(0,3).forEach(w=>{
  if(!w||!w.vowel){per.push({ok:null,txt:"Couldn't measure the vowel"});return}
  const v=w.vowel,L=v.e-v.s,a=formants(St.x8,v.s+L*0.12,v.s+L*0.35),b=formants(St.x8,v.e-L*0.35,v.e-L*0.12);
  if(!a||!b){per.push({ok:null,txt:"Couldn't measure the vowel"});return}
  const g=[bark(b[0])-bark(a[0]),bark(b[1])-bark(a[1])],mg=Math.hypot(...g),cos=mg?(g[0]*eb[0]+g[1]*eb[1])/(mg*me):0;
  const sz=ramp(mg,0.35,1.3),dir=mg<0.35?0:ramp(cos,0,0.8);
  per.push({ok:0.5*sz+0.5*dir,txt:mg<0.45?"Stayed almost steady: let it glide":cos>=0.5?(mg>=1?"Glides the right way":"Glides the right way, but only a little"):"Moves, but not in the usual direction",ga:a,gb:b});
 });
 const got=per.filter(x=>x.ok!=null);if(!got.length)return{score:null,per,notes:["The vowels couldn't be measured. Record again in a quiet place, with a clear pause between words."]};
 const m=mean(got.map(x=>x.ok));
 notes.push(m>=0.7?`Your /${snd.s}/ moves from its first sound to its second, as it should.`:`/${snd.s}/ is a gliding sound: start on the first part and move clearly to the second.`);
 return{score:clamp(Math.round(1+9*m),1,10),per,notes};
}
const CON={ // the start of each word: what the measures should show, and what it sounded like if not
 asp:o=>o.vot>=45?[1,`Puff of air: voice started ${o.vot} ms after the release`]:o.vot>=30?[0.6,`A small puff of air (${o.vot} ms)`]:[0.2,`Little or no puff of air (${o.vot} ms): it can sound like /b/, /d/ or /g/`],
 vs:o=>o.pre||o.vot<=30?[1,o.pre?"Voice on before the release":`Voice started quickly (${o.vot} ms)`]:o.vot<=50?[0.6,`Voice started a little late (${o.vot} ms)`]:[0.2,`Long puff of air (${o.vot} ms): it can sound like /p/, /t/ or /k/`],
 s:o=>o.noise<40?[0.3,"The hiss was very short"]:o.cen>=4300?[1,"A clear, sharp hiss"]:o.cen>=2400?[0.25,"The hiss was low, more like /ʃ/"]:[0.3,"The hiss was weak"],
 sh:o=>o.noise<40?[0.3,"The hush was very short"]:o.cen>5000?[0.25,"Sharp hiss, more like /s/"]:o.cen>=1800?[1,"A clear /ʃ/ hush"]:[0.25,"The hush was weak"],
 z:o=>o.noise<35?[0.3,"Very little buzz or hiss"]:o.abr&&o.cen<4300?[0.25,"Started with a stop, more like /dʒ/ (j)"]:o.cen>=3800?[1,"A clear /z/ buzz"]:[0.5,"Low hiss, between /z/ and /ʒ/"],
 f:o=>o.noise>=50?[1,"Steady air through the teeth and lip"]:o.noise>=30?[0.6,"Short friction"]:[0.3,"Very short: more like a stop with a puff (pʰ)"],
 th:o=>o.noise>=50&&!o.abr?[1,"Steady soft air"]:o.noise>=50?[0.7,"Started with a burst: keep the tongue tip between the teeth, not behind them"]:o.noise>=30?[0.6,"Short friction"]:[0.3,"Very short: more like /t/"],
 dh:o=>o.noise>=25&&(!o.abr||o.voiced>0.5)?[1,"Soft friction with voice"]:o.pre||(o.voiced>0.5&&o.noise>=15)?[0.7,"Voiced and smooth"]:[0.25,"Started with a stop: more like /d/"],
 v_:o=>o.noise>=30?[1,"Friction from teeth on lip"]:o.noise>=20?[0.6,"Only a little friction: press the top teeth on the lower lip"]:[0.25,"No friction: more like /w/"],
 w:o=>o.noise<30?[1,"Smooth start with rounded lips"]:o.noise<45?[0.7,"A little friction"]:[0.25,"Friction, more like /v/"],
 h:o=>o.noise>=40?[1,"Clear breath before the vowel"]:o.noise>=20?[0.6,"A short breath"]:[0.3,"The h was weak or missing"],
 ch:o=>o.noise>=150&&!o.abr?[0.25,"No stop at the start: more like /ʃ/"]:o.noise>=40&&o.cen>=1800&&o.cen<=5200?[1,"A clear stop then hush"]:o.noise>=150?[0.25,"No stop at the start: more like /ʃ/"]:o.noise<30?[0.25,"Very short: more like /t/"]:[0.6,"Close to /tʃ/"],
 j:o=>o.noise>=15&&o.noise<=160&&o.cen<5000?[1,"A clear /dʒ/"]:o.cen>=5000&&o.noise>60?[0.25,"Long sharp hiss: more like /z/"]:o.noise<15?[0.5,"Very little friction: more like /d/ or /j/"]:[0.6,"Close to /dʒ/"]
};
function checkCons(St,snd){
 const f=CON[snd.k],per=[],notes=[];
 St.words.slice(0,3).forEach(w=>{const o=w&&(w.onset||{noise:0,vot:0,rise:0,cen:0,rel:null,voiced:0,pre:false,abr:false});if(!w){per.push({ok:null,txt:"Word not found"});return}const r=f(o);per.push({ok:r[0],txt:r[1],o})});
 const got=per.filter(x=>x.ok!=null);if(!got.length)return{score:null,per,notes:["The words couldn't be found. Record again with a clear pause between words."]};
 const m=mean(got.map(x=>x.ok));
 if((snd.k==="asp"||snd.k==="vs")&&St.words[3]&&St.words[3].onset){
  const t=mean(per.filter(x=>x.o).map(x=>x.o.vot)),c=St.words[3].onset.vot,d=snd.k==="asp"?t-c:c-t;
  notes.push(d>=15?`Your /${snd.s}/ and /${snd.cs}/ sound different, as they should.`:`Your /${snd.s}/ and /${snd.cs}/ sounded alike: ${snd.k==="asp"?`give /${snd.s}/ a puff of air`:`keep /${snd.s}/ voiced, with no puff of air`}.`);
 }
 if(snd.k==="f"||snd.k==="th")notes.push(`The page can check for steady friction, but it can't tell /f/ from /θ/: listen to yourself and to the model.`);
 return{score:clamp(Math.round(1+9*m),1,10),per,notes};
}
function checkSound(St,snd){
 if(St.fail)return{score:null,per:[],notes:["No voice was found in this recording: it's silent or very quiet. Record again, closer to the phone."]};
 const want=snd.c&&(snd.k==="v"||snd.k==="asp"||snd.k==="vs")?4:3,found=St.words.length;
 const r=snd.k==="v"?checkVowel(St,snd):snd.k==="d"?checkDiph(St,snd):CON[snd.k]?checkCons(St,snd):{score:null,per:[],notes:[]};
 r.found=found;r.want=want;
 if(found<want)r.notes.unshift(`Found ${found} word${found===1?"":"s"}, but ${want} were expected. Leave a clear pause (about a second) between words.`);
 return r;
}
const needWords=snd=>snd.c&&(snd.k==="v"||snd.k==="asp"||snd.k==="vs")?4:3;

/* ---------- spoken word stress ---------- */
function stressWords(St,items){ // items: [{n syllables, st stressed index}]
 const env=new Float32Array(St.db.map(d=>Math.pow(10,d/20))),out=[];
 items.forEach((it,i)=>{
  const w=St.words[i];if(!w){out.push({ok:null,txt:"Word not found"});return}
  const n=it.n;let parts=[];
  const b=R.beats(env,[[w.s,w.e]]).filter(y=>y.t>=w.s&&y.t<=w.e);
  const pitchAt=t=>{let v=0;for(let d=0;d<4&&!v;d++)v=St.f0[Math.floor(t*50)+d]||St.f0[Math.floor(t*50)-d]||0;return v?12*Math.log2(v/(St.f0med||v)):0};
  if(b.length===n)parts=b.map((y,k)=>{const L=(k?y.t-b[k-1].t:0.15)+(k<n-1?b[k+1].t-y.t:0.15);return{db:y.db,st:pitchAt(y.t),len:L}});
  else{const a=w.vowel?Math.min(w.s+0.02,w.vowel.s):w.s,e=w.e,L=(e-a)/n;for(let k=0;k<n;k++){let mx=-1e9,at=a;for(let t=a+k*L;t<a+(k+1)*L;t+=0.01){const d=St.db[Math.floor(t*100)]??-1e9;if(d>mx){mx=d;at=t}}parts.push({db:mx,st:pitchAt(at),len:L})}}
  const z=key=>{const v=parts.map(p=>p[key]),m=mean(v),s=Math.sqrt(mean(v.map(x=>(x-m)*(x-m))))||1;return v.map(x=>(x-m)/s)};
  const zd=z("db"),zs=z("st"),zl=z("len"),sc=parts.map((_,k)=>zd[k]+0.8*zs[k]+(b.length===n?0.6*zl[k]:0));
  let best=0;sc.forEach((v,k)=>{if(v>sc[best])best=k});
  out.push({ok:best===it.st?1:0,got:best,exact:b.length===n});
 });
 const got=out.filter(x=>x.ok!=null);
 return{per:out,score:got.length?clamp(Math.round(10*mean(got.map(x=>x.ok))),0,10):null};
}

/* ---------- intonation of one sentence ---------- */
function tune(St){
 if(St.fail)return{fail:true};
 const f0=St.f0,med=St.f0med,pts=[];for(let i=0;i<f0.length;i++)if(f0[i]>0)pts.push([i/50,12*Math.log2(f0[i]/med)]);
 if(pts.length<8)return{fail:true,pts};
 const sm=pts.map((p,i)=>{const w=pts.slice(Math.max(0,i-2),i+3).filter(x=>Math.abs(x[0]-p[0])<0.1);return[p[0],mean(w.map(x=>x[1]))]});
 const tEnd=sm[sm.length-1][0],tail=sm.filter(p=>p[0]>=tEnd-0.9);
 const ys=tail.map(p=>p[1]),end=mean(ys.slice(-3)),start=mean(ys.slice(0,3));let mi=0,ma=0;ys.forEach((y,i)=>{if(y<ys[mi])mi=i;if(y>ys[ma])ma=i});
 const mn=ys[mi],peakBefore=Math.max(...ys.slice(0,mi+1)),drop=peakBefore-mn,rise=end-mn,fall=Math.max(...ys)-end;
 let kind="level";
 if(drop>=2&&rise>=2&&mi>0&&mi<ys.length-2)kind="fr";
 else if(rise>=2&&ma>mi)kind="r";
 else if(fall>=2&&ma<ys.length-2)kind="f";
 const all=sm.map(p=>p[1]),range=q(all,0.92)-q(all,0.08);
 return{pts:sm,kind,range,end,start,tail:[tail[0][0],tEnd]};
}
function scoreTune(T,want){
 if(T.fail)return{score:null};
 const rb=T.range>=6?3:T.range>=4?2:1,m=T.kind===want?1:(T.kind==="fr"&&want!=="fr")||(want==="fr"&&T.kind!=="level")?0.5:0;
 return{score:clamp(m===1?7+rb:m?4+Math.min(rb,2):1+Math.min(rb,2),1,10),match:m};
}

root.WWPhon=Object.freeze({study,checkSound,needWords,stressWords,tune,scoreTune,formants,bands,resample,down2,bark,REF,DREF,scaleOf,SR});
})(typeof window!=="undefined"?window:globalThis);
