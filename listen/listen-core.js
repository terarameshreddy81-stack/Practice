/* Listen: core logic with no page access, so it can be tested on its own.
   Works in the browser (window.ListenCore) and in Node (module.exports). */
(function (root) {
  "use strict";

  var WORDS_PER_PAGE = 250;

  function clean(t) {
    return String(t || "")
      .replace(/\r\n?/g, "\n")
      .replace(/[\u00a0\u2007\u202f]/g, " ")
      .replace(/[ \t]+/g, " ")
      // "CHAPTER 1Greetings" (a lost line break in Word files) becomes "CHAPTER 1: Greetings"
      .replace(/\b(chapter|unit|part|lesson|story|tale|fable)\s+(\d+)(?=[A-Z][a-z])/gi, "$1 $2: ")
      .replace(/\n[ \t]+/g, "\n")
      .trim();
  }

  // Split text into sentences, keeping each sentence's own punctuation.
  var ABBR = /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No|Vol|Fig|Rs|Mt|Lt|Col|Gen|Capt|Sgt)\.$/i;
  function splitSentences(text) {
    var t = clean(text).replace(/\n{2,}/g, "\n\n");
    if (!t) return [];
    var out = [];
    var paras = t.split(/\n\n+/);
    paras.forEach(function (p) {
      p = p.replace(/\n/g, " ").trim();
      if (!p) return;
      var buf = "";
      var re = /[^.!?\u2026\u0964\u0965\u06d4]+(?:[.!?\u2026\u0964\u0965\u06d4]+["'\u201d\u2019)\]]*|$)/g, m;
      while ((m = re.exec(p))) {
        var piece = m[0];
        if (!piece.trim()) { if (m.index === re.lastIndex) re.lastIndex++; continue; }
        buf += piece;
        var trimmed = buf.trim();
        // keep "Dr. Rao" and "3.5" together
        if (ABBR.test(trimmed) || /\d\.$/.test(trimmed) && /^\d/.test(p.slice(re.lastIndex))) continue;
        if (trimmed.length < 3 && re.lastIndex < p.length) continue;
        // '"Why?" she asked.' and 'p.m. on' stay one sentence
        var rest = p.slice(re.lastIndex).replace(/^\s+/, "");
        if (rest && /^[a-z]/.test(rest)) continue;
        out.push(trimmed);
        buf = "";
      }
      if (buf.trim()) out.push(buf.trim());
    });
    // split very long sentences at commas/semicolons so speech engines cope
    var res = [];
    out.forEach(function (s) {
      if (s.length <= 320) { res.push(s); return; }
      var parts = s.split(/(?<=[,;:])\s+/), cur = "";
      parts.forEach(function (x) {
        if ((cur + " " + x).length > 300 && cur) { res.push(cur.trim()); cur = x; }
        else cur = cur ? cur + " " + x : x;
      });
      if (cur) res.push(cur.trim());
    });
    return res;
  }

  function countWords(s) { var m = String(s).match(/\S+/g); return m ? m.length : 0; }

  // Turn plain text into pages. A form feed (\f) or a line "[[page]]" forces a new page.
  function paginate(text, wordsPerPage) {
    var wpp = wordsPerPage || WORDS_PER_PAGE;
    var t = clean(text).replace(/^\s*\[\[page\]\]\s*$/gim, "\f");
    var pages = [];
    t.split("\f").forEach(function (chunk) {
      var paras = [];
      chunk.split(/\n\s*\n/).forEach(function (p) {
        p = p.trim();
        if (!p) return;
        if (countWords(p) <= wpp) { paras.push(p); return; }
        // a very long paragraph is cut into pieces at sentence ends
        var cur = "", cw = 0;
        splitSentences(p).forEach(function (s) {
          var sw = countWords(s);
          if (cw + sw > wpp && cw > 0) { paras.push(cur); cur = ""; cw = 0; }
          cur = cur ? cur + " " + s : s; cw += sw;
        });
        if (cur) paras.push(cur);
      });
      var page = [], words = 0;
      paras.forEach(function (p) {
        var w = countWords(p), heading = isHeading(p);
        var full = words + w > wpp * 1.2 && words > 0;
        if (full || (heading && words > wpp * 0.4)) { pages.push(page.join("\n\n")); page = []; words = 0; }
        page.push(p); words += w;
      });
      if (page.length) pages.push(page.join("\n\n"));
    });
    // a page that is only a heading joins the next page
    var out = [];
    for (var i = 0; i < pages.length; i++) {
      if (isHeading(pages[i]) && i + 1 < pages.length) { pages[i + 1] = pages[i] + "\n\n" + pages[i + 1]; continue; }
      out.push(pages[i]);
    }
    return out.filter(function (p) { return p.trim(); });
  }

  var HEAD_RE = /^(?:#{1,3}\s+.+|(?:chapter|part|unit|story|lesson|section|tale|fable)\s+(?:[0-9]+|[ivxlc]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b.{0,80}|(?:preface|prologue|epilogue|introduction|foreword|afterword|acknowledg(?:e)?ments)\b.{0,40})$/i;
  function isHeading(p) {
    p = String(p).trim();
    if (p.indexOf("\n") >= 0 || p.length > 90) return false;
    return HEAD_RE.test(p) || NATIVE_HEAD_RE.test(p);
  }
  // headings in Indian scripts, like "కథ 1: ..." or "कहानी 1: ..."
  var NATIVE_HEAD_RE = /^(?:కథ|అధ్యాయం|భాగం|పాఠం|कहानी|कथा|अध्याय|भाग|पाठ)\s+[0-9\u0966-\u096F\u0C66-\u0C6F]+\s*[:.\-\u2013]?.{0,80}$/;

  function detectChapters(pages) {
    var ch = [];
    pages.forEach(function (pg, i) {
      String(pg).split(/\n\s*\n/).forEach(function (p) {
        if (isHeading(p)) ch.push({ title: p.replace(/^#+\s*/, "").trim(), page: i + 1 });
      });
    });
    // drop the table of contents: three or more headings on one page that end with page numbers
    var perPage = {};
    ch.forEach(function (c) { if (/\s(\d{1,4}|[ivxlc]{1,6})$/i.test(c.title)) perPage[c.page] = (perPage[c.page] || 0) + 1; });
    ch = ch.filter(function (c) { return !(perPage[c.page] >= 3 && /\s(\d{1,4}|[ivxlc]{1,6})$/i.test(c.title)); });
    // drop repeated running heads: a title seen on many pages is not a chapter
    var seen = {};
    ch.forEach(function (c) { seen[c.title] = (seen[c.title] || 0) + 1; });
    return ch.filter(function (c) { return seen[c.title] < 4; });
  }

  // Build a book object from text.
  function bookFromText(id, title, author, text, opts) {
    opts = opts || {};
    var pages = opts.pages || paginate(text, opts.wordsPerPage);
    return {
      id: id, title: title || "Untitled", author: author || "", pages: pages,
      chapters: opts.chapters || detectChapters(pages),
      source: opts.source || "text"
    };
  }

  function clampRange(book, from, to) {
    var n = book.pages.length;
    var f = parseInt(from, 10), t = parseInt(to, 10);
    if (!(f >= 1)) f = 1;
    if (!(t >= 1)) t = n;
    if (f > n) f = n;
    if (t > n) t = n;
    if (t < f) { var x = f; f = t; t = x; }
    return { from: f, to: t };
  }

  // The reading queue for a page range: one item per sentence.
  function buildQueue(book, from, to) {
    var r = clampRange(book, from, to), q = [];
    for (var p = r.from; p <= r.to; p++) {
      var ss = splitSentences(book.pages[p - 1].replace(/^#+\s*/gm, ""));
      ss.forEach(function (s, i) { q.push({ page: p, si: i, text: s }); });
    }
    return q;
  }

  function charsInRange(book, from, to) {
    var r = clampRange(book, from, to), n = 0;
    for (var p = r.from; p <= r.to; p++) n += book.pages[p - 1].length;
    return n;
  }

  // Rough listening time: 150 words a minute at normal speed.
  function minutesInRange(book, from, to, rate) {
    var r = clampRange(book, from, to), w = 0;
    for (var p = r.from; p <= r.to; p++) w += countWords(book.pages[p - 1]);
    return w / 150 / (rate || 1);
  }

  // Device voices: the Web Speech API does not say male or female, so use known names.
  var FEMALE = /female|woman|girl|zira|hazel|susan|heera|kalpana|veena|lekha|samantha|karen|moira|tessa|fiona|victoria|serena|kate|allison|ava|susan|joanna|kendra|kimberly|salli|ivy|emma|amy|raveena|aditi|neerja|swara|libby|sonia|jenny|aria|natasha|clara|catherine|martha|isha|priya|sangeeta|shruti|google uk english female|google us english|en-in-x-ena|en-in-x-ahp|en-gb-x-gba|en-gb-x-gbc|en-us-x-sfg|en-us-x-tpc|en-au-x-afh/i;
  var MALE = /\bmale\b|\bman\b|david|mark|george|ravi|hemant|prabhat|rishi|daniel|alex|fred|oliver|arthur|aaron|thomas|tom|lee|rocko|gordon|ryan|guy|davis|tony|madhur|kavya|prabhat|google uk english male|en-in-x-end|en-in-x-ene|en-gb-x-gbb|en-gb-x-gbd|en-gb-x-rjs|en-us-x-iom|en-us-x-iob|en-us-x-tpd|en-au-x-aub/i;
  function voiceGender(v) {
    var n = (v.name || "") + " " + (v.voiceURI || "");
    if (/\bfemale\b/i.test(n)) return "female";
    if (/\bmale\b/i.test(n)) return "male";
    var f = FEMALE.test(n), m = MALE.test(n);
    if (f && !m) return "female";
    if (m && !f) return "male";
    return "unknown";
  }
  var ACCENT_LANG = { indian: "en-IN", british: "en-GB", american: "en-US" };
  function pickDeviceVoice(voices, gender, accent, code) {
    code = code || "en";
    var want = code === "en" ? (ACCENT_LANG[accent] || "en-IN") : code + "-IN";
    var en = deviceVoicesFor(voices, code);
    if (!en.length) { if (code !== "en") return null; en = voices || []; }
    function score(v) {
      var s = 0, lang = (v.lang || "").replace("_", "-");
      if (lang.toLowerCase() === want.toLowerCase()) s += 10;
      else if (/^en-(IN|GB)/i.test(lang) && want === "en-IN") s += 4;
      var g = voiceGender(v);
      if (g === gender) s += 20; else if (g === "unknown") s += 5;
      if (v.localService) s += 1;
      if (/natural|neural|enhanced|premium|online/i.test(v.name)) s += 2;
      return s;
    }
    var best = null, bs = -1;
    en.forEach(function (v) { var s = score(v); if (s > bs) { bs = s; best = v; } });
    if (!best) return null;
    return { voice: best, sure: voiceGender(best) === gender };
  }

  // Languages the app can read, with their scripts. Natural voices: Kokoro for English,
  // Piper voices (rhasspy/piper-voices, MIT) for Indian languages; both free and run in the browser.
  var PIPER_BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main/";
  var LANGS = [
    { code: "en", name: "English", native: "English", script: "Latin", re: /[A-Za-z]/g, speech: "en", natural: "kokoro", cloned: true },
    { code: "te", name: "Telugu", native: "తెలుగు", script: "Telugu", re: /[\u0C00-\u0C7F]/g, speech: "te", espeak: "te",
      piper: { male: "te/te_IN/venkatesh/medium/te_IN-venkatesh-medium", female: "te/te_IN/padmavathi/medium/te_IN-padmavathi-medium" } },
    { code: "hi", name: "Hindi", native: "हिन्दी", script: "Devanagari", re: /[\u0900-\u097F]/g, speech: "hi", espeak: "hi",
      piper: { male: "hi/hi_IN/pratham/medium/hi_IN-pratham-medium", female: "hi/hi_IN/priyamvada/medium/hi_IN-priyamvada-medium" } },
    { code: "ml", name: "Malayalam", native: "മലയാളം", script: "Malayalam", re: /[\u0D00-\u0D7F]/g, speech: "ml", espeak: "ml",
      piper: { male: "ml/ml_IN/arjun/medium/ml_IN-arjun-medium", female: "ml/ml_IN/meera/medium/ml_IN-meera-medium" } },
    { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", script: "Kannada", re: /[\u0C80-\u0CFF]/g, speech: "kn", espeak: "kn",
      piper: { any: "kn/kn_IN/google/medium/kn_IN-google-medium" } },
    { code: "mr", name: "Marathi", native: "मराठी", script: "Devanagari", re: /[\u0900-\u097F]/g, speech: "mr", espeak: "mr",
      piper: { any: "mr/mr_IN/google/medium/mr_IN-google-medium" } },
    { code: "gu", name: "Gujarati", native: "ગુજરાતી", script: "Gujarati", re: /[\u0A80-\u0AFF]/g, speech: "gu", espeak: "gu",
      piper: { any: "gu/gu_IN/google/medium/gu_IN-google-medium" } },
    { code: "bn", name: "Bengali", native: "বাংলা", script: "Bengali", re: /[\u0980-\u09FF]/g, speech: "bn", espeak: "bn",
      piper: { any: "bn/bn_BD/google/medium/bn_BD-google-medium" } },
    { code: "ta", name: "Tamil", native: "தமிழ்", script: "Tamil", re: /[\u0B80-\u0BFF]/g, speech: "ta" },
    { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ", script: "Gurmukhi", re: /[\u0A00-\u0A7F]/g, speech: "pa" },
    { code: "or", name: "Odia", native: "ଓଡ଼ିଆ", script: "Odia", re: /[\u0B00-\u0B7F]/g, speech: "or" },
    { code: "ur", name: "Urdu", native: "اردو", script: "Perso-Arabic (Nastaliq)", re: /[\u0600-\u06FF]/g, speech: "ur" }
  ];
  function lang(code) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i]; return LANGS[0]; }
  // Which language a text is written in, from its script. Hindi and Marathi share Devanagari: Hindi is assumed.
  function detectLang(text) {
    var t = String(text || "").slice(0, 20000), best = "en", bn = 0, seen = {};
    LANGS.forEach(function (L) {
      if (seen[L.script]) return; seen[L.script] = 1;
      var m = t.match(L.re), n = m ? m.length : 0;
      if (n > bn) { bn = n; best = L.code; }
    });
    return best;
  }
  function piperVoice(code, gender) {
    var L = lang(code); if (!L.piper) return null;
    var p = L.piper[gender] || L.piper.any, exact = !!L.piper[gender];
    if (!p) p = L.piper.male || L.piper.female;
    return { path: p, exact: exact, name: p.split("/")[2] };
  }
  function deviceVoicesFor(voices, code) {
    return (voices || []).filter(function (v) { return String(v.lang || "").toLowerCase().replace("_", "-").split("-")[0] === code; });
  }

  // Natural voices (Kokoro, runs in the browser).
  var NATURAL = {
    male: { british: "bm_george", american: "am_michael", indian: "bm_george" },
    female: { british: "bf_emma", american: "af_heart", indian: "bf_emma" }
  };
  function naturalVoice(gender, accent) {
    var g = NATURAL[gender] || NATURAL.male;
    return g[accent] || g.british;
  }

  // Author's recorded voice: book.audio = [{name, gender, pages: {"1":"url", ...}}]
  function recordedVoices(book) { return (book && book.audio) || []; }
  function recordedPages(rec, from, to) {
    var out = [];
    for (var p = from; p <= to; p++) {
      var u = rec.pages[String(p)];
      if (u) out.push({ page: p, url: u });
    }
    return out;
  }

  // Saved place in a book.
  function posKey(bookId) { return "listen.pos." + bookId; }
  function savePos(store, bookId, pos) {
    try { store.setItem(posKey(bookId), JSON.stringify(Object.assign({ at: Date.now() }, pos))); } catch (e) {}
  }
  function loadPos(store, bookId) {
    try { var v = JSON.parse(store.getItem(posKey(bookId)) || "null"); return v && v.page ? v : null; } catch (e) { return null; }
  }
  function queueIndexFor(queue, page, si) {
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].page === page && queue[i].si >= (si || 0)) return i;
      if (queue[i].page > page) return i;
    }
    return 0;
  }

  // Consent line that the voice's owner reads aloud before cloning.
  // Consent line and sample passage in the recording language. Languages without
  // a written version fall back to English (STUDIO_TEXT_LANGS lists those that have one).
  var STUDIO_TEXT_LANGS = ["en", "te", "hi"];
  function consentText(name, dateStr, code, gender) {
    var n = name || "_____";
    if (code === "te") return "నా పేరు " + n + ". ఇది నా సొంత గొంతు, నేనే స్వయంగా దీన్ని రికార్డ్ చేస్తున్నాను. " +
      "నా పుస్తకాలు మరియు కథలను శ్రోతలకు చదివి వినిపించడానికి మాత్రమే, ఈ రికార్డింగ్‌లతో నా గొంతుకు కంప్యూటర్ నకలు తయారు చేయడానికి నేను అంగీకరిస్తున్నాను. " +
      "ఈ రోజు తేదీ " + dateStr + ".";
    if (code === "hi") {
      var f = gender === "female";
      return "मेरा नाम " + n + " है। यह मेरी अपनी आवाज़ है, और मैं इसे खुद रिकॉर्ड कर " + (f ? "रही" : "रहा") + " हूँ। " +
        "मैं सहमति " + (f ? "देती" : "देता") + " हूँ कि इन रिकॉर्डिंग से मेरी आवाज़ की कंप्यूटर कॉपी बनाई जा सकती है, केवल मेरी किताबें और कहानियाँ श्रोताओं को पढ़कर सुनाने के लिए। " +
        "आज की तारीख " + dateStr + " है।";
    }
    return "My name is " + n + ". This is my own voice, and I am recording it myself. " +
      "I agree that these recordings may be used to make a computer copy of my voice, " +
      "only to read my books and stories aloud for listeners. Today's date is " + dateStr + ".";
  }
  var SAMPLE_TEXT = {
    en: "Every morning the old banyan tree near our college gate watched the students arrive. Some walked slowly, reading their notes; others ran, laughing, with their bags bouncing behind them. The tree had seen thousands of young people come and go. It knew that the quiet ones often had the biggest dreams, and that the noisy ones were usually kind. When the summer heat rose, they all came to sit in its shade. They argued about cricket, worried about examinations, and shared lunches of rice, curd and mango pickle. \"Will I get a good job?\" one boy asked his friend. \"Only if you keep learning,\" she replied. \"Nobody can take that away from you.\" The tree rustled its leaves, as if it agreed. Thirty years later, the same boy came back as a teacher, and he told that story to his own students under the very same branches.",
    te: "ప్రతి ఉదయం మా కళాశాల గేటు దగ్గర ఉన్న పాత మర్రిచెట్టు విద్యార్థులు రావడం చూసేది. కొందరు తమ నోట్స్ చదువుకుంటూ నెమ్మదిగా నడిచేవారు; మరికొందరు నవ్వుతూ, సంచులు వెనకాల ఎగురుతుండగా పరుగెత్తేవారు. ఆ చెట్టు వేలాది మంది యువకులు వచ్చి వెళ్లడం చూసింది. నిశ్శబ్దంగా ఉండేవాళ్లకే తరచుగా పెద్ద కలలు ఉంటాయని, అల్లరి చేసేవాళ్లు సాధారణంగా మంచి మనసున్నవాళ్లని దానికి తెలుసు. ఎండ వేడి పెరిగినప్పుడు, అందరూ దాని నీడలో కూర్చోవడానికి వచ్చేవారు. వాళ్లు క్రికెట్ గురించి వాదించుకునేవారు, పరీక్షల గురించి కంగారుపడేవారు, అన్నం, పెరుగు, మామిడికాయ పచ్చడి పంచుకుని తినేవారు. \"నాకు మంచి ఉద్యోగం వస్తుందా?\" అని ఒక అబ్బాయి తన స్నేహితురాలిని అడిగాడు. \"నువ్వు నేర్చుకుంటూనే ఉంటేనే,\" అని ఆమె బదులిచ్చింది. \"దాన్ని నీ దగ్గర నుంచి ఎవరూ తీసుకోలేరు.\" ఆ మాటకు ఒప్పుకున్నట్టుగా చెట్టు తన ఆకులను కదిలించింది. ముప్పై ఏళ్ల తర్వాత, అదే అబ్బాయి ఉపాధ్యాయుడిగా తిరిగి వచ్చి, అవే కొమ్మల కింద తన విద్యార్థులకు ఆ కథ చెప్పాడు.",
    hi: "हर सुबह हमारे कॉलेज के गेट के पास वाला पुराना बरगद का पेड़ छात्रों को आते हुए देखता था। कुछ अपने नोट्स पढ़ते हुए धीरे-धीरे चलते थे; दूसरे हँसते हुए दौड़ते थे, और उनके बस्ते पीछे उछलते रहते थे। पेड़ ने हज़ारों युवाओं को आते-जाते देखा था। वह जानता था कि चुप रहने वालों के सपने अक्सर सबसे बड़े होते हैं, और शोर मचाने वाले आमतौर पर दयालु होते हैं। जब गर्मी बढ़ती, तो सब उसकी छाँव में बैठने आते। वे क्रिकेट पर बहस करते, परीक्षाओं की चिंता करते, और चावल, दही और आम के अचार का खाना बाँटकर खाते। \"क्या मुझे अच्छी नौकरी मिलेगी?\" एक लड़के ने अपनी दोस्त से पूछा। \"तभी, अगर तुम सीखते रहोगे,\" उसने जवाब दिया। \"इसे तुमसे कोई नहीं छीन सकता।\" पेड़ ने अपने पत्ते सरसराए, मानो वह सहमत हो। तीस साल बाद, वही लड़का शिक्षक बनकर लौटा, और उसने उन्हीं डालियों के नीचे अपने छात्रों को वह कहानी सुनाई।"
  };
  function sampleText(code) { return SAMPLE_TEXT[code] || SAMPLE_TEXT.en; }
  // IndicF5 (AI4Bharat) clones a voice in Indian languages from a short clip and its exact words.
  var F5_LANGS = ["te", "hi"];
  function f5Lang(code) { return F5_LANGS.indexOf(code) >= 0; }
  // the short passage the author reads for IndicF5: the first two sentences of the sample (about 10 seconds)
  function refLine(code) { return splitSentences(sampleText(code)).slice(0, 2).join(" "); }
  // whole sentences, about max characters at a time, so each request stays short
  function chunkText(text, max) {
    max = max || 700;
    var out = [], cur = "";
    splitSentences(String(text).replace(/^#+\s*/gm, "")).forEach(function (s) {
      if (cur && (cur + " " + s).length > max) { out.push(cur); cur = s; }
      else cur = cur ? cur + " " + s : s;
    });
    if (cur) out.push(cur);
    return out;
  }
  function studioTextLang(code) { return STUDIO_TEXT_LANGS.indexOf(code) >= 0 ? code : "en"; }
  function normWords(s) {
    return String(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(function (w) { return w.length > 1; });
  }
  // Share of the consent words that speech recognition heard (0..1).
  function consentMatch(expected, heard) {
    var e = normWords(expected), h = {};
    normWords(heard).forEach(function (w) { h[w] = 1; });
    if (!e.length) return 0;
    var hit = 0, skip = { my: 1, is: 1, of: 1, to: 1, and: 1, am: 1, it: 1, be: 1, my_: 1 };
    var total = 0;
    e.forEach(function (w) { if (skip[w]) return; total++; if (h[w]) hit++; });
    return total ? hit / total : 0;
  }
  var CONSENT_PASS = 0.6;

  // 16-bit mono WAV from float samples.
  function encodeWav(samples, sampleRate) {
    var n = samples.length, buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
    function w(o, s) { for (var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    w(0, "RIFF"); dv.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * 2, true);
    dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, "data"); dv.setUint32(40, n * 2, true);
    for (var i = 0, o = 44; i < n; i++, o += 2) {
      var s = Math.max(-1, Math.min(1, samples[i]));
      dv.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buf;
  }
  function concatFloat(chunks, gapSamples) {
    var len = 0;
    chunks.forEach(function (c) { len += c.length + (gapSamples || 0); });
    var out = new Float32Array(len), o = 0;
    chunks.forEach(function (c) { out.set(c, o); o += c.length + (gapSamples || 0); });
    return out;
  }

  // Read back a 16-bit mono WAV made by encodeWav.
  function decodeWav16(buf) {
    var dv = new DataView(buf), sr = dv.getUint32(24, true), o = 12, dataAt = 44, len = (buf.byteLength - 44) / 2;
    while (o + 8 <= buf.byteLength) {
      var id = String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3)), sz = dv.getUint32(o + 4, true);
      if (id === "data") { dataAt = o + 8; len = Math.min(sz, buf.byteLength - dataAt) / 2; break; }
      o += 8 + sz + (sz % 2);
    }
    var out = new Float32Array(Math.floor(len));
    for (var i = 0; i < out.length; i++) out[i] = dv.getInt16(dataAt + i * 2, true) / 0x8000;
    return { samples: out, sampleRate: sr };
  }
  function clipPcm(p, startSecs, maxSecs) {
    var a = Math.min(p.samples.length, Math.floor((startSecs || 0) * p.sampleRate));
    if (p.samples.length - a < p.sampleRate * 3) a = 0;
    var b = Math.min(p.samples.length, a + Math.floor(maxSecs * p.sampleRate));
    return { samples: p.samples.slice(a, b), sampleRate: p.sampleRate };
  }
  function cosine(x, y) {
    var n = Math.min(x.length, y.length), d = 0, a = 0, b = 0;
    for (var i = 0; i < n; i++) { d += x[i] * y[i]; a += x[i] * x[i]; b += y[i] * y[i]; }
    return a && b ? d / Math.sqrt(a * b) : 0;
  }
  // WavLM speaker vectors: Microsoft's model card gives 0.86 as the point between same and different speakers.
  var SAME_SPEAKER = 0.86;

  /* ---- studio clean-up: AI noise removal (RNNoise) and levelling ---- */
  // RNNoise works on 48 kHz audio in frames of 480 samples, at 16-bit scale.
  function denoise(state, samples, frameSize) {
    var n = frameSize || 480, out = new Float32Array(samples.length), f = new Float32Array(n), vad = [];
    for (var o = 0; o < samples.length; o += n) {
      var len = Math.min(n, samples.length - o);
      f.fill(0);
      for (var i = 0; i < len; i++) f[i] = samples[o + i] * 32768;
      vad.push(state.processFrame(f));
      for (var j = 0; j < len; j++) out[o + j] = f[j] / 32768;
    }
    // RNNoise output comes out two frames (20 ms) late; shift it back so it lines up
    var lag = Math.min(2 * n, out.length), shifted = new Float32Array(out.length);
    shifted.set(out.subarray(lag));
    return { samples: shifted, vad: vad.slice(2).concat([0, 0]) };
  }
  function frameDb(samples, sr, ms) {
    var n = Math.max(1, Math.round(sr * (ms || 10) / 1000)), db = [];
    for (var o = 0; o + n <= samples.length; o += n) {
      var s = 0; for (var i = o; i < o + n; i++) s += samples[i] * samples[i];
      db.push(10 * Math.log10(s / n + 1e-12));
    }
    return db;
  }
  function pct(arr, p) { if (!arr.length) return -120; var a = arr.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; }
  // Background level: the quietest tenth of the recording, in dB (0 = loudest possible).
  function noiseFloorDb(samples, sr) { return pct(frameDb(samples, sr, 20), 0.1); }
  function speechDb(samples, sr) { return pct(frameDb(samples, sr, 20), 0.9); }
  function roomVerdict(db) {
    if (db < -60) return { level: "quiet", text: "The room is quiet. Good for recording." };
    if (db < -45) return { level: "some", text: "There is a little background sound. The noise remover will clean it, but a quieter spot is better." };
    return { level: "noisy", text: "The room is noisy. Turn off fans or the TV, close the window, or move away from traffic before recording." };
  }
  // Cut silence at the start and end, keeping a short lead-in.
  function trimEnds(samples, sr, padSecs) {
    var db = frameDb(samples, sr, 10), floor = pct(db, 0.1), loud = pct(db, 0.95);
    var gate = Math.max(floor + 10, loud - 40), first = -1, last = -1;
    for (var i = 0; i < db.length; i++) if (db[i] > gate) { if (first < 0) first = i; last = i; }
    if (first < 0) return samples;
    var per = Math.round(sr / 100), pad = Math.round((padSecs || 0.25) * sr);
    var a = Math.max(0, first * per - pad), b = Math.min(samples.length, (last + 1) * per + pad);
    return samples.slice(a, b);
  }
  // Even out the volume: loud parts of speech to about -16 dB, never clipping.
  function level(samples, sr) {
    var sp = speechDb(samples, sr), peak = 0;
    for (var i = 0; i < samples.length; i++) { var v = Math.abs(samples[i]); if (v > peak) peak = v; }
    if (!peak) return samples;
    var g = Math.pow(10, (-16 - sp) / 20);
    g = Math.min(g, 0.95 / peak, 20);
    var out = new Float32Array(samples.length);
    for (var j = 0; j < samples.length; j++) out[j] = samples[j] * g;
    return out;
  }
  // The whole studio clean-up on 48 kHz audio. Returns cleaned samples and what changed.
  function studioClean(state, samples, sr) {
    var before = noiseFloorDb(samples, sr), sp0 = speechDb(samples, sr);
    var d = state ? denoise(state, samples).samples : samples;
    var after = noiseFloorDb(d, sr);
    var t = trimEnds(d, sr, 0.25), lv = level(t, sr);
    return { samples: lv, noiseBefore: before, noiseAfter: after, removedDb: Math.max(0, before - after), speechToNoiseBefore: sp0 - before, cut: (samples.length - t.length) / sr };
  }

  // Timer text: 75 -> "1:15", 3675 -> "1:01:15".
  function fmtClock(secs) {
    secs = Math.max(0, Math.round(secs));
    var h = Math.floor(secs / 3600), m = Math.floor(secs % 3600 / 60), s = secs % 60;
    return (h ? h + ":" + ("0" + m).slice(-2) : m) + ":" + ("0" + s).slice(-2);
  }
  // Time left, from how fast the work has gone so far; before any progress, from an estimate.
  function etaSecs(elapsed, done, total, estimate) {
    if (done > 0 && elapsed > 2) return elapsed / done * Math.max(0, total - done);
    return estimate ? Math.max(0, estimate - elapsed) : null;
  }

  function pad3(n) { return ("00" + n).slice(-3); }
  function slug(s) { return String(s || "book").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "book"; }

  var api = {
    WORDS_PER_PAGE: WORDS_PER_PAGE, LANGS: LANGS, lang: lang, detectLang: detectLang, piperVoice: piperVoice, deviceVoicesFor: deviceVoicesFor, PIPER_BASE: PIPER_BASE, clean: clean, splitSentences: splitSentences, countWords: countWords,
    paginate: paginate, isHeading: isHeading, detectChapters: detectChapters, bookFromText: bookFromText,
    clampRange: clampRange, buildQueue: buildQueue, charsInRange: charsInRange, minutesInRange: minutesInRange,
    voiceGender: voiceGender, pickDeviceVoice: pickDeviceVoice, naturalVoice: naturalVoice,
    recordedVoices: recordedVoices, recordedPages: recordedPages,
    savePos: savePos, loadPos: loadPos, queueIndexFor: queueIndexFor,
    consentText: consentText, consentMatch: consentMatch, CONSENT_PASS: CONSENT_PASS, sampleText: sampleText, studioTextLang: studioTextLang, F5_LANGS: F5_LANGS, f5Lang: f5Lang, refLine: refLine, chunkText: chunkText, STUDIO_TEXT_LANGS: STUDIO_TEXT_LANGS,
    encodeWav: encodeWav, concatFloat: concatFloat,
    denoise: denoise, frameDb: frameDb, noiseFloorDb: noiseFloorDb, speechDb: speechDb, roomVerdict: roomVerdict,
    trimEnds: trimEnds, level: level, studioClean: studioClean,
    fmtClock: fmtClock, etaSecs: etaSecs,
    decodeWav16: decodeWav16, clipPcm: clipPcm, cosine: cosine, SAME_SPEAKER: SAME_SPEAKER, pad3: pad3, slug: slug
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ListenCore = api;
})(typeof window !== "undefined" ? window : this);
