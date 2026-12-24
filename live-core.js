/* Wisdom & Words: the live interviewer's words and choices (no page code here, so it can be tested on its own).
   RR greets the student, asks each question aloud, listens, reacts and asks a follow-up when the answer needs one.
   Everything runs on the student's phone: nothing the student says is sent anywhere by this file. */
(function (root) {
  "use strict";
  var C = {};
  C.norm = function (t) { return String(t || "").toLowerCase().replace(/[\u2019']/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim(); };
  /* The key of a spoken line, used to find its recording in RR's own voice (mock-voice/voice.json). */
  C.key = function (t) { var h = 2166136261, s = C.norm(t); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return "l" + h.toString(36); };
  C.words = function (t) { return (String(t || "").trim().match(/\S+/g) || []).length; };
  function pick(list, n) { return list[((n % list.length) + list.length) % list.length]; }

  C.partOfDay = function (d) { var h = d.getHours(); return h < 12 ? "Good morning." : h < 16 ? "Good afternoon." : "Good evening."; };
  var ROUND_LINE = {
    hr: "I will be taking your HR round today.",
    tech: "I will be taking your technical round today.",
    beh: "Today I would like to hear about real things you have done.",
    panel: "Today you are meeting our interview panel. I will ask each question for the panel member.",
    tele: "This is a telephonic round, so we will talk on the phone.",
    video: "This is a video interview. Please look at the camera when you speak.",
    stress: "This is a stress round. I will push you a little. Stay calm."
  };
  C.greeting = function (round, d) {
    return [C.partOfDay(d || new Date()) + " Please have a seat.", "I am RR.", ROUND_LINE[round] || ROUND_LINE.hr,
      "Answer as you would in a real interview. Take a moment to think if you need it.", "Shall we begin?"];
  };
  C.afterReady = ["Good. Let us start.", "Alright. Let us begin."];
  C.lead = function (i, n, round, who, seed) {
    var out = [];
    if (i === 0) out.push("First question.");
    else if (i === n - 1) out.push("Here is my last question.");
    else out.push(pick(["Moving on.", "Alright, next question.", "Let us go to the next one.", "Now, the next question."], seed + i));
    if (round === "panel" && who) out.push("This one is from our " + who.toLowerCase() + ".");
    return out;
  };

  /* How good the answer sounds, from the same checks the score card uses: 0 weak, 1 fair, 2 good. */
  C.quality = function (w, min, cov) { if (w < min * 0.5) return 0; if (w >= min * 0.8 && cov >= 0.5) return 2; return 1; };
  C.ack = function (q, round, seed) {
    if (round === "stress") return pick(["Hmm.", "Okay.", "Right."], seed);
    if (q === 2) return pick(["Good, thank you.", "That is a clear answer.", "Nice. Thank you."], seed);
    if (q === 1) return pick(["Okay, thank you.", "Alright.", "I see. Thank you."], seed);
    return pick(["Okay.", "Alright."], seed);
  };
  C.noAnswer = ["That is alright. Let us move on.", "No problem. Let us try the next one."];
  C.timeUp = "Thank you. Let us stop there.";
  C.nudge = "Take your time.";
  C.offerRepeat = "Would you like me to repeat the question?";
  C.repeatLead = "Sure. Here it is again.";
  C.closing = ["That brings us to the end of the interview.", "Do you have any questions for me?"];
  C.closeReplyQ = "That is a good question. Our team will share those details with you soon.";
  C.closeReplyNone = "Alright.";
  C.thanks = "Thank you for your time. All the best.";

  /* Fixed follow-ups: these can be recorded in RR's own voice. */
  C.FU = {
    more: ["Could you tell me a little more about that?", "Can you expand on that a bit?", "Please go on. Give me some more detail."],
    example: ["Can you give me a real example of that?", "Can you share an example from your college life?"],
    techExample: ["Can you give a practical example or a use case?", "Where is this used in real life?"],
    situation: ["Can you set the scene first? Where and when did this happen?"],
    action: ["What exactly did you do yourself?"],
    result: ["And what was the result in the end?"],
    learned: ["What did you learn from it?"],
    add: ["Is there anything else you would like to add?"],
    stress: ["Are you sure about that? Convince me.", "Hmm. I am not convinced. Why should I believe that?", "That sounds rehearsed. Tell me honestly.", "Can you say that in one sentence?"],
    why: ["Why do you say that?"]
  };
  C.fixedLines = function () {
    var a = [], seen = {}, add = function (t) { if (t && !seen[t]) { seen[t] = 1; a.push(t); } };
    ["hr", "tech", "beh", "panel", "tele", "video", "stress"].forEach(function (r) { C.greeting(r, new Date(2026, 0, 1, 9)).forEach(add); });
    ["Good afternoon. Please have a seat.", "Good evening. Please have a seat."].forEach(add);
    C.afterReady.forEach(add);
    ["First question.", "Here is my last question.", "Moving on.", "Alright, next question.", "Let us go to the next one.", "Now, the next question."].forEach(add);
    ["HR manager", "Technical lead", "Project manager", "Department head"].forEach(function (w) { add("This one is from our " + w.toLowerCase() + "."); });
    ["Hmm.", "Okay.", "Right.", "Good, thank you.", "That is a clear answer.", "Nice. Thank you.", "Okay, thank you.", "Alright.", "I see. Thank you."].forEach(add);
    C.noAnswer.forEach(add); [C.timeUp, C.nudge, C.offerRepeat, C.repeatLead].forEach(add);
    C.closing.forEach(add); [C.closeReplyQ, C.closeReplyNone, C.thanks].forEach(add);
    Object.keys(C.FU).forEach(function (k) { C.FU[k].forEach(add); });
    return a;
  };

  var STAR = {
    situation: /\b(when|during|in my|at my|last (year|semester|month)|once|in college|in our|in school|in (first|second|third|final) year)\b/,
    action: /\b(i (decided|did|took|spoke|talked|planned|worked|made|created|built|led|organi[sz]ed|asked|divided|helped|started|wrote|called|fixed|learned|learnt|stayed))\b/,
    result: /\b(result|outcome|finally|in the end|at last|we (won|finished|completed|achieved|delivered|got)|i (won|got|passed|scored)|\d+ ?(%|percent|marks))/,
    learned: /\b(learn|learnt|learned|lesson|taught me|realised|realized)\b/
  };
  C.star = function (t) { var l = String(t || "").toLowerCase(), o = {}; for (var k in STAR) o[k] = STAR[k].test(l); return o; };
  var EXAMPLE = /\b(for example|for instance|such as|like when|once|one time|in my project|in our project|during my|when i|in my internship|for eg|e\.g)\b/;
  C.hasExample = function (t) { return EXAMPLE.test(String(t || "").toLowerCase()); };

  /* A thing the student named, to ask about it: "You mentioned machine learning." */
  var STOP = /^(it|this|that|them|things|something|many things|a lot|lot|new things|everything|anything|well|more|work|hard|my best|myself|people|others|the same)$/;
  C.topic = function (t) {
    var s = " " + String(t || "").replace(/\s+/g, " ") + " ";
    var re = /\b(?:project (?:on|called|named|about)|worked on|working on|interested in|internship (?:at|in|with)|built|developed|created|skilled in|good at|passionate about|specialised in|specialized in)\s+((?:an?\s+|the\s+)?[A-Za-z0-9+#.\- ]{3,48}?)(?=[,.;!?]|\s(?:and|because|which|where|for|to|in|with|using|so|but|that|as)\s|\s*$)/i;
    var m = s.match(re); if (!m) return "";
    var x = m[1].replace(/^(?:(?:a|an|the|my)\s+)?(?:project|internship|mini project)\s+(?:on|called|named|about|at|in|with)\s+/i, "").trim().split(/\s+/).slice(0, 5).join(" ").replace(/[.\-]+$/, "");
    var bare = x.replace(/^(an?|the)\s+/i, "");
    if (bare.length < 3 || STOP.test(bare.toLowerCase()) || bare.split(/\s+/).length > 4) x = x.split(/\s+/).slice(0, /^(an?|the)$/i.test(x.split(/\s+/)[0]) ? 5 : 4).join(" ");
    if (bare.length < 3 || STOP.test(bare.toLowerCase())) return "";
    x = x.replace(/\bmy\b/gi, "your").replace(/\bmyself\b/gi, "yourself").replace(/\bi\b/g, "you");
    return x;
  };

  /* Should RR ask a follow-up? ctx: {round, min, max, cov, dynamic (device voice: may use the student's own words), seed, stressUsed} */
  C.followUp = function (ans, ctx) {
    var w = C.words(ans), r = ctx.round, seed = ctx.seed || 0, used = ctx.used || {}, c = [];
    if (!w) return null;
    var add = function (list, kind, dyn) { for (var i = 0; i < list.length; i++) { var t = list[(seed + i) % list.length]; if (!used[t]) { c.push({ text: t, kind: kind, dynamic: !!dyn }); return; } } };
    if (r === "stress" && (ctx.stressUsed || 0) < 2 && w >= 6) add(C.FU.stress, "stress");
    else if (w < ctx.min * 0.5) add(C.FU.more, "more");
    else if (r === "beh") {
      var st = C.star(ans);
      if (!st.situation) add(C.FU.situation, "situation");
      else if (!st.action) add(C.FU.action, "action");
      else if (!st.result) add(C.FU.result, "result");
      else if (!st.learned && w < ctx.max) add(C.FU.learned, "learned");
    } else {
      if (ctx.dynamic && /^(hr|tech|panel|video|tele)$/.test(r)) {
        var tp = C.topic(ans);
        if (tp && w < ctx.max) add(["You mentioned " + tp + ". Can you tell me a little more about that?"], "topic", true);
      }
      if (r === "tech" && !C.hasExample(ans)) add(C.FU.techExample, "example");
      if (/^(hr|panel|video|tele)$/.test(r) && !C.hasExample(ans) && w < ctx.max) add(C.FU.example, "example");
      if ((ctx.cov || 0) < 0.34) add(C.FU.add, "add");
    }
    return c[0] || null;
  };
  /* At most this many follow-ups in one interview, so it keeps moving. */
  C.maxFollowUps = function (n) { return Math.max(1, Math.ceil(n * 0.6)); };

  C.wantsRepeat = function (t) { return /\b(repeat|say (it|that) again|pardon|come again|once more|didn'?t (get|catch|understand|hear))\b/i.test(String(t || "")) && C.words(t) <= 12; };
  C.saysYes = function (t) { return /\b(yes|yeah|yep|sure|ok|okay|ready|let'?s|go ahead|of course|please|start|begin)\b/i.test(String(t || "")); };
  C.hasQuestion = function (t) { var l = C.norm(t); if (C.words(l) < 3) return false; return !/^(no|nothing|no questions?|not really|no sir|no madam|no thank you|thank you|nope)\b/.test(l); };

  /* When to treat a pause as the end of the answer, in seconds. */
  C.silenceFor = function (w, min, round) { if (w < 3) return 6; var base = round === "stress" ? 2.6 : 3.2; return w < min * 0.5 ? base + 1.3 : base; };

  /* A prompt for the phone's own AI model (Chrome's built-in one, when the phone has it). */
  C.aiPrompt = function (question, answer, round) {
    return "You are a polite Indian campus placement interviewer in a " + round + " round. You asked: \"" + question + "\". The student answered: \"" +
      String(answer).slice(0, 900) + "\". Ask ONE short, natural follow-up question (at most 20 words) that digs into what the student said. Reply with the question only.";
  };
  C.cleanAI = function (t) {
    var s = String(t || "").replace(/^["'\s]+|["'\s]+$/g, "").replace(/\s+/g, " ").split(/(?<=\?)\s/)[0];
    if (!/\?$/.test(s) || C.words(s) < 4 || C.words(s) > 24 || /[<>{}\[\]]|http|www\./i.test(s)) return "";
    return s;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = C; else root.LiveCore = C;
})(this);
