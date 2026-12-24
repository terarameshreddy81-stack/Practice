/* RR, the Wisdom & Words chat guide: the chat screen. Answers come from rr-core.js. RR speaks each answer with the
   recorded file in rr-voice/ (RR's own cloned voice) when there is one, and with the device's voice otherwise.
   Nothing the student types or says is sent anywhere: matching happens on the phone. Speaking to RR uses the
   browser's speech recognition (in Chrome, Google's speech service hears the words). */
(function () {
  "use strict";
  var C = window.RRCore, $ = function (id) { return document.getElementById(id); };
  var LS = (function () { try { return window.localStorage; } catch (e) { return { getItem: function () { return null; }, setItem: function () {} }; } })();
  var voiceMap = {}, soundOn = LS.getItem("rr.sound") !== "off", audio = null, tipN = 0, started = false;

  fetch("rr-voice/voice.json?v=" + Date.now().toString().slice(0, -5)).then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (j) { voiceMap = (j && j.lines) || {}; note(); }).catch(function () { note(); });

  function note() {
    var n = Object.keys(voiceMap).length, all = C.voiceLines().length;
    $("vnote").textContent = !soundOn ? "RR's voice is off." : n >= all ? "RR speaks in his own voice." :
      n ? "RR speaks in his own voice for most answers, and in your phone's voice for the rest." : "For now RR speaks in your phone's voice. His own voice is on the way.";
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function scroll() { var l = $("log"); l.scrollTop = l.scrollHeight; }

  function stop() {
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    if (window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
  }
  function deviceSay(text) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    var u = new SpeechSynthesisUtterance(text), vs = speechSynthesis.getVoices() || [];
    var pick = function (re) { return vs.find(function (v) { return re.test(v.lang) && /male|ravi|hemant|prabhat|rishi|madhur|en-in-x-end|en-in-x-ene/i.test(v.name) && !/female/i.test(v.name); }) ||
      vs.find(function (v) { return re.test(v.lang); }); };
    var v = pick(/^en[-_]IN/i) || pick(/^en[-_]GB/i) || pick(/^en/i);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-IN";
    u.rate = 0.98; speechSynthesis.speak(u);
  }
  function say(id, text) {
    stop(); if (!soundOn || !text) return;
    var f = voiceMap[id];
    if (f) {
      audio = new Audio("rr-voice/" + f);
      audio.play().catch(function () { deviceSay(text); });
    } else deviceSay(text);
  }

  function add(who, html) {
    var row = document.createElement("div"); row.className = "row " + who;
    row.innerHTML = (who === "rr" ? '<img src="logo.jpg" alt="">' : "") + '<div class="bub">' + html + "</div>";
    $("msgs").appendChild(row); scroll(); return row;
  }
  function chips(list) {
    var old = document.querySelectorAll(".chips"); for (var i = 0; i < old.length; i++) old[i].remove();
    if (!list || !list.length) return;
    var d = document.createElement("div"); d.className = "chips";
    list.forEach(function (id) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = C.chipLabel(id);
      b.onclick = function () { user(C.chipLabel(id), id); };
      d.appendChild(b);
    });
    $("msgs").appendChild(d); scroll();
  }
  function reply(id) {
    var a = C.answer(id, id === "tip" ? tipN++ : null);
    var t = add("rr", '<span class="typing">…</span>'); t.querySelector(".bub").classList.add("typing");
    setTimeout(function () {
      var b = t.querySelector(".bub"); b.classList.remove("typing");
      b.innerHTML = esc(a.text) + '<button class="say" type="button" aria-label="Hear this again" title="Hear this again"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg></button>' +
        (a.open ? '<br><a class="open" href="' + esc(a.open.url) + '">Open ' + esc(a.open.name) + "</a>" : "");
      b.querySelector(".say").onclick = function () { var was = soundOn; soundOn = true; say(a.id, a.text); soundOn = was; };
      say(a.id, a.text); chips(a.chips); scroll();
      try { LS.setItem("rr.last", a.id); } catch (e) {}
    }, 450);
  }
  function user(text, id) {
    text = String(text || "").trim(); if (!text) return;
    add("me", esc(text)); reply(id || C.match(text));
  }

  $("f").onsubmit = function (e) { e.preventDefault(); var q = $("q"); user(q.value); q.value = ""; };
  $("sound").onclick = function () { soundOn = !soundOn; LS.setItem("rr.sound", soundOn ? "on" : "off"); this.setAttribute("aria-pressed", soundOn); this.textContent = soundOn ? "Voice on" : "Voice off"; if (!soundOn) stop(); note(); };
  $("sound").setAttribute("aria-pressed", soundOn); $("sound").textContent = soundOn ? "Voice on" : "Voice off";

  function begin(withSound) {
    if (started) return; started = true;
    if (!withSound === soundOn) $("sound").click();
    $("welcome").remove(); reply("hello"); $("q").focus({ preventScroll: true });
  }
  $("go").onclick = function () { begin(true); };
  $("quiet").onclick = function () { begin(false); };

  // Speaking to RR.
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    var mic = $("mic"), rec = null, micWarned = false; mic.hidden = false;
    mic.onclick = function () {
      if (rec) { rec.stop(); return; }
      stop();
      try { rec = new SR(); } catch (e) { mic.hidden = true; return; }
      rec.lang = "en-IN"; rec.interimResults = true; rec.maxAlternatives = 1;
      var said = "";
      rec.onresult = function (ev) { said = ""; for (var i = 0; i < ev.results.length; i++) said += ev.results[i][0].transcript; $("q").value = said; };
      rec.onerror = function (ev) { if (ev.error === "not-allowed" || ev.error === "service-not-allowed" || ev.error === "audio-capture") { if (!micWarned) { micWarned = true; add("rr", esc(C.answer("mic").text)); } else $("q").placeholder = "The microphone is off. Type to RR instead."; } };
      rec.onend = function () { mic.classList.remove("on"); rec = null; if (said.trim()) { $("q").value = ""; user(said); } };
      mic.classList.add("on"); rec.start();
    };
  }
  window.RRChat = { user: user, reply: reply, voices: function () { return voiceMap; } };
})();
