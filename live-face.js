/* Wisdom & Words: RR's talking photo for the live interview. One photo of RR is drawn on a canvas; while he speaks,
   the jaw opens with the loudness of his voice, he blinks, breathes, moves his head a little and nods while he listens.
   It runs on the phone itself (no video service): the face points below were found once on interviewer.jpg. */
(function () {
  "use strict";
  /* interviewer.jpg: RR's own AI picture ("My AI Video.png", waist up, 1000 x 750, chalk writing behind him softened).
     His mouth is a little open in the picture, so the jaw opens further from there; teeth are already showing. */
  var GEO = { w: 1000, h: 750, mx: 537.8, lip: 340.5, slope: -0.1, mhw: 31.9, chin: 404.7, jawL: 97.5, jawR: 41, pivotY: 720, teeth: false, maxOpen: 11,
    eyes: [{ x: 500.4, y: 258.5, w: 35.1, h: 10.7 }, { x: 566.8, y: 254.6, w: 25.4, h: 10.7 }] };

  window.LiveFace = function (canvas, src, geo) {
    var g = geo || GEO, W = g.w, H = g.h, ctx = canvas.getContext && canvas.getContext("2d");
    var noop = { setLevel: function () {}, speaking: function () {}, listening: function () {}, nod: function () {}, ready: function () { return false; }, destroy: function () {} };
    if (!ctx) return noop; // very old browser: the photo stays still
    canvas.width = W; canvas.height = H;
    var base = document.createElement("canvas"); base.width = W; base.height = H;
    var bctx = base.getContext("2d", { willReadFrequently: true });
    var frame = document.createElement("canvas"); frame.width = W; frame.height = H;
    var fctx = frame.getContext("2d");
    var jl = g.jawL || g.jaw, jr = g.jawR || g.jaw, sl = g.slope || 0;
    var rx0 = Math.max(0, Math.round(g.mx - jl - 10)), rx1 = Math.min(W, Math.round(g.mx + jr + 10));
    var ry0 = Math.max(0, Math.round(g.lip - 2 - Math.abs(sl) * Math.max(jl, jr))), ry1 = Math.min(H, Math.round(g.chin + 46 + Math.abs(sl) * Math.max(jl, jr))), rw = rx1 - rx0, rh = ry1 - ry0;
    var src0 = null, out = null, lidCol = [], ready = false, dead = false;
    var level = 0, open = 0, extLevel = null, speakOn = false, listenOn = false, nodAt = -1, blinkAt = 0, lastOpen = -1;
    var MAXOPEN = g.maxOpen || 20, T = 40, t0 = performance.now(), LIDH = Math.round(Math.max.apply(null, g.eyes.map(function (e) { return e.y + e.h * 1.2; })));

    var img = new Image();
    img.onload = function () {
      bctx.drawImage(img, 0, 0, W, H); fctx.drawImage(base, 0, 0); ready = true;
      try { src0 = bctx.getImageData(rx0, ry0, rw, rh); out = fctx.createImageData(rw, rh); } catch (e) { src0 = null; return; } // picture from another site: it stays still
      g.eyes.forEach(function (e) { // skin colour of the upper eyelid, for blinking
        var d = bctx.getImageData(Math.round(e.x - e.w * 0.2), Math.round(e.y - e.h * 1.25), Math.round(e.w * 0.4), 4).data, s = [0, 0, 0], n = 0;
        for (var i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
        lidCol.push("rgb(" + s.map(function (v) { return Math.round(v / n * 0.94); }).join(",") + ")");
      });
      blinkAt = now() + 1500;
    };
    img.crossOrigin = "anonymous"; img.src = src;

    function now() { return performance.now() - t0; }
    function fx(dx) { var a = Math.abs(dx), inner = g.mhw * 1.1, outer = Math.max(inner + 4, dx < 0 ? jl : jr); if (a <= inner) return 1; if (a >= outer) return 0; return 0.5 + 0.5 * Math.cos(Math.PI * (a - inner) / (outer - inner)); }
    function gapAt(dx) { var u = dx / g.mhw; return Math.abs(u) >= 1 ? 0 : Math.sqrt(1 - u * u); }

    function warp(A) {
      var s = src0.data, o = out.data;
      for (var x = 0; x < rw; x++) {
        var dx = x + rx0 - g.mx, D = A * fx(dx), G = Math.min(D, A * gapAt(dx)), lip = g.lip - ry0 + sl * dx, chin = g.chin - ry0 + sl * dx * 0.6;
        for (var y = 0; y < rh; y++) {
          var oi = (y * rw + x) * 4, sy;
          if (y < lip) sy = y;
          else if (y < lip + G && G >= 1.2) { // inside the open mouth, with soft edges
            var depth = (y - lip) / Math.max(1, G), edge = Math.abs(dx) / g.mhw, r = 34 + 26 * edge + 40 * depth * depth, gg = 14 + 10 * edge + 12 * depth * depth, b = 13 + 9 * edge + 10 * depth * depth;
            if (g.teeth !== false && G > 9 && y - lip < Math.min(7, G * 0.35) && edge < 0.65) { r = 205; gg = 196; b = 186; }
            var al = Math.max(0, Math.min(1, Math.min(y - lip + 0.5, lip + G - y) / 1.8)) * Math.max(0, Math.min(1, (G - 1.2) / 3));
            var u0 = Math.max(0, Math.min(rh - 1, Math.floor(lip))), ui = (u0 * rw + x) * 4;
            o[oi] = s[ui] + (r - s[ui]) * al; o[oi + 1] = s[ui + 1] + (gg - s[ui + 1]) * al; o[oi + 2] = s[ui + 2] + (b - s[ui + 2]) * al; o[oi + 3] = 255; continue;
          }
          else if (y < chin + D) sy = lip + (y - lip - G) * (chin - lip) / Math.max(1, chin + D - lip - G);
          else if (y < chin + T) sy = chin + (y - chin - D) * T / Math.max(1, T - D);
          else sy = y;
          var y0 = Math.floor(sy), f = sy - y0, y1 = Math.min(rh - 1, y0 + 1); y0 = Math.max(0, Math.min(rh - 1, y0));
          var a0 = (y0 * rw + x) * 4, a1 = (y1 * rw + x) * 4;
          o[oi] = s[a0] + (s[a1] - s[a0]) * f; o[oi + 1] = s[a0 + 1] + (s[a1 + 1] - s[a0 + 1]) * f; o[oi + 2] = s[a0 + 2] + (s[a1 + 2] - s[a0 + 2]) * f; o[oi + 3] = 255;
        }
      }
      fctx.putImageData(out, rx0, ry0);
    }
    function blink(b) {
      g.eyes.forEach(function (e, i) {
        var rx = e.w * 0.6, ry = e.h * 0.85, top = e.y - ry;
        fctx.save(); fctx.beginPath(); fctx.ellipse(e.x, e.y, rx, ry, 0, 0, Math.PI * 2); fctx.clip();
        fctx.fillStyle = lidCol[i] || "#b98a72"; fctx.fillRect(e.x - rx, top, rx * 2, ry * 2 * b);
        fctx.fillStyle = "rgba(40,24,22,0.75)"; fctx.fillRect(e.x - rx, top + ry * 2 * b - 1.5, rx * 2, 2);
        fctx.restore();
      });
    }
    function synth(t) { // mouth movement when the phone's own voice speaks (no sound data to follow)
      var syl = Math.abs(Math.sin(t / 1000 * Math.PI * 4.3)), wob = 0.55 + 0.45 * Math.sin(t / 1000 * 2.1) * Math.sin(t / 1000 * 3.7);
      return 0.12 + 0.6 * syl * Math.max(0.2, wob);
    }
    function draw() {
      if (dead) return;
      requestAnimationFrame(draw);
      if (!ready) return;
      var t = now();
      var target = speakOn ? (extLevel != null ? extLevel : synth(t)) : 0;
      level += (target - level) * 0.45; open = Math.max(0, Math.min(1, level));
      var A = open * MAXOPEN;
      if (src0 && (Math.abs(A - lastOpen) > 0.25 || lastOpen < 0)) {
        if (A < 0.4) fctx.drawImage(base, rx0, ry0, rw, rh, rx0, ry0, rw, rh); else warp(A);
        lastOpen = A;
      }
      var bt = src0 ? t - blinkAt : -1, b = 0;
      if (bt >= 0 && bt < 150) b = Math.sin(Math.PI * bt / 150);
      else if (bt >= 150) { blinkAt = t + 2600 + Math.random() * 3400; fctx.drawImage(base, 0, 0, W, LIDH, 0, 0, W, LIDH); }
      if (b > 0) { fctx.drawImage(base, 0, 0, W, LIDH, 0, 0, W, LIDH); blink(b); }
      var s = t / 1000, ang = 0.010 * Math.sin(s * 0.53) + 0.005 * Math.sin(s * 1.31) + (listenOn ? 0.012 : 0) + (speakOn ? 0.004 * Math.sin(s * 2.4) : 0);
      var dy = 2.2 * Math.sin(s * 1.5), nd = nodAt >= 0 ? (t - nodAt) / 700 : 2;
      if (nd < 1) dy += 9 * Math.sin(Math.PI * nd) * (nd < 0.5 ? 1 : 0.6); else nodAt = -1;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.translate(W / 2, g.pivotY + dy); ctx.rotate(ang); ctx.scale(1.035, 1.035); ctx.translate(-W / 2, -g.pivotY);
      ctx.drawImage(frame, 0, 0);
    }
    requestAnimationFrame(draw);
    return {
      setLevel: function (v) { extLevel = v == null ? null : Math.max(0, Math.min(1, v)); },
      speaking: function (on) { speakOn = !!on; if (!on) extLevel = null; },
      listening: function (on) { listenOn = !!on; },
      nod: function () { nodAt = now(); },
      ready: function () { return ready; },
      destroy: function () { dead = true; }
    };
  };
  window.LiveFace.GEO = GEO;
})();
