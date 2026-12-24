/* Wisdom & Words: the live mock interview (mock.html). RR's talking photo greets the student, asks each question
   aloud, listens to the spoken answer, reacts, asks a follow-up when the answer needs one, and closes the interview.
   The answers then go through the same score card and the same "send to teacher" link as the self-paced interview.
   Speaking uses RR's own recorded voice (mock-voice/) when a line has a recording, and the phone's voice otherwise.
   Listening uses the browser's speech recognition (in Chrome, Google's speech service hears the words). The camera
   picture stays on the phone: it is shown to the student only and never recorded or sent. */
(function () {
  "use strict";
  var L = window.LiveCore, W = window.WWI, $ = function (s) { return document.querySelector(s); };
  if (!L || !W) return;
  var R = W.R, ls = W.ls, esc = W.esc, show2 = W.show2, scoreQ = W.scoreQ, finish = W.finish, formLink = W.formLink, drawRes = W.drawRes;
  W.vMap.live = "#vLive";
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var voice = {}, face = null, token = 0, seed = Math.floor(Math.random() * 97), fuCount = 0, stressUsed = 0, usedFU = {};
  var actx = null, analyser = null, audio = null, camStream = null, camOn = true, wake = null, typing = false, micDenied = false, callT0 = 0, callTick = null;
  var LSK = "wwi-style";

  fetch("mock-voice/voice.json?v=" + Date.now().toString().slice(0, -5)).then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (j) { voice = (j && j.lines) || {}; }).catch(function () {});
  var dynamic = function () { return !Object.keys(voice).length; }; // the student's own words may be spoken back only in one voice

  /* ---------- interview style on the setup screen ---------- */
  var saved = ls.get(LSK, "live");
  document.querySelectorAll('input[name="lvm"]').forEach(function (r) {
    r.checked = r.value === saved;
    r.addEventListener("change", function () { if (r.checked) ls.set(LSK, r.value); });
  });
  var vidOpt = document.getElementById("lvVidOpt");
  if (vidOpt) { vidOpt.checked = ls.get("wwi-video", true) !== false; vidOpt.addEventListener("change", function () { ls.set("wwi-video", vidOpt.checked); }); }
  function on() { var r = document.querySelector('input[name="lvm"]:checked'); return !!r && r.value === "live"; }

  /* ---------- RR speaks ---------- */
  var vcache = null;
  function pickVoice() {
    if (vcache) return vcache;
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    var male = /male|ravi|hemant|prabhat|rishi|madhur|en-in-x-end|en-in-x-ene|aaron|daniel|arthur|google uk english male/i;
    var p = function (re, m) { return vs.find(function (v) { return re.test(v.lang) && (!m || (male.test(v.name) && !/female/i.test(v.name))); }); };
    vcache = p(/^en[-_]IN/i, 1) || p(/^en[-_]IN/i) || p(/^en[-_]GB/i, 1) || p(/^en[-_]GB/i) || p(/^en/i) || null;
    return vcache;
  }
  if (window.speechSynthesis) try { speechSynthesis.onvoiceschanged = function () { vcache = null; }; } catch (e) {}
  function caption(t) { $("#lvCap").innerHTML = t ? "<span>" + esc(t) + "</span>" : ""; }
  function talk(onOff) { $("#lvStage").classList.toggle("talk", onOff); if (face) face.speaking(onOff); if (onOff) state("RR is speaking", false); }
  function stopVoice() {
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    if (window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
    talk(false);
  }
  function deviceSay(text, my) {
    return new Promise(function (res) {
      var parts = String(text).match(/[^.!?]+[.!?]*/g) || [text], i = 0;
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { setTimeout(res, 600 + L.words(text) * 330); return; }
      (function next() {
        if (my !== token || i >= parts.length) { res(); return; }
        var u = new SpeechSynthesisUtterance(parts[i++].trim()), v = pickVoice(), done = false;
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-IN";
        u.rate = 0.96; u.pitch = 0.95;
        var guard = setTimeout(fin, 2500 + L.words(u.text) * 520);
        function fin() { if (done) return; done = true; clearTimeout(guard); next(); }
        u.onend = fin; u.onerror = fin;
        speechSynthesis.speak(u);
      })();
    });
  }
  function clipSay(file, text, my) {
    return new Promise(function (res) {
      var a = new Audio("mock-voice/" + file), raf = 0, done = false, buf = null;
      audio = a;
      function fin(ok) { if (done) return; done = true; cancelAnimationFrame(raf); if (face) face.setLevel(null); if (ok) res(); else deviceSay(text, my).then(res); }
      try {
        if (actx) { var s = actx.createMediaElementSource(a); s.connect(analyser); buf = new Uint8Array(analyser.fftSize); }
      } catch (e) { buf = null; }
      (function loop() {
        if (buf && face) { analyser.getByteTimeDomainData(buf); var sum = 0; for (var i = 0; i < buf.length; i++) { var d = (buf[i] - 128) / 128; sum += d * d; } face.setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4.2)); }
        raf = requestAnimationFrame(loop);
      })();
      a.onended = function () { fin(true); }; a.onerror = function () { fin(false); };
      a.play().catch(function () { fin(false); });
    });
  }
  function say(text, my) {
    if (my !== token) return Promise.resolve();
    caption(text); talk(true);
    var f = voice[L.key(text)];
    return (f ? clipSay(f, text, my) : deviceSay(text, my)).then(function () { talk(false); });
  }
  async function sayAll(list, my) { for (var i = 0; i < list.length; i++) { if (my !== token) return; await say(list[i], my); } }

  /* ---------- RR listens ---------- */
  var rec = null, recWant = false, sess = [], before = "", onWords = null;
  function sessText() { var a = sess.slice(); for (var i = a.length - 1; i > 0; i--) if (a[i].indexOf(a[i - 1]) === 0) a.splice(i - 1, 1); return a.join(" "); } // Android repeats earlier words in each result
  function recStart() {
    if (!SR || micDenied || rec) return;
    var r = new SR(); r.lang = "en-IN"; r.continuous = true; r.interimResults = true; rec = r; sess = [];
    r.onresult = function (e) {
      var fin = [], interim = "";
      for (var i = 0; i < e.results.length; i++) { var x = e.results[i]; if (x.isFinal) fin.push(x[0].transcript.trim()); else interim += x[0].transcript; }
      sess = fin; if (onWords) onWords(interim.trim());
    };
    r.onerror = function (e) {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { micDenied = true; recWant = false; showType("The microphone isn't allowed, so please type your answers below. To speak, allow the microphone for this site in your browser settings and start again."); }
      else if (e.error === "audio-capture") { micDenied = true; recWant = false; showType("No microphone was found, so please type your answers below."); }
    };
    r.onend = function () {
      before = (before + " " + sessText()).trim(); sess = []; rec = null;
      if (recWant) setTimeout(function () { if (recWant) recStart(); }, 150);
    };
    try { r.start(); } catch (e) { rec = null; }
  }
  function recStop() { recWant = false; before = (before + " " + sessText()).trim(); sess = []; if (rec) { try { rec.stop(); } catch (e) {} } }
  function heardText() { return (before + " " + sessText()).replace(/\s+/g, " ").trim(); }
  function showType(msg) {
    typing = true; $("#lvType").hidden = false; $("#lvTypeBtn").hidden = true;
    if (msg) $("#lvMsg").textContent = msg;
  }
  function state(t, listen) { var s = $("#lvState"); s.textContent = t; s.classList.toggle("listen", !!listen); }

  function listen(o, my) {
    return new Promise(function (res) {
      before = ""; sess = []; var interim = "", heard = false, t0 = performance.now(), last = t0, nudged = 0, ended = false, busy = false;
      $("#lvType").value = ""; $("#lvHeard").innerHTML = ""; $("#lvSil").style.width = "0";
      var all = function () { return (heardText() + " " + interim + " " + $("#lvType").value).replace(/\s+/g, " ").trim(); };
      onWords = function (it) { interim = it; heard = true; last = performance.now(); draw(); };
      function draw() { var h = heardText(); $("#lvHeard").innerHTML = h || interim ? esc(h) + (interim ? " <em>" + esc(interim) + "</em>" : "") : ""; }
      $("#lvType").oninput = function () { heard = true; last = performance.now(); };
      if (o.ready && typing) $("#lvType").hidden = true;
      function go() { state(o.ready && typing ? "Tap the button when you are ready." : typing && !o.label ? "Your turn. Type your answer." : o.label || "Your turn. Speak your answer.", true); if (face) face.listening(true); if (!typing) { recWant = true; recStart(); } }
      go();
      $("#lvDone").disabled = false; $("#lvRepeat").disabled = !o.repeat;
      var iv = setInterval(async function () {
        if (ended || busy) return;
        if (my !== token) return finish("cancel");
        var now = performance.now(), w = L.words(all()), el = (now - t0) / 1000;
        if (o.clock) drawClock(el, o.limit);
        if (heard && w > 0) {
          var sil = (now - last) / 1000, need = o.silence || L.silenceFor(w, o.min || 40, W.S.round);
          $("#lvSil").style.width = Math.min(100, sil / need * 100) + "%";
          if (!typing && sil >= need && (w >= 3 || o.short)) return finish("silence");
        } else if (o.nudge && !typing) {
          if (el > 12 && nudged === 0) { nudged = 1; busy = true; recStop(); await say(L.nudge, my); busy = false; if (my === token) { recWant = true; recStart(); } return; }
          if (el > 28 && nudged === 1) { nudged = 2; busy = true; recStop(); await say(L.offerRepeat, my); busy = false; if (my === token) { recWant = true; recStart(); } return; }
        }
        if (o.short && !heard && el > o.limit) return finish("none");
        if (el > o.limit) return finish("time");
        if (nudged === 2 && L.wantsRepeat(all())) return finish("repeat");
      }, 200);
      $("#lvDone").onclick = function () { finish("done"); };
      $("#lvRepeat").onclick = function () { finish("repeat"); };
      $("#lvReady").onclick = function () { finish("ready"); };
      function finish(why) {
        if (ended) return; ended = true; clearInterval(iv); recStop(); onWords = null; if (o.ready && typing) $("#lvType").hidden = false;
        var text = all(); // the last unfinished words count too
        $("#lvDone").disabled = true; $("#lvRepeat").disabled = true; $("#lvSil").style.width = "0";
        if (face) face.listening(false);
        state("RR is speaking", false);
        res({ text: why === "repeat" && nudged === 2 ? "" : text, secs: (performance.now() - t0) / 1000, why: why });
      }
    });
  }
  function drawClock(el, lim) {
    var left = lim - el, a = Math.abs(left), c = $("#lvClock");
    c.textContent = (left < 0 ? "+" : "") + Math.floor(a / 60) + ":" + String(Math.floor(a % 60)).padStart(2, "0") + (left < 0 ? " over" : " left");
    c.classList.toggle("over", left < 0);
  }

  /* ---------- the phone's own AI model, when there is one (Chrome's built-in model) ---------- */
  var aiSess = null, aiNo = false;
  function within(p, ms) { return Promise.race([p, new Promise(function (_, j) { setTimeout(function () { j(new Error("slow")); }, ms); })]); }
  async function aiFollowUp(q, ans) {
    if (aiNo || !dynamic()) return null;
    var LM = window.LanguageModel;
    if (!LM || !LM.availability) { aiNo = true; return null; }
    try {
      if (!aiSess) { var av = await within(LM.availability(), 1500); if (av !== "available") { aiNo = true; return null; } aiSess = await within(LM.create(), 5000); }
      var t = L.cleanAI(await within(aiSess.prompt(L.aiPrompt(q.text, ans, R[W.S.round].name)), 7000));
      return t && !usedFU[t] ? { text: t, kind: "ai", dynamic: true } : null;
    } catch (e) { return null; }
  }

  /* ---------- camera (shown to the student only) ---------- */
  function camLabel() { $("#lvCam").textContent = camOn ? "Turn off my video" : "Turn on my video"; }
  async function camStart() {
    var v = $("#lvSelf"), off = $("#lvSelfOff");
    camLabel();
    if (!camOn || W.S.round === "tele") { off.innerHTML = "Your video is off<br>Tap to turn on"; off.hidden = false; v.hidden = true; return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camOn = false; camLabel(); off.innerHTML = "This browser can't show your video"; off.hidden = false; v.hidden = true; return; }
    off.innerHTML = "Turning on your video…"; off.hidden = false;
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 640 } }, audio: false });
      if (!camOn) { camStop(); return; }
      v.srcObject = camStream; v.hidden = false; off.hidden = true; try { await v.play(); } catch (e) {}
    } catch (e) {
      camOn = false; camLabel(); v.hidden = true; off.hidden = false;
      off.innerHTML = "Camera not allowed<br>Allow it in your browser, then tap here";
      $("#lvMsg").textContent = $("#lvMsg").textContent || "To see your video, allow the camera for this site in your browser settings, then tap Turn on my video.";
    }
  }
  function camStop() { if (camStream) { camStream.getTracks().forEach(function (t) { t.stop(); }); camStream = null; } var v = $("#lvSelf"); v.srcObject = null; v.hidden = true; $("#lvSelfOff").innerHTML = "Your video is off<br>Tap to turn on"; $("#lvSelfOff").hidden = false; }
  function camToggle() { camOn = !camOn; ls.set("wwi-video", camOn); if (vidOpt) vidOpt.checked = camOn; camLabel(); if (camOn) camStart(); else camStop(); }
  $("#lvCam").addEventListener("click", camToggle);
  $("#lvSelfBox").addEventListener("click", camToggle);
  $("#lvTypeBtn").addEventListener("click", function () { recStop(); showType(""); $("#lvType").focus(); });

  /* ---------- the interview ---------- */
  function steps(i) { $("#lvSteps").innerHTML = W.S.qs.map(function (_, j) { return '<i class="' + (j < i ? "done" : j === i ? "on" : "") + '"></i>'; }).join(""); }
  function start() {
    camOn = vidOpt ? vidOpt.checked : true;
    var my = ++token; fuCount = 0; stressUsed = 0; usedFU = {}; typing = false; micDenied = false;
    // sound and speech need this first tap on iPhone
    try { var AC = window.AudioContext || window.webkitAudioContext; if (AC && !actx) { actx = new AC(); analyser = actx.createAnalyser(); analyser.fftSize = 1024; analyser.connect(actx.destination); } if (actx && actx.resume) actx.resume(); } catch (e) { actx = null; }
    try { if (window.speechSynthesis) { var u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
    if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { wake = w; }).catch(function () {});
    W.S.live = true; W.S.qs.forEach(function (q) { q.fu = []; });
    $("#lvRound").textContent = R[W.S.round].name + " · Attempt " + W.S.attempt;
    $("#lvCount").textContent = ""; $("#lvClock").textContent = ""; $("#lvClock").classList.remove("over");
    $("#lvFin").hidden = true; $("#lvMsg").textContent = ""; $("#lvType").hidden = true; $("#lvTypeBtn").hidden = false; $("#lvReady").hidden = true;
    $("#lvDone").hidden = false; $("#lvRepeat").hidden = false; $("#lvEnd").hidden = false; $("#lvCtl").hidden = false;
    var call = W.S.round === "tele"; $("#lvStage").classList.toggle("call", call); $("#lvCall").hidden = !call; $("#lvCam").hidden = call;
    clearInterval(callTick); if (call) { callT0 = Date.now(); callTick = setInterval(function () { var s = Math.floor((Date.now() - callT0) / 1000); $("#lvCallT").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }, 500); }
    if (!face) face = window.LiveFace($("#lvFace"), "interviewer.jpg");
    if (!SR) showType("This browser can't hear speech, so please type your answers below. Chrome on Android, Chrome or Edge on a computer, and Safari on iPhone can hear you.");
    steps(-1); caption(""); state("RR is joining…", false);
    show2("live"); camStart();
    var top = $("#vLive").getBoundingClientRect().top + (window.scrollY || 0) - 6; try { window.scrollTo({ top: top }); } catch (e) {}
    setTimeout(function () { run(my); }, 900);
  }

  async function run(my) {
    await sayAll(L.greeting(W.S.round, new Date()), my); if (my !== token) return;
    $("#lvReady").hidden = false; $("#lvDone").hidden = true;
    var r0 = await listen({ label: "Say yes when you are ready, or tap the button.", limit: typing ? 40 : 12, short: true, silence: 1.4, ready: true }, my);
    $("#lvReady").hidden = true; $("#lvDone").hidden = false; if (my !== token) return;
    await say(L.afterReady[seed % 2], my);
    var n = W.S.qs.length;
    for (var i = 0; i < n; i++) {
      if (my !== token) return;
      W.S.i = i; var q = W.S.qs[i], rr = R[W.S.round];
      steps(i); $("#lvCount").textContent = "Question " + (i + 1) + " of " + n;
      await sayAll(L.lead(i, n, W.S.round, q.who, seed), my);
      await say(q.text, my);
      var opt = { limit: rr.t, min: rr.min, repeat: true, nudge: true, clock: true };
      var a = await listen(opt, my); if (my !== token) return;
      if (a.why === "repeat") { await say(L.repeatLead, my); await say(q.text, my); a = await listen(opt, my); if (my !== token) return; }
      $("#lvClock").textContent = "";
      var main = a.text.trim(); q.secs = Math.min(a.secs, rr.t * 1.6); q.ans = main; q.skipped = !main;
      if (!main) { await say(L.noAnswer[(seed + i) % 2], my); continue; }
      if (a.why === "time") await say(L.timeUp, my);
      var sc = scoreQ(q, W.S.round), hits = (sc.hits || []).filter(Boolean).length, cov = q.pts.length ? hits / Math.min(q.pts.length, 4) : 1;
      var fu = null;
      if (a.why !== "time" && fuCount < L.maxFollowUps(n)) {
        var ruled = L.followUp(main, { round: W.S.round, min: rr.min, max: rr.max, cov: cov, dynamic: dynamic(), seed: seed + i, stressUsed: stressUsed, used: usedFU });
        if (/^(hr|tech|panel|video|tele)$/.test(W.S.round) && L.words(main) >= rr.min * 0.5 && (!ruled || ruled.kind !== "more")) {
          state("RR is thinking", false); var ai = await aiFollowUp(q, main); if (ai) ruled = ai;
        }
        fu = ruled;
      }
      if (fu) {
        fuCount++; usedFU[fu.text] = 1; if (fu.kind === "stress") stressUsed++;
        if (face) face.nod();
        await say(fu.text, my);
        var b = await listen({ limit: Math.max(45, Math.round(rr.t * 0.6)), min: Math.round(rr.min * 0.4), repeat: false, nudge: false, clock: true, label: "Your turn. Answer the follow-up." }, my);
        if (my !== token) return; $("#lvClock").textContent = "";
        var fa = b.text.trim(); q.fu = [{ q: fu.text, a: fa }];
        if (fa) q.ans = main + " " + fa;
        sc = scoreQ(q, W.S.round); hits = (sc.hits || []).filter(Boolean).length; cov = q.pts.length ? hits / Math.min(q.pts.length, 4) : 1;
      }
      if (face) face.nod();
      await say(L.ack(L.quality(L.words(q.ans), rr.min, cov), W.S.round, seed + i), my);
    }
    if (my !== token) return;
    steps(n); $("#lvCount").textContent = "Closing";
    await sayAll(L.closing, my);
    var c = await listen({ label: "Ask RR a question, or say no.", limit: 20, short: true, silence: 2.2 }, my); if (my !== token) return;
    await say(L.hasQuestion(c.text) ? L.closeReplyQ : L.closeReplyNone, my);
    await say(L.thanks, my);
    if (my !== token) return;
    state("Interview over", false); caption("");
    $("#lvDone").hidden = true; $("#lvRepeat").hidden = true; $("#lvTypeBtn").hidden = true; $("#lvType").hidden = true;
    $("#lvEnd").hidden = true; $("#lvFin").hidden = false;
    $("#lvScore").focus({ preventScroll: true }); var fin = $("#lvFin"); if (fin.scrollIntoView) fin.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function closeRoom() {
    token++; stopVoice(); recStop(); camStop(); clearInterval(callTick);
    if (wake) { try { wake.release(); } catch (e) {} wake = null; }
  }
  // The tap that ends the interview opens the score card and sends the score to the teacher's results form, as before.
  function endAndSend(e, a, early) {
    var was = W.S.i; closeRoom();
    W.S.qs.forEach(function (q, j) { if (!q.ans) { q.skipped = true; q.secs = q.secs || 0; } if (early && j > was) q.skipped = !q.ans; });
    W.S.sent = true; finish();
    var fl = formLink(); if (fl) a.href = fl; else { e.preventDefault(); W.S.sent = false; drawRes(); }
  }
  $("#lvScore").addEventListener("click", function (e) { endAndSend(e, $("#lvScore"), false); });
  $("#lvEnd").addEventListener("click", function (e) {
    var b = $("#lvEnd");
    if (b.dataset.sure !== "1") { e.preventDefault(); b.dataset.sure = "1"; b.textContent = "End now? Tap again"; setTimeout(function () { b.dataset.sure = ""; b.textContent = "End interview"; }, 3000); return; }
    b.dataset.sure = ""; b.textContent = "End interview";
    var q = W.S.qs[W.S.i]; if (q && !q.ans) { var t = heardText() || $("#lvType").value.trim(); if (t) q.ans = t; }
    endAndSend(e, b, true);
  });
  window.addEventListener("pagehide", function () { if (!$("#vLive").hidden) closeRoom(); });

  window.LIVE = { on: on, start: start, close: closeRoom, _core: L };
})();
