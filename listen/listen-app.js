/* Listen: Books Read Aloud. Page logic. Needs listen-core.js first. */
(function () {
  "use strict";
  var C = window.ListenCore;
  var $ = function (id) { return document.getElementById(id); };
  var LS = window.localStorage;
  var GLOBAL_OF = {};
  var CDN = {
    kokoro: "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js",
    mammoth: "https://cdn.jsdelivr.net/npm/mammoth@1.13.1/mammoth.browser.min.js",
    pdf: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs",
    pdfWorker: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs",
    lame: "https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js",
    zip: "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
    transformers: "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js",
    rnnoise: "https://cdn.jsdelivr.net/npm/@shiguredo/rnnoise-wasm@2025.1.5/dist/rnnoise.js",
    ort: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/ort.min.js",
    ortDir: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/",
    piperPhon: "https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/dist/piper-DeOu3H9E.js",
    piperWasm: "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize"
  };
  GLOBAL_OF[CDN.lame] = "lamejs"; GLOBAL_OF[CDN.zip] = "JSZip"; GLOBAL_OF[CDN.mammoth] = "mammoth";
  // tests can swap these
  var Loaders = window.ListenLoaders || {
    // pocket-tts-js is kept on this website, because its worker must come from the same site
    pocket: function () { return import(new URL("vendor/pocket-tts-js/index.js", location.href).href); },
    speaker: function () {
      return import(CDN.transformers).then(function (T) {
        var id = "Xenova/wavlm-base-plus-sv";
        return Promise.all([T.AutoFeatureExtractor.from_pretrained(id), T.WavLMForXVector.from_pretrained(id, { dtype: "q8" })]).then(function (x) {
          return { embed: function (pcm16) { return x[0](pcm16).then(function (inp) { return x[1](inp); }).then(function (o) { return Float32Array.from(o.embeddings.data); }); } };
        });
      });
    },
    rnnoise: function () { return import(CDN.rnnoise).then(function (m) { return m.Rnnoise.load(); }); },
    // Piper (free voices for Indian languages): speech sounds from espeak-ng, then the voice model
    piper: function () {
      return Promise.all([import(CDN.piperPhon), loadScript(CDN.ort)]).then(function (x) {
        var mk = x[0].createPiperPhonemize, ort = window.ort;
        ort.env.wasm.wasmPaths = CDN.ortDir; ort.env.wasm.numThreads = 1;
        return {
          phonemize: function (espeak, text) {
            return new Promise(function (res, rej) {
              mk({ print: function (l) { try { res(JSON.parse(l).phoneme_ids); } catch (e) { rej(e); } }, printErr: function (e) { rej(new Error(e)); },
                locateFile: function (f) { return /\.wasm$/.test(f) ? CDN.piperWasm + ".wasm" : /\.data$/.test(f) ? CDN.piperWasm + ".data" : f; } })
                .then(function (m) { m.callMain(["-l", espeak, "--input", JSON.stringify([{ text: text }]), "--espeak_data", "/espeak-ng-data"]); }, rej);
            });
          },
          session: function (buf) { return ort.InferenceSession.create(buf); },
          run: function (sess, ids, cfg) {
            var feeds = {
              input: new ort.Tensor("int64", BigInt64Array.from(ids.map(function (n) { return BigInt(n); })), [1, ids.length]),
              input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
              scales: new ort.Tensor("float32", Float32Array.from([cfg.inference.noise_scale, cfg.inference.length_scale, cfg.inference.noise_w]), [3])
            };
            if (cfg.num_speakers > 1) feeds.sid = new ort.Tensor("int64", BigInt64Array.from([0n]), [1]);
            return sess.run(feeds).then(function (o) { return o.output.data; });
          }
        };
      });
    }
  };
  var SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

  function toast(msg, ms) {
    var t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, ms || 3500);
  }
  function loadScript(src) {
    var g = GLOBAL_OF[src];
    if (g && window[g]) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement("script"), t = setTimeout(function () { rej(new Error("Could not load " + src)); }, 30000);
      s.src = src; s.onload = function () { clearTimeout(t); res(); };
      s.onerror = function () { clearTimeout(t); rej(new Error("Could not load " + src)); };
      document.head.appendChild(s);
    });
  }
  function fmtMin(m) {
    if (m < 1) return "under a minute";
    if (m < 60) return Math.round(m) + " minutes";
    var h = Math.floor(m / 60), r = Math.round(m % 60);
    return h + (h === 1 ? " hour" : " hours") + (r ? " " + r + " minutes" : "");
  }
  function saveBlob(blob, name) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  /* ---------- conversion timer ---------- */
  // How long making audio takes on this device, per second of audio, learnt as it works.
  function rtf(kind) { var v = parseFloat(LS.getItem("listen.rtf." + kind)); return v > 0 ? v : (kind === "cloned" ? 1.2 : 0.6); }
  function learnRtf(kind, genSecs, audioSecs) {
    if (!(audioSecs > 0.5) || !(genSecs > 0)) return;
    var v = genSecs / audioSecs, old = parseFloat(LS.getItem("listen.rtf." + kind));
    LS.setItem("listen.rtf." + kind, String(old > 0 ? old * 0.7 + v * 0.3 : v));
  }
  function estimateSecs(kind, audioMinutes) { return audioMinutes * 60 * rtf(kind); }
  function ConvTimer(id, total, estimate, waveId) {
    var el = $(id), t0 = Date.now(), done = 0, label = "", iv, wave = waveId ? Wave(waveId) : null;
    if (wave) wave.start();
    function draw() {
      var el2 = (Date.now() - t0) / 1000, left = C.etaSecs(el2, done, total, estimate);
      el.textContent = "Timer: " + C.fmtClock(el2) + " so far" + (left !== null ? ", about " + C.fmtClock(left) + " left" : "") + (label ? ". " + label : ".");
    }
    el.classList.remove("hide"); draw(); iv = setInterval(draw, 1000);
    return {
      progress: function (d, l) { done = d; if (l !== undefined) label = l; draw(); },
      feed: function (samples) { if (wave) wave.feed(samples); },
      end: function (text) { clearInterval(iv); if (wave) wave.stop(); el.textContent = text.replace("{t}", C.fmtClock((Date.now() - t0) / 1000)); }
    };
  }

  /* ---------- live "working" wave ---------- */
  // A moving rhythm line that shows the app is busy. When new audio is made, the line follows its loudness.
  function Wave(id) {
    var cv = $(id), ctx = cv && cv.getContext ? cv.getContext("2d") : null, raf = 0, on = false, t = 0, levels = [], feedQ = [];
    function color() { var c = getComputedStyle(cv).color; return c || "#b8891f"; }
    function frame() {
      if (!on || !ctx) return;
      t += 1;
      var w = cv.width = cv.clientWidth * (window.devicePixelRatio || 1), h = cv.height = cv.clientHeight * (window.devicePixelRatio || 1);
      var n = 64, bw = w / n;
      // new level each frame: from real audio when we have it, otherwise a gentle made-up rhythm
      var lv = feedQ.length ? feedQ.shift() : 0.25 + 0.2 * Math.sin(t / 7) + 0.15 * Math.sin(t / 3.1) + 0.1 * Math.random();
      levels.push(Math.max(0.05, Math.min(1, lv))); while (levels.length > n) levels.shift();
      ctx.clearRect(0, 0, w, h); ctx.fillStyle = color();
      for (var i = 0; i < levels.length; i++) {
        var bh = levels[i] * h * 0.9, x = w - (levels.length - i) * bw;
        ctx.fillRect(x + bw * 0.2, (h - bh) / 2, bw * 0.6, bh);
      }
      raf = (window.requestAnimationFrame || function (f) { return setTimeout(f, 33); })(frame);
    }
    return {
      start: function () { if (!cv) return; cv.classList.remove("hide"); if (!on) { on = true; frame(); } },
      stop: function () { on = false; (window.cancelAnimationFrame || clearTimeout)(raf); if (cv) cv.classList.add("hide"); levels = []; feedQ = []; },
      // show the loudness of audio that was just made
      feed: function (samples) {
        if (!samples || !samples.length) return;
        var step = Math.max(1, Math.floor(samples.length / 80));
        for (var i = 0; i < samples.length; i += step) {
          var s2 = 0, k = 0; for (var j = i; j < Math.min(samples.length, i + step); j += 4) { s2 += samples[j] * samples[j]; k++; }
          feedQ.push(Math.min(1, Math.sqrt(s2 / Math.max(1, k)) * 4));
        }
        if (feedQ.length > 400) feedQ.splice(0, feedQ.length - 400);
      },
      get running() { return on; }
    };
  }

  /* ---------- small IndexedDB store ---------- */
  var DB = (function () {
    var p = null;
    function open() {
      if (p) return p;
      p = new Promise(function (res, rej) {
        if (!window.indexedDB) return rej(new Error("no indexedDB"));
        var r = indexedDB.open("listen-app", 1);
        r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
      return p;
    }
    function tx(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction("kv", mode), st = t.objectStore("kv"), out;
          var rq = fn(st); if (rq) rq.onsuccess = function () { out = rq.result; };
          t.oncomplete = function () { res(out); }; t.onerror = function () { rej(t.error); };
        });
      });
    }
    return {
      get: function (k) { return tx("readonly", function (s) { return s.get(k); }).catch(function () { return undefined; }); },
      set: function (k, v) { return tx("readwrite", function (s) { s.put(v, k); }).catch(function () {}); },
      del: function (k) { return tx("readwrite", function (s) { s.delete(k); }).catch(function () {}); },
      keys: function () { return tx("readonly", function (s) { return s.getAllKeys(); }).catch(function () { return []; }); }
    };
  })();

  /* ---------- state ---------- */
  var S = {
    catalog: [], book: null, range: "all", voice: "male", quality: "device", accent: "indian",
    rate: 1, lang: "en", queue: [], idx: 0, playing: false, engine: null, cloned: null, sleepAt: 0, token: 0
  };
  var audio = $("player");

  /* ---------- books ---------- */
  function loadCatalog() {
    return fetch("books/catalog.json", { cache: "no-cache" }).then(function (r) { return r.json(); })
      .then(function (c) { S.catalog = c.books || []; })
      .catch(function () { S.catalog = []; })
      .then(function () { return DB.get("mybooks"); })
      .then(function (mine) { S.mine = mine || []; renderBooks(); fillStudioBooks(); });
  }
  function bookLang(b) { return b.lang || "en"; }
  function bookCard(b) {
    var el = document.createElement("button"); el.className = "book"; el.type = "button";
    el.setAttribute("aria-pressed", S.book && S.book.id === b.id ? "true" : "false");
    el.dataset.id = b.id;
    var voices = (b.voices || []).map(function (v) { return v.name; }).join(", ");
    el.innerHTML = "<b></b><small class=a></small><span class=d></span><small class=p></small>";
    el.querySelector("b").textContent = b.title;
    el.querySelector(".a").textContent = b.author || (b.kind === "mine" ? "On this device" : "");
    el.querySelector(".d").textContent = b.desc || "";
    var bl = C.lang(bookLang(b));
    el.querySelector(".p").textContent = bl.native + (bl.native === bl.name ? "" : " (" + bl.name + ")") + " · " + b.pages + " pages" + (voices ? " · cloned voice: " + voices : "") + (b.kind === "mine" ? " · on this device" : "");
    el.onclick = function () { openBook(b); };
    return el;
  }
  function allBooks() {
    return S.catalog.map(function (b) { return Object.assign({ kind: "site" }, b); })
      .concat((S.mine || []).map(function (b) { return Object.assign({ kind: "mine" }, b); }));
  }
  function renderBooks() {
    var box = $("bookList"); box.innerHTML = "";
    var all = allBooks();
    if (!all.length) { box.innerHTML = '<p class="note">No books yet. Add your own file below.</p>'; return; }
    var L = C.lang(S.lang), nm = L.native === L.name ? L.name : L.native + " (" + L.name + ")";
    var here = all.filter(function (b) { return bookLang(b) === S.lang; });
    var other = all.filter(function (b) { return bookLang(b) !== S.lang; });
    var head = document.createElement("p"); head.className = "note"; head.id = "bookLangNote";
    head.textContent = here.length ? "Books in " + nm + ", " + L.script + " script:" :
      "There are no stories in " + nm + " here yet. You can add your own " + L.name + " file below, or pick a book in another language.";
    box.appendChild(head);
    here.forEach(function (b) { box.appendChild(bookCard(b)); });
    if (other.length) {
      var d = document.createElement("details"); d.className = "otherLangs"; if (!here.length) d.open = true;
      var sm = document.createElement("summary"); sm.textContent = "Books in other languages (" + other.length + ")";
      d.appendChild(sm);
      other.forEach(function (b) { d.appendChild(bookCard(b)); });
      box.appendChild(d);
    }
  }
  // the same story in another language, if the site has it
  function versionIn(book, code) {
    if (!book || !book.work) return null;
    var hit = S.catalog.filter(function (b) { return b.work === book.work && bookLang(b) === code; })[0];
    return hit ? Object.assign({ kind: "site" }, hit) : null;
  }
  function getBook(b) {
    if (b.kind === "mine") return DB.get("book:" + b.id);
    return fetch(b.file, { cache: "no-cache" }).then(function (r) { return r.json(); });
  }
  function openBook(b, quiet) {
    stop();
    return getBook(b).then(function (book) {
      if (!book) { toast("That book could not be opened."); return; }
      S.book = book; S.book.kind = b.kind;
      Array.prototype.forEach.call(document.querySelectorAll(".book"), function (el) {
        el.setAttribute("aria-pressed", el.dataset.id === book.id ? "true" : "false");
      });
      $("setup").classList.remove("hide"); $("playerBar").classList.remove("hide");
      $("bookInfo").textContent = book.title + (book.author ? " · " + book.author : "") + " · " + book.pages.length + " pages";
      $("fromPg").max = $("toPg").max = book.pages.length;
      $("fromPg").value = 1; $("toPg").value = book.pages.length;
      var cs = $("chapSel"); cs.innerHTML = "";
      if (book.chapters && book.chapters.length > 1) {
        $("chapBox").classList.remove("hide");
        cs.appendChild(new Option("a chapter…", ""));
        book.chapters.forEach(function (c) { cs.appendChild(new Option(c.title + " (page " + c.page + ")", c.page)); });
      } else $("chapBox").classList.add("hide");
      setRange("all");
      var det = book.lang || C.detectLang(book.pages.slice(0, 5).join(" ")), want = LS.getItem("listen.lang." + book.id);
      if (b.kind === "site" && book.lang) S.lang = book.lang;
      else S.lang = want || (C.lang(det).script === C.lang(S.lang).script ? S.lang : det);
      LS.setItem("listen.lang", S.lang);
      $("langSel").value = S.lang; langNote(); markVoice(); renderBooks();
      renderCloned();
      rebuild(true);
      if (!quiet) $("setup").scrollIntoView({ behavior: "smooth", block: "start" });
      else toast("Now reading " + book.title + ".");
    });
  }

  /* ---------- own files ---------- */
  function readFile(file) {
    var name = file.name || "My book", ext = (name.split(".").pop() || "").toLowerCase();
    var title = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
    if (ext === "pdf") {
      return import(CDN.pdf).then(function (pdfjs) {
        pdfjs.GlobalWorkerOptions.workerSrc = CDN.pdfWorker;
        return file.arrayBuffer().then(function (buf) { return pdfjs.getDocument({ data: buf }).promise; });
      }).then(function (doc) {
        var pages = [], chain = Promise.resolve();
        for (var i = 1; i <= doc.numPages; i++) (function (n) {
          chain = chain.then(function () { return doc.getPage(n); }).then(function (pg) { return pg.getTextContent(); })
            .then(function (tc) {
              var t = "", lastY = null;
              tc.items.forEach(function (it) {
                var y = it.transform ? it.transform[5] : null;
                if (lastY !== null && y !== null && Math.abs(y - lastY) > 14) t += "\n\n";
                else if (lastY !== null && Math.abs(y - lastY) > 2) t += " ";
                t += it.str; lastY = y; if (it.hasEOL) t += " ";
              });
              pages.push(C.clean(t).replace(/(\w)-\s+(\w)/g, "$1$2"));
            });
        })(i);
        return chain.then(function () {
          // keep the book's own page numbers, even for blank pages
          return C.bookFromText("my-" + Date.now(), title, "", "", { pages: pages.map(function (p) { return p || "(This page has no text.)"; }), source: "pdf" });
        });
      });
    }
    if (ext === "docx") {
      return loadScript(CDN.mammoth).then(function () { return file.arrayBuffer(); })
        .then(function (buf) { return window.mammoth.extractRawText({ arrayBuffer: buf }); })
        .then(function (r) { return C.bookFromText("my-" + Date.now(), title, "", r.value, { source: "docx" }); });
    }
    return file.text().then(function (t) { return C.bookFromText("my-" + Date.now(), title, "", t, { source: "text" }); });
  }
  $("fileIn").onchange = function () {
    var f = this.files && this.files[0]; if (!f) return;
    $("fileMsg").textContent = "Reading " + f.name + "…";
    readFile(f).then(function (book) {
      if (!book.pages.length || !book.pages.join("").trim()) throw new Error("No text found in that file.");
      var meta = { id: book.id, title: book.title, author: "", pages: book.pages.length, desc: "", lang: C.detectLang(book.pages.slice(0, 5).join(" ")) };
      S.mine = (S.mine || []).concat([meta]);
      return DB.set("book:" + book.id, book).then(function () { return DB.set("mybooks", S.mine); })
        .then(function () { $("fileMsg").textContent = "Added " + book.title + " (" + book.pages.length + " pages)."; renderBooks(); fillStudioBooks(); return openBook(Object.assign({ kind: "mine" }, meta)); });
    }).catch(function (e) {
      $("fileMsg").textContent = "Sorry, that file could not be read. " + (e && e.message ? e.message : "") + " A scanned PDF has pictures of pages instead of text, so it cannot be read aloud.";
    });
  };

  /* ---------- range ---------- */
  function setRange(kind) {
    S.range = kind;
    $("rangeAll").setAttribute("aria-pressed", kind === "all"); $("rangeSome").setAttribute("aria-pressed", kind === "some");
    $("rangeBox").classList.toggle("hide", kind !== "some");
  }
  function currentRange() {
    if (!S.book) return { from: 1, to: 1 };
    if (S.range === "all") return { from: 1, to: S.book.pages.length };
    return C.clampRange(S.book, $("fromPg").value, $("toPg").value);
  }
  $("rangeAll").onclick = function () { setRange("all"); rebuild(); };
  $("rangeSome").onclick = function () { setRange("some"); rebuild(); };
  $("fromPg").onchange = $("toPg").onchange = function () { var r = currentRange(); $("fromPg").value = r.from; $("toPg").value = r.to; rebuild(); };
  $("chapSel").onchange = function () {
    if (!this.value) return;
    setRange("some"); $("fromPg").value = this.value; $("toPg").value = S.book.pages.length; rebuild(); this.value = "";
  };

  /* ---------- voice choice ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-voice]"), function (b) {
    b.onclick = function () { S.voice = b.dataset.voice; markVoice(); rebuild(); };
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-q]"), function (b) {
    b.onclick = function () { S.quality = b.dataset.q; markVoice(); rebuild(); };
  });
  $("accentSel").onchange = function () { S.accent = this.value; markVoice(); rebuild(); };
  $("rate").oninput = function () {
    S.rate = parseFloat(this.value); $("rateVal").textContent = S.rate.toFixed(2) + "×";
    audio.playbackRate = S.rate; LS.setItem("listen.rate", S.rate); updateInfo();
  };
  function markVoice() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-voice]"), function (b) { b.setAttribute("aria-pressed", b.dataset.voice === S.voice); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-q]"), function (b) { b.setAttribute("aria-pressed", b.dataset.q === S.quality); });
    $("stockBox").classList.toggle("hide", S.voice === "cloned");
    $("clonedBox").classList.toggle("hide", S.voice !== "cloned");
    var n = "", L = C.lang(S.lang), pv = C.piperVoice(S.lang, S.voice === "female" ? "female" : "male");
    $("accentRow").classList.toggle("hide", S.lang !== "en");
    var natBtn = document.querySelector('[data-q="natural"]');
    natBtn.disabled = S.lang !== "en" && !pv;
    natBtn.textContent = S.lang === "en" ? "Natural (free, about 90 MB once)" : pv ? "Natural (free, about 64 MB once)" : "Natural (not yet for " + L.name + ")";
    if (natBtn.disabled && S.quality === "natural") { S.quality = "device"; natBtn.setAttribute("aria-pressed", "false"); document.querySelector('[data-q="device"]').setAttribute("aria-pressed", "true"); }
    if (S.voice !== "cloned") {
      if (S.quality === "device") {
        var pick = C.pickDeviceVoice(speechVoices(), S.voice, S.accent, S.lang);
        if (!pick) n = "This device has no " + L.name + " reading voice." + (pv ? " Choose Natural instead," : "") + " On Android you can add one in Settings, Text-to-speech.";
        else n = "Voice: " + pick.voice.name + (pick.sure ? "" : " (this device did not say whether it is male or female)") + ". Quick voices cannot be saved as a file.";
      } else if (S.lang === "en") {
        n = "Voice: " + (S.voice === "male" ? "George (British male)" : "Emma (British female)");
        if (S.accent === "american") n = "Voice: " + (S.voice === "male" ? "Michael (American male)" : "Heart (American female)");
        if (S.accent === "indian") n += ". The natural voices have no Indian accent yet, so a British one is used";
        n += ". The first time, about 90 MB is downloaded; after that it works faster.";
      } else if (pv) {
        var nm = pv.name.charAt(0).toUpperCase() + pv.name.slice(1);
        n = "Voice: " + (pv.name === "google" ? "the " + L.name + " voice from Google's open recordings" : nm) + " (" + L.name + (pv.exact ? ", " + S.voice : "; this language has one natural voice, so male and female sound the same") + "). About 64 MB is downloaded the first time.";
      }
    } else if (S.lang !== "en") n = "";
    $("voiceNote").textContent = n;
    LS.setItem("listen.voice", JSON.stringify({ voice: S.voice, quality: S.quality, accent: S.accent }));
    renderLangTable();
  }
  function fillLangs() {
    var sel = $("langSel"); sel.innerHTML = "";
    C.LANGS.forEach(function (L) { sel.appendChild(new Option(L.native === L.name ? L.name : L.native + " (" + L.name + ")", L.code)); });
    sel.value = S.lang;
  }
  $("langSel").onchange = function () {
    S.lang = this.value; LS.setItem("listen.lang", S.lang);
    if ($("spLang").value !== S.lang && !(recCtl || (F5 && F5.rec))) { $("spLang").value = S.lang; LS.setItem("listen.splang", S.lang); refreshConsent(); showConsent(); showSamples(); gate(); loadF5Clip(); }
    var ver = S.book && S.book.kind === "site" && S.book.lang !== S.lang ? versionIn(S.book, S.lang) : null;
    renderBooks(); fillStudioBooks();
    if (ver) { openBook(ver, true); return; }
    if (S.book) LS.setItem("listen.lang." + S.book.id, S.lang);
    langNote(); markVoice(); rebuild();
  };
  function langNote() {
    var Lc = C.lang(S.lang);
    if (!S.book) { $("langNote").textContent = "Chosen: " + Lc.native + (Lc.native === Lc.name ? "" : " (" + Lc.name + ")") + ", " + Lc.script + " script. Books in this language are read in it; open your own file in step 2 to listen to one."; return; }
    var d = C.detectLang(S.book.pages.slice(0, 5).join(" ")), L = C.lang(d);
    $("langNote").textContent = d === S.lang ? "This book is written in " + L.name + " (" + L.script + " script)." : "This book looks like " + L.name + " (" + L.script + " script), so the voice may not read it well.";
  }
  function renderLangTable() {
    var t = $("langTable"); if (!t) return;
    var vs = speechVoices();
    var h = "<tr><th>Language</th><th>Script</th><th>Quick (this device)</th><th>Natural (free)</th><th>Cloned</th></tr>";
    t.innerHTML = h;
    C.LANGS.forEach(function (L) {
      var tr = document.createElement("tr"), nd = C.deviceVoicesFor(vs, L.code).length, pm = C.piperVoice(L.code, "male"), pf = C.piperVoice(L.code, "female");
      var nat = L.code === "en" ? "Male and female" : !pm ? "Not yet" : (pm.exact && pf.exact ? "Male and female" : "One voice");
      [L.native + (L.native === L.name ? "" : " (" + L.name + ")"), L.script, nd ? "Yes, " + nd + (nd === 1 ? " voice" : " voices") : (vs.length ? "Not on this device" : "Checking…"), nat, L.cloned ? "Yes" : "Not yet"].forEach(function (x, i) {
        var td = document.createElement("td"); td.textContent = x; if (i === 0) td.className = "big"; tr.appendChild(td);
      });
      t.appendChild(tr);
    });
  }
  function speechVoices() { return window.speechSynthesis ? speechSynthesis.getVoices() : []; }
  if (window.speechSynthesis && "onvoiceschanged" in speechSynthesis) speechSynthesis.onvoiceschanged = function () { markVoice(); };

  function renderCloned() {
    var box = $("clonedList"); box.innerHTML = ""; var prevLabel = S.cloned && S.cloned.label; S.cloned = null;
    var recs = C.recordedVoices(S.book).map(function (r) { return { kind: "recorded", rec: r, label: r.name + " (" + r.gender + ")" }; });
    if (S.lang === "en") {
      var live = studioVoice();
      if (live) recs.push({ kind: "live", label: live.name + " (made on this device, read live)" });
    } else if (C.f5Lang(S.lang)) {
      var lf = studioVoiceFor(S.lang);
      if (lf) recs.push({ kind: "livef5", label: lf.name + " (" + C.lang(S.lang).name + ", made on this device with IndicF5)" });
    }
    var sel = recs.filter(function (c) { return c.label === prevLabel; })[0] || recs[0] || null;
    recs.forEach(function (c, i) {
      var b = document.createElement("button"); b.className = "opt"; b.type = "button"; b.textContent = c.label;
      b.setAttribute("aria-pressed", c === sel); b.onclick = function () {
        S.cloned = c; Array.prototype.forEach.call(box.children, function (x) { x.setAttribute("aria-pressed", x === b); }); rebuild();
      };
      box.appendChild(b);
    });
    S.cloned = sel;
    var note = "";
    if (!recs.length) note = "No cloned voice has been made for this book yet. The author can make one in My voice studio.";
    else if (S.cloned.kind === "recorded") {
      var r = currentRange(), have = C.recordedPages(S.cloned.rec, r.from, r.to).length;
      note = have + " of " + (r.to - r.from + 1) + " chosen pages are recorded in this voice." + (have < r.to - r.from + 1 ? " Pages without a recording are skipped." : "");
    }
    var LN = C.lang(S.lang).name;
    if (S.cloned && S.cloned.kind === "livef5") note = "In use: " + LN + " text, read by your " + LN + " cloned voice through IndicF5 on Hugging Face, a page at a time. Pages already made in My voice studio play straight away; others need the internet and use your free Hugging Face time.";
    else if (S.cloned && S.cloned.kind === "live") note = "In use: English text, read by your cloned voice (Pocket TTS on this device).";
    else if (!recs.length && C.f5Lang(S.lang)) note = "No " + LN + " cloned voice yet. In My voice studio choose " + LN + " as the recording language, record the consent, then make the voice in step 5b.";
    else if (!recs.length && S.lang !== "en") note = "A cloned voice for " + LN + " is not ready yet. Choose Male voice or Female voice.";
    $("clonedNote").textContent = note;
  }

  /* ---------- engines ---------- */
  // Each engine: say(item, done) starts speaking now and calls done(ok) at the end; stop().
  var Device = {
    name: "device",
    say: function (item, done) {
      var ss = window.speechSynthesis;
      if (!ss) { done(false); return; }
      var u = new SpeechSynthesisUtterance(item.text);
      var pick = C.pickDeviceVoice(speechVoices(), S.voice, S.accent, S.lang);
      if (pick) { u.voice = pick.voice; u.lang = pick.voice.lang; } else u.lang = S.lang === "en" ? "en-IN" : S.lang + "-IN";
      u.rate = S.rate;
      var fin = false, end = function (ok) { if (fin) return; fin = true; clearInterval(keep); done(ok); };
      u.onend = function () { end(true); };
      u.onerror = function (e) {
        var er = e && e.error;
        if (er === "interrupted" || er === "canceled") return end(false);
        toast(er === "not-allowed" ? "Press play again to start the voice." : "This device's voice stopped (" + (er || "error") + "). Try Natural.");
        end("error");
      };
      // desktop Chrome's online voices stop after about 15 s unless nudged; Android must not be nudged
      var keep = (!/Android/i.test(navigator.userAgent) && pick && !pick.voice.localService) ?
        setInterval(function () { if (ss.speaking && !ss.paused) { ss.pause(); ss.resume(); } }, 10000) : 0;
      ss.speak(u);
    },
    stop: function () { if (window.speechSynthesis) speechSynthesis.cancel(); }
  };

  function playBlob(blob, done) {
    var url = URL.createObjectURL(blob), fin = false;
    function end(ok) { if (fin) return; fin = true; audio.onended = audio.onerror = null; URL.revokeObjectURL(url); done(ok); }
    audio.onended = function () { end(true); }; audio.onerror = function () { end(false); };
    audio.src = url; audio.playbackRate = S.rate;
    var p = audio.play(); if (p && p.catch) p.catch(function () { end(false); });
  }
  function playUrl(url, done, startAt) {
    var fin = false;
    function end(ok) { if (fin) return; fin = true; audio.onended = audio.onerror = null; done(ok); }
    audio.onended = function () { end(true); }; audio.onerror = function () { end(false); };
    audio.src = url; audio.playbackRate = S.rate;
    if (startAt) audio.addEventListener("loadedmetadata", function f() { audio.removeEventListener("loadedmetadata", f); try { audio.currentTime = startAt; } catch (e) {} });
    var p = audio.play(); if (p && p.catch) p.catch(function () { end(false); });
  }

  // Sentence audio made ahead of time, for engines that make audio files.
  function Generator(makeBlob, ahead) {
    ahead = ahead === undefined ? 2 : ahead;
    var cache = {};
    function get(i) {
      if (!cache[i]) cache[i] = makeBlob(S.queue[i], i).catch(function (e) { delete cache[i]; throw e; });
      return cache[i];
    }
    return {
      say: function (item, done, i) {
        var tok = S.token;
        get(i).then(function (blob) {
          if (tok !== S.token) return;
          for (var k = 1; k <= ahead; k++) if (i + k < S.queue.length) get(i + k).catch(function () {});
          playBlob(blob, done);
        }).catch(function (e) { if (tok === S.token) { toast(e.message || "The voice could not be made."); done("error"); } });
      },
      stop: function () { audio.pause(); audio.onended = audio.onerror = null; },
      reset: function () { cache = {}; }
    };
  }

  var kokoro = null, kokoroLoading = null;
  function loadKokoro() {
    if (kokoro) return Promise.resolve(kokoro);
    if (kokoroLoading) return kokoroLoading;
    setWhere("Downloading the natural voice (about 90 MB, only the first time)…");
    kokoroLoading = import(CDN.kokoro).then(function (m) {
      var seen = {};
      return m.KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
        dtype: "q8", device: "wasm",
        progress_callback: function (p) {
          if (p && p.status === "progress" && p.total > 1e6) { seen[p.file] = p; var l = 0, t = 0; Object.keys(seen).forEach(function (k) { l += seen[k].loaded; t += seen[k].total; }); setWhere("Downloading the natural voice: " + Math.round(100 * l / t) + "%"); }
        }
      });
    }).then(function (tts) { kokoro = tts; return tts; })
      .catch(function (e) { kokoroLoading = null; throw new Error("The natural voice could not be downloaded. Check the internet, or choose Quick."); });
    return kokoroLoading;
  }
  function kokoroFloat(text) {
    return loadKokoro().then(function (tts) { return tts.generate(text, { voice: C.naturalVoice(S.voice, S.accent) }); })
      .then(function (a) { return { samples: a.audio, rate: a.sampling_rate }; });
  }
  /* ---- Piper voices for Indian languages ---- */
  var piperLib = null, piperSessions = {};
  function fetchCached(url, onPct) {
    var cache = window.caches ? caches.open("listen-voices") : Promise.resolve(null);
    return cache.then(function (c) {
      return (c ? c.match(url) : Promise.resolve(null)).then(function (hit) {
        if (hit) return hit.arrayBuffer();
        return fetch(url).then(function (r) {
          if (!r.ok) throw new Error("Could not download the voice (" + r.status + ").");
          var total = +(r.headers.get("Content-Length") || 0);
          if (!r.body || !r.body.getReader || !onPct) return r.arrayBuffer();
          var rd = r.body.getReader(), parts = [], got = 0;
          return (function pump() {
            return rd.read().then(function (x) {
              if (x.done) { var b = new Uint8Array(got), o = 0; parts.forEach(function (p) { b.set(p, o); o += p.length; }); return b.buffer; }
              parts.push(x.value); got += x.value.length; if (total) onPct(Math.round(100 * got / total)); return pump();
            });
          })();
        }).then(function (buf) { if (c) c.put(url, new Response(buf.slice(0))).catch(function () {}); return buf; });
      });
    });
  }
  function piperFloat(text) {
    var L = C.lang(S.lang), v = C.piperVoice(S.lang, S.voice);
    if (!v) return Promise.reject(new Error("There is no free natural voice for " + L.name + " yet. Choose Quick."));
    var url = C.PIPER_BASE + v.path + ".onnx";
    return (piperLib ? Promise.resolve(piperLib) : Loaders.piper().then(function (p) { piperLib = p; return p; })).then(function (P) {
      var got = piperSessions[v.path] || (piperSessions[v.path] = Promise.all([
        fetchCached(url + ".json").then(function (b) { return JSON.parse(new TextDecoder().decode(b)); }),
        fetchCached(url, function (p) { setWhere("Downloading the " + L.name + " voice: " + p + "%"); }).then(function (b) { return P.session(b); })
      ]).catch(function (e) { delete piperSessions[v.path]; throw e; }));
      return got.then(function (x) {
        var cfg = x[0], sess = x[1];
        return P.phonemize((cfg.espeak && cfg.espeak.voice) || L.espeak, text).then(function (ids) { return P.run(sess, ids, cfg); })
          .then(function (data) { return { samples: data, rate: cfg.audio.sample_rate }; });
      });
    });
  }
  function naturalFloat(text) {
    var g0 = Date.now();
    return (S.lang === "en" ? kokoroFloat(text) : piperFloat(text)).then(function (a) { learnRtf("natural", (Date.now() - g0) / 1000, a.samples.length / a.rate); return a; });
  }
  var Natural = Generator(function (item) {
    return naturalFloat(item.text).then(function (a) { return new Blob([C.encodeWav(a.samples, a.rate)], { type: "audio/wav" }); });
  });
  Natural.name = "natural";

  // Cloned voice made on this device, read live by the app's own AI model.
  var Live = Generator(function (item) {
    return cloneSpeak(item.text).then(function (a) { return new Blob([C.encodeWav(a.samples, a.sampleRate)], { type: "audio/wav" }); });
  });
  Live.name = "live";

  // Telugu and Hindi cloned voice made on this device with IndicF5: a page at a time,
  // using pages already made in the studio when there are any, and keeping new ones.
  var LiveF5 = Generator(function (item) {
    var v = studioVoiceFor(S.lang), key = "page:" + (v && v.id) + ":" + S.book.id + ":" + item.page;
    return DB.get(key).then(function (hit) {
      if (hit) return hit;
      setWhere("Asking IndicF5 on Hugging Face for page " + item.page + " in your " + C.lang(S.lang).name + " voice…");
      return f5Ref(S.lang).then(function (ref) {
        if (!ref) throw new Error("Make your " + C.lang(S.lang).name + " cloned voice in My voice studio first (step 5b).");
        return f5Speak(item.text, ref);
      }).then(function (a) { return mp3FromFloat(a.samples, a.sampleRate); }).then(function (b) { DB.set(key, b); return b; });
    });
  }, 1);
  LiveF5.name = "livef5";

  // Author's recorded pages (one audio file per page).
  var Recorded = {
    name: "recorded",
    say: function (item, done) { playUrl(item.url, done, item.startAt); item.startAt = 0; },
    stop: function () { audio.pause(); audio.onended = audio.onerror = null; }
  };

  function chooseEngine() {
    if (S.voice === "cloned") {
      if (!S.cloned) return null;
      if (S.cloned.kind === "recorded") return Recorded;
      if (S.cloned.kind === "livef5") return C.f5Lang(S.lang) ? LiveF5 : null;
      return S.lang === "en" ? Live : null;
    }
    return S.quality === "natural" ? Natural : Device;
  }

  /* ---------- queue and reader ---------- */
  function rebuild(first) {
    if (!S.book) return;
    var was = S.playing, at = S.queue[S.idx]; stop();
    var r = currentRange();
    if (S.voice === "cloned") renderCloned();
    S.engine = chooseEngine();
    if (S.engine === Recorded) {
      S.queue = C.recordedPages(S.cloned.rec, r.from, r.to).map(function (x, i) { return { page: x.page, si: 0, text: "", url: x.url }; });
    } else if (S.engine === LiveF5) {
      S.queue = []; for (var pq = r.from; pq <= r.to; pq++) S.queue.push({ page: pq, si: 0, text: S.book.pages[pq - 1].replace(/^#+\s*/gm, "") });
    } else S.queue = C.buildQueue(S.book, r.from, r.to);
    if (Natural.reset) Natural.reset(); if (Live.reset) Live.reset(); if (LiveF5.reset) LiveF5.reset();
    S.idx = (at && !first && at.page >= r.from && at.page <= r.to) ? C.queueIndexFor(S.queue, at.page, at.si) : 0;
    renderReader(r);
    updateInfo(); highlight();
    showResume(first);
    if (was && !first) play();
  }
  function renderReader(r) {
    var box = $("reader"); box.innerHTML = "";
    var byPage = {};
    S.queue.forEach(function (q, i) { (byPage[q.page] = byPage[q.page] || []).push(i); });
    for (var p = r.from; p <= r.to; p++) {
      var lab = document.createElement("span"); lab.className = "pg"; lab.textContent = "PAGE " + p; lab.id = "pg" + p; box.appendChild(lab);
      if (S.engine === Recorded || S.engine === LiveF5) {
        var raw = document.createElement("p"); raw.className = "s"; raw.dataset.i = (byPage[p] || [""])[0];
        raw.textContent = S.book.pages[p - 1].replace(/^#+\s*/gm, "");
        if (!byPage[p]) { raw.style.opacity = ".5"; raw.title = "Not recorded"; raw.removeAttribute("data-i"); }
        box.appendChild(raw); continue;
      }
      var para = document.createElement("p");
      (byPage[p] || []).forEach(function (i) {
        var q = S.queue[i];
        if (C.isHeading(q.text)) { if (para.childNodes.length) box.appendChild(para); para = document.createElement("p"); var h = document.createElement("h3"); h.className = "s"; h.dataset.i = i; h.textContent = q.text; box.appendChild(h); return; }
        var s = document.createElement("span"); s.className = "s"; s.dataset.i = i; s.textContent = q.text + " ";
        para.appendChild(s);
      });
      if (para.childNodes.length) box.appendChild(para);
    }
    box.onclick = function (e) {
      var t = e.target.closest(".s"); if (!t || t.dataset.i === undefined || t.dataset.i === "") return;
      jump(parseInt(t.dataset.i, 10), true);
    };
  }
  function highlight() {
    var on = document.querySelector("#reader .s.on"); if (on) on.classList.remove("on");
    var el = document.querySelector('#reader .s[data-i="' + S.idx + '"]');
    if (el) { el.classList.add("on"); var box = $("reader"); var top = el.offsetTop - box.offsetTop - box.clientHeight / 3; box.scrollTo({ top: Math.max(0, top), behavior: "smooth" }); }
  }
  function updateInfo() {
    if (!S.book) return;
    var r = currentRange(), pages = r.to - r.from + 1;
    $("rangeInfo").textContent = (S.range === "all" ? "The whole book, " : "Pages " + r.from + " to " + r.to + ", ") +
      pages + (pages === 1 ? " page" : " pages") + ", about " + fmtMin(C.minutesInRange(S.book, r.from, r.to, S.rate)) + " of listening.";
    var eng = chooseEngine();
    $("dlEstimate").textContent = eng === Live || eng === Natural ? "Saving these pages in this voice should take about " + C.fmtClock(estimateSecs(eng === Live ? "cloned" : "natural", C.minutesInRange(S.book, r.from, r.to))) + " on this device." : "";
    setWhere();
  }
  function setWhere(msg) {
    var q = S.queue[S.idx];
    $("progBar").style.width = S.queue.length ? (100 * S.idx / S.queue.length) + "%" : "0";
    if (msg) { $("whereText").textContent = msg; return; }
    if (!S.book) return;
    if (!S.queue.length) { $("whereText").textContent = S.voice === "cloned" ? "No recorded pages in this range." : "Nothing to read on these pages."; return; }
    var ch = chapterOf(q.page);
    $("whereText").textContent = (S.playing ? "Reading page " : "Ready: page ") + q.page + " of " + S.book.pages.length + (ch ? " · " + ch : "");
  }
  function chapterOf(page) {
    var c = null; (S.book.chapters || []).forEach(function (x) { if (x.page <= page) c = x.title; }); return c;
  }

  /* ---------- playing ---------- */
  function play() {
    if (!S.engine) { toast(S.voice === "cloned" ? "No cloned voice is ready for this book yet." : "No voice available."); return; }
    if (!S.queue.length) return;
    if (S.idx >= S.queue.length) S.idx = 0;
    // let iPhone play audio that is made a moment later
    if (S.engine !== Device) { audio.src = SILENT; var pp = audio.play(); if (pp && pp.catch) pp.catch(function () {}); }
    var mins = parseInt($("sleepSel").value, 10);
    S.sleepAt = mins ? Date.now() + mins * 60000 : 0;
    S.playing = true; S.token++; setPlayIcon(); hideResume(); step();
  }
  function step() {
    if (!S.playing) return;
    if (S.idx >= S.queue.length) { S.playing = false; setPlayIcon(); setWhere("Finished. " + (S.range === "all" ? "That is the end of the book." : "That is the end of the pages you chose.")); clearPos(); return; }
    if (S.sleepAt && Date.now() > S.sleepAt) { pause(); setWhere("Stopped by the timer. Press play to go on."); return; }
    var tok = S.token, i = S.idx, item = S.queue[i];
    highlight(); setWhere(); savePos(); mediaMeta(item);
    S.engine.say(item, function (ok) {
      if (tok !== S.token || !S.playing) return;
      if (ok === "error") { pause(); return; }
      S.idx = i + 1; step();
    }, i);
  }
  function pause() {
    S.playing = false; S.token++;
    if (S.engine === Recorded && S.queue[S.idx]) S.queue[S.idx].startAt = audio.currentTime || 0;
    if (S.engine) S.engine.stop();
    setPlayIcon(); savePos(); setWhere();
  }
  function stop() { if (S.playing) pause(); }
  function jump(i, keepPlaying) {
    var was = S.playing; pause();
    S.idx = Math.max(0, Math.min(S.queue.length - 1, i));
    highlight(); setWhere(); savePos();
    if (was || keepPlaying) play();
  }
  function pageStart(dir) {
    if (!S.queue.length) return;
    var cur = S.queue[S.idx].page, i = S.idx;
    if (dir < 0) {
      // first go to the start of this page, then to the page before
      var startThis = S.queue.findIndex(function (q) { return q.page === cur; });
      if (S.idx > startThis) i = startThis;
      else { var prevPg = S.queue.slice(0, startThis).reverse()[0]; i = prevPg ? S.queue.findIndex(function (q) { return q.page === prevPg.page; }) : 0; }
    } else {
      var nx = S.queue.findIndex(function (q) { return q.page > cur; });
      if (nx < 0) return;
      i = nx;
    }
    jump(i);
  }
  function setPlayIcon() {
    $("playBtn").textContent = S.playing ? "⏸" : "▶";
    $("playBtn").setAttribute("aria-label", S.playing ? "Pause" : "Play");
    if (navigator.mediaSession) navigator.mediaSession.playbackState = S.playing ? "playing" : "paused";
  }
  $("playBtn").onclick = function () { if (S.playing) pause(); else play(); };
  $("prevS").onclick = function () { jump(S.idx - 1); };
  $("nextS").onclick = function () { jump(S.idx + 1); };
  $("prevPg").onclick = function () { pageStart(-1); };
  $("nextPg").onclick = function () { pageStart(1); };
  document.addEventListener("keydown", function (e) {
    if (e.target.matches("input,select,textarea") || $("viewListen").classList.contains("hide")) return;
    if (e.code === "Space") { e.preventDefault(); $("playBtn").click(); }
  });
  function mediaMeta(item) {
    if (!navigator.mediaSession || !window.MediaMetadata) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: S.book.title + " · page " + item.page, artist: S.book.author || "Listen" });
      navigator.mediaSession.setActionHandler("play", play);
      navigator.mediaSession.setActionHandler("pause", pause);
      navigator.mediaSession.setActionHandler("nexttrack", function () { pageStart(1); });
      navigator.mediaSession.setActionHandler("previoustrack", function () { pageStart(-1); });
    } catch (e) {}
  }

  /* ---------- resume ---------- */
  function posId() { return S.book.id; }
  function savePos() {
    if (!S.book || !S.queue[S.idx]) return;
    var r = currentRange(), q = S.queue[S.idx];
    C.savePos(LS, posId(), { page: q.page, si: q.si, range: S.range, from: r.from, to: r.to, startAt: q.startAt || 0 });
  }
  function clearPos() { try { LS.removeItem("listen.pos." + posId()); } catch (e) {} }
  var pendingPos = null;
  function showResume(first) {
    pendingPos = null; $("resumeCard").classList.add("hide");
    if (!first) return;
    var p = C.loadPos(LS, posId()); if (!p) return;
    if (p.page === 1 && !p.si) return;
    pendingPos = p;
    $("resumeText").textContent = "You stopped at page " + p.page + (chapterOf(p.page) ? " (" + chapterOf(p.page) + ")" : "") + ".";
    $("resumeCard").classList.remove("hide");
  }
  function hideResume() { $("resumeCard").classList.add("hide"); }
  $("resumeBtn").onclick = function () {
    var p = pendingPos; if (!p) return;
    if (p.range === "some") { setRange("some"); $("fromPg").value = p.from; $("toPg").value = p.to; }
    else setRange("all");
    rebuild();
    S.idx = C.queueIndexFor(S.queue, p.page, p.si);
    if (S.engine === Recorded && S.queue[S.idx]) S.queue[S.idx].startAt = p.startAt || 0;
    highlight(); play();
  };
  $("restartBtn").onclick = function () { clearPos(); hideResume(); S.idx = 0; highlight(); play(); };

  /* ---------- save as a file ---------- */
  var dlBusy = false;
  function mp3FromFloat(samples, rate) {
    return loadScript(CDN.lame).then(function () {
      var enc = new window.lamejs.Mp3Encoder(1, rate, 64), out = [], block = 1152, i16 = new Int16Array(samples.length);
      for (var i = 0; i < samples.length; i++) { var s = Math.max(-1, Math.min(1, samples[i])); i16[i] = s < 0 ? s * 0x8000 : s * 0x7fff; }
      for (var j = 0; j < i16.length; j += block) { var b = enc.encodeBuffer(i16.subarray(j, j + block)); if (b.length) out.push(new Uint8Array(b)); }
      var e = enc.flush(); if (e.length) out.push(new Uint8Array(e));
      return new Blob(out, { type: "audio/mpeg" });
    }).catch(function () { return new Blob([C.encodeWav(samples, rate)], { type: "audio/wav" }); });
  }
  $("dlBtn").onclick = function () {
    if (!S.book) return;
    if (dlBusy) { dlBusy = false; return; }
    var r = currentRange(), base = C.slug(S.book.title) + "-pages-" + r.from + "-" + r.to, msg = $("dlMsg");
    if (S.engine === Device) { msg.textContent = "The quick voice cannot be saved. Choose Natural or Cloned voice to save a file."; return; }
    var pages = r.to - r.from + 1;
    if (S.engine !== Recorded && pages > 40 && !confirm("Making " + pages + " pages of audio on this device can take a long time. Go on?")) return;
    dlBusy = true; $("dlBtn").textContent = "Stop saving";
    var items = S.queue.slice(), parts = [], k = 0;
    var totalChars = items.reduce(function (x, it) { return x + it.text.length; }, 0) || items.length, doneChars = 0;
    var kind = S.engine === Live ? "cloned" : "natural";
    var timer = ConvTimer("dlTimer", totalChars, S.engine === Recorded ? null : estimateSecs(kind, C.minutesInRange(S.book, r.from, r.to)), "dlWave");
    var done = function (blob, ext) { dlBusy = false; $("dlBtn").textContent = "Save as an audio file"; timer.end("Made in {t}."); if (blob) { saveBlob(blob, base + "." + ext); msg.textContent = "Saved " + base + "." + ext; } };
    var fail = function (e) { dlBusy = false; $("dlBtn").textContent = "Save as an audio file"; timer.end("Stopped after {t}."); msg.textContent = e.message || "Could not save the audio."; };
    if (S.engine === Recorded) {
      var chain = Promise.resolve();
      items.forEach(function (it, n) { chain = chain.then(function () { if (!dlBusy) throw new Error("Stopped."); msg.textContent = "Collecting page " + it.page + "…"; return fetch(it.url).then(function (x) { return x.blob(); }).then(function (b) { parts.push(b); }); }); });
      chain.then(function () { done(new Blob(parts, { type: "audio/mpeg" }), "mp3"); }).catch(fail);
      return;
    }
    var floats = [], sr = 24000;
    (function next() {
      if (!dlBusy) return fail(new Error("Stopped."));
      if (k >= items.length) {
        msg.textContent = "Packing the file…";
        return mp3FromFloat(C.concatFloat(floats, Math.round(sr * 0.25)), sr).then(function (b) { done(b, b.type === "audio/mpeg" ? "mp3" : "wav"); });
      }
      msg.textContent = "Making sentence " + (k + 1) + " of " + items.length + "…";
      timer.progress(doneChars, "Page " + items[k].page);
      var make = S.engine === Live ? cloneSpeak(items[k].text).then(function (a) { return { samples: a.samples, rate: a.sampleRate }; }) : naturalFloat(items[k].text);
      make.then(function (a) { timer.feed(a.samples); floats.push(a.samples); sr = a.rate; doneChars += items[k].text.length; k++; next(); }).catch(fail);
    })();
  };

  /* ---------- tabs ---------- */
  function showTab(which) {
    $("tabListen").setAttribute("aria-selected", which === "listen"); $("tabStudio").setAttribute("aria-selected", which === "studio");
    $("viewListen").classList.toggle("hide", which !== "listen"); $("viewStudio").classList.toggle("hide", which !== "studio");
    $("playerBar").classList.toggle("hide", which !== "listen" || !S.book);
    if (which === "studio") stop();
    if (location.hash !== "#" + which) history.replaceState(null, "", "#" + which);
  }
  $("tabListen").onclick = function () { showTab("listen"); if (S.book) renderCloned(); };
  $("tabStudio").onclick = function () { showTab("studio"); };

  /* =================== STUDIO =================== */
  var ST = { consent: null, samples: [], making: false };
  var MIN_SAMPLE_SECS = 10;
  // the English voice (Pocket TTS) is listen.clonevoice; IndicF5 voices are listen.clonevoice.<lang>
  function studioVoiceFor(code) {
    var k = code && code !== "en" ? "listen.clonevoice." + code : "listen.clonevoice";
    try { return JSON.parse(LS.getItem(k) || "null"); } catch (e) { return null; }
  }
  function studioVoice() { return studioVoiceFor("en"); }
  function bookVoice() { return studioVoiceFor(stBook ? bookLang(stBook) : "en"); }
  function today() { return new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }); }
  // recording language for the consent line and the sample (follows the Listen language until changed here)
  function recLang() { return $("spLang").value || "en"; }
  function textLang() { return C.studioTextLang(recLang()); }
  function langDate(code) {
    try { return new Date().toLocaleDateString(code + "-IN", { day: "numeric", month: "long", year: "numeric", numberingSystem: "latn" }); } catch (e) { return today(); }
  }
  function consentLine() { var t = textLang(); return C.consentText($("spName").value.trim(), t === "en" ? today() : langDate(t), t, $("spGender").value); }
  function refreshConsent() {
    var t = textLang(), L = C.lang(recLang());
    $("consentLine").textContent = consentLine(); $("consentLine").lang = t;
    $("samplePassage").textContent = C.sampleText(t); $("samplePassage").lang = t;
    $("spLangNote").textContent = t === recLang() ?
      (t === "en" ? "Read the consent line and the sample in English." : "Read the consent line and the sample below in " + L.name + " (" + L.script + " script).") :
      "The consent line and sample are not written in " + L.name + " yet, so they are shown in English for now.";
    $("mkLangNote").textContent = recLang() === "en" ? "" :
      (C.f5Lang(recLang()) ? "This step makes your English voice. For " + L.name + " books, use step 5b below after recording your consent in " + L.name + "." :
      "Your recordings can be in " + L.name + ". The cloned voice made here copies how you sound, but it reads English text only. A cloned voice for " + L.name + " books is not ready yet.");
  }
  function fillSpLang() {
    var sel = $("spLang"); sel.innerHTML = "";
    C.LANGS.forEach(function (L) { sel.appendChild(new Option(L.native === L.name ? L.name : L.native + " (" + L.name + ")", L.code)); });
    sel.value = LS.getItem("listen.splang") || S.lang || "en";
  }
  $("spLang").onchange = function () { LS.setItem("listen.splang", this.value); refreshConsent(); showConsent(); showSamples(); gate(); loadF5Clip(); fillStudioBooks(); };
  $("spName").oninput = function () { LS.setItem("listen.spname", this.value); refreshConsent(); gate(); };
  $("spGender").onchange = function () { LS.setItem("listen.spgender", this.value); refreshConsent(); };
  if (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) $("phoneWarn").classList.remove("hide");

  /* ---- the cloning model: Pocket TTS (Kyutai, CC-BY 4.0) through pocket-tts-js (MIT), in its own worker ---- */
  var pocket = null, pocketLoading = null, pocketVoice = null, voxState = { stage: "idle" };
  var STALL_MS = window.LISTEN_STALL_MS || 90000, PREP_MS = window.LISTEN_PREP_MS || 300000;
  function resetVox() {
    if (pocket) { try { pocket.destroy(); } catch (e) {} }
    pocket = null; pocketLoading = null; pocketVoice = null;
  }
  function loadVox(onStatus) {
    if (pocket && pocket.ready) return Promise.resolve(pocket);
    if (pocketLoading) return pocketLoading;
    var files = {}, last = Date.now(), started = Date.now(), tts = null;
    function report(stage) {
      var l = 0, t = 0, open = 0;
      Object.keys(files).forEach(function (k) { var f = files[k]; l += f.loaded || 0; t += f.total || 0; if (f.total && f.loaded < f.total) open++; });
      var st = { mb: Math.round(l / 1e6), totalMb: Math.round(t / 1e6), pct: t ? Math.min(100, Math.round(100 * l / t)) : 0, secs: Math.round((Date.now() - started) / 1000) };
      st.stage = stage || (open ? "download" : (t ? "prepare" : "start"));
      voxState = st; if (onStatus) onStatus(st);
    }
    var timer, watch = new Promise(function (_, rej) {
      timer = setInterval(function () {
        report();
        var quiet = Date.now() - last;
        if (voxState.stage === "download" && quiet > STALL_MS) rej(Object.assign(new Error("stalled"), { code: "DOWNLOAD_STALLED" }));
        if (voxState.stage !== "download" && Date.now() - started > PREP_MS && quiet > PREP_MS / 2) rej(Object.assign(new Error("slow"), { code: "PREPARE_SLOW" }));
      }, 1000);
    });
    var load = Loaders.pocket().then(function (P) {
      tts = new P.PocketTTS({ language: "english_2026-04", quantized: true, voiceCloning: true });
      pocket = tts;
      return tts.load(function (p) {
        last = Date.now();
        if (p && p.type === "progress" && p.label) files[p.label] = { loaded: p.loaded || 0, total: p.total || 0 };
        report();
      });
    });
    pocketLoading = Promise.race([load, watch]).then(function () { clearInterval(timer); report("ready"); return tts; })
      .catch(function (e) {
        clearInterval(timer); var st = voxState; resetVox();
        var msg;
        if (e && e.code === "DOWNLOAD_STALLED") msg = "The download stopped at " + st.pct + "% (" + st.mb + " of " + st.totalMb + " MB). The internet may have dropped. Press Try again: finished parts are kept.";
        else if (e && e.code === "PREPARE_SLOW") msg = "The model downloaded, but this computer is taking too long to start it. Close other tabs and programs, then press Try again.";
        else msg = "The voice model could not be started. " + (e && e.message ? e.message : "") + " Press Try again.";
        var err = new Error(msg); err.retry = true; throw err;
      });
    return pocketLoading;
  }
  function voxStatusText(st) {
    if (st.stage === "start") return "Starting the voice model…";
    if (st.stage === "download") return "Downloading the voice model: " + st.pct + "% (" + st.mb + " of " + st.totalMb + " MB). The first time only.";
    if (st.stage === "prepare") return "Downloaded. Starting the model on this computer (" + st.secs + " s)…";
    if (st.stage === "ready") return "The voice model is ready.";
    return "";
  }
  // Only one job at a time goes to the model.
  var pocketQueue = Promise.resolve();
  function onModel(fn) { var p = pocketQueue.then(fn, fn); pocketQueue = p.catch(function () {}); return p; }
  function pocketClone(tts, pcm) { return tts.cloneVoice(Float32Array.from(pcm.samples), { inputSampleRate: pcm.sampleRate }); }
  function useCloned() {
    var v = studioVoice(); if (!v) return Promise.reject(new Error("Make your cloned voice in My voice studio first."));
    return loadVox(function (st) { setWhere(voxStatusText(st)); }).then(function (tts) {
      if (pocketVoice && pocketVoice.id === v.id) return { tts: tts, ref: pocketVoice.ref };
      return DB.get("studio:voiceref:" + v.id).then(function (clip) {
        if (!clip) throw new Error("This device does not have the recording your cloned voice was made from. Make the voice again in My voice studio.");
        return onModel(function () { return pocketClone(tts, clip); }).then(function (ref) { pocketVoice = { id: v.id, ref: ref }; return { tts: tts, ref: ref }; });
      });
    });
  }
  function cloneSpeak(text, signal) {
    return useCloned().then(function (m) {
      return onModel(function () {
        if (signal && signal.aborted) throw Object.assign(new Error("Stopped."), { name: "AbortError" });
        var chunks = [], stopIt = function () { m.tts.stop().catch(function () {}); };
        if (signal) signal.addEventListener("abort", stopIt);
        var g0 = Date.now();
        return m.tts.generate(text, { voice: m.ref, onChunk: function (a) { chunks.push(new Float32Array(a)); } })
          .then(function () {
            var n = chunks.reduce(function (x, c) { return x + c.length; }, 0);
            learnRtf("cloned", (Date.now() - g0) / 1000, n / m.tts.sampleRate);
            if (signal) signal.removeEventListener("abort", stopIt);
            if (signal && signal.aborted) throw Object.assign(new Error("Stopped."), { name: "AbortError" });
            return { samples: C.concatFloat(chunks, 0), sampleRate: m.tts.sampleRate };
          });
      });
    });
  }

  /* ---- same-voice check: WavLM speaker verification (Microsoft, MIT) through transformers.js ---- */
  var spk = null;
  function loadSpeaker() { if (!spk) spk = Loaders.speaker().catch(function (e) { spk = null; throw e; }); return spk; }
  function speakerVector(pcm) {
    return Promise.all([loadSpeaker(), resample(pcm.samples, pcm.sampleRate, 16000)]).then(function (x) { return x[0].embed(x[1]); });
  }

  /* ---- studio recording: room check, level meter and AI noise removal ---- */
  var rnn = null, rnnLoading = null;
  function loadRnnoise() {
    if (rnn) return Promise.resolve(rnn);
    if (!rnnLoading) rnnLoading = Promise.resolve().then(Loaders.rnnoise).then(function (r) { rnn = r; return r; }).catch(function (e) { rnnLoading = null; throw e; });
    return rnnLoading;
  }
  function cleanOn() { return $("cleanOn").checked; }
  $("cleanOn").onchange = function () { LS.setItem("listen.clean", this.checked ? "1" : "0"); };
  var IS_PHONE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function micStream() {
    if (!navigator.mediaDevices || !window.MediaRecorder) return Promise.reject(new Error("This browser cannot record. Try Chrome or Safari."));
    // the browser's own noise and echo filters, then our AI clean-up afterwards
    return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
  }
  // Live level meter on a bar element; returns stop()
  function meter(stream, barId, noteId) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !$(barId)) return function () {};
    try {
      var ac = new AC(), src = ac.createMediaStreamSource(stream), an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
      if (ac.state === "suspended" && ac.resume) ac.resume().catch(function () {});
      var buf = new Float32Array(an.fftSize), raf = 0, loudFor = 0, peakHold = 0;
      (function tick() {
        an.getFloatTimeDomainData(buf);
        var s = 0, pk = 0; for (var i = 0; i < buf.length; i++) { s += buf[i] * buf[i]; pk = Math.max(pk, Math.abs(buf[i])); }
        var db = 10 * Math.log10(s / buf.length + 1e-12);
        $(barId).style.width = Math.max(0, Math.min(100, (db + 60) * 100 / 54)) + "%";
        peakHold = Math.max(pk, peakHold * 0.97);
        if (noteId && $(noteId)) $(noteId).textContent = peakHold > 0.97 ? "Too loud: move a little further from the microphone." : (db > -42 ? "Good level." : "Speak up a little, or move closer to the microphone.");
        raf = (window.requestAnimationFrame || setTimeout)(tick, 50);
      })();
      return function () { (window.cancelAnimationFrame || clearTimeout)(raf); $(barId).style.width = "0"; try { ac.close(); } catch (e) {} };
    } catch (e) { return function () {}; }
  }
  // Record from the microphone; stop() gives {wav, raw, secs, clean, heard, canHear}
  function startRecording(onHeard, barId, noteId) {
    loadRnnoise().catch(function () {});
    return micStream().then(function (stream) {
      var mr = new MediaRecorder(stream), chunks = [], rec = null, heard = "", stopMeter = meter(stream, barId, noteId);
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.start();
      // Phones cannot listen for words and record at the same time (the recording can come out
      // silent), so the word check runs on computers only. Phones rely on listening back.
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition, recording = true, before = "";
      if (onHeard && SR && !IS_PHONE) {
        try {
          rec = new SR(); rec.lang = textLang() + "-IN"; rec.continuous = true; rec.interimResults = true;
          rec.onresult = function (ev) { var t = ""; for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript + " "; heard = before + t; onHeard(heard); };
          rec.onerror = function () {};
          // the browser stops listening after a pause; start again and keep what was heard
          rec.onend = function () { if (recording) { before = heard; try { rec.start(); } catch (e) {} } };
          rec.start();
        } catch (e) { rec = null; }
      }
      return {
        stop: function () {
          return new Promise(function (res) {
            mr.onstop = function () {
              stopMeter(); stream.getTracks().forEach(function (t) { t.stop(); });
              var blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
              toWav(blob).then(function (w) { res(Object.assign(w, { heard: heard, canHear: !!rec })); })
                .catch(function () { res({ wav: blob, raw: blob, secs: 0, clean: null, heard: heard, canHear: !!rec }); });
            };
            recording = false;
            if (rec) try { rec.stop(); } catch (e) {}
            mr.stop();
          });
        }
      };
    });
  }
  function renderMono(ab, rate) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var off = new OAC(1, Math.max(1, Math.ceil(ab.duration * rate)), rate);
    var src = off.createBufferSource(); src.buffer = ab; src.connect(off.destination); src.start();
    return off.startRendering().then(function (out) { return out.getChannelData(0); });
  }
  function resample(samples, from, to) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var off = new OAC(1, Math.max(1, Math.ceil(samples.length * to / from)), to);
    var b = off.createBuffer(1, samples.length, from); b.getChannelData(0).set(samples);
    var src = off.createBufferSource(); src.buffer = b; src.connect(off.destination); src.start();
    return off.startRendering().then(function (out) { return out.getChannelData(0); });
  }
  // Any recording -> studio clean-up at 48 kHz -> one channel, 24 kHz WAV (the voice model's own rate)
  function toWav(blob) {
    var AC = window.AudioContext || window.webkitAudioContext;
    return blob.arrayBuffer().then(function (buf) {
      var ac = new AC();
      return new Promise(function (res, rej) { ac.decodeAudioData(buf, res, rej); }).then(function (ab) {
        if (ac.close) ac.close();
        var secs = ab.duration;
        return renderMono(ab, 48000).then(function (s48) {
          var rawP = resample(s48, 48000, 24000);
          var cleanP = !cleanOn() ? Promise.resolve(null) : loadRnnoise().then(function (r) {
            var st = r.createDenoiseState();
            try { return C.studioClean(st, s48, 48000); } finally { st.destroy(); }
          }).catch(function () { return { failed: true }; });
          return Promise.all([rawP, cleanP]).then(function (x) {
            var raw = new Blob([C.encodeWav(x[0], 24000)], { type: "audio/wav" }), c = x[1];
            if (!c || c.failed) return { wav: raw, raw: raw, secs: secs, clean: c };
            return resample(c.samples, 48000, 24000).then(function (s24) {
              return { wav: new Blob([C.encodeWav(s24, 24000)], { type: "audio/wav" }), raw: raw, secs: s24.length / 24000,
                clean: { removedDb: Math.round(c.removedDb), before: Math.round(c.noiseBefore), after: Math.round(c.noiseAfter) } };
            });
          });
        });
      });
    });
  }
  function cleanNote(c) {
    if (!c) return "Recorded as it is (studio clean-up is off).";
    if (c.failed) return "The noise remover could not load, so this recording is kept as it is.";
    return "Studio clean-up: background noise " + (c.removedDb >= 3 ? "made " + c.removedDb + " dB quieter" : "was already very low") + ", silence at the ends trimmed, volume levelled.";
  }
  // Listen to the room for 3 seconds
  $("roomCheck").onclick = function () {
    var btn = this; btn.disabled = true; $("roomState").textContent = "Stay silent for 3 seconds…";
    micStream().then(function (stream) {
      var stopM = meter(stream, "roomBar"), mr = new MediaRecorder(stream), chunks = [];
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () {
        stopM(); stream.getTracks().forEach(function (t) { t.stop(); });
        var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
        new Blob(chunks).arrayBuffer().then(function (buf) { return new Promise(function (r, j) { ac.decodeAudioData(buf, r, j); }); })
          .then(function (ab) { return renderMono(ab, 48000); })
          .then(function (s) {
            var db = C.speechDb(s, 48000), v = C.roomVerdict(db);
            $("roomState").innerHTML = '<span class="' + (v.level === "quiet" ? "ok" : v.level === "noisy" ? "warn" : "") + '"></span>';
            $("roomState").firstChild.textContent = "Room sound " + Math.round(db) + " dB. " + v.text;
          })
          .catch(function () { $("roomState").textContent = "The room check could not run on this browser."; })
          .then(function () { btn.disabled = false; try { ac.close(); } catch (e) {} });
      };
      mr.start(); setTimeout(function () { mr.stop(); }, 3000);
    }).catch(function (e) { btn.disabled = false; $("roomState").textContent = e.message || "The microphone could not be used."; });
  };
  function wavPcm(blob) { return blob.arrayBuffer().then(function (b) { return C.decodeWav16(b); }); }

  var recCtl = null;
  $("recConsent").onclick = function () {
    var btn = this;
    if (!$("spName").value.trim()) { toast("Please type your full name first."); $("spName").focus(); return; }
    if (recCtl) {
      btn.disabled = true;
      recCtl.stop().then(function (r) {
        recCtl = null; btn.disabled = false; btn.textContent = "Record again";
        var score = r.canHear ? C.consentMatch(consentLine(), r.heard) : null;
        $("ownVoice").checked = false; $("consentListened").checked = false;
        ST.consent = { wav: r.wav, raw: r.raw, clean: r.clean, secs: r.secs, date: new Date().toISOString().slice(0, 10), name: $("spName").value.trim(), text: consentLine(), lang: textLang(), score: score };
        DB.set("studio:consent", ST.consent);
        showConsent(); gate();
      });
      return;
    }
    startRecording(function (t) { $("consentState").textContent = "Heard: " + t.slice(-80); }, "consentBar", "consentLevel").then(function (ctl) {
      recCtl = ctl; btn.textContent = "Stop"; $("consentState").textContent = "Recording… read the line, then press Stop.";
    }).catch(function (e) { toast(e.message || "The microphone could not be used. Allow the microphone and try again."); });
  };
  function showConsent() {
    var c = ST.consent; if (!c) return;
    var a = $("consentAudio"); a.src = URL.createObjectURL(c.wav); a.classList.remove("hide");
    $("consentState").textContent = "Consent recorded on " + c.date + (c.secs ? ", " + Math.round(c.secs) + " seconds" : "") + ". " + cleanNote(c.clean);
    $("listenedRow").classList.toggle("hide", !(c.score != null && c.score < C.CONSENT_PASS));
    if (c.score === null || c.score === undefined) $("consentCheck").innerHTML = '<span class="note">' + (IS_PHONE ? "On a phone the app does not check the spoken words, because a phone cannot listen and record at the same time." : "This browser cannot check the spoken words.") + ' Listen back to make sure the whole line was read, then tick the box below.</span>';
    else if (c.score >= C.CONSENT_PASS) $("consentCheck").innerHTML = '<span class="ok">The consent line was heard (' + Math.round(c.score * 100) + "% of the words).</span>";
    else $("consentCheck").innerHTML = '<span class="warn">The browser heard only ' + Math.round(c.score * 100) + "% of the consent words. Browsers often miss words, so listen back: if the whole line is there, tick the box below; if not, record it again.</span>";
    if (!consentLangOk()) $("consentCheck").innerHTML = '<span class="warn">This consent was recorded in ' + C.lang(recTL(c)).name + '. You chose ' + C.lang(textLang()).name + ', so please record the consent line above again in ' + C.lang(textLang()).name + '. The app compares your sample with a consent in the same language.</span>';
  }
  // recordings are compared like with like: consent and sample in the same recording language
  function recTL(r) { return C.studioTextLang((r && r.lang) || "en"); }
  function consentLangOk() { return !!ST.consent && recTL(ST.consent) === textLang(); }
  function curSamples() { return ST.samples.filter(function (x) { return recTL(x) === textLang(); }); }
  function consentOk() {
    var c = ST.consent;
    return !!(c && consentLangOk() && $("ownVoice").checked && (c.score === null || c.score === undefined || c.score >= C.CONSENT_PASS || (c.listened && $("consentListened").checked)) && c.name === $("spName").value.trim());
  }
  $("consentListened").onchange = function () { if (ST.consent) { ST.consent.listened = this.checked; DB.set("studio:consent", ST.consent); } gate(); };
  $("ownVoice").onchange = function () { if (ST.consent) { ST.consent.ticked = this.checked; DB.set("studio:consent", ST.consent); } gate(); };

  function addSample(r, from) {
    ST.samples.push({ wav: r.wav, raw: r.raw, clean: r.clean, secs: r.secs, at: Date.now(), from: from, lang: from === "file" ? recLang() : textLang() });
    DB.set("studio:samples", ST.samples); showSamples(); gate();
  }
  var sampleCtl = null;
  $("recSample").onclick = function () {
    var btn = this;
    if (sampleCtl) {
      btn.disabled = true;
      sampleCtl.stop().then(function (r) { sampleCtl = null; btn.disabled = false; btn.textContent = "Record another part"; addSample(r, "recorded"); });
      return;
    }
    if (ST.samples.length >= 3) { toast("Three parts are enough. Delete one to record again."); return; }
    startRecording(null, "sampleBar", "sampleLevel").then(function (ctl) { sampleCtl = ctl; btn.textContent = "Stop"; $("sampleState").textContent = "Recording… read the passage, then press Stop."; })
      .catch(function (e) { toast(e.message || "The microphone could not be used."); });
  };
  $("sampleFile").onchange = function () {
    var f = this.files && this.files[0]; this.value = ""; if (!f) return;
    if (ST.samples.length >= 3) { toast("Three parts are enough. Delete one first."); return; }
    $("sampleState").textContent = "Cleaning the recording…";
    toWav(f).then(function (w) { addSample(w, "file"); })
      .catch(function () { toast("That audio file could not be read. Try an MP3, M4A or WAV file."); });
  };
  function totalSecs() { return curSamples().reduce(function (a, s) { return a + (s.secs || 0); }, 0); }
  function showSamples() {
    var ul = $("sampleList"); ul.innerHTML = "";
    ST.samples.forEach(function (s, i) {
      var li = document.createElement("li"), au = document.createElement("audio"), del = document.createElement("button");
      au.controls = true; au.src = URL.createObjectURL(s.wav); au.style.maxWidth = "100%";
      del.className = "btn ghost"; del.textContent = "Delete"; del.style.marginLeft = "8px";
      del.onclick = function () { ST.samples.splice(i, 1); DB.set("studio:samples", ST.samples); showSamples(); gate(); };
      var other = recTL(s) !== textLang();
      li.appendChild(document.createTextNode("Part " + (i + 1) + (s.from === "file" ? " (added file" : " (recorded") + ", " + C.lang(recTL(s)).name + (s.secs ? ", " + Math.round(s.secs) + " s" : "") + ")" + (other ? " · not used for " + C.lang(textLang()).name + " " : " ")));
      if (other) li.style.opacity = "0.6";
      li.appendChild(au); li.appendChild(del);
      var cn = document.createElement("div"); cn.className = "note"; cn.textContent = cleanNote(s.clean); li.appendChild(cn);
      if (s.raw && s.raw !== s.wav && s.clean && !s.clean.failed) {
        var dt = document.createElement("details"), sm = document.createElement("summary"), ra = document.createElement("audio");
        sm.textContent = "Hear the original, before clean-up"; ra.controls = true; ra.src = URL.createObjectURL(s.raw); ra.style.maxWidth = "100%";
        dt.appendChild(sm); dt.appendChild(ra); li.appendChild(dt);
      }
      ul.appendChild(li);
    });
    var t = totalSecs();
    $("sampleState").textContent = curSamples().length ? "Recorded " + Math.round(t) + " seconds in " + C.lang(textLang()).name + "." + (t < MIN_SAMPLE_SECS ? " Please record at least " + MIN_SAMPLE_SECS + " seconds." : " That is enough.") : (consentOk() ? "Ready to record." : "Record your consent first.");
  }
  $("saveRecs").onclick = function () {
    var name = C.slug($("spName").value || "voice"), files = [];
    if (ST.consent) files.push({ n: name + "-consent-" + ST.consent.date + ".wav", b: ST.consent.wav });
    if (ST.consent && ST.consent.raw && ST.consent.raw !== ST.consent.wav) files.push({ n: name + "-consent-original.wav", b: ST.consent.raw });
    ST.samples.forEach(function (s, i) {
      files.push({ n: name + "-sample-" + (i + 1) + ".wav", b: s.wav });
      if (s.raw && s.raw !== s.wav) files.push({ n: name + "-sample-" + (i + 1) + "-original.wav", b: s.raw });
    });
    loadScript(CDN.zip).then(function () {
      var z = new window.JSZip();
      files.forEach(function (f) { z.file(f.n, f.b); });
      z.file("consent.txt", "Name: " + (ST.consent && ST.consent.name) + "\nDate: " + (ST.consent && ST.consent.date) + "\nConsent line read aloud:\n" + (ST.consent && ST.consent.text) + "\n");
      return z.generateAsync({ type: "blob" }).then(function (b) { saveBlob(b, name + "-voice-recordings.zip"); });
    }).catch(function () { files.forEach(function (f) { saveBlob(f.b, f.n); }); });
  };

  // The voice is copied from the longest sample, cut to 12 seconds (the model uses 5 to 15).
  function bestSample() {
    var s = curSamples().sort(function (a, b) { return (b.secs || 0) - (a.secs || 0); })[0];
    return wavPcm(s.wav).then(function (p) { return C.clipPcm(p, 0.3, 12); });
  }
  $("makeVoice").onclick = function () {
    if (!consentOk() || totalSecs() < MIN_SAMPLE_SECS) return;
    var btn = this, name = $("spName").value.trim(), g = $("spGender").value;
    btn.disabled = true; ST.making = true;
    $("makeState").textContent = "Loading the voice model…";
    $("retryVoice").classList.add("hide");
    checkComputer();
    var mw = Wave("makeWave"); mw.start();
    loadVox(function (st) { $("loadBar").style.width = (st.stage === "prepare" || st.stage === "ready" ? 100 : st.pct) + "%"; $("makeState").textContent = voxStatusText(st); })
      .then(function (tts) {
        $("loadBar").style.width = "100%";
        $("makeState").textContent = "Checking that the sample is the same voice as the consent (the checker downloads about 100 MB the first time)…";
        return Promise.all([wavPcm(ST.consent.wav).then(function (cp) { return C.clipPcm(cp, 0.3, 12); }), bestSample()]).then(function (clips) {
          return Promise.all([speakerVector(clips[0]), speakerVector(clips[1])]).catch(function (e) {
            var err = new Error("The same-voice check could not be loaded. " + (e && e.message ? e.message : "") + " Press Try again."); err.retry = true; throw err;
          }).then(function (vecs) {
            var sim = C.cosine(vecs[0], vecs[1]);
            $("speakerCheck").innerHTML = sim >= C.SAME_SPEAKER
              ? '<span class="ok">The sample matches the consent voice (' + sim.toFixed(2) + ").</span>"
              : '<span class="warn">The sample does not sound like the person who read the consent line (' + sim.toFixed(2) + "). Only the person who gave consent can be cloned. If this is wrong, record the sample again here, in the same room and at the same distance as the consent.</span>";
            if (sim < C.SAME_SPEAKER) throw new Error("Not the same voice, so no cloned voice was made.");
            $("makeState").textContent = "Copying your voice…";
            var id = "voice-" + C.slug(name) + "-" + Date.now(), ref = C.clipPcm(clips[1], 0, 10);
            return DB.set("studio:voiceref:" + id, ref).then(function () { return onModel(function () { return pocketClone(tts, ref); }); }).then(function (r) {
              pocketVoice = { id: id, ref: r };
              LS.setItem("listen.clonevoice", JSON.stringify({ id: id, name: name, gender: g, consent: ST.consent.date, match: Math.round(sim * 100) / 100, model: "Pocket TTS" }));
              $("makeState").innerHTML = '<span class="ok">Your cloned voice is ready. Press "Hear my cloned voice".</span>';
              showVoice();
            });
          });
        });
      })
      .catch(function (e) {
        $("makeState").textContent = e.message || "The cloned voice could not be made.";
        if (e && e.retry) $("retryVoice").classList.remove("hide");
      })
      .then(function () { mw.stop(); ST.making = false; gate(); });
  };
  $("retryVoice").onclick = function () { resetVox(); $("makeVoice").disabled = false; $("makeVoice").click(); };
  // What this computer has, shown before the big download
  function checkComputer() {
    var bits = [], gpu = !!navigator.gpu, mem = navigator.deviceMemory;
    if (mem) bits.push("about " + mem + " GB of memory" + (mem < 4 ? " (4 GB or more works best)" : ""));
    var p = navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    p.then(function (est) {
      if (est && est.quota) {
        var free = (est.quota - (est.usage || 0)) / 1e9;
        bits.push(free.toFixed(1) + " GB free for downloads" + (free < 0.5 ? ": the model needs about 300 MB, so free some disk space first" : ""));
      }
      $("computerNote").textContent = bits.length ? "This computer: " + bits.join(", ") + "." : "";
    }).catch(function () { $("computerNote").textContent = bits.length ? "This computer: " + bits.join(", ") + "." : ""; });
  }
  function showVoice() {
    var v = studioVoice();
    $("voiceState").textContent = v ? "Cloned voice: " + v.name + " (" + v.gender + "), consent recorded " + v.consent + "." : "";
  }
  $("testVoice").onclick = function () {
    var btn = this; btn.disabled = true; $("voiceState").textContent = "Making a short test…";
    audio.src = SILENT; var pp = audio.play(); if (pp && pp.catch) pp.catch(function () {});
    cloneSpeak("Hello. This is my cloned voice. Welcome to my books, and happy listening.")
      .then(function (a) { playBlob(new Blob([C.encodeWav(a.samples, a.sampleRate)], { type: "audio/wav" }), function () {}); showVoice(); })
      .catch(function (e) { $("voiceState").textContent = e.message; })
      .then(function () { btn.disabled = false; });
  };

  function lockReason() {
    var c = ST.consent;
    return !c ? "Record your consent first (step 3)." : !consentLangOk() ? "Record your consent again in " + C.lang(textLang()).name + " first (step 3)." :
      c.name !== $("spName").value.trim() ? "The name in step 1 must be the same as in the consent recording (step 3)." :
      (c.score != null && c.score < C.CONSENT_PASS && !$("consentListened").checked) ? "Listen to your consent and tick \"I listened back\" in step 3 to go on." :
      !$("ownVoice").checked ? "Tick the box \"This is my own voice\" in step 3 to go on." : "";
  }
  function gate() {
    var ok = consentOk();
    $("recSample").disabled = !ok && !sampleCtl;
    $("sampleFile").disabled = !ok;
    var why = lockReason();
    $("sampleWhy").textContent = ok ? "" : why;
    if (!curSamples().length) $("sampleState").textContent = ok ? "Ready to record in " + C.lang(textLang()).name + "." : why;
    $("saveRecs").disabled = !ST.consent;
    $("makeVoice").disabled = !(ok && totalSecs() >= MIN_SAMPLE_SECS) || ST.making;
    if (!ST.making) {
      if (!ok) $("makeState").textContent = ST.consent && !consentLangOk() ? "Record your consent in " + C.lang(textLang()).name + " first (step 3)." : "Record your consent first (step 3).";
      else if (totalSecs() < MIN_SAMPLE_SECS) $("makeState").textContent = "Record at least " + MIN_SAMPLE_SECS + " seconds of sample (step 4).";
      else if (/^Record /.test($("makeState").textContent)) $("makeState").textContent = "";
    }
    var v = studioVoice();
    $("testVoice").disabled = !v;
    $("stMake").disabled = !bookVoice() || ST.making;
    if (typeof showF5 === "function") showF5();
  }

  /* ---- step 5: make a book's audio ---- */
  var stBooks = [], stBook = null, stAbort = null;
  function fillStudioBooks() {
    var sel = $("stBook"); sel.innerHTML = ""; stBooks = [];
    S.catalog.forEach(function (b) { stBooks.push(Object.assign({ kind: "site" }, b)); });
    (S.mine || []).forEach(function (b) { stBooks.push(Object.assign({ kind: "mine" }, b)); });
    var first = -1;
    stBooks.forEach(function (b, i) {
      var bl = bookLang(b), en = bl === "en" || C.f5Lang(bl), L = C.lang(bl);
      var o = new Option(b.title + " (" + b.pages + " pages)" + (bl === "en" ? "" : " · " + L.name + (en ? ", with IndicF5" : ", not yet for the cloned voice")), i);
      o.disabled = !en; sel.appendChild(o); if (en && first < 0) first = i;
    });
    var want = stBooks.findIndex(function (b, i) { return !sel.options[i].disabled && bookLang(b) === textLang(); });
    sel.value = want >= 0 ? want : first >= 0 ? first : 0;
    $("stLang").textContent = "English books use your cloned voice from step 5. Telugu and Hindi books use your IndicF5 voice from step 5b. Other languages are not ready for a cloned voice yet.";
    stPick();
  }
  function stPick() {
    var b = stBooks[$("stBook").value]; if (!b) return;
    getBook(b).then(function (book) {
      stBook = book; book.lang = book.lang || bookLang(b); $("stFrom").max = $("stTo").max = book.pages.length; $("stFrom").value = 1; $("stTo").value = book.pages.length; stCost(); refreshPack(); gate();
    });
  }

  /* ---- IndicF5 (AI4Bharat, MIT) on its free Hugging Face app, for Telugu and Hindi ---- */
  var F5 = { space: "ai4bharat/IndicF5", url: "https://ai4bharat-indicf5.hf.space/", api: "/synthesize_speech", conn: null, rec: null, clip: null, onStatus: null, lastError: "" };
  function hfToken() { var t = LS.getItem("listen.hftoken") || ""; return /^hf_[A-Za-z0-9]{10,}$/.test(t) ? t : ""; }
  // characters per request: short enough for Hugging Face's time per request, long enough to
  // keep the number of requests (each one counts against the free daily limit) low
  var F5_PART = 500;
  function f5Say(t) { if (F5.onStatus) F5.onStatus(t); }
  function f5Connect() {
    if (F5.conn) return F5.conn;
    var load = window.ListenLoaders && window.ListenLoaders.gradio ? window.ListenLoaders.gradio() : import(new URL("vendor/gradio-client/index.min.js", location.href).href);
    var tok = hfToken();
    // "status" must be asked for: without it the client hides errors and just ends the request
    var opts = { record_history: false, events: ["data", "status"], status_callback: function (st) {
      if (st && /sleeping|starting|building/.test(st.status)) f5Say("IndicF5 is waking up on Hugging Face. This can take a minute or two…");
      if (st && (st.status === "space_error" || st.status === "paused")) f5Say("IndicF5 on Hugging Face says: " + (st.message || st.detail));
    } };
    if (tok) opts.token = opts.hf_token = tok;
    f5Say("Connecting to IndicF5 on Hugging Face…");
    F5.conn = load.then(function (m) {
      function within(p, ms, what) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error(what + " timed out")); }, ms); })]); }
      return within(m.Client.connect(F5.space, opts), 90000, "connect").catch(function (e1) {
        return within(m.Client.connect(F5.url, opts), 90000, "connect").catch(function () { throw Object.assign(new Error("connect: " + ((e1 && e1.message) || e1)), { stage: "connect" }); });
      }).then(function (c) { return { c: c, m: m }; });
    });
    F5.conn.catch(function () { F5.conn = null; });
    return F5.conn;
  }
  function f5Raw(e) {
    var m = e && (e.message || e.title || (e.original_msg) || (typeof e === "string" ? e : ""));
    if (!m && e && typeof e === "object") try { m = JSON.stringify(e).slice(0, 300); } catch (x) { m = String(e); }
    return String(m || e || "");
  }
  function f5Error(e) {
    var m = f5Raw(e); F5.lastError = m;
    if (/quota|ZeroGPU|GPU task aborted|exceeded|IP-based|runs limit/i.test(m)) {
      if (!hfToken() && $("hfBox")) $("hfBox").open = true;
      return "Today's free Hugging Face time is used up. It comes back 24 hours after you first used it today" + (hfToken() ? "." : ". To go on sooner, make a free Hugging Face account and paste its Read token in step 5b, under \"Use your free Hugging Face account\" (now open).");
    }
    if (/timed out|timeout/i.test(m)) return "IndicF5 on Hugging Face took too long to answer (it may be busy). Please try again in a few minutes.";
    if (/^connect|fetch|network|sleep|building|paused|not found|404|503|Failed to/i.test(m)) return "The page could not reach IndicF5 on Hugging Face. Check the internet connection and try again in a few minutes.";
    return "IndicF5 could not make the audio.";
  }
  // one request, with live status (queue place, working), a time limit and the real reason on failure
  function f5Job(x, text, ref, signal) {
    return new Promise(function (resolve, reject) {
      var job = x.c.submit(F5.api, [text, x.m.handle_file(ref.wav), ref.text]), done = false;
      var limit = setTimeout(function () { if (done) return; done = true; try { job.cancel(); } catch (e) {} reject(new Error("timed out after 2.5 minutes")); }, 150000);
      if (signal) signal.addEventListener("abort", function () { if (done) return; done = true; clearTimeout(limit); try { job.cancel(); } catch (e) {} reject(Object.assign(new Error("Stopped"), { name: "AbortError" })); });
      (function pump() {
        job.next().then(function (r) {
          if (done) return;
          if (r.done) { done = true; clearTimeout(limit); reject(new Error("IndicF5 ended without sending audio" + (F5.lastStatus ? " (last status: " + F5.lastStatus + ")" : ""))); return; }
          var msg = r.value || {};
          if (msg.type === "status") {
            F5.lastStatus = [msg.stage, msg.code, msg.title, msg.message].filter(Boolean).join(", ");
            if (msg.stage === "error") { done = true; clearTimeout(limit); reject(new Error(msg.message || msg.title || msg.original_msg || "error from IndicF5")); return; }
            if (msg.stage === "pending") f5Say(msg.position ? "Waiting in Hugging Face's queue (place " + (msg.position + 1) + ")…" : "Waiting for a free Hugging Face computer…");
            if (msg.stage === "generating") f5Say("IndicF5 is making the audio…");
          }
          if (msg.type === "data") { done = true; clearTimeout(limit); try { job.cancel(); } catch (e) {} resolve(msg); return; }
          pump();
        }).catch(function (e) { if (done) return; done = true; clearTimeout(limit); reject(e); });
      })();
    });
  }
  function f5Once(text, ref, signal) {
    return f5Connect().then(function (x) {
      if (signal && signal.aborted) throw Object.assign(new Error("Stopped"), { name: "AbortError" });
      return f5Job(x, text, ref, signal);
    }).then(function (res) {
      var d = res && res.data && res.data[0];
      if (typeof d === "string" && !/^https?:|^blob:|^data:/.test(d)) throw new Error("IndicF5 said: " + d);
      var url = d && (d.url || (typeof d === "string" ? d : null));
      if (!url) throw new Error("no audio came back");
      f5Say("Downloading the audio…");
      var tok = hfToken();
      return fetch(url, tok ? { headers: { Authorization: "Bearer " + tok } } : {}).then(function (r) { if (!r.ok) throw new Error("audio download " + r.status); return r.arrayBuffer(); });
    }).then(decodeAny);
  }
  function decodeAny(buf) {
    var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
    return new Promise(function (res, rej) { ac.decodeAudioData(buf, res, rej); }).then(function (ab) {
      var out = { samples: new Float32Array(ab.getChannelData(0)), sampleRate: ab.sampleRate }; if (ac.close) ac.close(); return out;
    });
  }
  // A page in short parts (about 300 characters each): short requests finish well inside
  // Hugging Face's time limit per request, and a part that times out is tried once more.
  function f5Speak(text, ref, signal, onPart) {
    var parts = C.chunkText(text, F5_PART), outs = [], rate = 24000, chain = Promise.resolve();
    parts.forEach(function (t, i) {
      chain = chain.then(function () {
        if (onPart) onPart(i, parts.length, t.length);
        return f5Once(t, ref, signal).catch(function (e) {
          if ((e && e.name === "AbortError") || /quota|ZeroGPU|exceeded|IP-based/i.test(f5Raw(e))) throw e;
          f5Say("No answer yet, trying this part once more…"); F5.conn = null;
          return f5Once(t, ref, signal);
        });
      }).then(function (a) { rate = a.sampleRate; outs.push(a.samples); outs.push(new Float32Array(Math.round(rate * 0.3))); });
    });
    return chain.then(function () { return { samples: C.concatFloat(outs), sampleRate: rate }; })
      .catch(function (e) { if (e && e.name === "AbortError") throw e; throw new Error(f5Error(e)); });
  }
  function f5Ref(code) { return DB.get("studio:f5ref:" + code); }
  function f5Details(where, force) {
    var d = $("f5Detail"), c = ST.consent;
    if (!F5.lastError && !force) { d.classList.add("hide"); return; }
    d.classList.remove("hide"); d.open = true;
    $("f5DetailText").textContent = "Stopped at: " + where +
      "\nRecording language: " + recLang() + " (texts in " + textLang() + ")" +
      "\nConsent: " + (c ? "recorded in " + recTL(c) + ", words heard " + (c.score == null ? "not checked" : Math.round(c.score * 100) + "%") + ", own-voice box " + ($("ownVoice").checked ? "ticked" : "not ticked") + ", name " + (c.name === $("spName").value.trim() ? "matches" : "differs") : "none") +
      "\nSentence for IndicF5: " + (F5.clip ? Math.round(F5.clip.secs) + " s in " + F5.clip.lang : "none") +
      "\nSame-voice score: " + (F5.sim == null ? "not checked" : F5.sim.toFixed(2) + " (needs " + C.SAME_SPEAKER + ")") +
      "\nToken saved: " + (hfToken() ? "yes" : "no") +
      "\nMessage from Hugging Face: " + (F5.lastError || "none");
  }
  $("checkF5").onclick = function () {
    var btn = this; btn.disabled = true; F5.conn = null; F5.lastError = "";
    F5.onStatus = function (t) { $("f5Conn").textContent = t; };
    f5Connect().then(function () { $("f5Conn").innerHTML = '<span class="ok">IndicF5 on Hugging Face is reachable from this browser.</span>' + (hfToken() ? " Your token is in use." : " No token is saved, so the smaller free time for visitors applies."); f5Details(""); })
      .catch(function (e) { $("f5Conn").textContent = f5Error(e); f5Details("connecting"); })
      .then(function () { btn.disabled = false; F5.onStatus = null; });
  };
  function showF5() {
    if (!F5) return;
    var code = textLang(), L = C.lang(code), on = C.f5Lang(code);
    $("f5Lang").textContent = on ? "Recording language: " + L.name + " · voice model: IndicF5 on Hugging Face. Read this one sentence in a calm, steady voice, then press Stop." :
      "Choose Telugu or Hindi as the recording language in step 1 to use this step.";
    $("f5Line").textContent = on ? C.refLine(code) : ""; $("f5Line").lang = code; $("f5Line").classList.toggle("hide", !on);
    $("recF5").disabled = !(on && consentOk()) && !F5.rec;
    if (on && !consentOk() && !F5.clip) $("f5State").textContent = lockReason();
    var v = on ? studioVoiceFor(code) : null;
    $("testF5").disabled = !v;
    $("f5VoiceState").textContent = v ? "Cloned " + L.name + " voice: " + v.name + ", consent recorded " + v.consent + "." : "";
    $("makeF5").disabled = !(on && consentOk() && F5.clip && F5.clip.lang === code) || ST.making;
    $("hfState").textContent = hfToken() ? "A Hugging Face token is saved in this browser." : "No token saved: the app uses the smaller free time for visitors.";
  }
  function loadF5Clip() {
    var code = textLang(); F5.clip = null; $("f5Audio").classList.add("hide");
    if (!C.f5Lang(code)) { showF5(); return Promise.resolve(); }
    return DB.get("studio:f5clip:" + code).then(function (c) {
      if (c) { F5.clip = c; $("f5Audio").src = URL.createObjectURL(c.wav); $("f5Audio").classList.remove("hide"); $("f5State").textContent = "Sentence recorded, " + Math.round(c.secs) + " seconds."; }
      showF5();
    });
  }
  $("hfSave").onclick = function () {
    var t = $("hfToken").value.trim();
    if (!/^hf_[A-Za-z0-9]{10,}$/.test(t)) { $("hfState").textContent = "That does not look like a Hugging Face token. It starts with hf_."; return; }
    LS.setItem("listen.hftoken", t); $("hfToken").value = ""; F5.conn = null; showF5();
  };
  $("hfForget").onclick = function () { LS.removeItem("listen.hftoken"); $("hfToken").value = ""; F5.conn = null; showF5(); };
  $("recF5").onclick = function () {
    var btn = this, code = textLang();
    if (F5.rec) {
      btn.disabled = true;
      F5.rec.stop().then(function (r) {
        F5.rec = null; btn.disabled = false; btn.textContent = "Record again";
        if (r.secs < 2) { $("f5State").textContent = "That was only " + Math.round(r.secs) + " seconds. Please read the whole passage."; showF5(); return; }
        if (r.secs > 15) { $("f5State").textContent = "That was " + Math.round(r.secs) + " seconds. Please read just this one sentence, then press Stop (15 seconds at most)."; showF5(); return; }
        var score = r.canHear ? C.consentMatch(C.refLine(code), r.heard) : null;
        var wordNote = score !== null && score < C.CONSENT_PASS ? " The browser heard only " + Math.round(score * 100) + "% of the words. That is often the browser, not you: listen back, and record again only if a word was missed." : "";
        F5.clip = { wav: r.wav, secs: r.secs, lang: code, text: C.refLine(code), at: Date.now() };
        DB.set("studio:f5clip:" + code, F5.clip);
        $("f5Audio").src = URL.createObjectURL(r.wav); $("f5Audio").classList.remove("hide");
        $("f5State").textContent = "Sentence recorded, " + Math.round(r.secs) + " seconds. " + cleanNote(r.clean) + wordNote;
        showF5();
      });
      return;
    }
    startRecording(function (t) { $("f5State").textContent = "Heard: " + t.slice(-60); }, "f5Bar", "f5Level").then(function (ctl) {
      F5.rec = ctl; btn.textContent = "Stop"; btn.disabled = false; $("f5State").textContent = "Recording… read the passage, then press Stop.";
    }).catch(function (e) { toast(e.message || "The microphone could not be used. Allow the microphone and try again."); });
  };
  $("makeF5").onclick = function () {
    var code = textLang(), L = C.lang(code), name = $("spName").value.trim(), g = $("spGender").value, clip = F5.clip;
    if (!clip || !consentOk()) return;
    ST.making = true; showF5(); gate();
    var w = Wave("f5Wave"); w.start();
    $("f5Make").textContent = "Checking that this passage is the same voice as your consent (the checker downloads about 100 MB the first time)…";
    Promise.all([wavPcm(ST.consent.wav).then(function (p) { return C.clipPcm(p, 0.3, 12); }), wavPcm(clip.wav).then(function (p) { return C.clipPcm(p, 0, 12); })])
      .then(function (pcs) { return Promise.all([speakerVector(pcs[0]), speakerVector(pcs[1])]); })
      .then(function (vecs) {
        var sim = C.cosine(vecs[0], vecs[1]); F5.sim = sim;
        $("f5Check").innerHTML = sim >= C.SAME_SPEAKER ? '<span class="ok">The passage matches the consent voice (' + sim.toFixed(2) + ").</span>"
          : '<span class="warn">The passage does not sound like the person who read the consent line (' + sim.toFixed(2) + "). Record both in the same room, at the same distance.</span>";
        if (sim < C.SAME_SPEAKER) throw new Error("Not the same voice, so no cloned voice was made.");
        var id = "f5-" + code + "-" + C.slug(name) + "-" + Date.now();
        return DB.set("studio:f5ref:" + code, { id: id, wav: clip.wav, text: clip.text }).then(function () {
          LS.setItem("listen.clonevoice." + code, JSON.stringify({ id: id, name: name, gender: g, lang: code, consent: ST.consent.date, match: Math.round(sim * 100) / 100, model: "IndicF5" }));
          $("f5Make").textContent = "Your " + L.name + " voice is saved. Now asking IndicF5 for a short " + L.name + " test…";
          F5.lastError = ""; F5.onStatus = function (t) { $("f5Make").textContent = t; };
          return f5Speak(code === "te" ? "నమస్కారం. ఇది నా క్లోన్ చేసిన గొంతు." : "नमस्ते। यह मेरी क्लोन की गई आवाज़ है।", { wav: clip.wav, text: clip.text }).then(function (a) {
            $("f5Make").innerHTML = '<span class="ok">Your ' + L.name + ' cloned voice is ready. You are hearing a short test.</span>';
            playBlob(new Blob([C.encodeWav(a.samples, a.sampleRate)], { type: "audio/wav" }), function () {});
            f5Details("");
          }, function (e) {
            $("f5Make").textContent = "Your " + L.name + " voice is saved, but the test did not work: " + e.message + " Press Hear my cloned voice to try again.";
            f5Details("making the test audio");
          });
        });
      })
      .catch(function (e) { $("f5Make").textContent = e.message || "The cloned voice could not be made."; if (!F5.lastError && !/same voice/i.test(e.message || "")) F5.lastError = f5Raw(e); f5Details("making the voice", true); })
      .then(function () { F5.onStatus = null; w.stop(); ST.making = false; showF5(); gate(); fillStudioBooks(); });
  };
  $("testF5").onclick = function () {
    var code = textLang(), btn = this; btn.disabled = true; $("f5VoiceState").textContent = "Asking IndicF5 for a short test…";
    F5.lastError = ""; F5.onStatus = function (t) { $("f5VoiceState").textContent = t; };
    audio.src = SILENT; var pp = audio.play(); if (pp && pp.catch) pp.catch(function () {});
    f5Ref(code).then(function (ref) {
      if (!ref) throw new Error("Make the cloned voice first.");
      return f5Speak(code === "te" ? "నమస్కారం. నా పుస్తకాలకు స్వాగతం. హాయిగా వినండి." : "नमस्ते। मेरी किताबों में आपका स्वागत है। सुनने का आनंद लीजिए।", ref);
    }).then(function (a) { playBlob(new Blob([C.encodeWav(a.samples, a.sampleRate)], { type: "audio/wav" }), function () {}); showF5(); $("f5VoiceState").innerHTML = '<span class="ok">Playing your cloned voice.</span>'; f5Details(""); })
      .catch(function (e) { $("f5VoiceState").textContent = e.message; f5Details("hearing the cloned voice"); })
      .then(function () { btn.disabled = false; F5.onStatus = null; });
  };

  function stCost() {
    if (!stBook) return;
    var r = C.clampRange(stBook, $("stFrom").value, $("stTo").value);
    var mins = C.minutesInRange(stBook, r.from, r.to);
    if (C.f5Lang(bookLang(stBook))) {
      var parts = 0; for (var q = r.from; q <= r.to; q++) parts += C.chunkText(stBook.pages[q - 1], F5_PART).length;
      $("stCost").textContent = "Pages " + r.from + " to " + r.to + ": about " + fmtMin(mins) + " of audio, sent to IndicF5 on Hugging Face in " + parts + (parts === 1 ? " part" : " parts") + ". It is free, but the free time each day covers only a few pages. If it runs out, the pages made so far are kept and you can go on the next day.";
      return;
    }
    $("stCost").textContent = "Pages " + r.from + " to " + r.to + ": about " + fmtMin(mins) + " of audio. Making it should take about " + C.fmtClock(estimateSecs("cloned", mins)) + " on this computer (a guess until it starts). It is free; it only uses this computer's time.";
  }
  $("stBook").onchange = stPick; $("stFrom").onchange = $("stTo").onchange = stCost;
  function packKey(page) { var v = bookVoice(); return "page:" + (v && v.id) + ":" + stBook.id + ":" + page; }
  function refreshPack(keep) {
    if (!stBook) return;
    DB.keys().then(function (ks) {
      var v = bookVoice(), pre = "page:" + (v && v.id) + ":" + stBook.id + ":";
      var have = ks.filter(function (k) { return String(k).indexOf(pre) === 0; }).length;
      $("stPack").disabled = !have;
      var made = have ? have + " of " + stBook.pages.length + " pages of this book are made in your voice." : "";
      $("stState").textContent = keep ? keep + (made ? " " + made : "") : made;
    });
  }
  $("stMake").onclick = function () {
    var r = C.clampRange(stBook, $("stFrom").value, $("stTo").value), p = r.from, n = r.to - r.from + 1, done = 0;
    ST.making = true; gate(); $("stStop").classList.remove("hide");
    stAbort = window.AbortController ? new AbortController() : null;
    var total = C.charsInRange(stBook, r.from, r.to), doneChars = 0, stopped = false;
    var timer = ConvTimer("stTimer", total, C.f5Lang(bookLang(stBook)) ? null : estimateSecs("cloned", C.minutesInRange(stBook, r.from, r.to)), "stWave");
    var lock = null; if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request("screen").then(function (l) { lock = l; }).catch(function () {});
    function unlock() { if (lock) { try { lock.release(); } catch (e) {} lock = null; } F5.onStatus = null; }
    $("stDetail").classList.add("hide");
    (function next() {
      if (!ST.making || p > r.to) {
        unlock();
        if (p > r.to) timer.end("Finished all " + n + (n === 1 ? " page" : " pages") + " in {t}."); else timer.end("Stopped after {t}. Pages made so far are kept.");
        ST.making = false; $("stStop").classList.add("hide"); gate(); refreshPack(); return;
      }
      var page = p, k = packKey(page);
      DB.get(k).then(function (hit) {
        if (hit) return;
        $("stState").textContent = "Making page " + page + " (" + (done + 1) + " of " + n + ")…";
        timer.progress(doneChars, "Page " + page + " of " + r.to);
        var text = stBook.pages[page - 1].replace(/^#+\s*/gm, "");
        var useF5 = C.f5Lang(bookLang(stBook));
        var partNote = "";
        if (useF5) { F5.lastError = ""; F5.onStatus = function (t) { $("stState").textContent = "Page " + page + partNote + ": " + t; }; }
        if (useF5 && /communicative\s+english|ksrm/i.test(stBook.title + " " + (stBook.author || ""))) throw new Error("This book is private to KSRM, so the app will not send its pages to Hugging Face.");
        return (useF5 ? f5Ref(bookLang(stBook)).then(function (ref) {
            if (!ref) throw new Error("Make your " + C.lang(bookLang(stBook)).name + " cloned voice first (step 5b).");
            var partDone = 0;
            return f5Speak(text, ref, stAbort && stAbort.signal, function (i, n, len) {
              partNote = n > 1 ? ", part " + (i + 1) + " of " + n : "";
              $("stState").textContent = "Page " + page + partNote + ": sending to IndicF5…";
              timer.progress(doneChars + partDone, "Page " + page + partNote); partDone += len;
            });
          })
          : cloneSpeak(text, stAbort && stAbort.signal)).then(function (a) { timer.feed(a.samples); return mp3FromFloat(a.samples, a.sampleRate); }).then(function (b) { return DB.set(k, b); });
      }).then(function () { doneChars += stBook.pages[page - 1].length; timer.progress(doneChars); done++; $("stBar").style.width = (100 * done / n) + "%"; p++; next(); })
        .catch(function (e) {
          unlock();
          if (F5.lastError) { $("stDetail").classList.remove("hide"); $("stDetailText").textContent = "Stopped at: page " + page + "\nToken saved: " + (hfToken() ? "yes" : "no") + "\nMessage from Hugging Face: " + F5.lastError; }
          var why = e && e.name === "AbortError" ? "Stopped." : (e && e.message) || "Something went wrong.";
          if (!F5.lastError && !(e && e.name === "AbortError")) { $("stDetail").classList.remove("hide"); $("stDetailText").textContent = "Stopped at: page " + page + "\nMessage: " + f5Raw(e); }
          $("stDetail").open = !$("stDetail").classList.contains("hide");
          timer.end((e && e.name === "AbortError" ? "Stopped" : "Stopped by a problem") + " after {t}. " + (e && e.name === "AbortError" ? "" : why));
          ST.making = false; $("stStop").classList.add("hide"); gate(); refreshPack(why + " Pages made so far are kept."); });
    })();
  };
  $("stStop").onclick = function () { ST.making = false; if (stAbort) stAbort.abort(); };
  $("stPack").onclick = function () {
    var v = bookVoice(); if (!v || !stBook) return;
    var dirName = C.slug(v.name), btn = this;
    btn.disabled = true;
    var timer = ConvTimer("packTimer", 100, null, "packWave");
    timer.progress(0, "Collecting the pages");
    loadScript(CDN.zip).then(function () {
      var z = new window.JSZip(), list = { name: v.name, gender: v.gender, kind: "cloned", consent: v.consent, made: new Date().toISOString().slice(0, 10), pages: {} }, chain = Promise.resolve(), n = stBook.pages.length;
      for (var pg = 1; pg <= n; pg++) (function (page) {
        chain = chain.then(function () { return DB.get(packKey(page)); }).then(function (b) {
          timer.progress(Math.round(30 * page / n), "Collecting page " + page + " of " + n);
          if (!b) return;
          var fn = "audio/" + stBook.id + "/" + dirName + "/p" + C.pad3(page) + (b.type === "audio/wav" ? ".wav" : ".mp3");
          z.file(fn, b); list.pages[String(page)] = fn;
        });
      })(pg);
      return chain.then(function () {
        list.model = v.model || "Pocket TTS"; list.lang = bookLang(stBook);
        z.file("voice.json", JSON.stringify({ book: stBook.id, title: stBook.title, audio: list }, null, 1));
        if (ST.consent) z.file("consent/" + dirName + "-consent-" + ST.consent.date + ".wav", ST.consent.wav);
        return z.generateAsync({ type: "blob" }, function (m) { timer.progress(30 + Math.round(0.7 * (m.percent || 0)), "Packing: " + Math.round(m.percent || 0) + "%"); });
      }).then(function (b) {
        var mb = b.size / 1e6; timer.end("The audiobook pack is ready (" + (mb < 0.1 ? "under 0.1" : Math.round(mb * 10) / 10) + " MB), made in {t}. It is in your downloads.");
        saveBlob(b, stBook.id + "-" + dirName + "-audiobook.zip");
      });
    }).catch(function () { timer.end("The pack could not be made on this browser (stopped after {t})."); })
      .then(function () { btn.disabled = false; });
  };


  /* ---------- start ---------- */
  (function init() {
    try { var v = JSON.parse(LS.getItem("listen.voice") || "null"); if (v) { S.voice = v.voice || "male"; S.quality = v.quality || "device"; S.accent = v.accent || "indian"; } } catch (e) {}
    S.lang = LS.getItem("listen.lang") || "en";
    $("accentSel").value = S.accent; fillLangs(); langNote();
    var r = parseFloat(LS.getItem("listen.rate")); if (r) { S.rate = r; $("rate").value = r; $("rateVal").textContent = r.toFixed(2) + "×"; }
    $("spName").value = LS.getItem("listen.spname") || ""; $("spGender").value = LS.getItem("listen.spgender") || "male";
    $("cleanOn").checked = LS.getItem("listen.clean") !== "0";
    fillSpLang(); refreshConsent(); markVoice();
    Promise.all([DB.get("studio:consent"), DB.get("studio:samples")]).then(function (x) {
      if (x[0]) { ST.consent = x[0]; $("consentListened").checked = !!x[0].listened; showConsent(); $("ownVoice").checked = !!x[0].ticked; }
      if (x[1]) ST.samples = x[1];
      showSamples(); showVoice(); gate(); loadF5Clip();
    });
    loadCatalog();
    showTab(location.hash === "#studio" ? "studio" : "listen");
    window.addEventListener("pagehide", function () { if (S.playing) savePos(); });
  })();

  window.ListenApp = { S: S, ST: ST, openBook: openBook, play: play, pause: pause, jump: jump, rebuild: rebuild, setRange: setRange, readFile: readFile, gate: gate, consentOk: consentOk, DB: DB };
})();
