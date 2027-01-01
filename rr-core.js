/* RR, the Wisdom & Words chat guide: what RR says and how a student's words are matched to an answer.
   Pure code (no page needed), so it can be tested in Node. Each answer has an id; RR's own cloned voice for an
   answer is the file rr-voice/<id>.mp3 listed in rr-voice/voice.json. Answers with no voice file yet are read
   by the device's voice. Keep ids stable: the voice files are named after them. */
(function (root) {
  "use strict";
  // Sections of the website RR can open. url is relative to the website root.
  var SECTIONS = [
    { id: "eng", name: "English Grammar Test", url: "english.html", words: "grammar english test daily paper vocabulary tense article preposition",
      say: "The English Grammar Test is a new paper of 25 questions every day. It takes about 15 minutes, and every answer is explained after you submit." },
    { id: "cjp", name: "C, Java & Python Test", url: "cjp.html", words: "coding code programming c java python output program",
      say: "The C, Java and Python Test is a daily programming paper of 25 questions. It has concepts, syntax and what-is-the-output questions, each with an explanation." },
    { id: "roju", name: "Roju English", url: "roju.html", words: "roju spoken english speak speaking daily lesson telugu conversation phrase fluency",
      say: "Roju English is a 60-day spoken English course, ten minutes a day, with Telugu help. Listen, repeat, take a quick quiz and do a speaking task every day." },
    { id: "mock", name: "Mock Interviews", url: "mock.html", words: "interview mock placement hr technical job panel telephonic stress",
      say: "Mock Interviews prepare you for placements. There are seven rounds, from HR to Stress, with a timer for each question and a score out of 100." },
    { id: "selfintro", name: "Self Introduction", url: "selfintro.html", words: "self introduction introduce myself intro template yourself",
      say: "Self Introduction helps you prepare your introduction with your teacher's template: studies, family, hobbies, strengths and goals. Then record yourself and tap Submit for a scorecard out of 5 or 10." },
    { id: "gd", name: "GD Video Scorecard", url: "index.html#gd", words: "gd group discussion video",
      say: "The GD Video Scorecard marks your group discussion video against your teacher's rubric. Open your video on this phone. Nothing is uploaded." },
    { id: "jam", name: "JAM & Impromptu Scorecard", url: "index.html#jam", words: "jam just a minute impromptu extempore speech",
      say: "The JAM Scorecard marks a one to three minute video of you speaking. It measures your speaking time, pauses and speed from the sound." },
    { id: "rooms", name: "Live GD & Debate Rooms", url: "room.html", words: "live group discussion debate room rooms friends classmates ai code together",
      say: "In the Live GD and Debate Rooms, you hold a group discussion or a debate with friends, each on their own phone. One student creates a room and the others type its code. No friend free? Practise with AI classmates, and get a scorecard at the end." },
    { id: "read", name: "Reading & News Pronunciation", url: "reading.html", words: "reading read aloud news pronunciation pronounce passage",
      say: "In Reading and News Pronunciation, you read a passage aloud and get marks for pace, pausing, intonation, rhythm and clarity, with help for every hard word." },
    { id: "phon", name: "Phonetics Lab", url: "phonetics.html", words: "phonetics sounds symbols ipa transcription stress intonation vowel consonant",
      say: "The Phonetics Lab teaches the 44 sounds of English with their symbols. Listen, record yourself, and practise transcription, stress and intonation." },
    { id: "plab", name: "Phonetics Lab Exam", url: "lab.html", words: "lab exam internal speak smart examiner phonetic transcription",
      say: "The Phonetics Lab Exam is a marked lab test from the SPEAK SMART list of 100 words. Your examiner checks it with a PIN." },
    { id: "labexam", name: "Lab End Examination", url: "exam.html?s=AKfycbwc-qWJjS-QoQkwm_Zyqz2tO8NtBx5iARWpZq_36X-SauP6zs3nGupdagBdq44f75-2DQ", words: "end examination external final semester lab end exam r26 section sections headset",
      say: "The Lab End Examination is the Communicative English lab external exam. Sign in with your roll number and the exam code your examiner gives you. Type Section A and record Section B with a headset. Your answers go only to your examiner." },
    { id: "ltest", name: "Listening Skills Test", url: "listening.html", words: "listening listen test audio recording",
      say: "The Listening Skills Test plays a story, a news report or a talk, and asks questions before, while and after you listen. Choose basic, moderate or advanced." },
    { id: "story", name: "Reading Comprehension", url: "story.html", words: "comprehension story stories passage questions",
      say: "Reading Comprehension has short stories at three levels. Read or listen, then answer nine questions, marked and explained." },
    { id: "listen", name: "Books Read Aloud", url: "listen/", words: "book books audiobook story aloud fables panchatantra aesop",
      say: "Books Read Aloud lets you listen to a book instead of reading it. Choose the book, the pages, the language and the voice." },
    { id: "qbank", name: "Question Bank Answers", url: "qbank.html?v=20261223", words: "question bank qbank answers unit ksrm textbook",
      say: "The Question Bank Answers are for KSRM students. Ask your English teacher for the class code to open them." }
  ];

  // Other things RR can talk about. chips: the choices shown after the answer. open: an optional page to link.
  var TOPICS = [
    { id: "hello", words: "hi hello hey namaste good morning afternoon evening", say: "Hello! I'm RR, from Wisdom and Words. What would you like to practise today? Tap a choice, type, or speak to me." },
    { id: "who", words: "who rr your name about teacher sir", say: "I'm RR. I made this practice hub so that you can learn, speak and grow a little every day. Ask me about any test, and I'll take you there." },
    { id: "menu", words: "menu sections options what can do help list all practise practice", say: "Here is everything you can practise. Tap one and I'll tell you about it." },
    { id: "details", words: "details name email roll number college branch year profile register", say: "Before your first test, give your full name, email, college, branch and year once. Your phone remembers them, and every score you send carries them." },
    { id: "marks", words: "marks score result results send sent teacher sheet submit", say: "Tests are marked the moment you submit, and the same tap sends your score to your teacher's results sheet. To see how each section is marked, open How your marks are worked out.",
      open: { name: "How your marks are worked out", url: "marking.html" } },
    { id: "feedback", words: "feedback review reviews rating rate stars star comment opinion", say: "At the foot of every practice page you can give that page one to five stars and a comment. It goes to your teacher, and if you leave the box ticked, your first name and comment can show in Student reviews once they have been checked." },
    { id: "mic", words: "mic microphone record recording allow permission voice not working camera", say: "To speak or record, allow the microphone when your phone asks. If you said no by mistake, open the site settings in Chrome and turn the microphone on. The camera in the live rooms is optional." },
    { id: "again", words: "again retake repeat second attempt another try", say: "Yes, you can take a test again. Every attempt you send reaches your teacher, so do your best each time." },
    { id: "net", words: "internet offline data network wifi", say: "You need the internet to open a test and to send your score. Your progress stays on this phone." },
    { id: "tip", words: "tip tips advice improve suggestion how better", say: "" },
    { id: "thanks", words: "thanks thank thankyou ok okay great nice super", say: "You're welcome! Keep practising every day. Small steps make big progress." },
    { id: "bye", words: "bye goodbye see later quit exit", say: "Goodbye! See you at tomorrow's practice." },
    { id: "unknown", words: "", say: "Sorry, I didn't catch that. Tap one of the choices, or ask me about a test, speaking, interviews or your marks." }
  ];

  var TIPS = [
    { id: "tip1", say: "Here's a tip. Speak English for five minutes every day, even to yourself. Fluency grows from daily practice, not from one long day." },
    { id: "tip2", say: "Here's a tip. In an interview, answer in three parts: your point, an example, and what you learnt. Keep each answer under a minute." },
    { id: "tip3", say: "Here's a tip. When you read aloud, pause at every full stop and comma. Pauses make you sound calm and clear." },
    { id: "tip4", say: "Here's a tip. In a group discussion, listen first, then add one new point with a reason. Quality matters more than how long you talk." },
    { id: "tip5", say: "Here's a tip. Learn one new word every day and use it in three sentences. That's how a word becomes yours." }
  ];

  var START_CHIPS = ["menu", "eng", "roju", "mock", "tip", "marks"];
  var STOP = /\b(a|an|the|i|me|my|to|is|are|do|does|can|want|please|about|for|of|in|on|and|what|how|tell|open|start|take|go)\b/g;

  function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9#\s]/g, " ").replace(/\s+/g, " ").trim(); }
  function all() { return SECTIONS.concat(TOPICS).concat(TIPS); }
  function byId(id) { var a = all(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function section(id) { for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i]; return null; }

  // Score each section and topic by the words it shares with the student's message.
  function match(text) {
    var t = " " + norm(text) + " ", best = null, bestScore = 0;
    if (!t.trim()) return "unknown";
    var words = norm(text).replace(STOP, " ").split(" ").filter(Boolean);
    all().forEach(function (item) {
      if (!item.words) return;
      var kw = item.words.split(" "), sc = 0;
      // Phrases like "group discussion" and "just a minute" count double.
      for (var i = 0; i + 1 < kw.length; i++) if (t.indexOf(" " + kw[i] + " " + kw[i + 1] + " ") >= 0) sc += 2;
      words.forEach(function (w) { if (kw.indexOf(w) >= 0) sc += 1; else if (w.length >= 5 && kw.some(function (k) { return k.length >= 5 && (k.indexOf(w) === 0 || w.indexOf(k) === 0); })) sc += 0.6; });
      if (sc > bestScore) { bestScore = sc; best = item.id; }
    });
    return bestScore >= 0.9 ? best : "unknown";
  }

  // What RR answers for an id: the line, the choices after it and, for a section, the page to open.
  function answer(id, n) {
    var item = byId(id) || byId("unknown");
    if (item.id === "tip") item = TIPS[(n == null ? Math.floor(Math.random() * TIPS.length) : n) % TIPS.length];
    var s = section(item.id);
    var chips = s ? ["menu", "marks", "tip"] : item.id === "menu" ? SECTIONS.map(function (x) { return x.id; }) :
      item.id === "bye" ? ["hello"] : START_CHIPS.filter(function (c) { return c !== item.id; });
    return { id: item.id, text: item.say, chips: chips, open: s ? { name: s.name, url: s.url } : item.open || null };
  }

  function chipLabel(id) {
    var s = section(id); if (s) return s.name;
    return { menu: "Show all sections", tip: "Give me a tip", marks: "How do marks reach my teacher?", details: "My details", mic: "Microphone help",
      again: "Can I take a test again?", hello: "Start again", who: "Who is RR?", thanks: "Thank you", bye: "Bye", feedback: "Reviews and feedback" }[id] || id;
  }

  // Every line RR can say, in a fixed order: the order of pages in the file for making RR's voice.
  function voiceLines() {
    return all().filter(function (x) { return x.say; }).map(function (x) { return { id: x.id, text: x.say }; });
  }

  var api = { SECTIONS: SECTIONS, TOPICS: TOPICS, TIPS: TIPS, START_CHIPS: START_CHIPS, norm: norm, match: match, answer: answer, chipLabel: chipLabel, voiceLines: voiceLines, byId: byId };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.RRCore = api;
})(this);
