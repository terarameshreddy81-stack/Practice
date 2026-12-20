/* Wisdom & Words: Reading & News Pronunciation Check, core functions (no page code).
   1. Phonetics: British and American IPA, stress and syllables from a pronunciation dictionary
      (words.txt, taken from the CMU Pronouncing Dictionary), with British forms made by rules.
   2. The passage: sentences, thought groups, intonation arrows, words worth practising, sounds to watch.
   3. The recording: speech and pauses, syllable beats, voice pitch, loudness and noise, measured from the sound.
   4. Marks: five parts, each 1 to 10, out of 50.
   The page can't hear words: the hub's frame refuses speech recognition and no speech model can load,
   so nothing here judges single words from the recording. */
(function(root){
"use strict";

/* ---------------- 1. phonetics ---------------- */
const VOW=new Set(["AA","AE","AH","AO","AW","AY","EH","ER","EY","IH","IY","OW","OY","UH","UW"]);
const CONS={B:"b",CH:"tʃ",D:"d",DH:"ð",F:"f",G:"ɡ",HH:"h",JH:"dʒ",K:"k",L:"l",M:"m",N:"n",NG:"ŋ",P:"p",R:"r",S:"s",SH:"ʃ",T:"t",TH:"θ",V:"v",W:"w",Y:"j",Z:"z",ZH:"ʒ"};
const US_V={AA:"ɑː",AE:"æ",AH:["ʌ","ə"],AO:"ɔː",AW:"aʊ",AY:"aɪ",EH:"e",ER:["ɝː","ɚ"],EY:"eɪ",IH:"ɪ",IY:["iː","i"],OW:"oʊ",OY:"ɔɪ",UH:"ʊ",UW:["uː","u"]};
const UK_V={AA:"ɑː",AE:"æ",AH:["ʌ","ə"],AO:"ɔː",AW:"aʊ",AY:"aɪ",EH:"e",ER:["ɜː","ə"],EY:"eɪ",IH:"ɪ",IY:["iː","i"],OW:"əʊ",OY:"ɔɪ",UH:"ʊ",UW:["uː","u"]};
const UK_R={AA:"ɑː",AO:"ɔː",OW:"ɔː",IH:"ɪə",IY:"ɪə",EH:"eə",EY:"eə",AE:"eə",UH:"ʊə",UW:"ʊə",AY:"aɪə",AW:"aʊə",AH:"ə",OY:"ɔɪə"};
const ON=new Set(("P R,P L,B R,B L,T R,T W,D R,D W,K R,K L,K W,G R,G L,G W,F R,F L,TH R,TH W,SH R,S P,S T,S K,S M,S N,S L,S W,S F,"+
 "P Y,B Y,K Y,F Y,M Y,V Y,HH Y,G Y,S P R,S P L,S T R,S K R,S K W,S P Y,S K Y,S K L").split(","));
const BATH=new Set(("after afternoon answer answered answers ask asked asking asks aunt banana basket bath branch branches brass can't castle chance chances "+
 "class classes classroom craft dance danced dancing demand demanded demands draft example examples fast faster glance glass glasses grant granted grass half "+
 "last lasted laugh laughed laughter master mask nasty pass passed passes passing past path paths plant planted plants rather staff task tasks vast advance "+
 "advanced advantage advantages command commanded disaster graph photograph telegraph blast calf giraffe").split(" "));
const UK_OVR={schedule:"ˈʃedjuːl",schedules:"ˈʃedjuːlz",tomato:"təˈmɑːtəʊ",tomatoes:"təˈmɑːtəʊz",either:"ˈaɪðə",neither:"ˈnaɪðə",privacy:"ˈprɪvəsi",
 vitamin:"ˈvɪtəmɪn",vitamins:"ˈvɪtəmɪnz",garage:"ˈɡærɑːʒ",advertisement:"ədˈvɜːtɪsmənt",leisure:"ˈleʒə",route:"ruːt",laboratory:"ləˈbɒrətri",
 missile:"ˈmɪsaɪl",mobile:"ˈməʊbaɪl",fertile:"ˈfɜːtaɪl",herb:"hɜːb",address:"əˈdres",clerk:"klɑːk",lieutenant:"lefˈtenənt",aluminum:"ˌæljəˈmɪniəm",
 orange:"ˈɒrɪndʒ",borrow:"ˈbɒrəʊ",tomorrow:"təˈmɒrəʊ",sorry:"ˈsɒri",origin:"ˈɒrɪdʒɪn",foreign:"ˈfɒrən",forest:"ˈfɒrɪst",majority:"məˈdʒɒrəti",
 minority:"maɪˈnɒrəti",authority:"ɔːˈθɒrəti",priority:"praɪˈɒrəti",history:"ˈhɪstri",data:"ˈdeɪtə",process:"ˈprəʊses",progress:"ˈprəʊɡres",
 project:"ˈprɒdʒekt",produce:"prəˈdjuːs",new:"njuː",news:"njuːz",tuesday:"ˈtjuːzdeɪ",figure:"ˈfɪɡə",been:"biːn",again:"əˈɡen",ate:"et",
 dynasty:"ˈdɪnəsti",research:"rɪˈsɜːtʃ",zebra:"ˈzebrə",yoghurt:"ˈjɒɡət",yogurt:"ˈjɒɡət",often:"ˈɒfn"};
const US_OVR={often:"ˈɔːfən",research:"ˈriːsɝːtʃ"};

let DICT=new Map();
function loadDict(txt){ // lines "word PHONES"; lines starting with # are notes
 const m=new Map();for(const l of String(txt).split("\n")){if(!l||l[0]==="#")continue;const i=l.indexOf(" ");if(i>0)m.set(l.slice(0,i),l.slice(i+1).trim())}
 DICT=m;return m.size;
}
const norm=w=>String(w).toLowerCase().replace(/[’‘`]/g,"'").replace(/^'+|'+$/g,"");
function phonesOf(w){
 w=norm(w);if(!w)return null;let p=DICT.get(w);if(p)return p;
 const m=w.match(/^(.+?)'s$/);
 if(m&&DICT.get(m[1])){const b=DICT.get(m[1]),last=b.split(" ").pop().replace(/\d/,"");return b+(/^(S|Z|SH|ZH|CH|JH)$/.test(last)?" IH0 Z":/^(P|T|K|F|TH)$/.test(last)?" S":" Z")}
 if(/s'$/.test(w)&&DICT.get(w.slice(0,-1)))return DICT.get(w.slice(0,-1));
 return null;
}
function parse(ph){return String(ph).trim().split(/\s+/).map(t=>{const m=t.match(/^([A-Z]+)(\d)?$/);return m?{p:m[1],s:m[2]==null?null:+m[2]}:null}).filter(Boolean)}
function sylls(P){ // [{on:[...],nu:i,co:[...]}] indexes into P
 const N=[];P.forEach((x,i)=>{if(VOW.has(x.p))N.push(i)});if(!N.length)return[];
 const S=N.map(n=>({start:n,nu:n,end:n}));S[0].start=0;S[S.length-1].end=P.length-1;
 for(let k=0;k+1<N.length;k++){
  const a=N[k],b=N[k+1],C=P.slice(a+1,b).map(x=>x.p);let cut=C.length; // onset of next = C.slice(cut)
  for(let j=0;j<=C.length;j++){const o=C.slice(j);if(!o.length||(o.length===1&&o[0]!=="NG")||ON.has(o.join(" "))){cut=j;break}}
  S[k].end=a+cut;S[k+1].start=a+1+cut;
 }
 return S;
}
function ipa(word,ph,uk){
 const w=norm(word);
 if(uk&&UK_OVR[w])return UK_OVR[w];if(!uk&&US_OVR[w])return US_OVR[w];
 const P=parse(ph),S=sylls(P);if(!S.length)return"";
 const isV=i=>i<P.length&&VOW.has(P[i].p),out=[];
 const hasO=/o/.test(w),aw=/ough|augh|au|aw|al|oa|or|ar|our|oor|ore/.test(w),yod=/ew|eu|[^o]u/.test(w)&&!/oo|ou/.test(w);
 for(const sy of S){
  let s="";const st=P[sy.nu].s;
  if(S.length>1&&st===1)s+="ˈ";else if(S.length>1&&st===2)s+="ˌ";
  for(let i=sy.start;i<=sy.end;i++){
   const x=P[i],nx=P[i+1];
   if(VOW.has(x.p)){
    const T=uk?UK_V:US_V,un=x.s===0;let v=T[x.p];if(Array.isArray(v))v=v[un?1:0];
    if(uk){
     if(nx&&nx.p==="R"&&!isV(i+2)&&x.p!=="ER"){out.push(s+UK_R[x.p]);s="";i++;continue}
     if(x.p==="ER"&&isV(i+1))v+="r";
     if(x.p==="AA")v=(P[i-1]&&P[i-1].p==="W")||hasO?"ɒ":"ɑː";
     if(x.p==="AO")v=(P[i-1]&&P[i-1].p==="W"&&!/^wa(ter|lk|ll|r)/.test(w))?"ɒ":aw||!hasO?"ɔː":"ɒ";
     if(x.p==="AE"&&BATH.has(w))v="ɑː";
     if(x.p==="UW"&&P[i-1]&&/^(T|D|N)$/.test(P[i-1].p)&&yod)v="j"+v;
    }
    if(x.p==="IY"&&nx&&nx.p==="R"&&isV(i+2)&&!un)v=uk?"ɪə":"ɪ";
    if(uk&&(x.p==="UH"||x.p==="UW")&&nx&&nx.p==="R"&&isV(i+2)&&!un)v="ʊə";
    s+=v;
   }else{
    if(uk&&x.p==="R"&&!isV(i+1))continue; // British English drops r before a consonant or at the end
    s+=CONS[x.p]||"";
   }
  }
  out.push(s);
 }
 return out.join("");
}
function stressOf(ph){ // {n, primary (1-based), pattern}
 const P=parse(ph),v=P.filter(x=>VOW.has(x.p));
 const pr=v.findIndex(x=>x.s===1);
 return{n:v.length,primary:pr<0?(v.length?1:0):pr+1,pattern:v.map(x=>x.s===1?"●":x.s===2?"◐":"○").join(" ")};
}
function guessSyll(w){w=norm(w).replace(/'/g,"");if(/^\d+$/.test(w))return Math.max(1,Math.round(w.length*1.6));let n=(w.match(/[aeiouy]+/g)||[]).length;if(/[^aeiou]e$/.test(w)&&n>1&&!/[^aeiou]le$/.test(w))n--;return Math.max(1,n)}
function sylCount(w){const p=phonesOf(w);return p?stressOf(p).n||1:guessSyll(w)}
const ORD=["","1st","2nd","3rd","4th","5th","6th","7th"];

/* words Indian speakers often say differently, with a short tip */
const TIPS={
 development:"Stress the 2nd syllable: de-VEL-op-ment.",develop:"Stress the 2nd syllable: de-VEL-op.",determine:"Ends like 'min', not 'mine': de-TER-min.",
 hotel:"Stress the 2nd syllable: ho-TEL.",career:"Stress the 2nd syllable: ca-REER. Not like 'carrier'.",comfortable:"Usually 3 syllables: COMF-ta-ble.",
 vegetable:"3 syllables: VEJ-ta-ble.",vegetables:"3 syllables: VEJ-ta-bles.",wednesday:"The first d is silent: WENZ-day.",often:"The t is usually silent: OFF-en.",
 salmon:"The l is silent: SAM-un.",receipt:"The p is silent: re-SEET.",debt:"The b is silent: DET.",doubt:"The b is silent: DOWT.",island:"The s is silent: EYE-land.",
 psychology:"The p is silent: sy-KOL-o-gy.",category:"Stress the 1st syllable: CAT-e-gory.",photograph:"Stress the 1st syllable: PHO-to-graph.",
 photographer:"Stress the 2nd syllable: pho-TOG-ra-pher.",photography:"Stress the 2nd syllable: pho-TOG-ra-phy.",economy:"Stress the 2nd syllable: e-CON-o-my.",
 economic:"Stress the 3rd syllable: e-co-NOM-ic.",event:"Stress the 2nd syllable: e-VENT.",events:"Stress the 2nd syllable: e-VENTS.",percent:"Stress the 2nd syllable: per-CENT.",
 pronunciation:"pro-NUN-ci-a-tion: 'nun', not 'noun'.",clothes:"One syllable: klohz.",months:"Say the th: munths.",february:"FEB-ru-ary.",
 library:"Say both r sounds: LIE-bra-ry.",temperature:"Usually 3 syllables: TEM-pra-ture.",government:"Say the n: GUV-ern-ment.",environment:"Say the n before m: en-VI-ron-ment.",
 colleague:"2 syllables, stress the 1st: KOL-eeg.",colleagues:"2 syllables, stress the 1st: KOL-eegs.",chaos:"Starts with a k sound: KAY-os.",chef:"Starts with sh: SHEF.",
 machine:"ch is sh: ma-SHEEN.",chemistry:"ch is k: KEM-is-try.",character:"ch is k: KA-rak-ter.",architect:"ch is k: AR-ki-tect.",stomach:"ch is k: STUM-uk.",
 honest:"The h is silent: ON-est.",hour:"The h is silent: OUR.",hours:"The h is silent: OURS.",vehicle:"The h is silent: VEE-i-kle.",vehicles:"The h is silent: VEE-i-kles.",
 women:"WIM-in.",bury:"Sounds like 'berry'.",busy:"BIZ-ee.",says:"Sounds like 'sez'.",said:"Sounds like 'sed'.",walk:"The l is silent.",talk:"The l is silent.",
 would:"The l is silent.",could:"The l is silent.",should:"The l is silent.",calm:"The l is silent.",half:"The l is silent.",listen:"The t is silent: LIS-en.",
 castle:"The t is silent.",answer:"The w is silent: AN-ser.",write:"The w is silent.",wrong:"The w is silent.",knowledge:"The k is silent: NOL-ij.",know:"The k is silent.",
 known:"The k is silent.",data:"DAY-ta.",zero:"Starts with z, not j.",measure:"The s sounds like the 's' in 'vision'.",pleasure:"The s sounds like the 's' in 'vision'.",
 usually:"The s sounds like the 's' in 'vision': YOO-zhoo-a-lee.",decision:"de-SI-zhun.",television:"TEL-e-vi-zhun.",occasion:"o-KAY-zhun.",village:"VIL-ij.",
 parliament:"The i is silent: PAR-la-ment.",business:"2 syllables: BIZ-nis.",interesting:"Usually 3 syllables: IN-tres-ting.",different:"Usually 2 syllables: DIF-rent.",
 every:"2 syllables: EV-ree.",family:"Often 2 syllables: FAM-lee.",chocolate:"2 syllables: CHOK-lit.",especially:"es-, not ex-: es-PESH-a-lee.",film:"One syllable, not fil-um.",
 world:"One syllable.",girl:"One syllable.",schedule:"British SHED-yool, American SKED-jool.",ask:"Not 'aks'.",asked:"One syllable: askt.",
 colonel:"Sounds like 'kernel'.",recipe:"3 syllables: RES-i-pee.",tongue:"Sounds like 'tung'.",guilty:"The u is silent: GIL-tee.",build:"The u is silent: BILD.",
 suit:"SOOT.",fruit:"FROOT.",juice:"JOOS.",queue:"Sounds like 'Q'.",genre:"ZHON-ruh.",biscuit:"BIS-kit.",entrepreneur:"on-tre-pre-NUR.",
 mischievous:"3 syllables: MIS-chi-vus.",lose:"LOOZ, with z. 'Loose' has s.",advice:"Noun, ends in s: ad-VICE.",advise:"Verb, ends in z: ad-VIZE.",
 record:"Noun: REC-ord. Verb: re-CORD.",present:"Noun: PRES-ent. Verb: pre-SENT.",increase:"Noun: IN-crease. Verb: in-CREASE.",decrease:"Noun: DE-crease. Verb: de-CREASE.",
 import:"Noun: IM-port. Verb: im-PORT.",export:"Noun: EX-port. Verb: ex-PORT.",object:"Noun: OB-ject. Verb: ob-JECT.",project:"Noun: PRO-ject. Verb: pro-JECT.",
 produce:"Verb: pro-DUCE. Noun: PRO-duce.",permit:"Noun: PER-mit. Verb: per-MIT.",contract:"Noun: CON-tract. Verb: con-TRACT.",conduct:"Noun: CON-duct. Verb: con-DUCT.",
 progress:"Noun: PRO-gress. Verb: pro-GRESS.",address:"British: a-DRESS. American noun: AD-dress.",increased:"Stress the 2nd syllable: in-CREASED.",
 three:"th with the tongue between the teeth, not 't'.",think:"th with the tongue between the teeth, not 't'.",thank:"th with the tongue between the teeth, not 't'.",
 with:"Ends in a soft th: wi-th.",they:"Soft th at the start, not 'd'.",west:"w: round the lips, teeth apart. Not 'vest'.",very:"v: top teeth on the lower lip. Not 'wery'.",
 one:"Sounds like 'won': WUN.",won:"Sounds like 'one': WUN.",worry:"WUR-ee.",allow:"a-LOW, rhymes with 'how'.",tomb:"TOOM.",sword:"The w is silent: SORD.",
 heir:"The h is silent: AIR.",debris:"DEB-ree.",ballet:"The t is silent: BAL-ay.",mobile:"British MOH-bile, American MOH-bul.",engineer:"Stress the 3rd syllable: en-gi-NEER.",
 engineering:"Stress the 3rd syllable: en-gi-NEER-ing.",committee:"Stress the 2nd syllable: com-MIT-tee.",technology:"Stress the 2nd syllable: tech-NOL-o-gy.",
 university:"Stress the 3rd syllable: u-ni-VER-si-ty.",available:"Stress the 2nd syllable: a-VAIL-a-ble.",particularly:"par-TIC-u-lar-ly.",
 hospital:"Stress the 1st syllable: HOS-pi-tal.",minister:"Stress the 1st syllable: MIN-is-ter.",ministry:"Stress the 1st syllable: MIN-is-try.",
 official:"Stress the 2nd syllable: of-FI-cial.",officials:"Stress the 2nd syllable: of-FI-cials.",percentage:"Stress the 2nd syllable: per-CEN-tage.",
 kilometre:"British ki-LOM-e-ter or KIL-o-mee-ter.",kilometres:"British ki-LOM-e-ters or KIL-o-mee-ters.",kilometers:"Often ki-LOM-e-ters.",
 climate:"KLY-mit, ends in 'mit'.",private:"PRY-vit, ends in 'vit'.",senate:"SEN-it.",chocolates:"2 syllables: CHOK-lits.",pizza:"PEET-sa.",
 hyperbole:"4 syllables: hy-PER-bo-lee.",epitome:"4 syllables: e-PIT-o-mee.",facade:"fa-SAHD.",mature:"ma-CHOOR or ma-TYOOR.",forecast:"Stress the 1st syllable: FORE-cast.",
 weather:"Soft th: WEH-ther.",together:"Soft th, stress the 2nd syllable: to-GETH-er.",breathe:"Soft th: BREETH, with a long ee.",breath:"BRETH.",
 resources:"Stress the 2nd syllable in British English: re-SOR-ces.",exhibition:"The h is silent: ex-i-BI-tion.",exhibit:"The h is silent: ig-ZIB-it.",
 lunar:"LOO-nar.",fifth:"Say both sounds: fifth.",sixth:"Say both sounds: siksth.",twelfth:"twelfth.",clothing:"KLOH-thing, soft th.",
 bouquet:"boo-KAY.",suite:"Sounds like 'sweet'.",exactly:"ig-ZACT-lee.",examination:"ig-zam-i-NAY-shun.",environmental:"en-vi-ron-MEN-tal.",
 receive:"re-SEEV.",received:"re-SEEVD.",assessment:"Stress the 2nd syllable: as-SESS-ment.",develops:"Stress the 2nd syllable: de-VEL-ops.",
 developed:"Stress the 2nd syllable: de-VEL-oped.",developing:"Stress the 2nd syllable: de-VEL-op-ing.",determined:"Ends like 'mind' said short: de-TER-mind."
};
const FUNC=new Set(("a an the and or but nor so yet for of to in on at by from with without into onto upon over under about above below after before since until "+
 "as than that this these those there here it its it's i me my we us our you your he him his she her they them their is am are was were be been being "+
 "has have had do does did will would shall should can could may might must not no if then also just very more most such which who whom whose what when "+
 "where why how all any some each other own same too s t").split(" "));
const WH=new Set("what where when why who whom whose which how".split(" "));

/* ---------------- 2. the passage ---------------- */
const ABBR=/\b(Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|etc|No|Govt|Dept|Rs|approx|e\.g|i\.e|a\.m|p\.m|U\.S|U\.K)\.$/i;
function splitSentences(text){
 const t=String(text||"").replace(/\r/g,"").replace(/[ \t]+/g," ").trim();if(!t)return[];
 const out=[];let cur="";
 const parts=t.split(/(?<=[.!?…]["”’')\]]*)\s+|\n{2,}|\n(?=[A-Z0-9"“])/);
 for(const p of parts){cur=cur?cur+" "+p:p;if(ABBR.test(cur)&&!/\n$/.test(p))continue;if(cur.trim())out.push(cur.trim().replace(/\s*\n\s*/g," "));cur=""}
 if(cur.trim())out.push(cur.trim());
 return out.filter(s=>/[A-Za-z0-9]/.test(s));
}
const WORD_RE=/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g;
function wordsOf(s){return String(s||"").match(WORD_RE)||[]}
function sentenceInfo(s){
 const w=wordsOf(s),end=s.trim().slice(-1),q=/\?["”’)\]]*$/.test(s.trim());
 const tone=q?(WH.has(norm(w[0]||""))?"fall":"rise"):"fall";
 const groups=s.split(/(?<=[,;:—–])\s+|\s+(?=[—–]\s)/).map(g=>g.trim()).filter(Boolean);
 return{text:s,words:w,tone,groups,end};
}
function passage(text){
 const S=splitSentences(text).map(sentenceInfo),words=[];let syl=0,inner=0;
 S.forEach((s,si)=>{inner+=Math.max(0,s.groups.length-1);s.words.forEach(w=>{const n=sylCount(w);words.push({w,si,syl0:syl,n});syl+=n})});
 return{sentences:S,words,nWords:words.length,syll:syl,breaks:S.length+inner,inner};
}
function wordFacts(w){
 const k=norm(w),ph=phonesOf(k);
 if(!ph)return{w,key:k,known:false,n:guessSyll(k),tip:TIPS[k]||""};
 const s=stressOf(ph),uk=ipa(k,ph,true),us=ipa(k,ph,false),P=parse(ph).map(x=>x.p);
 const tags=[];
 if(s.n>1)tags.push(`Stress: ${ORD[s.primary]||s.primary} of ${s.n} syllables`);
 if(uk.replace(/[ˈˌ]/g,"")!==us.replace(/[ˈˌ]/g,"")||uk.replace(/[^ˈˌ]/g,"")!==us.replace(/[^ˈˌ]/g,""))tags.push("British and American differ");
 return{w,key:k,known:true,ph,uk,us,n:s.n,primary:s.primary,pattern:s.pattern,tip:TIPS[k]||"",tags,
  th:P.includes("TH")||P.includes("DH"),vw:P.includes("V")||P.includes("W"),r:hasPostR(P),flap:hasFlap(parse(ph))};
}
function hasPostR(P){for(let i=0;i<P.length;i++){if(P[i]==="ER")return true;if(P[i]==="R"&&i>0&&VOW.has(P[i-1])&&!(i+1<P.length&&VOW.has(P[i+1])))return true}return false}
function hasFlap(P){for(let i=1;i+1<P.length;i++){if(P[i].p==="T"&&VOW.has(P[i-1].p)&&P[i-1].s>0&&VOW.has(P[i+1].p)&&P[i+1].s===0)return true;if(P[i].p==="T"&&P[i-1].p==="ER"&&P[i+1]&&VOW.has(P[i+1].p)&&P[i+1].s===0)return true}return false}
function practiceList(PS,max){ // words worth practising, best first
 const seen=new Map();
 PS.words.forEach((x,i)=>{const k=norm(x.w);if(!k||/^\d+$/.test(k)||seen.has(k))return;seen.set(k,{i,w:x.w})});
 const L=[];
 for(const[k,v]of seen){
  if(FUNC.has(k)&&!TIPS[k])continue;
  const f=wordFacts(v.w);let sc=0;
  if(f.tip)sc+=100;
  if(!f.known){continue}
  if(f.tags.includes("British and American differ"))sc+=20;
  if(f.n>=3)sc+=Math.min(30,10*(f.n-2));
  if(f.n>=3&&f.primary>1)sc+=15;
  if(f.th)sc+=3;
  if(sc<10)continue;
  L.push(Object.assign(f,{score:sc,first:v.i}));
 }
 L.sort((a,b)=>b.score-a.score||a.first-b.first);
 return L.slice(0,max||24);
}
function soundsToWatch(PS){ // passage-level groups with example words
 const G={th:[],vw:[],r:[],flap:[],asp:[],ed:[],z:[]},have=new Set();
 for(const x of PS.words){
  const k=norm(x.w);if(have.has(k)||/^\d+$/.test(k))continue;have.add(k);const ph=phonesOf(k);if(!ph)continue;
  const P=parse(ph),p=P.map(y=>y.p);
  if(p.includes("TH")||p.includes("DH"))G.th.push(k);
  if(p.includes("V")||p.includes("W"))G.vw.push(k);
  if(hasPostR(p)&&!FUNC.has(k))G.r.push(k);
  if(hasFlap(P))G.flap.push(k);
  if(/^(P|T|K)$/.test(p[0])&&P.find(y=>VOW.has(y.p)).s===1&&!FUNC.has(k)&&p[1]!=="S")G.asp.push(k);
  if(/ed$/.test(k)&&k.length>4){const l=p[p.length-1],l2=p[p.length-2];if(l==="T"||l==="D")G.ed.push(k+(l2==="IH"||l2==="AH"?" (id)":l==="T"?" (t)":" (d)"))}
  if(/s$/.test(k)&&p[p.length-1]==="Z")G.z.push(k);
 }
 const T=[
  ["th","th sounds","Put the tongue tip lightly between the teeth and blow gently. Don't change it to t or d.",G.th],
  ["vw","v and w","v: top teeth touch the lower lip. w: round the lips and keep the teeth apart. Keep them different.",G.vw],
  ["ed","-ed endings","After t or d say id (wanted). After p, k, s, sh, ch, f say t (asked). Otherwise say d (played).",G.ed],
  ["z","s that sounds like z","Many plural and verb endings are said as z: news, goes, days.",G.z],
  ["asp","p, t, k at the start of a stressed syllable","British and American speakers add a small puff of air. Many Indian speakers don't. Either is clear.",G.asp],
  ["r","r after a vowel","Indian and American English say this r. British English drops it: car, water, first.",G.r],
  ["flap","American t between vowels","Americans often say this t like a quick soft d: water, better, city. British and Indian English keep a clear t.",G.flap]];
 return T.filter(t=>t[3].length).map(t=>({id:t[0],name:t[1],how:t[2],words:t[3].slice(0,8)}));
}

/* ---------------- 3. the recording ---------------- */
const SR=8000,HOP=80; // 8000 samples a second; one frame = 0.01 s
const q=(arr,p)=>{if(!arr.length)return NaN;const s=Float64Array.from(arr).sort();return s[Math.min(s.length-1,Math.max(0,Math.floor(p*s.length)))]};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:NaN;
const sd=a=>{if(a.length<2)return 0;const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)*(x-m),0)/(a.length-1))};
function envelope(x){ // root-mean-square level every 0.01 s, and clipped samples
 const n=Math.floor(x.length/HOP),env=new Float32Array(n);let clip=0;
 for(let f=0;f<n;f++){let s=0;const o=f*HOP;for(let j=0;j<HOP;j++){const v=x[o+j];s+=v*v;if(v>0.985||v<-0.985)clip++}env[f]=Math.sqrt(s/HOP)}
 return{env,clip:clip/Math.max(1,x.length)};
}
function segmentSpeech(env){ // when the reader's voice is on, and the pauses
 const db=Array.from(env,r=>20*Math.log10(Math.max(r,1e-6))),lo=q(db,0.05),hi=q(db,0.97);
 if(!(hi-lo>=12))return null; // voice and silence can't be told apart
 const thr=lo+0.33*(hi-lo),on=new Uint8Array(db.length);
 for(let i=0;i<db.length;i++){const a=db[i-1]??db[i],b=db[i],c=db[i+1]??db[i];on[i]=([a,b,c].sort((u,v)=>u-v)[1]>thr)?1:0}
 let runs=[],s=-1;for(let i=0;i<=on.length;i++){if(i<on.length&&on[i]&&s<0)s=i;if((i===on.length||!on[i])&&s>=0){runs.push([s,i]);s=-1}}
 const m=[];for(const r of runs){const p=m[m.length-1];if(p&&r[0]-p[1]<25)p[1]=r[1];else m.push(r.slice())}
 runs=m.filter(r=>r[1]-r[0]>=8);if(!runs.length)return null;
 return{db,thr,lo,hi,seg:runs.map(r=>[r[0]/100,r[1]/100])};
}
function beats(env,seg){ // syllable beats: loudness peaks that stand out from the dips around them
 const db=Array.from(env,r=>20*Math.log10(Math.max(r,1e-6)));
 const sm=db.map((v,i)=>{let a=0,n=0;for(let j=Math.max(0,i-2);j<=Math.min(db.length-1,i+2);j++){a+=db[j];n++}return a/n});
 const inSeg=i=>{const t=i/100;for(const s of seg)if(t>=s[0]&&t<s[1])return true;return false};
 const out=[];let last=-1,dip=1e9;
 for(let i=1;i<sm.length-1;i++){
  dip=Math.min(dip,sm[i]);if(!inSeg(i))continue;
  let top=true;for(let j=Math.max(0,i-4);top&&j<=Math.min(sm.length-1,i+4);j++)if(sm[j]>sm[i]||(sm[j]===sm[i]&&j<i))top=false;
  if(!top)continue;
  if(last>=0&&(i-last<9||Math.min(sm[last],sm[i])-dip<2)){if(sm[i]>sm[last]){last=i;out[out.length-1]={t:i/100,db:sm[i]}}dip=1e9;continue}
  out.push({t:i/100,db:sm[i]});last=i;dip=1e9;
 }
 return out;
}
function yin(x,o,W,minL,maxL){ // voice pitch of one window, or 0 when there is none
 if(o+W+maxL>x.length)return 0;
 const d=new Float32Array(maxL+1);
 for(let L=1;L<=maxL;L++){let s=0;for(let j=0;j<W;j++){const v=x[o+j]-x[o+j+L];s+=v*v}d[L]=s}
 let run=0;const c=new Float32Array(maxL+1);c[0]=1;
 for(let L=1;L<=maxL;L++){run+=d[L];c[L]=run>0?d[L]*L/run:1}
 let L=-1;for(let k=minL;k<=maxL;k++){if(c[k]<0.18){while(k+1<=maxL&&c[k+1]<c[k])k++;L=k;break}}
 if(L<0)return 0;
 const a=c[L-1]??c[L],b=c[L],e=c[L+1]??c[L],den=a-2*b+e,sh=den?0.5*(a-e)/den:0;
 return SR/(L+Math.max(-1,Math.min(1,sh)));
}
async function pitchTrack(x,seg,opt){ // pitch every 0.02 s inside speech, in Hz (0 = no voice)
 opt=opt||{};const n=Math.floor(x.length/160),f0=new Float32Array(n),W=240,minL=Math.floor(SR/420),maxL=Math.ceil(SR/70);
 let done=0;const total=seg.reduce((s,r)=>s+(r[1]-r[0]),0)*50||1;
 for(const r of seg){
  for(let i=Math.floor(r[0]*50);i<Math.min(n,Math.ceil(r[1]*50));i++){
   f0[i]=yin(x,i*160,W,minL,maxL);done++;
   if(done%400===0){if(opt.stop&&opt.stop())throw new Error("stopped");opt.progress&&opt.progress(done/total);await new Promise(res=>setTimeout(res,0))}
  }
 }
 // clean: drop single-frame blips and octave jumps
 const v=Array.from(f0).filter(z=>z>0),med=q(v,0.5);
 if(!v.length)return{f0,med:0};
 for(let i=0;i<n;i++){const z=f0[i];if(!z)continue;if(z>med*1.85||z<med*0.5){f0[i]=0;continue}if(!(f0[i-1]>0)&&!(f0[i+1]>0))f0[i]=0}
 const g=new Float32Array(n);for(let i=0;i<n;i++){if(!f0[i])continue;const w=[f0[i-2],f0[i-1],f0[i],f0[i+1],f0[i+2]].filter(z=>z>0).sort((a,b)=>a-b);g[i]=w[Math.floor(w.length/2)]}
 return{f0:g,med:q(Array.from(g).filter(z=>z>0),0.5)};
}
function endings(seg,f0,med){ // how the voice moves at the end of each stretch before a pause
 const out=[];
 for(let k=0;k<seg.length;k++){
  const gap=k+1<seg.length?seg[k+1][0]-seg[k][1]:9;if(gap<0.25)continue;
  const e=seg[k][1],a=Math.max(seg[k][0],e-0.6),pts=[];
  for(let i=Math.floor(a*50);i<Math.ceil(e*50);i++)if(f0[i]>0)pts.push([i/50,12*Math.log2(f0[i]/med)]);
  if(pts.length<5)continue;
  const mx=mean(pts.map(p=>p[0])),my=mean(pts.map(p=>p[1]));let nu=0,de=0;for(const[t,y]of pts){nu+=(t-mx)*(y-my);de+=(t-mx)*(t-mx)}
  const slope=de?nu/de:0,tail=mean(pts.slice(-3).map(p=>p[1])),peak=Math.max(...pts.map(p=>p[1]));
  out.push({t:e,slope,drop:tail-peak,kind:slope<-3||tail-peak<-2.5?"fall":slope>3&&tail-peak>-1?"rise":"level",gap});
 }
 return out;
}
function npvi(b,seg){ // rhythm: how much the gaps between syllable beats vary (bigger: more stress-timed)
 const d=[];for(let i=1;i<b.length;i++){const a=b[i-1].t,c=b[i].t;if(c-a>0.6)continue;if(seg.some(s=>a<s[1]&&c>s[1]))continue;d.push(c-a)}
 if(d.length<20)return null;let s=0,n=0;for(let i=1;i<d.length;i++){s+=Math.abs(d[i]-d[i-1])/((d[i]+d[i-1])/2);n++}return 100*s/n;
}
function contrast(b){ // stress: how much louder the strong syllables are than the weak ones around them (dB)
 if(b.length<20)return null;const r=[];
 for(let i=0;i<b.length;i++){const near=b.filter(y=>Math.abs(y.t-b[i].t)<=1.2);r.push(b[i].db-mean(near.map(y=>y.db)))}
 return sd(r);
}
async function analyse(x,opt){ // x: Float32Array at 8000 samples a second
 opt=opt||{};const dur=x.length/SR;
 const E=envelope(x),S=segmentSpeech(E.env);
 if(!S)return{dur,fail:"quiet"};
 const seg=S.seg,b=beats(E.env,seg),P=await pitchTrack(x,seg,opt),voiced=seg.reduce((s,r)=>s+r[1]-r[0],0);
 const pauses=[];for(let k=1;k<seg.length;k++){const g=seg[k][0]-seg[k-1][1];if(g>=0.25)pauses.push([seg[k-1][1],seg[k][0]])}
 const spDb=[],noDb=[];S.db.forEach((v,i)=>{const t=i/100;(seg.some(s=>t>=s[0]&&t<s[1])?spDb:noDb).push(v)});
 const segDb=seg.filter(s=>s[1]-s[0]>=0.6).map(s=>q(S.db.slice(Math.floor(s[0]*100),Math.ceil(s[1]*100)),0.6));
 const pv=Array.from(P.f0).filter(z=>z>0).map(z=>12*Math.log2(z/P.med));
 const end=endings(seg,P.f0,P.med);
 return{dur,start:seg[0][0],end:seg[seg.length-1][1],voiced,seg,pauses,beats:b.map(y=>y.t),
  pitch:{med:P.med,frames:pv.length,range:pv.length>=40?q(pv,0.9)-q(pv,0.1):null,f0:P.f0},ends:end,
  npvi:npvi(b,seg),contrast:contrast(b),level:q(spDb,0.5),noise:noDb.length>=20?q(noDb,0.3):S.lo,clip:E.clip,steady:segDb.length>=3?sd(segDb):null};
}

/* ---------------- 4. marks ---------------- */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const PARTS=[
 {k:"pace",name:"Pace",b:["Natural, steady speed","Slightly fast or slow","Too fast or too slow","Very hard to follow"]},
 {k:"flu",name:"Fluency & Pausing",b:["Smooth, pauses at the right places","A few extra pauses","Many breaks or running on","Broken, hesitant reading"]},
 {k:"into",name:"Intonation",b:["Lively voice, clear falls at full stops","Some rise and fall","Mostly flat","Flat throughout"]},
 {k:"rhy",name:"Rhythm & Stress",b:["Clear strong and weak syllables","Mostly clear stress","Even, little stress","No stress pattern"]},
 {k:"clar",name:"Voice Clarity",b:["Clear, steady, no noise","Clear with small problems","Quiet, noisy or uneven","Hard to hear"]}];
function score(M,PS){
 const sp=Math.max(1,M.end-M.start),min=sp/60,wpm=PS.nWords/min,out={},notes={};
 // pace
 const d=Math.abs(wpm-150);
 out.pace=wpm>=130&&wpm<=170?10:d<=30?9:d<=40?8:d<=50?7:d<=65?6:d<=80?5:d<=100?4:3;
 notes.pace=`${Math.round(wpm)} words a minute (${PS.nWords} words in ${Math.round(sp)} s). News readers usually read 140 to 170.${wpm<120?" Try reading a little faster, in phrases rather than word by word.":wpm>185?" Slow down so each word is clear.":""}`;
 // fluency and pausing
 const P=M.pauses.length,B=Math.max(1,PS.breaks),ppb=P/B,long=M.pauses.filter(p=>p[1]-p[0]>=2).length;
 let f=10;if(ppb>1.15)f-=Math.min(4,(ppb-1.15)*4);if(ppb<0.45)f-=Math.min(3,(0.45-ppb)*7);f-=Math.min(3,long*0.6);
 out.flu=clamp(Math.round(f),1,10);
 notes.flu=`${P} pauses for ${B} places where the punctuation asks for one${long?`, and ${long} long stop${long>1?"s":""} of 2 s or more`:""}.${ppb>1.15?" Extra pauses inside phrases sound hesitant: read ahead with your eyes.":ppb<0.45?" Pause at full stops and commas so listeners can follow.":""}`;
 // intonation
 const R=M.pitch.range,nS=PS.sentences.filter(x=>x.tone==="fall").length; // the longest pauses are most likely the full stops
 const ends=M.ends.slice().sort((a,b)=>b.gap-a.gap).slice(0,Math.max(1,nS)),fa=ends.filter(e=>e.kind==="fall").length;
 if(R==null){out.into=null;notes.into="Not marked: your voice pitch couldn't be measured clearly in this recording, so this part is left out of your total."}
 else{
  const rp=R>=9?6:R>=7?5:R>=5.5?4:R>=4?3:R>=3?2:1,sh=ends.length?fa/ends.length:null,fp=sh==null?null:sh>=0.65?4:sh>=0.45?3:sh>=0.25?2:1;
  out.into=clamp(fp==null?Math.round(rp*10/6):rp+fp,1,10);
  notes.into=`Your voice moved over ${R.toFixed(1)} semitones (lively reading is usually 7 or more).${sh!=null?` It fell at ${fa} of ${ends.length} sentence ends we could measure; statements should end with a fall.`:""}${R<5?" Lift the important word in each phrase and let the voice fall at full stops.":""}`;
 }
 // rhythm and stress
 const C=M.contrast;
 if(C==null){out.rhy=null;notes.rhy="Not marked: the reading was too short to measure rhythm, so this part is left out of your total."}
 else{out.rhy=C>=6?9:C>=5?8:C>=4.2?7:C>=3.4?6:C>=2.7?5:4;notes.rhy=`Strong syllables were about ${C.toFixed(1)} dB louder than the weak ones near them (a rough estimate). ${C<4?"Make stressed syllables longer and louder, and keep small words like 'a', 'of' and 'the' short.":"Good contrast between strong and weak syllables."}`}
 // clarity
 const snr=M.level-M.noise;let c=10;
 if(snr<30)c--;if(snr<22)c--;if(snr<15)c-=2;if(snr<10)c-=2;
 if(M.level<-38)c-=2;if(M.level<-46)c-=2;if(M.clip>0.002)c-=2;if(M.clip>0.01)c-=2;
 if(M.steady!=null&&M.steady>5)c--;if(M.steady!=null&&M.steady>7)c--;
 out.clar=clamp(c,1,10);
 notes.clar=`Voice ${Math.round(snr)} dB above the background${M.clip>0.002?", with some distortion from being too close or too loud":""}${M.level<-38?", and quite quiet":""}.${snr<15?" Record in a quieter room, with the phone 20 to 30 cm from your mouth.":""}`;
 // checks on what was read
 const warn=[],ratio=M.beats.length/Math.max(1,PS.syll);
 if(ratio<0.5||ratio>1.7){ // pace and pausing are worked out from the passage's words and punctuation: if the recording doesn't fit the passage, they can't be marked
  out.pace=null;notes.pace="Not marked: the recording doesn't match the length of the passage you chose, so your speed can't be worked out.";
  out.flu=null;notes.flu="Not marked: the recording doesn't match the passage you chose, so its pauses can't be checked against the punctuation."}
 const marked=PARTS.filter(p=>out[p.k]!=null),total=marked.reduce((s,p)=>s+out[p.k],0);
 if(ratio<0.35)warn.push("The recording seems much shorter than the passage. Check that you chose the passage you read, and that you read all of it.");
 if(ratio>1.9)warn.push("The recording seems much longer than the passage. Check that you chose the passage you read.");
 if(M.start>8)warn.push(`Your reading starts ${Math.round(M.start)} s into the file.`);
 const rhythm=M.npvi==null?null:M.npvi>=52?"stress":M.npvi<=42?"syllable":"mixed";
 return{parts:out,notes,total,of:marked.length*10,wpm:Math.round(wpm),speak:sp,pauses:P,breaks:B,long,warn,rhythm,npvi:M.npvi,falls:fa,ends:ends.length};
}
function wordTimes(PS,M){ // rough time of each word: syllables spread over the time the voice is on
 const seg=M.seg,tot=seg.reduce((s,r)=>s+r[1]-r[0],0),N=Math.max(1,PS.syll);
 const at=f=>{let v=f*tot;for(const s of seg){const l=s[1]-s[0];if(v<=l)return s[0]+v;v-=l}return seg[seg.length-1][1]};
 return PS.words.map(x=>({w:x.w,si:x.si,t:at((x.syl0+x.n/2)/N)}));
}
function sentenceTimes(PS,M){const W=wordTimes(PS,M),o=[];for(const w of W){if(!o[w.si])o[w.si]={s:w.t,e:w.t};o[w.si].e=w.t}return o.map(x=>x&&{s:Math.max(0,x.s-0.6),e:x.e+0.8})}

root.WWRead=Object.freeze({loadDict,phonesOf,ipa,stressOf,sylCount,wordFacts,passage,practiceList,soundsToWatch,splitSentences,sentenceInfo,
 analyse,envelope,segmentSpeech,beats,pitchTrack,endings,score,PARTS,wordTimes,sentenceTimes,TIPS,FUNC,norm,SR,get size(){return DICT.size}});
})(typeof window!=="undefined"?window:globalThis);
