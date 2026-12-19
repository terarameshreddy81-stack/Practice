/* Wisdom & Words: Phonetics Lab content. British (RP) symbols, as in most Indian textbooks.
   In example words, the letters between | | make the sound. */
(function(root){
"use strict";
// k = how the recording is checked: v vowel, d diphthong, asp p/t/k, vs b/d/g, s/sh/z/f/th/v/dh/h/ch/j/w onset sounds, self = listen and judge
const SOUNDS=[
 // short and long vowels
 {s:"iː",g:"v",k:"v",n:"long ee",w:["sh|ee|p","s|ea|t","k|ey|"],c:"sh|i|p",cs:"ɪ",how:"Spread your lips a little, tongue high at the front, and hold the sound long.",in:"Make it clearly longer than /ɪ/: sheep is long, ship is short."},
 {s:"ɪ",g:"v",k:"v",n:"short i",w:["sh|i|p","s|i|t","b|i|g"],c:"sh|ee|p",cs:"iː",how:"Short and relaxed. The tongue is a little lower than for /iː/.",in:"Keep it short: sit, not seat."},
 {s:"e",g:"v",k:"v",n:"short e",w:["b|e|d","p|e|n","s|ai|d"],c:"b|a|d",cs:"æ",how:"Tongue in the middle at the front, lips relaxed, short.",in:"Don't open the jaw as wide as for /æ/: bed, not bad."},
 {s:"æ",g:"v",k:"v",n:"short a, as in cat",w:["b|a|d","c|a|t","m|a|n"],c:"b|e|d",cs:"e",how:"Drop your jaw wide, tongue low at the front, short.",in:"Many Indian speakers say /e/ or /ɑː/ here. Open the mouth wider: bad, not bed."},
 {s:"ʌ",g:"v",k:"v",n:"short u, as in cup",w:["c|u|p","b|u|t","l|o|ve"],c:"c|ar|t",cs:"ɑː",how:"Short and open, in the middle of the mouth, lips relaxed.",in:"Don't round your lips: cup, not cop."},
 {s:"ɑː",g:"v",k:"v",n:"long a, as in car",w:["c|ar|t","f|a|ther","h|ear|t"],c:"c|u|t",cs:"ʌ",how:"Long and open, tongue low at the back, mouth wide open.",in:"In British English the r in car and heart is silent."},
 {s:"ɒ",g:"v",k:"v",n:"short o",w:["h|o|t","d|o|g","w|a|nt"],c:"c|augh|t",cs:"ɔː",how:"Short and open at the back, lips a little rounded.",in:"American English uses a longer /ɑː/ here."},
 {s:"ɔː",g:"v",k:"v",n:"long aw",w:["c|augh|t","s|aw|","b|a|ll"],c:"c|o|t",cs:"ɒ",how:"Long, lips rounded, tongue at the back.",in:"Hold it long and round: caught, not cot."},
 {s:"ʊ",g:"v",k:"v",n:"short oo",w:["p|u|ll","b|oo|k","g|oo|d"],c:"p|oo|l",cs:"uː",how:"Short, lips loosely rounded.",in:"Keep it short: pull, not pool."},
 {s:"uː",g:"v",k:"v",n:"long oo",w:["p|oo|l","f|oo|d","bl|ue|"],c:"p|u|ll",cs:"ʊ",how:"Long, lips rounded and pushed forward.",in:"Hold it long: pool, not pull."},
 {s:"ɜː",g:"v",k:"v",n:"long er, as in bird",w:["b|ir|d","w|or|d","l|ear|n"],c:"b|u|d",cs:"ʌ",how:"Long, in the middle of the mouth, lips neutral. No r in British English.",in:"Don't say 'bard' or roll an r: keep the tongue still in the middle."},
 {s:"ə",g:"v",k:"self",n:"schwa, the weak vowel",w:["|a|bout","sof|a|","teach|er|"],how:"Very short and weak, in the middle of the mouth. It is never stressed.",in:"Don't give it a full vowel: about is /əˈbaʊt/, not 'ay-bout'."},
 // diphthongs
 {s:"eɪ",g:"d",k:"d",n:"as in day",w:["d|ay|","l|a|te","r|ai|n"],how:"Start at /e/ and glide up to /ɪ/.",in:"Indian English often keeps one steady sound, 'leːt'. Let the sound move."},
 {s:"aɪ",g:"d",k:"d",n:"as in my",w:["m|y|","t|i|me","f|i|ve"],how:"Start open at /a/ and glide up to /ɪ/."},
 {s:"ɔɪ",g:"d",k:"d",n:"as in boy",w:["b|oy|","c|oi|n","v|oi|ce"],how:"Start at a rounded /ɔ/ and glide up to /ɪ/."},
 {s:"əʊ",g:"d",k:"d",n:"long o, as in go",w:["g|o|","h|o|me","b|oa|t"],how:"Start at /ə/ and glide to /ʊ/, rounding the lips as you go.",in:"Indian English often says a steady 'oː'. In British English the sound moves. (American: /oʊ/.)"},
 {s:"aʊ",g:"d",k:"d",n:"as in now",w:["n|ow|","h|ou|se","|ou|t"],how:"Start open at /a/ and glide to a rounded /ʊ/."},
 {s:"ɪə",g:"d",k:"d",n:"as in here",w:["h|ere|","n|ear|","b|eer|"],how:"Start at /ɪ/ and glide to /ə/. No r in British English.",in:"American English says /ɪr/."},
 {s:"eə",g:"d",k:"self",n:"as in hair",w:["h|air|","wh|ere|","c|are|"],how:"Start at /e/ and move a little towards /ə/; many speakers now hold one long /ɛː/.",in:"No r at the end in British English."},
 {s:"ʊə",g:"d",k:"self",n:"as in tour",w:["t|our|","p|ure|","c|ure|"],how:"Start at /ʊ/ and glide to /ə/. Many British speakers now say /ɔː/ in pure and sure."},
 // consonants
 {s:"p",g:"c",k:"asp",n:"p with a puff of air",w:["|p|in","|p|en","|p|ay"],c:"|b|in",cs:"b",how:"Close the lips, then open them with a puff of air before the vowel.",in:"At the start of a stressed syllable English /p/ has a puff of air (aspiration). Indian English often has none, so pin can sound like bin."},
 {s:"b",g:"c",k:"vs",n:"b",w:["|b|in","|b|ag","|b|oy"],c:"|p|in",cs:"p",how:"Close the lips, use your voice, no puff of air."},
 {s:"t",g:"c",k:"asp",n:"t with a puff of air",w:["|t|en","|t|op","|t|ea"],c:"|d|en",cs:"d",how:"Tongue tip on the ridge just behind the top teeth, then release with a puff of air.",in:"Indian /t/ is often made further back (retroflex) and without a puff of air."},
 {s:"d",g:"c",k:"vs",n:"d",w:["|d|en","|d|ay","|d|og"],c:"|t|en",cs:"t",how:"Tongue tip on the ridge behind the top teeth, voice on, no puff of air."},
 {s:"k",g:"c",k:"asp",n:"k with a puff of air",w:["|c|oat","|c|at","|k|ey"],c:"|g|oat",cs:"g",how:"Back of the tongue against the soft palate, then release with a puff of air."},
 {s:"ɡ",g:"c",k:"vs",n:"hard g",w:["|g|oat","|g|ame","|g|ive"],c:"|c|oat",cs:"k",how:"Back of the tongue against the soft palate, voice on."},
 {s:"f",g:"c",k:"f",n:"f",w:["|f|an","|f|ive","|ph|one"],c:"|p|an",cs:"p",how:"Top teeth lightly on the lower lip, and blow air through.",in:"Don't make a p with a puff of air (pʰ): keep the air flowing."},
 {s:"v",g:"c",k:"v_",n:"v",w:["|v|ine","|v|an","|v|ery"],c:"|w|ine",cs:"w",how:"Top teeth lightly on the lower lip, voice on, with some friction.",in:"Many Indian speakers use one sound for v and w. For /v/ the teeth touch the lip."},
 {s:"θ",g:"c",k:"th",n:"th in thin",w:["|th|in","|th|ink","|th|ree"],c:"|t|in",cs:"t",how:"Tongue tip between the teeth, blow air out softly. No voice.",in:"Don't say t or a t with a puff of air: thin, not tin."},
 {s:"ð",g:"c",k:"dh",n:"th in this",w:["|th|en","|th|is","|th|ey"],c:"|d|en",cs:"d",how:"Tongue tip between the teeth, voice on.",in:"Don't say d: then, not den."},
 {s:"s",g:"c",k:"s",n:"s",w:["|s|ip","|s|un","|s|ee"],c:"|sh|ip",cs:"ʃ",how:"Tongue tip near the ridge behind the teeth, a thin hiss of air."},
 {s:"z",g:"c",k:"z",n:"z",w:["|z|oo","|z|ip","|z|ero"],how:"Same as /s/, with your voice on: a buzzing sound.",in:"Don't say j: zoo, not 'joo'."},
 {s:"ʃ",g:"c",k:"sh",n:"sh",w:["|sh|ip","|sh|op","|sh|e"],c:"|s|ip",cs:"s",how:"Tongue a little further back than for /s/, lips pushed forward, a softer hush."},
 {s:"ʒ",g:"c",k:"self",n:"as in measure",w:["mea|s|ure","vi|s|ion","u|s|ual"],how:"Same as /ʃ/ with your voice on.",in:"Don't say z or dʒ: measure, not 'mezzer' or 'mejjer'."},
 {s:"h",g:"c",k:"h",n:"h",w:["|h|at","|h|ouse","|h|ello"],how:"Just breathe out before the vowel."},
 {s:"tʃ",g:"c",k:"ch",n:"ch",w:["|ch|in","|ch|eap","|ch|air"],c:"|sh|in",cs:"ʃ",how:"Start with t and let it go straight into sh."},
 {s:"dʒ",g:"c",k:"j",n:"j",w:["|j|am","|j|ob","|j|udge"],how:"Start with d and let it go straight into a voiced /ʒ/.",in:"Don't say z: judge, not 'zudge'."},
 {s:"m",g:"c",k:"self",n:"m",w:["|m|an","|m|oon","swi|m|"],how:"Lips closed, the sound comes through the nose."},
 {s:"n",g:"c",k:"self",n:"n",w:["|n|o","|n|ame","su|n|"],how:"Tongue tip on the ridge behind the teeth, the sound comes through the nose."},
 {s:"ŋ",g:"c",k:"self",n:"ng",w:["si|ng|","lo|ng|","ki|ng|"],how:"Back of the tongue against the soft palate, the sound comes through the nose.",in:"Don't add a g at the end: sing is /sɪŋ/, not 'sing-g'."},
 {s:"l",g:"c",k:"self",n:"l",w:["|l|eg","|l|ight","ba|ll|"],how:"Tongue tip on the ridge behind the teeth, air flows round the sides.",in:"At the end of a word (ball) British English uses a darker l with the back of the tongue raised."},
 {s:"r",g:"c",k:"self",n:"r",w:["|r|ed","|r|ain","ve|r|y"],how:"Curl the tongue tip up towards the ridge without touching it. Don't roll it.",in:"In British English r is said only before a vowel: car and teacher have no r sound."},
 {s:"w",g:"c",k:"w",n:"w",w:["|w|ine","|w|e","|w|et"],c:"|v|ine",cs:"v",how:"Round your lips tightly, then open them into the vowel. The teeth don't touch the lip."},
 {s:"j",g:"c",k:"self",n:"y",w:["|y|es","|y|ou","|y|ellow"],how:"Tongue high at the front, as for /iː/, then move into the vowel."}
];

// transcription words: British (RP) forms; | separates other accepted forms
const TRANS=[
 ["cat","kæt"],["dog","dɒɡ"],["ship","ʃɪp"],["sheep","ʃiːp"],["think","θɪŋk"],["this","ðɪs"],["that","ðæt"],["bird","bɜːd"],["car","kɑː"],["water","ˈwɔːtə"],
 ["teacher","ˈtiːtʃə"],["book","bʊk"],["food","fuːd"],["cup","kʌp"],["boy","bɔɪ"],["go","ɡəʊ"],["now","naʊ"],["day","deɪ"],["my","maɪ"],["here","hɪə"],
 ["hair","heə|heː"],["judge","dʒʌdʒ"],["church","tʃɜːtʃ"],["yes","jes"],["measure","ˈmeʒə"],["sing","sɪŋ"],["thank","θæŋk"],["mother","ˈmʌðə"],["father","ˈfɑːðə"],["brother","ˈbrʌðə"],
 ["English","ˈɪŋɡlɪʃ"],["phone","fəʊn"],["photo","ˈfəʊtəʊ"],["about","əˈbaʊt"],["banana","bəˈnɑːnə"],["hotel","həʊˈtel"],["computer","kəmˈpjuːtə"],["college","ˈkɒlɪdʒ"],["question","ˈkwestʃən"],["answer","ˈɑːnsə"],
 ["pleasure","ˈpleʒə"],["nation","ˈneɪʃən|ˈneɪʃn"],["village","ˈvɪlɪdʒ"],["very","ˈveri"],["wine","waɪn"],["vine","vaɪn"],["voice","vɔɪs"],["zoo","zuː"],["house","haʊs"],["mouth","maʊθ"],
 ["three","θriː"],["weather","ˈweðə"],["thought","θɔːt"],["caught","kɔːt"],["hot","hɒt"],["heart","hɑːt"],["hurt","hɜːt"],["work","wɜːk"],["world","wɜːld"],["girl","ɡɜːl"],
 ["learn","lɜːn"],["early","ˈɜːli"],["money","ˈmʌni"],["love","lʌv"],["sun","sʌn"],["country","ˈkʌntri"],["women","ˈwɪmɪn"],["busy","ˈbɪzi"],["people","ˈpiːpl|ˈpiːpəl"],["little","ˈlɪtl|ˈlɪtəl"],
 ["table","ˈteɪbl|ˈteɪbəl"],["listen","ˈlɪsn|ˈlɪsən"],["knife","naɪf"],["write","raɪt"],["night","naɪt"],["eight","eɪt"],["great","ɡreɪt"],["key","kiː"],["machine","məˈʃiːn"],["chair","tʃeə|tʃeː"],
 ["where","weə|weː"],["near","nɪə"],["idea","aɪˈdɪə"],["sure","ʃʊə|ʃɔː"],["pure","pjʊə|pjɔː"],["colour","ˈkʌlə"],["doctor","ˈdɒktə"],["picture","ˈpɪktʃə"],["future","ˈfjuːtʃə"],["nature","ˈneɪtʃə"],
 ["family","ˈfæməli|ˈfæmli"],["important","ɪmˈpɔːtənt|ɪmˈpɔːtnt"],["exam","ɪɡˈzæm"],["climb","klaɪm"],["island","ˈaɪlənd"],["walk","wɔːk"],["talk","tɔːk"],["half","hɑːf"],["calm","kɑːm"],["honest","ˈɒnɪst"],
 ["hour","aʊə|ˈaʊə|aː"],["laugh","lɑːf"],["enough","ɪˈnʌf|əˈnʌf"],["through","θruː"],["though","ðəʊ"],["bought","bɔːt"],["daughter","ˈdɔːtə"],["juice","dʒuːs"],["chef","ʃef"],["school","skuːl"],
 ["queen","kwiːn"],["box","bɒks"],["jump","dʒʌmp"],["long","lɒŋ"],["young","jʌŋ"],["finger","ˈfɪŋɡə"],["singer","ˈsɪŋə"],["bank","bæŋk"],["sugar","ˈʃʊɡə"],["cheese","tʃiːz"],
 ["television","ˈtelɪvɪʒn|ˈtelɪvɪʒən|ˌtelɪˈvɪʒn|ˌtelɪˈvɪʒən"],["usual","ˈjuːʒuəl|ˈjuːʒəl|ˈjuːʒʊəl"],["ocean","ˈəʊʃn|ˈəʊʃən"],["Wednesday","ˈwenzdeɪ|ˈwenzdi"],["Christmas","ˈkrɪsməs"]
];

// word stress: syllables as written, and which one is stressed (0 = first)
const WSTRESS=[
 ["ho|tel",1],["wa|ter",0],["a|bout",1],["ba|na|na",1],["com|pu|ter",1],["pho|to|graph",0],["pho|to|gra|pher",1],["pho|to|gra|phic",2],["pho|to|gra|phy",1],
 ["e|co|no|my",1],["e|co|no|mic",2],["po|li|tics",0],["po|li|ti|cal",1],["po|li|ti|cian",2],["de|ve|lop",1],["de|ve|lop|ment",1],["im|por|tant",1],
 ["com|for|ta|ble",0],["ve|ge|ta|ble",0],["ne|ces|sa|ry",0],["in|for|ma|tion",2],["e|du|ca|tion",2],["e|xa|mi|na|tion",3],["u|ni|ver|si|ty",2],["op|por|tu|ni|ty",2],
 ["en|gi|neer",2],["Ja|pa|nese",2],["vo|lun|teer",2],["af|ter|noon",2],["un|der|stand",2],["en|ter|tain",2],["gua|ran|tee",2],["ca|reer",1],["po|lice",1],
 ["e|vent",1],["be|gin",1],["for|get",1],["de|cide",1],["a|gree",1],["suc|cess",1],["i|de|a",1],["mis|take",1],["cha|rac|ter",0],["cho|co|late",0],
 ["ca|te|go|ry",0],["ce|re|mo|ny",0],["cer|ti|fi|cate",1],["com|pe|ti|tion",2],["com|pe|ti|tive",1],["fa|mi|ly",0],["yes|ter|day",0],["to|mor|row",1],
 ["to|ge|ther",1],["beau|ti|ful",0],["dif|fi|cult",0],["e|le|phant",0],["hos|pi|tal",0],["li|bra|ry",0],["tech|no|lo|gy",1],["bi|o|lo|gy",1],["ge|o|gra|phy",1],
 ["ma|the|ma|tics",2],["che|mis|try",0],["a|na|ly|sis",1],["a|na|lyse",0],["com|mu|ni|cate",1],["com|mu|ni|ca|tion",3],["pro|nun|ci|a|tion",3],["pro|nounce",1],
 ["re|cord",0,"noun: a record"],["re|cord",1,"verb: to record"],["pre|sent",0,"noun: a present"],["pre|sent",1,"verb: to present"],["ob|ject",0,"noun: an object"],["ob|ject",1,"verb: to object"],
 ["in|crease",0,"noun: an increase"],["in|crease",1,"verb: to increase"],["ex|port",0,"noun: an export"],["ex|port",1,"verb: to export"],["de|sert",0,"a dry, sandy place"],["des|sert",1,"sweet food after a meal"],
 ["ho|ri|zon",1],["ca|ta|stro|phe",1],["Eu|ro|pe|an",2],["ad|ver|tise",0],["a|ca|de|my",1],["a|ca|de|mic",2],["pho|ne|tics",1],["in|to|na|tion",2],["syl|la|ble",0]
];

// sentence stress: the word that carries the main stress, given what came before
const SSTRESS=[
 ["Did you buy a red shirt?","No, I bought a blue shirt.","blue","Blue is the new information: it corrects red."],
 ["Is Ravi coming on Monday?","No, he's coming on Tuesday.","Tuesday","Tuesday corrects Monday."],
 ["Did Priya call you?","No, Anil called me.","Anil","Anil corrects Priya."],
 ["Did you walk to college?","No, I took the bus.","bus","The bus is the new information."],
 ["Do you want tea?","I'd prefer coffee.","coffee","Coffee is the new choice."],
 ["Is the exam on the fifth?","No, it's on the sixth.","sixth","Sixth corrects fifth."],
 ["Who broke the window?","Kiran broke it.","Kiran","Kiran answers who."],
 ["Where did you put my keys?","They're on the table.","table","The table answers where."],
 ["Are you going to Delhi?","No, I'm coming from Delhi.","from","From contrasts with to, so even a small word takes the stress."],
 ["Is this your book?","No, it's her book.","her","Her contrasts with your."],
 ["You didn't finish the work.","I did finish it.","did","Did is stressed to insist on the opposite."],
 ["Do you like cricket?","I love cricket.","love","Love is stronger than like, and cricket is already known."],
 ["Is the meeting at ten?","It's at eleven.","eleven","Eleven corrects ten."],
 ["(Say it plainly, as news.)","We visited my grandmother.","grandmother","In a plain sentence the main stress falls on the last important word."],
 ["(Say it plainly, as news.)","The train was late again.","again","Again is the last important word, so it carries the main stress."],
 ["Did you lose your phone?","No, I lost my wallet.","wallet","Wallet corrects phone."],
 ["Shall we meet in the morning?","Let's meet in the evening.","evening","Evening is the new time."],
 ["Is that Ravi's car?","No, it's Ravi's bike.","bike","Ravi is already known; bike corrects car."]
];

// intonation: f fall, r rise, fr fall-rise
const TONES={f:{a:"↘",n:"Fall"},r:{a:"↗",n:"Rise"},fr:{a:"↘↗",n:"Fall-rise"}};
const INTO=[
 ["I live in Hyderabad.","f","A plain statement falls at the end."],
 ["The train leaves at six.","f","A plain statement falls at the end."],
 ["She's my best friend.","f","A plain statement falls at the end."],
 ["Where do you live?","f","Questions with where, what, why and how usually fall."],
 ["What time is it?","f","Questions with what, where, why and how usually fall."],
 ["Why are you late?","f","Wh-questions usually fall."],
 ["How old is your brother?","f","Wh-questions usually fall."],
 ["Close the door, please.","f","Commands and firm requests fall."],
 ["What a lovely day!","f","Exclamations fall."],
 ["It's a nice day, isn't it? (You're sure.)","f","A question tag falls when you expect the listener to agree."],
 ["I bought apples, bananas and oranges.","f","A list rises on each item and falls on the last one, which ends the sentence."],
 ["Thank you very much.","f","Thanks said warmly fall."],
 ["Are you ready?","r","Yes/no questions usually rise."],
 ["Do you like coffee?","r","Yes/no questions usually rise."],
 ["Is this your bag?","r","Yes/no questions usually rise."],
 ["Can you help me?","r","Yes/no questions usually rise."],
 ["Have you finished your homework?","r","Yes/no questions usually rise."],
 ["You're coming tomorrow, aren't you? (You're not sure.)","r","A question tag rises when it is a real question."],
 ["You failed the test?","r","A statement said as a question, in surprise, rises."],
 ["Would you like some tea?","r","Polite offers asked as yes/no questions rise."],
 ["Sorry?","r","Asking someone to repeat rises."],
 ["Excuse me, is this seat free?","r","A yes/no question rises."],
 ["It's quite good. (But not great.)","fr","A fall-rise shows you are holding something back."],
 ["I'm not sure.","fr","A fall-rise shows doubt."],
 ["Usually. (But not always.)","fr","A fall-rise suggests 'but not always'."],
 ["Be careful.","fr","Warnings often use a fall-rise."],
 ["You could ask her.","fr","A fall-rise makes a suggestion sound gentle and encouraging."],
 ["Some of them. (Not all.)","fr","A fall-rise implies a contrast: some, but not all."],
 ["I like the colour, but…","fr","A fall-rise before 'but' shows that more is coming."],
 ["Well, I could try.","fr","A fall-rise shows reservation."]
];

root.WWPhonData=Object.freeze({SOUNDS,TRANS,WSTRESS,SSTRESS,INTO,TONES});
})(typeof window!=="undefined"?window:globalThis);
