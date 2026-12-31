/* Wisdom & Words: Live GD and Debate rooms on separate phones, the rules (no page code here, so it can be tested
   on its own). One phone hosts the room and keeps the true state; the others send what their owner does.
   Every phone transcribes only its own owner, and only while that person holds the floor, so each word is given to
   the right person and phones in the same room don't write down each other's voices.
   Marks come from the page's own rules on the words, turns and timing (Claude isn't available on this website). */
(function (root) {
"use strict";
const C={};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const words=t=>String(t||"").toLowerCase().match(/[a-z0-9']+/g)||[];
const tidy=(s,n)=>String(s||"").replace(/[|;\n\r\t]+/g," ").replace(/\s+/g," ").trim().slice(0,n);
C.clamp=clamp;C.words=words;C.tidy=tidy;

C.GD_RUB=[
 {k:"part",name:"Participation",short:"Participation",b:["Actively leads, encourages others","Regularly contributes","Occasional input","Rarely participates"]},
 {k:"clarity",name:"Clarity of Expression",short:"Clarity",b:["Expresses ideas clearly, logically","Mostly clear, minor lapses","Sometimes unclear","Difficult to understand"]},
 {k:"listen",name:"Listening Skills",short:"Listening",b:["Listens attentively, responds appropriately","Generally attentive","Sometimes inattentive","Ignores others"]},
 {k:"team",name:"Teamwork/Respect",short:"Teamwork",b:["Always respectful, values others’ opinions","Mostly respectful","Sometimes respectful","Disrespectful/disruptive"]},
 {k:"content",name:"Content Relevance",short:"Content",b:["Highly relevant, insightful points","Mostly relevant","Somewhat relevant","Off-topic/irrelevant"]}];
C.DB_RUB=[
 {k:"matter",name:"Argument & Content",short:"Argument",b:["Strong arguments, each with a reason and an example","Sound arguments, some support","Few or weak arguments","Little relevant argument"]},
 {k:"rebut",name:"Rebuttal & Response",short:"Rebuttal",b:["Answers the other side's key points directly","Answers some of their points","Rarely engages the other side","Ignores the other side"]},
 {k:"struct",name:"Organisation & Time",short:"Organisation",b:["Clear structure and signposts, finishes on time","Mostly organised, small time slips","Loose structure or far off the time","No clear structure"]},
 {k:"lang",name:"Language & Clarity",short:"Language",b:["Clear, fluent, precise wording","Mostly clear, minor lapses","Sometimes unclear","Difficult to follow"]},
 {k:"conduct",name:"Conduct & Respect",short:"Conduct",b:["Always courteous, attacks ideas not people","Mostly courteous","Sometimes dismissive","Personal attacks or disruptive"]}];
C.GD_TOPICS=["Should AI replace teachers in classrooms?","Work from home is here to stay","Social media does more harm than good to students","Should coding be compulsory from school level?","Electric vehicles are the future of Indian roads","Online degrees are as good as campus degrees","Is a startup better than a job after engineering?","Should attendance be compulsory in colleges?","Cashless India: boon or bane?","Should mobile phones be banned in classrooms?","Engineering colleges should teach more soft skills","Brain drain: should India worry?","Can India become a global manufacturing hub?","Exams test memory, not ability"];
C.DB_MOTIONS=["This house believes that AI will create more jobs than it destroys","This house would make voting compulsory","This house believes social media should be banned for children under 16","This house would ban private coaching centres","This house believes that online learning is better than classroom learning","This house believes that technology has made us less social","This house would ban single-use plastic completely","This house believes that reality shows do more harm than good","This house would replace exams with continuous assessment","This house believes that e-sports should be recognised as a sport"];
C.DOS={
gd:{dos:["Take 20 to 30 seconds to jot two or three points before you speak.","Open the GD if you have a clear point: define the key words or frame the topic.","Speak in short turns of 20 to 40 seconds: one point, a reason, an example.","Build on others by name: \"Building on what Meera said…\"","Disagree politely and give a reason: \"I see it differently, because…\"","Bring quiet members in: \"Sana, what's your view?\"","Use facts and examples you are sure of. Indian and everyday examples work well.","Watch the time and offer to sum up at the end: the main points of both sides and a conclusion.","In this room: tap I want to speak on your own phone before you speak, and Done when you finish.","Hold your phone close and keep the room quiet, so your phone hears you clearly."],
 donts:["Don't interrupt or talk over anyone. Wait for a pause.","Don't dominate: a single turn shouldn't go much past a minute.","Don't stay silent for the whole GD. Two or three good turns count.","Don't attack people. Challenge ideas, never persons: no \"you're wrong\" or \"nonsense\".","Don't make up numbers or quote facts you aren't sure of.","Don't drift off the topic or repeat a point without adding something new.","Don't read from notes or a phone. Speak in your own words.","Don't mix Telugu or Hindi into a formal GD, and keep fillers like um, like and basically to a minimum.","In this room: don't speak without taking the floor on your phone, or your words won't be counted."]},
debate:{dos:["Know your side and hold it, even if you personally disagree.","Plan each speech: your stand and definitions, two or three arguments, a short conclusion.","Signpost: \"My first argument is…\", \"Secondly…\", \"To conclude…\"","Support every argument: claim, reason, example, and link it back to the motion.","Note your opponents' points while they speak, and answer their strongest point, not their weakest.","Rebut with reasons: \"The opposition says X, but this ignores Y.\"","Respect the time: wrap up when the warning sounds, and use your reply speech to show why your side wins.","Refer to speakers politely: \"the first speaker for the opposition\".","In the question round, ask short, sharp questions and answer directly.","In this room: tap Start my speech on your phone before you speak and End my speech when you finish."],
 donts:["Don't switch sides or give away the motion.","Don't attack the person, mock or use sarcasm.","Don't bring new arguments into the reply speech. Summarise and rebut.","Don't run past your time, and don't stop far too early either.","Don't invent numbers or quotes.","Don't read out a written essay. Speak from short cue points.","Don't interrupt the speaker. Wait for your turn or the question round.","Don't just repeat your teammate. Add a new argument or take one deeper.","In this room: don't speak while someone else's speech is running."]}};

/* ---------- room codes ---------- */
const AL="ABCDEFGHJKMNPQRSTUVWXYZ23456789";
C.newCode=(rnd)=>{rnd=rnd||Math.random;let s="";for(let i=0;i<6;i++)s+=AL[Math.floor(rnd()*AL.length)];return s};
C.cleanCode=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"").replace(/[IO01L]/g,c=>({I:"J",O:"Q",0:"Q",1:"J",L:"J"}[c])).slice(0,6);
C.peerId=code=>"wwroom-"+String(code).toLowerCase();

/* ---------- the debate order ---------- */
C.agenda=function(setup,people){
 const P=people.filter(p=>p.side==="P"),O=people.filter(p=>p.side==="O"),A=[],len=setup.len||90,rep=Math.max(45,Math.round(len*2/3/15)*15),n=Math.max(P.length,O.length);
 const ord=["first","second","third"],say=(p,k,secs,label)=>{if(p)A.push({who:p.id,side:p.side,k,secs,label})};
 for(let i=0;i<n;i++){say(P[i],"con",len,"Proposition "+ord[i]+" speaker");say(O[i],"con",len,"Opposition "+ord[i]+" speaker")}
 if(setup.q&&P[0]&&O[0]){say(O[0],"q",30,"Question from the Opposition");say(P[0],"a",45,"Answer from the Proposition");say(P[0],"q",30,"Question from the Proposition");say(O[0],"a",45,"Answer from the Opposition")}
 say(O[0],"reply",rep,"Opposition reply speech");say(P[0],"reply",rep,"Proposition reply speech");
 return A;
};

/* ---------- the host's state machine ----------
   S.phase: lobby | live | paused | ended. Times are seconds of the room's own clock, which stops while paused.
   act(S,who,msg,t) changes S for one thing someone did at room time t and returns a list of effects for the page
   ("bell", "end", "say"). It never trusts a guest beyond their own seat: a guest can only speak for themselves. */
C.room=function(kind,setup,host){return{v:1,kind,setup,people:[host],log:[],phase:"lobby",el:0,floor:null,agenda:null,ci:0,itemT0:null,closing:false,closeAt:null,res:null}};
const person=(S,id)=>S.people.find(p=>p.id===id);
function endTurn(S,t,typed,silent){
 const f=S.floor;if(!f)return null;S.floor=null;
 const text=[f.text,tidy(typed,2000)].filter(Boolean).join(" ").trim();
 const x={who:f.who,t0:f.t0,t1:t,text:text||"(no words were captured)",ph:f.ph||0,cut:!!f.cut,src:typed&&!f.text?"typed":typed?"both":"speech",cl:!!S.closing};
 if(!text)x.empty=true;
 if(f.item!=null){const it=S.agenda[f.item],sp=t-f.t0;x.item=f.item;x.secs=it.secs;if(sp>it.secs+10)x.over=Math.round(sp-it.secs)+" s over time";else if(sp<it.secs*0.5)x.over=Math.round(it.secs-sp)+" s short"}
 S.log.push(x);
 if(S.kind==="debate"&&f.item!=null&&!silent){S.ci++;S.itemT0=null}
 return x;
}
C.act=function(S,who,m,t){
 const fx=[],me=person(S,who),host=S.people[0]&&S.people[0].id===who;
 if(!m||!m.t)return fx;
 switch(m.t){
 case"hello":{const name=tidy(m.name,40)||"Student";if(me){me.name=name;me.on=true}
  else if(S.phase==="lobby"||S.phase==="live"||S.phase==="paused"){if(S.people.length>=12){fx.push("full");break}
   const taken=new Set(S.people.map(p=>p.name.toLowerCase()));let nm=name,k=2;while(taken.has(nm.toLowerCase()))nm=name+" "+k++;
   const p={id:who,name:nm,on:true};if(S.kind==="debate"){const nP=S.people.filter(q=>q.side==="P").length,nO=S.people.filter(q=>q.side==="O").length;p.side=nP<=nO?"P":"O";if(S.phase!=="lobby")p.side="X"}S.people.push(p)}
  break}
 case"bye":if(me)me.on=false;if(S.floor&&S.floor.who===who)endTurn(S,t,"",false);break;
 case"side":if(S.phase!=="lobby")break;{const id=host&&m.id?m.id:who,p=person(S,id);if(p&&(m.side==="P"||m.side==="O"||m.side==="X"))p.side=m.side}break;
 case"start":if(!host||S.phase!=="lobby")break;
  if(S.kind==="debate"){S.agenda=C.agenda(S.setup,S.people.filter(p=>p.side!=="X"));if(!S.agenda.length){fx.push("noagenda");break}}
  S.phase="live";S.el=0;fx.push("started");break;
 case"pause":if(host&&S.phase==="live"){S.phase="paused";fx.push("paused")}break;
 case"resume":if(host&&S.phase==="paused"){S.phase="live";fx.push("resumed")}break;
 case"stop":if(host&&(S.phase==="live"||S.phase==="paused")){endTurn(S,t,m.typed||"",true);S.phase="ended";fx.push("end")}break;
 case"body":if(me&&S.phase!=="lobby"){S.body=S.body||{};S.body[who]=m.b?C.cleanBody(m.b):null;if(S.phase==="ended")fx.push("rebody")}break;
 case"take":{ // GD: take the floor
  if(S.kind!=="gd"||S.phase!=="live"||!me)break;
  if(S.floor&&S.floor.who===who)break;
  let cut=false;if(S.floor){cut=t-(S.floor.last||S.floor.t0)<1.5;endTurn(S,t,"",false);fx.push("passed")}
  S.floor={who,t0:t,text:"",ph:0,cut,last:0};break}
 case"startsp":{if(S.kind!=="debate"||S.phase!=="live"||S.floor)break;const it=S.agenda[S.ci];if(!it||it.who!==who)break;
  S.floor={who,t0:t,text:"",ph:0,cut:false,last:0,item:S.ci};S.itemT0=t;break}
 case"final":if(S.floor&&S.floor.who===who&&S.phase!=="ended"){const x=tidy(m.text,600);if(x){S.floor.text+=(S.floor.text?" ":"")+x;S.floor.ph++;S.floor.last=t}}break;
 case"part":if(S.floor&&S.floor.who===who&&m.text)S.floor.last=t;break;
 case"done":case"endsp":if(S.floor&&S.floor.who===who){const x=endTurn(S,t,m.typed||"",false);if(S.kind==="gd"&&S.closing){S.phase="ended";fx.push("end")}else if(S.kind==="debate"&&!S.agenda[S.ci]){S.phase="ended";fx.push("end")}else if(S.kind==="debate")fx.push("next")}break;
 }
 return fx;
};
/* the room clock ticks: time up, bells, a speech run too long */
C.tick=function(S,t,warned){
 const fx=[];if(S.phase!=="live")return fx;warned=warned||{};
 if(S.kind==="gd"){const tot=(S.setup.mins||10)*60;
  if(t>=tot&&!S.closing){S.closing=true;S.closeAt=t+30;fx.push("timeup")}
  if(S.closing&&!S.floor&&t>=S.closeAt){S.phase="ended";fx.push("end")}
 }else{const it=S.agenda[S.ci];if(!it){S.phase="ended";fx.push("end");return fx}
  if(S.floor&&S.itemT0!=null){const left=it.secs-(t-S.itemT0),k=S.ci;
   if(left<=15&&!warned["a"+k]){warned["a"+k]=1;fx.push("bell1")}
   if(left<=0&&!warned["b"+k]){warned["b"+k]=1;fx.push("bell2")}
   if(left<=-15){endTurn(S,t,"",false);fx.push(S.agenda[S.ci]?"next":"end");if(!S.agenda[S.ci])S.phase="ended"}}}
 return fx;
};

/* ---------- measuring and marking ---------- */
const POLITE=/\b(i agree|good point|valid point|i respect|with due respect|rightly (said|pointed)|building on|adding to|i would like to add|i'd like to add|what do you think|what's your (view|opinion)|let'?s hear|as \w+ (said|mentioned|pointed out)|i see your point|thank you)\b/gi;
const RUDE=/\b(you are wrong|you're wrong|nonsense|stupid|shut up|rubbish|be quiet|let me speak|listen to me|you don'?t know|idiot|useless)\b/gi;
const FILL=/\b(um+|uh+|er|ah|hmm|basically|actually|you know|i mean|kind of|sort of|like)\b/gi;
const LINK=["because","however","therefore","moreover","furthermore","on the other hand","in addition","for example","for instance","firstly","secondly","finally","although","whereas","as a result","in conclusion","to sum up","i agree","i disagree","building on","adding to"];
const SIGN=/\b(firstly|first of all|secondly|thirdly|finally|to conclude|in conclusion|to sum up|my first (point|argument)|my second (point|argument)|my third (point|argument)|on the other hand)\b/gi;
const EX=/\b(for example|for instance|such as|according to|survey|report|study|data|percent|statistics|crore|lakh|in india|in our college)\b|\d/i;
const RESP=/\b(as (he|she|they|you) said|i agree with|i disagree with|building on|adding to|coming back to|you (said|mentioned)|the previous speaker|my friend|the opposition|the proposition|they said|my opponent|the other side)\b/i;
const STOP=new Set("the a an and or of to in on for is are be with as by at it its this that from should we our not can will than more less vs versus about into their there have has house believes would".split(" "));
const cnt=(t,re)=>(String(t).match(re)||[]).length;
C.measure=function(S){
 const P={},N=S.people.length;let tot=0;
 S.people.forEach(p=>P[p.id]={id:p.id,turns:0,words:0,sec:0,ph:0,cut:0,rude:0,polite:0,fill:0,sign:0,refs:0,invites:0,resp:0,ex:0,first:false,longest:0,closing:false,txt:"",thirds:new Set(),speeches:[]});
 const log=S.log.filter(x=>P[x.who]);const dur=Math.max(S.el||0,...log.map(x=>x.t1||0),1);
 log.forEach(x=>{const m=P[x.who],t=x.empty?"":String(x.text),w=words(t).length,s=Math.max(0,(x.t1||x.t0)-x.t0);
  m.turns++;m.words+=w;m.sec+=s;tot+=s;m.ph+=Math.max(1,x.ph||1);m.longest=Math.max(m.longest,s);m.txt+=" "+t;if(x.cl)m.closing=true;if(x.cut)m.cut++;
  m.thirds.add(Math.min(2,Math.floor(x.t0/dur*3)));
  m.rude+=cnt(t,RUDE);m.polite+=cnt(t,POLITE);m.fill+=cnt(t,FILL);m.sign+=cnt(t,SIGN);if(EX.test(t))m.ex++;
  let r=RESP.test(t);
  S.people.forEach(o=>{if(o.id===x.who)return;const nm=o.name.split(" ")[0].replace(/[^a-z]/gi,"");if(nm.length>1&&new RegExp("\\b"+nm+"\\b","i").test(t)){m.refs++;r=true;if(/\?|what do you|your (view|opinion|thoughts)|would you|do you agree/i.test(t))m.invites++}});
  if(r)m.resp++;
  if(x.item!=null)m.speeches.push({item:x.item,sec:s,secs:x.secs,over:x.over||""});
 });
 if(log.length)P[log[0].who].first=log[0].t0<=dur*0.2;
 S.people.forEach(p=>{const m=P[p.id];m.share=tot?m.sec/tot:0;m.fair=1/Math.max(1,N);m.thirds=m.thirds.size});
 return{P,tot,dur};
};
const sc=f=>clamp(Math.round(1+9*clamp(f,0,1)),1,10);
const tn=n=>n===1?"once":n+" times";
const pct=x=>Math.round(x*100)+"%";
const dur2=t=>{t=Math.round(t||0);const m=Math.floor(t/60),s=t%60;return m?(m+" min"+(s?" "+s+" s":"")):s+" s"};
C.dur2=dur2;
function kw(topic){return[...new Set(words(topic).filter(w=>w.length>3&&!STOP.has(w)))]}
function hitsOf(m,topic){const k=kw(topic),all=words(m.txt);return{k,h:k.filter(w=>all.some(x=>x.startsWith(w.slice(0,Math.max(4,w.length-2))))).length}}
function clarity(m){const tw=m.words,links=LINK.filter(l=>new RegExp("\\b"+l+"\\b","i").test(m.txt)).length,avg=m.ph?tw/m.ph:0,big=words(m.txt).filter(w=>w.length>3),vary=big.length?new Set(big).size/big.length:0;
 const f=((tw?Math.max(0,6-Math.max(0,m.fill/tw*100-2)):0)+Math.min(6,links*1.2)+(avg>=6&&avg<=25?4:avg<6?avg/1.5:2)+(vary>=0.6?4:vary/0.6*4))/20;return{f,links,vary}}
// numbers from a student's own camera (roomcam.js): shares of the time 0..1 and counts; anything else is dropped
C.cleanBody=function(b){if(!b||typeof b!=="object")return null;const n=x=>{x=+x;return Number.isFinite(x)?x:0},f=x=>clamp(Math.round(n(x)*100)/100,0,1),k=x=>clamp(Math.round(n(x)),0,100000);
 const sp=b.spk||{},li=b.lis||{};return{n:k(b.n),seen:f(b.seen),smile:f(b.smile),spk:{n:k(sp.n),up:f(sp.up)},lis:{n:k(li.n),up:f(li.up),nods:clamp(k(li.nods),0,500),smile:f(li.smile)}}};
// what the camera numbers change: at most +1 or -1 on two parts, only with clear numbers
function applyBody(kind,c,good,imp,b){
 if(!b)return null;const R={adj:{},lines:[],ok:true},pc=x=>Math.round(x*100)+"%",ks=kind==="gd"?"clarity":"lang",kl=kind==="gd"?"listen":"conduct";
 if(b.n<40||b.seen<0.5){R.ok=false;R.lines.push(b.n<40?"The camera was on for too short a time to judge body language.":`Your face was in view only ${pc(b.seen)} of the time, so body language wasn't judged.`);if(b.n>=40)imp.push("If you use the camera, keep the phone where it can see your face.");return R}
 R.lines.push(`Face in view ${pc(b.seen)} of the time.`);
 const bump=(k,d,why)=>{const x=c[k];if(!x||x.s==null)return false;const s2=clamp(x.s+d,1,9);if(s2===x.s)return false;R.adj[k]=s2-x.s;x.s=s2;x.why=(x.why+" "+why).trim();return true};
 if(b.spk.n>=20){R.lines.push(`While speaking: head up, not looking down, ${pc(b.spk.up)} of the time.`);
  if(b.spk.up>=0.75){bump(ks,1,"Camera: head up while speaking, +1.");good.push("You kept your head up while speaking, which helps the group follow you.")}
  else if(b.spk.up<0.35){bump(ks,-1,"Camera: looking down most of the time while speaking, −1.");imp.push("Look up at the group while you speak; glance at notes only briefly.")}}
 if(b.lis.n>=20){R.lines.push(`While others spoke: head up ${pc(b.lis.up)} of the time${b.lis.nods?`, about ${b.lis.nods} ${b.lis.nods===1?"nod":"nods"}`:""}${b.lis.smile>=0.1?`, smiling ${pc(b.lis.smile)} of the time`:""}.`);
  if(b.lis.up>=0.7&&(b.lis.nods>=2||b.lis.smile>=0.15)){bump(kl,1,"Camera: looked up and reacted while others spoke, +1.");good.push("While others spoke you looked up and reacted, which shows you were listening.")}
  else if(b.lis.up<0.35){bump(kl,-1,"Camera: looking down most of the time while others spoke, −1.");imp.push("When others speak, look at them and nod; keep the phone flat on the table.")}}
 return R}
C.applyBody=applyBody;
C.markGD=function(S,M){
 const out={},topic=S.setup.topic;
 S.people.forEach(p=>{const m=M.P[p.id],c={},r=m.share/m.fair,enough=m.words>=30,few="Not marked: too few words were captured for a fair mark.";
  let f=m.turns?(r<0.7?0.4*r/0.7:r<=1.8?0.4:Math.max(0.3,0.4-(r-1.8)*0.05))+(m.turns>=3?0.25:m.turns===2?0.15:0.07)+(m.first?0.12:0)+Math.min(0.13,(m.invites+(m.closing?1:0))*0.07)+Math.min(0.1,m.ex*0.03):0;
  if(m.longest>150)f-=0.1;
  c.part={s:m.turns?sc(f):1,why:m.turns?`Spoke ${tn(m.turns)} for ${dur2(m.sec)}, ${pct(m.share)} of the talk; a fair share for ${S.people.length} people is about ${pct(m.fair)}.${m.first?" Spoke early.":""}${m.closing?" Summed up at the end.":""}`:"Didn't take the floor."};
  const cl=clarity(m);
  c.clarity=enough?{s:Math.min(8,sc(cl.f)),why:`${m.fill} filler ${m.fill===1?"word":"words"}, ${cl.links} different linking phrases. Voice can't be heard here, so the page's mark stops at 8.`}:{s:null,why:few};
  f=m.turns?0.6*Math.min(1,m.resp/m.turns/0.5)+Math.min(0.15,m.invites*0.08)+m.thirds/3*0.25:0;
  c.listen={s:m.turns?Math.min(8,sc(f)):null,why:m.turns?`${m.resp} of ${m.turns} turns answered or built on someone else's point; spoke in ${m.thirds} of the 3 parts of the GD.`:"No turns."};
  f=m.turns?(r<=1.8?0.3:Math.max(0,0.3-(r-1.8)*0.1))+(m.longest<=150?0.15:m.longest<=240?0.07:0)+Math.min(0.2,m.resp*0.05)+Math.min(0.1,m.invites*0.05)+Math.min(0.15,m.polite*0.05)+0.1-0.15*m.rude-0.08*Math.max(0,m.cut-1):0;
  c.team={s:m.turns?Math.min(8,sc(f)):null,why:m.turns?`${r>1.8?"Spoke much more than a fair share.":"Kept to a fair share of the time."} ${m.cut?"Cut in "+tn(m.cut)+". ":""}${m.polite?m.polite+" polite phrases. ":""}${m.rude?m.rude+" words that may sound rude.":""}`.trim():"No turns."};
  const {k,h}=hitsOf(m,topic),pts=m.turns;
  f=Math.min(0.3,pts*0.08)+Math.min(0.25,m.ex*0.1)+(k.length?0.3*Math.min(1,h/Math.min(3,k.length)):0.15)+Math.min(0.15,m.words/400*0.15);
  c.content=enough?{s:Math.min(8,sc(f)),why:`${m.ex} ${m.ex===1?"turn":"turns"} with an example or fact${k.length?`, ${h} of the topic's key words used`:""}. A word count stops at 8.`}:{s:null,why:few};
  const good=[],imp=[];
  if(m.first)good.push("You took the initiative early in the discussion.");
  if(r>=0.7&&r<=1.8)good.push("You took a fair share of the speaking time.");
  if(m.resp)good.push("You responded to other speakers, which shows you were listening.");
  if(m.invites)good.push("You brought other members into the discussion.");
  if(m.ex)good.push("You backed your points with examples or facts.");
  if(m.closing)good.push("You helped the group by summing up.");
  if(!m.turns)imp.push("Take the floor at least two or three times next time.");
  if(r<0.7&&m.turns)imp.push(`Speak a little more: aim for about ${pct(m.fair)} of the time, in 4 to 6 short turns.`);
  if(r>1.8)imp.push("You spoke much more than others. Keep turns short and invite quieter members in.");
  if(m.longest>150)imp.push(`Your longest turn ran ${dur2(m.longest)}. Keep each turn under 1 to 1½ minutes.`);
  if(!m.first&&m.turns)imp.push("Try to speak in the first minute: open with a definition of the topic or a clear stand.");
  if(!m.resp&&m.turns)imp.push("Link to what others said: \"Building on Rahul's point…\", \"I see it differently because…\".");
  if(m.rude)imp.push("Disagree with the idea, not the person: \"I see it differently because…\".");
  if(m.cut>1)imp.push("Wait for a pause before you take the floor, instead of cutting in.");
  if(!m.invites&&m.turns)imp.push("Bring a quiet member in once: \"Ananya, what do you think?\"");
  if(!m.ex&&enough)imp.push("Add one example, figure or real case to each point.");
  if(enough&&m.fill/m.words>0.03)imp.push("Cut filler words like \"basically\" and \"um\": pause instead.");
  const gb=good.length,ib=imp.length,body=applyBody("gd",c,good,imp,S.body&&S.body[p.id]);
  out[p.id]={cat:c,good:[...good.slice(0,Math.min(gb,good.length>3?2:3)),...good.slice(gb)].slice(0,3),imp:[...imp.slice(0,Math.min(ib,imp.length>3?2:3)),...imp.slice(ib)].slice(0,3),body};
 });
 return out;
};
C.markDebate=function(S,M){
 const out={},topic=S.setup.topic;
 S.people.forEach(p=>{const m=M.P[p.id],c={},enough=m.words>=30,few="Not marked: too few words were captured for a fair mark.",sp=m.speeches;
  if(!sp.length){out[p.id]={cat:{},good:[],imp:["Take a speaking place on a side next time."],none:true};return}
  const {k,h}=hitsOf(m,topic);
  let f=Math.min(0.3,m.ex*0.12)+(k.length?0.3*Math.min(1,h/Math.min(3,k.length)):0.15)+Math.min(0.2,cnt(m.txt,/\bbecause|therefore|as a result|this means\b/gi)*0.05)+Math.min(0.2,m.words/(sp.reduce((a,x)=>a+x.secs,0)*2.2||1)*0.2);
  c.matter=enough?{s:Math.min(8,sc(f)),why:`${m.ex} ${m.ex===1?"part":"parts"} with an example or fact${k.length?`, ${h} of the motion's key words used`:""}. A word count stops at 8.`}:{s:null,why:few};
  const opp=S.people.filter(q=>q.side&&q.side!==p.side&&q.side!=="X").map(q=>q.name.split(" ")[0]);
  const rb=cnt(m.txt,/\b(the opposition|the proposition|my opponent|the other side|they (said|say|claim)|you (said|claim)|but|however|on the contrary|this ignores|that is not true|i disagree)\b/gi)+opp.filter(n=>new RegExp("\\b"+n.replace(/[^a-z]/gi,"")+"\\b","i").test(m.txt)).length;
  f=Math.min(1,rb/(sp.length*2));c.rebut=enough?{s:Math.min(8,sc(f)),why:`Referred to or answered the other side ${tn(rb)} in ${sp.length} ${sp.length===1?"speech":"speeches"}.`}:{s:null,why:few};
  const onTime=sp.filter(x=>!x.over).length;f=0.55*onTime/sp.length+Math.min(0.45,m.sign*0.12);
  c.struct={s:Math.min(9,sc(f)),why:`${onTime} of ${sp.length} ${sp.length===1?"speech":"speeches"} within the time; ${m.sign} signposts like "firstly" or "to conclude".`};
  const cl=clarity(m);c.lang=enough?{s:Math.min(8,sc(cl.f)),why:`${m.fill} filler ${m.fill===1?"word":"words"}, ${cl.links} linking phrases. Voice can't be heard here, so the page's mark stops at 8.`}:{s:null,why:few};
  c.conduct={s:clamp(8-2*m.rude+(m.polite?1:0),1,9),why:m.rude?`${m.rude} words that may sound rude.`:"No rude words were heard."};
  const good=[],imp=[];
  if(onTime===sp.length)good.push("You kept every speech within the time.");
  if(m.sign>=2)good.push("You signposted your speech clearly.");
  if(m.ex)good.push("You supported arguments with examples or facts.");
  if(rb>=2)good.push("You engaged directly with the other side's case.");
  if(onTime<sp.length)imp.push("Watch the bell: wrap up when the 15-second warning sounds.");
  if(m.sign<2)imp.push("Signpost: \"My first argument…\", \"Secondly…\", \"To conclude…\".");
  if(!m.ex&&enough)imp.push("Give an example or a real case for each argument.");
  if(rb<2)imp.push("Answer the other side by name: \"The opposition says X, but this ignores Y.\"");
  if(m.rude)imp.push("Attack the argument, never the person.");
  if(enough&&m.fill/m.words>0.03)imp.push("Cut filler words: pause instead.");
  const gb=good.length,ib=imp.length,body=applyBody("debate",c,good,imp,S.body&&S.body[p.id]);
  out[p.id]={cat:c,good:[...good.slice(0,Math.min(gb,good.length>3?2:3)),...good.slice(gb)].slice(0,3),imp:[...imp.slice(0,Math.min(ib,imp.length>3?2:3)),...imp.slice(ib)].slice(0,3),body};
 });
 return out;
};
C.total=function(kind,r){const R=kind==="gd"?C.GD_RUB:C.DB_RUB,L=R.filter(x=>r&&r.cat&&r.cat[x.k]&&r.cat[x.k].s!=null);return{t:L.reduce((a,x)=>a+r.cat[x.k].s,0),of:L.length*10,n:L.length}};
C.results=function(S){
 const M=C.measure(S),marks=S.kind==="gd"?C.markGD(S,M):C.markDebate(S,M),grp=[];
 const big=S.people.filter(p=>M.P[p.id].share>2.2*M.P[p.id].fair),quiet=S.people.filter(p=>M.P[p.id].turns===0),cuts=S.people.reduce((a,p)=>a+M.P[p.id].cut,0);
 if(S.kind==="gd"){
  if(big.length)grp.push(`${big.map(p=>p.name).join(" and ")} spoke more than twice a fair share. Give others room.`);
  if(quiet.length)grp.push(`${quiet.map(p=>p.name).join(", ")} didn't speak. Invite every member in.`);
  if(cuts>2)grp.push(`There were ${cuts} cut-ins. Wait for a pause before taking the floor.`);
  if(!S.log.some(x=>x.cl))grp.push("Nobody summed up at the end. Offer a summary when time is up.");
  if(!grp.length)grp.push("The talk was shared well, with few cut-ins.");
 }
 let sides=null;if(S.kind==="debate"){const avg=sd=>{const L=S.people.filter(p=>p.side===sd&&!marks[p.id].none).map(p=>C.total("debate",marks[p.id])).filter(x=>x.of);return L.length?Math.round(L.reduce((a,x)=>a+x.t/x.of*10,0)/L.length*10)/10:null};sides={P:avg("P"),O:avg("O")}}
 const slim={};for(const id in M.P){const m=M.P[id];slim[id]={turns:m.turns,words:m.words,sec:Math.round(m.sec),share:m.share,fair:m.fair,cut:m.cut,longest:Math.round(m.longest)}}
 return{at:Date.now(),M:{P:slim,tot:M.tot,dur:M.dur},marks,group:grp,sides};
};
/* what goes to the other phones: everything but the host's private timing */
C.snap=function(S,t){return{v:1,kind:S.kind,setup:S.setup,people:S.people,log:S.log,phase:S.phase,el:t,floor:S.floor&&{who:S.floor.who,t0:S.floor.t0,text:S.floor.text,cut:S.floor.cut,item:S.floor.item},agenda:S.agenda,ci:S.ci,itemT0:S.itemT0,closing:S.closing,res:S.res}};

if(typeof module!=="undefined"&&module.exports)module.exports=C;else root.RoomCore=C;
})(typeof window!=="undefined"?window:globalThis);
