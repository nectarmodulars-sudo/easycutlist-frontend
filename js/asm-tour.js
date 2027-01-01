/* asm-tour.js — guided intro tour of the Cutlist Builder (feature switch 'tour').
   Spotlights one part of the screen at a time with a small card (Back / Next / Skip, 🔊 Listen).
   Starts once after sign-in (after the WhatsApp welcome box); "Take the tour" in the header replays it.
   Texts are English here; other languages come from /asm/tour/text (translated once, cached).
   Never mention AI in user-facing text. */
(function () {
  'use strict';
  var API = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:3001' : 'https://api.easycutlist.com';
  var DONE = 'ecl_tour_done';
  var VOICE = { English: 'en-IN', Hinglish: 'hi-IN', Hindi: 'hi-IN', Marathi: 'mr-IN', Gujarati: 'gu-IN', Tamil: 'ta-IN', Telugu: 'te-IN', Kannada: 'kn-IN', Malayalam: 'ml-IN',
    Bengali: 'bn-IN', Punjabi: 'pa-IN', Odia: 'or-IN', Assamese: 'as-IN', Urdu: 'ur-IN', Nepali: 'ne-NP' };
  var $ = function (s) { return document.querySelector(s); };
  var byText = function (sel, re) { return Array.prototype.find.call(document.querySelectorAll(sel), function (e) { return re.test(e.textContent || '') && e.offsetParent !== null; }); };
  var vis = function (e) { return e && e.offsetParent !== null ? e : null; };

  /* the 9 steps: where to point, the English text, and (optional) something to wait for */
  var STEPS = [
    { at: function () { return vis($('#asm-catalogue-list')); }, t: 'Pick an item', b: 'This is your catalogue. Click an item to start — for example "2 door open wardrobe".',
      wait: function () { return !!$('.asm-sbs-item'); }, waitMsg: 'Click an item in the list to continue' },
    { at: function () { return byText('button, .tab, [role=tab], span', /^\s*3D VIEW\s*$/i); }, t: 'See it in 3D', b: 'Switch between Image, 3D view, Output sizes and Elevations. You can turn the 3D with your mouse and open the doors.' },
    { at: function () { return vis($('.asm-sbs-item-inputs')) || vis($('.asm-input-zone')); }, t: 'Type your sizes here', b: 'Change W, H or D — the cutlist updates instantly. Try it: make W 1200.' },
    { at: function () { return vis($('.asm-out-block')) || vis($('.asm-sbs-item-outputs')); }, t: 'Your cutlist', b: 'Every part with its size, qty and material. Tick "Deduct edge band" to see the cut size after edge banding.' },
    { at: function () { return byText('button', /Save\s*→\s*Ready/); }, t: 'Add it to the project', b: 'Press "Save → Ready" to add this item to Ready Items (your project). Add as many items as the job needs.' },
    { at: function () { return byText('button', /Export Optimizer/); }, t: 'Optimise the sheets', b: 'Send all Ready Items to the Optimizer — it works out how many sheets you need and the waste.' },
    { at: function () { return byText('button', /Export Files/); }, t: 'Print and share', b: 'Export the cutlist as PDF, Excel or labels for the workshop.' },
    { at: function () { return document.documentElement.classList.contains('feat-csa-off') ? null : vis($('.asm-menu-btn')); }, t: 'Match it to your factory', b: '☰ Menu → Match My Size: set your packing, channel gap, back panel and other factory standards once — every item follows them.' },
    { at: function () { return vis($('.acal-btn-add')); }, t: 'Make your own items', b: 'Add a new item from a photo and its outer size — it is built with your own standards. Need help? Message us anytime from Help & Support.' }
  ];

  var S = { i: 0, txt: null, lang: 'English', on: false, timer: null };

  var css = document.createElement('style');
  css.textContent = [
    'html.feat-tour-off .ecl-tour-btn{display:none!important}',
    'html.feat-tour-test .ecl-tour-btn::after{content:"TEST";margin-left:6px;font:700 9px system-ui,sans-serif;background:#E01E5A;color:#fff;border-radius:3px;padding:1px 4px}',
    '.ecl-tour-btn{background:rgba(236,178,46,.15);color:#ECB22E;border:1px solid rgba(236,178,46,.45);border-radius:6px;height:28px;padding:0 10px;font:600 12px inherit;cursor:pointer;margin-right:6px}',
    '#ecl-tour-spot{position:fixed;z-index:100060;border:2px solid #ECB22E;border-radius:10px;box-shadow:0 0 0 9999px rgba(0,0,0,.62);transition:all .25s;pointer-events:none}',
    '#ecl-tour-block{position:fixed;inset:0;z-index:100059}',
    '#ecl-tour-card{position:fixed;z-index:100061;width:300px;max-width:calc(100vw - 24px);background:#1A1D21;border:1px solid #3A3D42;border-radius:12px;padding:14px 14px 12px;color:#eee;font-family:inherit;box-shadow:0 12px 32px rgba(0,0,0,.5)}',
    '#ecl-tour-card .top{display:flex;justify-content:space-between;font-size:12px;color:#8A8F98}',
    '#ecl-tour-card h4{margin:6px 0 4px;font-size:16px;color:#fff}',
    '#ecl-tour-card p{margin:0;font-size:14px;line-height:1.5;color:#C9CDD2}',
    '#ecl-tour-card .bar{display:flex;gap:3px;margin:12px 0 10px}#ecl-tour-card .bar i{height:4px;flex:1;border-radius:2px;background:#3A3D42}#ecl-tour-card .bar i.on{background:#ECB22E}',
    '#ecl-tour-card .act{display:flex;justify-content:space-between;align-items:center}',
    '#ecl-tour-card button{border:1px solid #3A3D42;background:#22252A;color:#ddd;border-radius:7px;padding:6px 12px;font:600 13px inherit;cursor:pointer}',
    '#ecl-tour-card button.p{background:#ECB22E;color:#1a1a1a;border-color:#ECB22E}#ecl-tour-card button:disabled{opacity:.45;cursor:not-allowed}',
    '#ecl-tour-card a{color:#8A8F98;font-size:12.5px}#ecl-tour-card .wait{margin-top:8px;font-size:12.5px;color:#ECB22E}',
    '#ecl-tour-card .say{background:none;border:0;color:#ECB22E;padding:0;font-size:12.5px}'
  ].join('\n');
  document.head.appendChild(css);

  function allowed() { return !!(window.ASMFeatures && ASMFeatures.on && ASMFeatures.on('tour')) && !document.documentElement.classList.contains('feat-tour-off'); }
  function lang() { try { return localStorage.getItem('asm_ai_lang') || 'English'; } catch (e) { return 'English'; } }
  function hdr() { try { return typeof authHeader === 'function' ? authHeader() : {}; } catch (e) { return {}; } }
  function text(i) { var x = S.txt && S.txt[i]; return x && x.t ? x : STEPS[i]; }

  function loadText() {
    S.lang = lang(); S.txt = null;
    if (S.lang === 'English') return;
    fetch(API + '/asm/tour/text', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, hdr()),
      body: JSON.stringify({ lang: S.lang, steps: STEPS.map(function (s) { return { t: s.t, b: s.b }; }) }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (j && j.success && j.steps) { S.txt = j.steps; if (S.on) draw(); } }).catch(function () {});
  }

  function start() {
    if (!allowed()) return;
    if (window.ASMModule && ASMModule.openASM && !vis(document.querySelector('.asm-sbs-body'))) { try { ASMModule.openASM(); } catch (e) {} }
    S.on = true; S.i = 0; loadText();
    try { window.speechSynthesis && speechSynthesis.getVoices(); } catch (e) {}   // starts loading the voice list
    if (!$('#ecl-tour-block')) { var b = document.createElement('div'); b.id = 'ecl-tour-block'; document.body.appendChild(b); }
    if (!$('#ecl-tour-spot')) { var s = document.createElement('div'); s.id = 'ecl-tour-spot'; document.body.appendChild(s); }
    if (!$('#ecl-tour-card')) { var c = document.createElement('div'); c.id = 'ecl-tour-card'; document.body.appendChild(c); }
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true); document.addEventListener('keydown', keys);
    setTimeout(draw, 300);
  }
  function stop(done) {
    S.on = false; clearInterval(S.timer);
    ['#ecl-tour-block', '#ecl-tour-spot', '#ecl-tour-card'].forEach(function (s) { var e = $(s); if (e) e.remove(); });
    window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); document.removeEventListener('keydown', keys);
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
    try { localStorage.setItem(DONE, '1'); } catch (e) {}
  }
  function keys(e) {
    if (e.key === 'Escape') stop();
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  }
  function waiting() { var st = STEPS[S.i]; return st.wait && !st.wait(); }
  function go(d) {
    if (d > 0 && waiting()) return;
    var n = S.i + d;
    if (n < 0) return;
    if (n >= STEPS.length) { stop(true); return; }
    S.i = n; draw();
  }

  function draw() {
    if (!S.on) return;
    var st = STEPS[S.i], tx = text(S.i), c = $('#ecl-tour-card'), el = st.at();
    if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
    // the target is clickable during a hands-on step (pick an item / type a size)
    $('#ecl-tour-block').style.display = el && (st.wait || S.i === 2) ? 'none' : '';
    c.innerHTML = '<div class="top"><span>Step ' + (S.i + 1) + ' of ' + STEPS.length + '</span>' + ('speechSynthesis' in window ? '<button class="say" onclick="ECLTour._say()">🔊 Listen</button>' : '') + '</div>' +
      '<h4>' + esc(tx.t) + '</h4><p>' + esc(tx.b) + '</p>' +
      (waiting() ? '<div class="wait">' + esc(st.waitMsg || '') + '</div>' : '') +
      '<div class="bar">' + STEPS.map(function (x, i) { return '<i class="' + (i <= S.i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="act"><a href="#" onclick="ECLTour.stop();return false">Skip tour</a><span style="display:flex;gap:6px">' +
      (S.i ? '<button onclick="ECLTour._go(-1)">Back</button>' : '') +
      '<button class="p" ' + (waiting() ? 'disabled' : '') + ' onclick="ECLTour._go(1)">' + (S.i === STEPS.length - 1 ? 'Finish' : 'Next') + '</button></span></div>';
    place();
    clearInterval(S.timer);
    if (st.wait && waiting()) S.timer = setInterval(function () { if (!waiting()) { clearInterval(S.timer); draw(); } else place(); }, 500);
  }
  function place() {
    if (!S.on) return;
    var st = STEPS[S.i], el = st.at(), spot = $('#ecl-tour-spot'), c = $('#ecl-tour-card');
    if (!spot || !c) return;
    var W = innerWidth, H = innerHeight, cw = c.offsetWidth || 300, ch = c.offsetHeight || 180;
    if (!el) {                                                    // not on screen: card in the middle
      spot.style.cssText = 'left:50%;top:50%;width:0;height:0;border:0';
      c.style.left = Math.max(12, (W - cw) / 2) + 'px'; c.style.top = Math.max(12, (H - ch) / 2) + 'px';
      return;
    }
    var r = el.getBoundingClientRect(), pad = 6;
    var top = Math.max(4, r.top - pad), left = Math.max(4, r.left - pad), bot = Math.min(H - 4, r.bottom + pad), right = Math.min(W - 4, r.right + pad);
    spot.style.cssText = 'left:' + left + 'px;top:' + top + 'px;width:' + (right - left) + 'px;height:' + (bot - top) + 'px';
    var x, y;
    if (right + 14 + cw < W) { x = right + 14; y = top; }                 // right of it
    else if (left - 14 - cw > 0) { x = left - 14 - cw; y = top; }         // left of it
    else if (bot + 14 + ch < H) { x = Math.min(W - cw - 12, Math.max(12, left)); y = bot + 14; }   // below
    else { x = Math.min(W - cw - 12, Math.max(12, left)); y = Math.max(12, top - 14 - ch); }      // above
    c.style.left = x + 'px'; c.style.top = Math.min(H - ch - 12, Math.max(12, y)) + 'px';
  }
  /* Read the card aloud. The browser only has the voices installed on the device: if there is no voice
     for the language it falls back to an English voice, which skips Devanagari / other scripts. So pick
     a real voice for the language, else one that can read the same script (Hindi for Marathi), else say so. */
  var SAME_SCRIPT = { mr: 'hi', kok: 'hi', ne: 'hi', mai: 'hi', doi: 'hi', brx: 'hi', sa: 'hi', as: 'bn', mni: 'bn', ur: 'ur' };
  function pickVoice(code) {
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [], base = code.split('-')[0];
    var by = function (b) { return vs.find(function (v) { return v.lang && v.lang.toLowerCase().replace('_', '-').split('-')[0] === b; }); };
    return by(base) || (SAME_SCRIPT[base] && by(SAME_SCRIPT[base])) || (S.lang === 'Hinglish' || S.lang === 'English' ? by('hi') || by('en') : null);
  }
  function say() {
    try {
      var tx = text(S.i), code = VOICE[S.lang] || 'hi-IN', v = pickVoice(code);
      if (!v && speechSynthesis.getVoices().length === 0) {             // voices still loading (Chrome): try again once
        speechSynthesis.onvoiceschanged = function () { speechSynthesis.onvoiceschanged = null; say(); }; return;
      }
      if (!v) { note('This device has no ' + S.lang + ' voice. On Windows: Settings → Time & language → Speech → Add voices (Hindi also reads Marathi). Chrome on Android has most Indian voices.'); return; }
      var u = new SpeechSynthesisUtterance(tx.t + '. ' + tx.b);
      u.voice = v; u.lang = v.lang; u.rate = 0.95;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      if (v.lang.split('-')[0] !== code.split('-')[0]) note('Reading with the ' + v.name + ' voice — no ' + S.lang + ' voice on this device.');
    } catch (e) {}
  }
  function note(m) {
    var c = $('#ecl-tour-card'); if (!c) return;
    var n = c.querySelector('.vnote') || c.appendChild(document.createElement('div'));
    n.className = 'vnote wait'; n.textContent = m;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* "Take the tour" button in the header + first-time start */
  function addButton() {
    if ($('.ecl-tour-btn')) return;
    var anchor = document.getElementById('hdr-tutorial-btn') || document.getElementById('hdr-user') || document.getElementById('hdr-signin-btn');
    if (!anchor || !anchor.parentNode) return;
    var b = document.createElement('button');
    b.className = 'ecl-tour-btn'; b.type = 'button'; b.textContent = 'Take the tour'; b.title = 'A 2-minute intro to EasyCutList';
    b.onclick = start;
    anchor.parentNode.insertBefore(b, anchor);
  }
  function firstTime() {
    var seen; try { seen = localStorage.getItem(DONE) === '1'; } catch (e) { seen = true; }
    if (seen) return;
    var h = hdr(); if (!h.Authorization) return;                  // signed-in users only
    if (!allowed()) return;
    if (document.getElementById('ecl-welcome')) return;          // WhatsApp box first
    start(); clearInterval(boot);
  }
  var tries = 0, boot = setInterval(function () {
    addButton();
    if (window.ASMFeatures && ASMFeatures.get && ASMFeatures.get()) firstTime();
    if (++tries > 120 || S.on) clearInterval(boot);              // check for up to 3 minutes
  }, 1500);

  window.ECLTour = { start: start, stop: function () { stop(); }, _go: go, _say: say };
})();
