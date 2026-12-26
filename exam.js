/* Communicative English Lab end examination: student page.
   This page only shows the student's own question set and sends answers and recordings
   to the teacher's private exam server. It never receives, works out or shows a mark. */
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const qs = new URLSearchParams(location.search);
const SID = (qs.get("s") || "").trim();
const API = /^[A-Za-z0-9_-]{20,120}$/.test(SID) ? "https://script.google.com/macros/s/" + SID + "/exec" : "";
const app = $("#app");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const SS = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { sessionStorage.removeItem(k); } catch (e) {} } };

/* element builder: text only, never HTML from data */
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k === "on") for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k in e && typeof v !== "string") e[k] = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
/* "**word**" -> bold, safely */
function rich(s) { return String(s).split(/\*\*(.+?)\*\*/).map((x, i) => i % 2 ? el("b", null, x) : x); }
const words = s => (String(s).trim().match(/[A-Za-z0-9'’-]+/g) || []).length;
const FILLERS = /\b(um+|uh+|er+m?|ah+|hmm+|like|you know|actually|basically|i mean|so yeah)\b/gi;

let S = null;        // start reply
let cred = null;     // {roll, code}
let tabs = 0, pastes = 0, pasteChars = 0, clockOff = 0, curSec = "";
document.addEventListener("visibilitychange", () => { if (document.hidden && curSec) tabs++; });

async function call(o, tries = 4) {
  if (!API) return { ok: false, err: "link" };
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(API, { method: "POST", body: JSON.stringify(Object.assign({}, cred, o)) });
      const j = await r.json();
      if (j && j.err === "busy" && i < tries - 1) { await sleep(1200 * (i + 1)); continue; }
      return j || { ok: false, err: "net" };
    } catch (e) { if (i === tries - 1) return { ok: false, err: "net" }; await sleep(1500 * (i + 1)); }
  }
  return { ok: false, err: "net" };
}
const ERR = {
  link: "This exam link is incomplete. Ask your examiner for the exam link.",
  closed: "The exam is not open now. Wait for your examiner to open it.",
  code: "That exam code is not right. Check it with your examiner.",
  roll: "This roll number is not on the exam list. Check it, or tell your examiner.",
  paper: "Your question paper is not ready yet. Tell your examiner.",
  section: "This section is not open now. Tell your examiner.",
  done: "You have already submitted this section.",
  net: "The exam server could not be reached. Check the internet connection and try again.",
  busy: "The exam server is busy. Wait a moment and try again.",
  noaudio: "The listening recording is not ready. Tell your examiner.",
  bad: "Something went wrong. Try again, or tell your examiner."
};
const errText = e => ERR[e] || ERR.bad;

/* ---------- login ---------- */
function login(msg) {
  curSec = "";
  const roll = el("input", { type: "text", id: "roll", autocomplete: "off", autocapitalize: "characters", spellcheck: "false" });
  const code = el("input", { type: "text", id: "code", autocomplete: "off", autocapitalize: "characters", spellcheck: "false" });
  const note = el("p", { class: "err", id: "lmsg" }, msg || "");
  const go = el("button", { id: "start", type: "submit" }, "Start the exam");
  const f = el("form", { class: "card", on: { submit: async ev => {
    ev.preventDefault(); note.textContent = ""; go.disabled = true; go.textContent = "Checking…";
    cred = { roll: roll.value.trim(), code: code.value.trim() };
    if (!cred.roll || !cred.code) { note.textContent = "Enter your roll number and the exam code."; go.disabled = false; go.textContent = "Start the exam"; return; }
    await begin(note, go);
  } } },
    el("h2", null, "Sign in"),
    el("p", null, "Enter your roll number and the exam code that your examiner gives you. You will see only your own question set."),
    el("label", { class: "f", for: "roll" }, "Roll number"), roll,
    el("label", { class: "f", for: "code" }, "Exam code"), code,
    el("div", { class: "row", style: "margin-top:14px" }, go), note,
    el("p", { class: "muted" }, "Your answers and recordings go only to your examiner. This page does not show marks during or after the exam."));
  if (!API) { note.textContent = ERR.link; go.disabled = true; }
  app.replaceChildren(f);
}
async function begin(note, go) {
  const r = await call({ a: "start", ua: navigator.userAgent.slice(0, 160) });
  if (!r.ok) {
    if (note) { note.textContent = errText(r.err); go.disabled = false; go.textContent = "Start the exam"; return; }
    SS.del("lx-cred"); return login(errText(r.err));
  }
  S = r; clockOff = (r.now || Date.now()) - Date.now();
  SS.set("lx-cred", cred);
  $("#ttl").textContent = r.title || "End Examination";
  for (const [k, v] of Object.entries((r.saved && r.saved.text) || {})) if (draft(k) == null) setDraft(k, v);
  savedKeys = new Set((r.saved && r.saved.keys) || []);
  home();
}

/* ---------- drafts (this browser) ---------- */
let savedKeys = new Set();
const dkey = k => "lx:" + S.exam + ":" + S.roll + ":" + k;
const draft = k => LS.get(dkey(k));
const setDraft = (k, v) => LS.set(dkey(k), v);
const dirty = new Map();   // key -> {sec, text}
function clearDrafts() { try { Object.keys(localStorage).filter(k => k.startsWith("lx:" + S.exam + ":" + S.roll + ":")).forEach(k => localStorage.removeItem(k)); } catch (e) {} }

function who() {
  return el("div", { class: "who" }, el("span", null, S.name || S.roll), el("span", null, "Roll " + S.roll),
    S.branch ? el("span", null, S.branch) : null, S.batch ? el("span", null, "Batch " + S.batch) : null, el("span", null, "Set " + S.set));
}
function home() {
  curSec = "";
  const open = S.sections.filter(s => !(S.status[s] && S.status[s].done));
  const cards = [el("div", { class: "card" }, el("h2", null, "Welcome"), who(),
    el("p", null, "Check that your name and roll number are right. If anything is wrong, tell your examiner before you start."))];
  if (!open.length) cards.push(el("div", { class: "card" }, el("h2", null, "Submitted"),
    el("p", null, "Your answers have been received and are with your examiner. Marks are not shown on this page."),
    el("button", { class: "alt", on: { click: logout } }, "Sign out")));
  for (const s of open) cards.push(el("div", { class: "card" },
    el("h2", null, s === "A" ? "Section A: Language Skills and Professional Writing" : "Section B: Oral Interactive and Professional Communication"),
    el("p", null, s === "A" ? "Questions 1 to 4. You have " + S.minutesA + " minutes from the time you first signed in. Your answers are saved as you work." :
      "Questions 5 to 9. You will record your spoken answers. Use a headset, and allow the microphone when the browser asks."),
    el("button", { on: { click: () => s === "A" ? secA() : secB() } }, "Open Section " + s)));
  app.replaceChildren(...cards);
}
function logout() { SS.del("lx-cred"); S = null; cred = null; login(); }

/* ---------- shared bits ---------- */
function bar(sec) {
  const clock = el("span", { class: "clock", id: "clock" });
  const st = el("span", { class: "muted", id: "saveSt" }, "");
  const b = el("div", { class: "sticky" }, el("div", { class: "row", style: "justify-content:space-between" },
    el("strong", null, "Section " + sec + " · Set " + S.set), clock, st));
  return b;
}
let tickT = 0;
function tick() {
  clearInterval(tickT);
  const start = (S.status.A && S.status.A.started) || Date.now();
  const end = start + S.minutesA * 60000;
  const f = () => {
    const c = $("#clock"); if (!c) return clearInterval(tickT);
    const left = Math.max(0, end - (Date.now() + clockOff));
    const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    c.textContent = "Time left " + m + ":" + String(s).padStart(2, "0");
    if (left <= 0) { clearInterval(tickT); submit("A", true); }
  };
  f(); tickT = setInterval(f, 1000);
}
function status(t, bad) { const s = $("#saveSt"); if (s) { s.textContent = t; s.className = bad ? "err" : "muted"; } }

function field(sec, key, label, opt = {}) {
  const id = "f_" + key.replace(/\W/g, "_");
  const ta = el(opt.line ? "input" : "textarea", { id, class: opt.cls || "", type: opt.line ? "text" : null, spellcheck: "false", autocomplete: "off" });
  ta.value = draft(key) || "";
  const wc = el("div", { class: "wc" });
  const upd = () => { wc.textContent = opt.target ? words(ta.value) + " words (" + opt.target + ")" : ""; };
  ta.addEventListener("input", () => { setDraft(key, ta.value); dirty.set(key, { sec }); upd(); });
  ta.addEventListener("paste", e => { pastes++; try { pasteChars += (e.clipboardData.getData("text") || "").length; } catch (x) {} });
  upd();
  return el("div", null, label ? el("label", { class: "f", for: id }, label) : null, ta, opt.target ? wc : null);
}
function choice(sec, key, name, opts, onPick) {
  const cur = draft(key);
  const box = el("div", { role: "radiogroup" });
  opts.forEach(([val, label]) => {
    const r = el("input", { type: "radio", name, value: val, checked: cur === val });
    r.addEventListener("change", () => { setDraft(key, val); dirty.set(key, { sec }); onPick && onPick(val); });
    box.append(el("label", { class: "opt" }, r, el("span", null, ...(Array.isArray(label) ? label : [label]))));
  });
  if (cur && onPick) setTimeout(() => onPick(cur));
  return box;
}
async function flush(secOnly) {
  const items = [...dirty.entries()].filter(([, v]) => !secOnly || v.sec === secOnly);
  if (!items.length) return true;
  status("Saving…");
  let okAll = true;
  for (const [key, v] of items) {
    const [q, part] = key.split(".");
    const text = draft(key) || "";
    const r = await call({ a: "save", sec: v.sec, q, part, text, meta: { words: words(text), tabs, pastes, pasteChars } });
    if (r.ok) { dirty.delete(key); savedKeys.add(key); }
    else { okAll = false; if (r.err === "done" || r.err === "closed" || r.err === "section") { status(errText(r.err), true); return false; } }
  }
  status(okAll ? "Saved at " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Some answers are not saved yet. They are kept on this computer and will be sent again.", !okAll);
  return okAll;
}
let autoT = 0;
function autosave(sec) { clearInterval(autoT); autoT = setInterval(() => { if (curSec === sec) flush(sec); }, 60000); }
window.addEventListener("beforeunload", e => { if (dirty.size || recBusy) { e.preventDefault(); e.returnValue = ""; } });

async function submit(sec, timeUp) {
  if (!timeUp && !confirm("Submit Section " + sec + "? You cannot change your answers after this.")) return;
  status("Submitting…");
  let ok = await flush(sec);
  for (let i = 0; !ok && i < 3; i++) { await sleep(2000); ok = await flush(sec); }
  if (!ok && !timeUp) { alert("Some answers could not be sent. Check the internet connection and press Submit again."); return; }
  const r = await call({ a: "finish", sec, meta: { tabs, pastes, pasteChars, timeUp: !!timeUp, unsent: dirty.size } });
  if (!r.ok && r.err !== "done") { status(errText(r.err), true); if (!timeUp) alert(errText(r.err)); return; }
  clearInterval(autoT); clearInterval(tickT);
  S.status[sec] = { done: true };
  if (S.sections.every(s => S.status[s] && S.status[s].done)) clearDrafts();
  curSec = "";
  app.replaceChildren(el("div", { class: "card" }, el("h2", null, "Section " + sec + " received"), who(),
    el("p", null, timeUp ? "Time is up. Your answers have been sent to your examiner." : "Your answers have been sent to your examiner."),
    el("p", { class: "muted" }, "Marks are not shown on this page, now or later. Your examiner will announce results in the usual way."),
    el("div", { class: "row" }, el("button", { on: { click: home } }, "Back to the start"), el("button", { class: "alt", on: { click: logout } }, "Sign out"))));
  scrollTo(0, 0);
}

/* ---------- Section A ---------- */
function secA() {
  curSec = "A";
  const P = S.paper;
  const out = [bar("A")];
  // Q1 listening
  const L = P.q1;
  const plays = Number(LS.get(dkey("plays")) || 0);
  const pb = el("button", { id: "play" }, "Play the talk");
  const pz = el("button", { id: "pause", class: "alt hide", type: "button" }, "Pause");
  const pinfo = el("span", { class: "muted", id: "pinfo" });
  const prog = el("progress", { max: 100, value: 0, style: "flex:1 1 160px" });
  let blobUrl = null, au = null, n = plays;
  const showN = () => { pinfo.textContent = "Played " + n + " of " + S.plays + " times."; pb.disabled = n >= S.plays; if (n >= S.plays) pb.textContent = "No plays left"; };
  pb.addEventListener("click", async () => {
    if (au && !au.paused) return;
    pb.disabled = true; pb.textContent = "Loading…";
    if (!blobUrl) {
      const r = await call({ a: "listen", sec: "A", n: n + 1 });
      if (!r.ok) { pb.disabled = false; pb.textContent = "Play the talk"; pinfo.textContent = errText(r.err); return; }
      const bin = atob(r.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      blobUrl = URL.createObjectURL(new Blob([u8], { type: r.mime || "audio/mpeg" }));
    }
    n++; LS.set(dkey("plays"), String(n));
    au = new Audio(blobUrl);
    au.addEventListener("timeupdate", () => { if (au.duration) prog.value = 100 * au.currentTime / au.duration; });
    au.addEventListener("ended", () => { prog.value = 100; pz.classList.add("hide"); pb.textContent = "Play again"; showN(); });
    pz.textContent = "Pause"; pz.classList.remove("hide");
    pb.textContent = "Playing…";
    try { await au.play(); } catch (e) { n--; LS.set(dkey("plays"), String(n)); pz.classList.add("hide"); pb.disabled = false; pb.textContent = "Play the talk"; pinfo.textContent = "The browser blocked the sound. Press Play again."; }
  });
  // Pause and carry on within the same play; it never counts as another play.
  pz.addEventListener("click", async () => {
    if (!au || au.ended) return;
    if (au.paused) { try { await au.play(); pz.textContent = "Pause"; pb.textContent = "Playing…"; } catch (e) { pinfo.textContent = "The browser blocked the sound. Press Carry on again."; } }
    else { au.pause(); pz.textContent = "Carry on"; pb.textContent = "Paused"; }
  });
  showN();
  out.push(el("div", { class: "card", id: "q1" },
    el("h2", null, "Question 1. Listening Comprehension and Note Taking (5 marks)"),
    el("p", null, "You will hear a short talk" + (S.hasListen ? ". You can play it " + S.plays + " times, and pause it while you write" : " twice") + ". Take notes as you listen, then answer all parts."),
    S.hasListen ? el("div", { class: "row" }, pb, pz, prog, pinfo) : el("p", { class: "muted" }, "Your examiner will play the talk for the room."),
    el("h3", null, "1. Make organised notes under these headings"),
    L.headings.map((h, i) => field("A", "q1.n" + i, h)),
    el("h3", null, "2. State the speaker's purpose and main idea in one or two sentences."), field("A", "q1.purpose", ""),
    el("h3", null, "3. Answer in a few words"), L.short.map((q, i) => field("A", "q1.s" + i, q, { line: true })),
    el("h3", null, "4. " + L.inference), field("A", "q1.infer", ""),
    el("h3", null, "5. Summarise the talk in 40 to 50 words."), field("A", "q1.summary", "", { target: "40 to 50" })));
  // Q2 reading
  const R = P.q2;
  out.push(el("div", { class: "card", id: "q2" },
    el("h2", null, "Question 2. Reading Comprehension and Critical Thinking (5 marks)"),
    el("p", null, "Read the passage and answer all parts in your own words."),
    el("div", { class: "passage" }, String(R.passage).split(/\n\s*\n/).map(p => el("p", null, p))),
    R.questions.map((q, i) => field("A", "q2.a" + (i + 1), (i + 1) + ". " + q, { target: i === 5 ? "40 to 50" : i === 6 ? "50 to 60" : "" }))));
  // Q3 resume
  const J = P.q3;
  const adTable = el("table", null, el("tr", null, el("th"), el("th", null, "Option A"), el("th", null, "Option B")),
    [["Role", "role"], ["Organisation", "organisation"], ["Duration", "duration"], ["Work", "work"], ["Requirements", "requirements"]]
      .map(([lab, k]) => el("tr", null, el("th", null, lab), el("td", null, J.A[k]), el("td", null, J.B[k]))));
  out.push(el("div", { class: "card", id: "q3" },
    el("h2", null, "Question 3. Resume and Cover Letter Writing (10 marks)"),
    el("p", null, "Choose one of the two advertisements. The organisations are fictitious."), adTable,
    choice("A", "q3.choice", "q3c", [["A", "Option A: " + J.A.role], ["B", "Option B: " + J.B.role]]),
    field("A", "q3.resume", "1. A one-page resume, tailored to the advertisement. Use standard headings, a simple ATS-friendly layout, action verbs and evidence for each achievement. Write “Candidate” in place of your name.", { cls: "big" }),
    field("A", "q3.cover", "2. A cover letter of 150 to 200 words that links your strengths to at least two of the stated requirements.", { cls: "mid", target: "150 to 200" })));
  // Q4 writing
  const W = P.q4;
  const task = el("div", { id: "q4task" });
  const showTask = v => {
    const t = v === "c" ? W.c.text : W[v];
    task.replaceChildren(el("div", { class: "passage" }, el("p", null, t),
      v === "c" ? el("table", null, W.c.table.map((r, i) => el("tr", null, r.map(c => el(i ? "td" : "th", null, c))))) : null));
  };
  out.push(el("div", { class: "card", id: "q4" },
    el("h2", null, "Question 4. Professional Email, Business and Report Writing (10 marks)"),
    el("p", null, "Answer one of the following in 150 to 200 words, in the correct format."),
    choice("A", "q4.choice", "q4c", [["a", "(a) Email"], ["b", "(b) Business letter"], ["c", "(c) Report"]], showTask), task,
    field("A", "q4.answer", "Your answer", { cls: "big", target: "150 to 200" }),
    field("A", "q4.revision", "After writing, revise your draft. List two changes you made, or two suggestions you accepted or rejected, with a reason for each.", { cls: "mid" })));
  out.push(el("div", { class: "card" }, el("h2", null, "Finish Section A"),
    el("p", null, "Your answers are saved every minute. When you have finished, submit the section. You cannot change your answers after you submit."),
    el("div", { class: "row" }, el("button", { id: "saveA", class: "alt", on: { click: () => flush("A") } }, "Save now"),
      el("button", { id: "submitA", on: { click: () => submit("A") } }, "Submit Section A"))));
  app.replaceChildren(...out);
  tick(); autosave("A"); scrollTo(0, 0);
}

/* ---------- recorder ---------- */
let stream = null, recBusy = false;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function pickMime() {
  if (!window.MediaRecorder) return null;
  for (const m of ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"]) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
  return "";
}
function blobB64(b) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1] || ""); fr.onerror = rej; fr.readAsDataURL(b); }); }
function recorder(sec, key, opt = {}) {
  const max = opt.max || 60, tries = opt.tries || 2;
  let used = Number(draft("rec:" + key) || 0), mr = null, chunks = [], t0 = 0, timer = 0, rec = null, finals = [], pending = null;
  const btn = el("button", { type: "button" }, opt.label || "Record");
  const t = el("span", { class: "t" }, "");
  const st = el("span", { class: "muted" }, savedKeys.has(key) ? "Saved earlier ✓" : "");
  const box = el("div", { class: "rec", "data-key": key }, btn, t, st);
  const retry = el("button", { type: "button", class: "alt hide" }, "Send again");
  box.append(retry);
  const refresh = () => {
    if (used >= tries) { btn.disabled = true; btn.textContent = "Recorded"; }
    else if (used > 0 || savedKeys.has(key)) btn.textContent = "Record again (" + (tries - used) + " left)";
  };
  refresh();
  async function send(p) {
    st.textContent = "Saving…"; st.className = "muted"; retry.classList.add("hide");
    const r = await call(p, 5);
    if (r.ok) { st.textContent = "Saved ✓"; st.className = "ok"; savedKeys.add(key); pending = null; opt.onSaved && opt.onSaved(); }
    else { pending = p; st.textContent = r.err === "net" || r.err === "busy" ? "Not saved yet." : errText(r.err); st.className = "err"; if (r.err === "net" || r.err === "busy") retry.classList.remove("hide"); }
  }
  retry.addEventListener("click", () => pending && send(pending));
  async function start() {
    if (recBusy) { st.textContent = "Stop the other recording first."; return; }
    const mime = pickMime();
    if (mime === null) { st.textContent = "This browser cannot record. Use Microsoft Edge or Google Chrome, or tell your examiner."; st.className = "err"; return; }
    try { if (!stream || !stream.active) stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { st.textContent = "The microphone is blocked. Allow the microphone for this page, then try again."; st.className = "err"; return; }
    chunks = []; finals = [];
    try { mr = new MediaRecorder(stream, Object.assign(mime ? { mimeType: mime } : {}, { audioBitsPerSecond: 32000 })); }
    catch (e) { mr = new MediaRecorder(stream); }
    mr.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    mr.onstop = finish;
    mr.start(1000); recBusy = true; t0 = Date.now();
    if (SR) { try { rec = new SR(); rec.lang = "en-IN"; rec.continuous = true; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = ev => { for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) finals.push(ev.results[i][0].transcript.trim()); };
      rec.onend = () => { if (mr && mr.state === "recording") { try { rec.start(); } catch (x) {} } };
      rec.onerror = () => {};
      rec.start(); } catch (e) { rec = null; } }
    box.classList.add("on"); btn.textContent = "Stop"; st.replaceChildren(el("span", { class: "dot" }), " Recording"); st.className = "muted";
    timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); t.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " / " + Math.floor(max / 60) + ":" + String(max % 60).padStart(2, "0"); if (s >= max) stop(); }, 250);
    opt.onStart && opt.onStart();
  }
  function stop() { clearInterval(timer); if (mr && mr.state === "recording") mr.stop(); }
  async function finish() {
    recBusy = false; box.classList.remove("on");
    const dur = Math.round((Date.now() - t0) / 100) / 10;
    if (rec) { try { rec.onend = null; rec.stop(); } catch (x) {} }
    await sleep(700);   // let the last words arrive
    used++; setDraft("rec:" + key, String(used)); refresh();
    const blob = new Blob(chunks, { type: (mr && mr.mimeType) || "audio/webm" });
    const tr = finals.join(" ").trim(), w = words(tr), f = (tr.match(FILLERS) || []).length;
    const b64 = await blobB64(blob);
    const [q, part] = key.split(".");
    await send({ a: "save", sec, q, part, b64, mime: blob.type, dur, tr, text: opt.text ? opt.text() : "",
      meta: { attempt: used, words: w, wpm: dur > 0 ? Math.round(w * 60 / dur) : 0, fillers: f, speechToText: !!SR, kb: Math.round(blob.size / 1024), tabs } });
    opt.onDone && opt.onDone();
  }
  btn.addEventListener("click", () => (mr && mr.state === "recording") ? stop() : start());
  box.start = start; box.stop = stop;
  return box;
}
function countdown(sec, label, onEnd) {
  const b = el("button", { type: "button", class: "alt" }, label), t = el("span", { class: "t" }), skip = el("button", { type: "button", class: "alt hide" }, "I'm ready");
  let id = 0, done = false;
  const end = () => { if (done) return; done = true; clearInterval(id); t.textContent = ""; skip.classList.add("hide"); b.disabled = true; onEnd && onEnd(); };
  b.addEventListener("click", () => { b.disabled = true; skip.classList.remove("hide"); const e = Date.now() + sec * 1000;
    id = setInterval(() => { const l = Math.ceil((e - Date.now()) / 1000); t.textContent = "Preparation: " + l + " s"; if (l <= 0) end(); }, 200); });
  skip.addEventListener("click", end);
  return el("div", { class: "row" }, b, t, skip);
}
function say(text) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "en-IN"; u.rate = .95; speechSynthesis.speak(u); } catch (e) {} }

/* ---------- Section B ---------- */
function secB() {
  curSec = "B";
  const P = S.paper, out = [bar("B")];
  if (!SR) out.push(el("div", { class: "card" }, el("p", { class: "muted" }, "This browser does not turn speech into text. Microsoft Edge and Google Chrome both do. Your recordings are still saved, and your examiner will listen to them.")));
  // Q5
  const F = P.q5;
  out.push(el("div", { class: "card", id: "q5" },
    el("h2", null, "Question 5. Phonetics, Pronunciation and Spoken Fluency (5 marks)"),
    el("h3", null, "1. Read each transcription aloud, then write the word in ordinary spelling."),
    F.ipa.map((w, i) => el("div", { style: "margin:10px 0" }, el("div", { class: "ipa" }, w), recorder("B", "q5.ipa" + i, { max: 8, label: "Record the word" }), field("B", "q5.sp" + i, "Spelling", { line: true }))),
    el("h3", null, "2. Read these sentences aloud with correct word stress."),
    F.stress.map((s, i) => el("div", null, el("p", null, ...rich(s)), recorder("B", "q5.st" + i, { max: 15 }))),
    el("h3", null, "3. Say this sentence first as a statement, then as a surprised question."),
    el("p", { class: "passage" }, "“" + F.tone + "”"),
    el("p", null, "As a statement:"), recorder("B", "q5.tn0", { max: 8 }),
    el("p", null, "As a surprised question:"), recorder("B", "q5.tn1", { max: 8 }),
    el("h3", null, "4. Speak for one minute on one topic, after 30 seconds of preparation."),
    (() => {
      const r = recorder("B", "q5.talk", { max: 75, label: "Start speaking", text: () => draft("q5.topic") || "" });
      const prep = countdown(30, "Start my 30 seconds", () => r.start());
      return el("div", null, choice("B", "q5.topic", "q5t", F.topics.map(t => [t, t])), prep, r, el("p", { class: "muted" }, "Recording starts by itself when preparation ends. Speak for about one minute, then press Stop."));
    })()));
  // Q6
  const E = P.q6;
  const sit = el("div");
  out.push(el("div", { class: "card", id: "q6" },
    el("h2", null, "Question 6. Etiquette, Netiquette and Personal Branding (5 marks)"),
    el("p", null, "Answer Part 1 and Part 2 orally. You have two minutes to prepare."),
    el("h3", null, "Part 1. Respond to one situation. Say what you would do, and the exact words you would use."),
    choice("B", "q6.choice", "q6c", [["a", ["(a) ", E.situations.a]], ["b", ["(b) ", E.situations.b]]]),
    countdown(120, "Start my 2 minutes", null),
    recorder("B", "q6.p1", { max: 120, text: () => draft("q6.choice") || "" }),
    el("h3", null, "Part 2. " + E.brand),
    recorder("B", "q6.p2", { max: 90 }), sit));
  // Q7
  const G = P.q7;
  out.push(el("div", { class: "card", id: "q7" },
    el("h2", null, "Question 7. Group Discussion and Debate Techniques (10 marks)"),
    el("p", null, "Your examiner will put you in a group of 6 to 8, and assign one activity: 2 minutes to prepare and 12 minutes to speak. There is nothing to record on this page for Question 7."),
    el("h3", null, "Group discussion topics"), el("ul", null, G.gd.map(x => el("li", null, x))),
    el("h3", null, "Debate motions"), el("ul", null, G.debate.map(x => el("li", null, x))),
    el("p", { class: "muted" }, "Support your points with reasons or examples, respond to other speakers, and help the group reach a conclusion.")));
  // Q8
  const up = el("input", { type: "file", id: "slides", accept: ".pdf,.ppt,.pptx,image/*" }), upSt = el("span", { class: "muted" }, savedKeys.has("q8.slides") ? "Uploaded earlier ✓" : "");
  up.addEventListener("change", async () => {
    const f = up.files[0]; if (!f) return;
    if (f.size > 8 * 1024 * 1024) { upSt.textContent = "That file is over 8 MB. Save a smaller PDF and try again."; upSt.className = "err"; return; }
    upSt.textContent = "Uploading…"; upSt.className = "muted";
    const r = await call({ a: "save", sec: "B", q: "q8", part: "slides", b64: await blobB64(f), mime: f.type || "application/octet-stream", text: f.name.slice(0, 120), meta: { kb: Math.round(f.size / 1024) } }, 5);
    upSt.textContent = r.ok ? "Uploaded ✓" : errText(r.err); upSt.className = r.ok ? "ok" : "err";
  });
  out.push(el("div", { class: "card", id: "q8" },
    el("h2", null, "Question 8. Public Speaking and Presentations (10 marks)"),
    el("p", null, "Give a 4-minute presentation on one topic, followed by 1 to 2 minutes of questions. Use 3 to 5 slides, or a poster or hand-drawn chart. Include an opening, two or three main points and a conclusion. Name at least two sources, and be ready to explain how you checked them."),
    choice("B", "q8.topic", "q8t", P.q8.map(t => [t, t])),
    el("label", { class: "f", for: "slides" }, "Your slides or a photo of your chart (optional, PDF, PowerPoint or picture, up to 8 MB)"), el("div", { class: "row" }, up, upSt),
    field("B", "q8.sources", "Your two sources, and how you checked them"),
    el("p", null, "Start recording when your examiner asks you to begin. Keep it running through the questions, then press Stop."),
    recorder("B", "q8.talk", { max: 420, label: "Start my presentation", tries: 2, text: () => draft("q8.topic") || "" })));
  // Q9
  const J = P.q9, ad = S.paper.q3;
  const qbox = el("div");
  const pageMode = S.interview !== "live";
  out.push(el("div", { class: "card", id: "q9" },
    el("h2", null, "Question 9. Interview Skills and Mock Interviews (10 marks)"),
    el("p", null, "A 5-minute mock interview for the role you chose in Question 3."),
    choice("B", "q9.role", "q9r", [["A", "Option A: " + ad.A.role + ", " + ad.A.organisation], ["B", "Option B: " + ad.B.role + ", " + ad.B.organisation]]),
    pageMode ? el("p", null, "The page asks five questions, one at a time. Press “Hear the question”, then record your answer. Each answer can be up to 2 minutes.")
             : el("p", null, "Your examiner will interview you. Start recording when the interview begins, and press Stop when it ends."),
    qbox));
  if (pageMode) J.forEach((q, i) => qbox.append(el("div", { style: "margin:12px 0" }, el("p", null, el("b", null, "Question " + (i + 1) + ". "), q),
    el("div", { class: "row" }, el("button", { type: "button", class: "alt", on: { click: () => say(q) } }, "Hear the question")),
    recorder("B", "q9.a" + i, { max: 120, text: () => draft("q9.role") || "" }))));
  else qbox.append(recorder("B", "q9.live", { max: 480, label: "Start the interview recording", text: () => draft("q9.role") || "" }));
  out.push(el("div", { class: "card" }, el("h2", null, "Finish Section B"),
    el("p", null, "Each recording is sent as soon as you press Stop. Check that each one says “Saved ✓”, then submit the section."),
    el("div", { class: "row" }, el("button", { class: "alt", on: { click: () => flush("B") } }, "Save typed answers"),
      el("button", { id: "submitB", on: { click: () => { if (recBusy) return alert("Stop the recording first."); submit("B"); } } }, "Submit Section B"))));
  app.replaceChildren(...out);
  autosave("B"); scrollTo(0, 0);
}

/* ---------- boot ---------- */
const saved = SS.get("lx-cred");
if (saved && saved.roll && saved.code && API) { cred = saved; begin(null, null); } else login();
})();
