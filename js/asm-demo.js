/* asm-demo.js — Live Demo page controller (31 Dec 2026).
   demo.html?i=<token> keeps the token and opens the app; this file then shows the demo screen:
   sign in with Google (the invited email) → choose language → Start → the ElevenLabs demo agent talks and
   drives the Cutlist Builder through ASMDrive (asm-drive.js). 📷 sends a photo to /asm/demo/photo.
   Server: easycutlist-api/asm-demo.js. Admin: asm-admin-local → Demo tab. */
(function () {
  'use strict';
  var KEY = 'ecl_demo_token', KEY_AT = 'ecl_demo_at';
  var API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:3001' : 'https://api.easycutlist.com';
  var EL_SDK = 'https://cdn.jsdelivr.net/npm/@elevenlabs/client/+esm';
  var LANGS = [
    ['hi', 'हिन्दी', 'Hindi', 'Namaste {n}! Main EasyCutList ka demo assistant hoon. Aap kya banate hain — wardrobe, kitchen, ya poora interior?'],
    ['en', 'English', 'English', 'Hello {n}! I am the EasyCutList demo assistant. What do you make — wardrobes, kitchens, or full interiors?'],
    ['mr', 'मराठी', 'Marathi', 'नमस्कार {n}! मी EasyCutList चा डेमो असिस्टंट आहे. तुम्ही काय बनवता — वॉर्डरोब, किचन की पूर्ण इंटिरियर?'],
    ['gu', 'ગુજરાતી', 'Gujarati', 'નમસ્તે {n}! હું EasyCutList નો ડેમો આસિસ્ટન્ટ છું. તમે શું બનાવો છો — વોર્ડરોબ, કિચન કે આખું ઇન્ટિરિયર?'],
    ['bn', 'বাংলা', 'Bengali', 'নমস্কার {n}! আমি EasyCutList-এর ডেমো অ্যাসিস্ট্যান্ট। আপনি কী বানান — ওয়ার্ডরোব, কিচেন না পুরো ইন্টেরিয়র?'],
    ['ta', 'தமிழ்', 'Tamil', 'வணக்கம் {n}! நான் EasyCutList டெமோ உதவியாளர். நீங்கள் என்ன செய்கிறீர்கள் — வார்ட்ரோப், கிச்சன், அல்லது முழு இன்டீரியர்?'],
    ['te', 'తెలుగు', 'Telugu', 'నమస్కారం {n}! నేను EasyCutList డెమో అసిస్టెంట్‌ని. మీరు ఏమి తయారు చేస్తారు — వార్డ్‌రోబ్, కిచెన్, లేదా పూర్తి ఇంటీరియర్?'],
    ['kn', 'ಕನ್ನಡ', 'Kannada', 'ನಮಸ್ಕಾರ {n}! ನಾನು EasyCutList ಡೆಮೊ ಸಹಾಯಕ. ನೀವು ಏನು ಮಾಡುತ್ತೀರಿ — ವಾರ್ಡ್‌ರೋಬ್, ಕಿಚನ್, ಅಥವಾ ಪೂರ್ಣ ಇಂಟೀರಿಯರ್?'],
    ['ml', 'മലയാളം', 'Malayalam', 'നമസ്കാരം {n}! ഞാൻ EasyCutList ഡെമോ അസിസ്റ്റന്റ് ആണ്. നിങ്ങൾ എന്താണ് നിർമ്മിക്കുന്നത് — വാർഡ്രോബ്, കിച്ചൻ, അല്ലെങ്കിൽ മുഴുവൻ ഇന്റീരിയർ?'],
    ['pa', 'ਪੰਜਾਬੀ', 'Punjabi', 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ {n}! ਮੈਂ EasyCutList ਦਾ ਡੈਮੋ ਅਸਿਸਟੈਂਟ ਹਾਂ। ਤੁਸੀਂ ਕੀ ਬਣਾਉਂਦੇ ਹੋ — ਵਾਰਡਰੋਬ, ਕਿਚਨ, ਜਾਂ ਪੂਰਾ ਇੰਟੀਰੀਅਰ?'],
    ['or', 'ଓଡ଼ିଆ', 'Odia', 'ନମସ୍କାର {n}! ମୁଁ EasyCutList ର ଡେମୋ ଆସିଷ୍ଟାଣ୍ଟ। ଆପଣ କଣ ତିଆରି କରନ୍ତି — ୱାର୍ଡରୋବ, କିଚେନ୍, ନା ପୂରା ଇଣ୍ଟେରିଅର୍?'],
    ['as', 'অসমীয়া', 'Assamese', 'নমস্কাৰ {n}! মই EasyCutList ৰ ডেমো এচিষ্টেণ্ট। আপুনি কি বনায় — ৱাৰ্ডৰোব, কিচেন, নে গোটেই ইণ্টেৰিয়ৰ?'],
    ['ur', 'اردو', 'Urdu', 'السلام علیکم {n}! میں EasyCutList کا ڈیمو اسسٹنٹ ہوں۔ آپ کیا بناتے ہیں — وارڈروب، کچن یا پورا انٹیریئر؟']
  ];
  var S = { locked: false, itemsUsed: 0, maxItems: 1, nudgeAt: 0, token: null, conv: null, session: null, name: '', lang: 'hi', minutes: 0, left: 0, beatT: null, tickT: null, started: 0, log: [], events: [], ended: false, muted: false };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function token() {
    var q = new URLSearchParams(location.search), t = q.get('demo') || q.get('i');
    try {
      if (t && /^[A-Za-z0-9_-]{10,64}$/.test(t)) { localStorage.setItem(KEY, t); localStorage.setItem(KEY_AT, String(Date.now())); return t; }
      var s = localStorage.getItem(KEY), at = +localStorage.getItem(KEY_AT) || 0;
      if (s && Date.now() - at < 3 * 3600 * 1000) return s;           // back from Google sign-in (the URL loses the token)
    } catch (e) {}
    return null;
  }
  function forget() { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY_AT); } catch (e) {} }
  async function authToken() {
    try { if (typeof supa !== 'undefined' && supa) { var r = await supa.auth.getSession(); return r.data.session ? r.data.session.access_token : null; } } catch (e) {}
    return null;
  }
  async function userEmail() { try { var r = await supa.auth.getSession(); return r.data.session ? r.data.session.user.email : null; } catch (e) { return null; } }
  async function post(path, body) {
    var t = await authToken();
    var r = await fetch(API + path, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}), body: JSON.stringify(body || {}) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok) { var e = new Error(j.error || ('Error ' + r.status)); e.wrongEmail = j.wrongEmail; e.status = r.status; throw e; }
    return j;
  }

  /* ── styles ── */
  function css() {
    if ($('dmo-css')) return;
    var s = document.createElement('style'); s.id = 'dmo-css';
    s.textContent = '#dmo-gate{position:fixed;inset:0;z-index:100100;background:#350D36;display:flex;align-items:center;justify-content:center;font:15px/1.5 system-ui,sans-serif;color:#fff;padding:16px}' +
      '#dmo-gate .box{background:#1d1f24;border:1px solid #3a3d42;border-radius:14px;max-width:460px;width:100%;padding:26px}#dmo-gate h1{margin:0 0 6px;font-size:22px}#dmo-gate h1 span{color:#ECB22E}#dmo-gate p{color:#c9ccd1;margin:6px 0 14px}' +
      '#dmo-gate .langs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 16px}#dmo-gate .langs button{background:#2a2d33;border:2px solid transparent;color:#fff;border-radius:8px;padding:10px 4px;cursor:pointer;font:600 15px system-ui}' +
      '#dmo-gate .langs button[aria-pressed=true]{border-color:#ECB22E;background:#3b3420}#dmo-gate .go{width:100%;background:#ECB22E;color:#1D1C1D;border:0;border-radius:8px;padding:12px;font:800 16px system-ui;cursor:pointer}#dmo-gate .go:disabled{opacity:.6}' +
      '#dmo-gate .err{background:#4a1026;border-radius:8px;padding:10px 12px;margin:10px 0;color:#fff}#dmo-gate .small{font-size:12px;color:#9a9da2;margin-top:12px}' +
      '#dmo-dock{position:fixed;z-index:100060;right:12px;top:64px;bottom:12px;width:330px;background:#1a1c20;border:1px solid #3a3d42;border-radius:12px;display:flex;flex-direction:column;font:14px/1.45 system-ui,sans-serif;color:#eee;box-shadow:0 12px 40px rgba(0,0,0,.5)}' +
      '#dmo-dock.min{top:auto;height:56px}#dmo-dock .hd{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #2a2d33}#dmo-dock .orb{width:30px;height:30px;border-radius:50%;background:#2EB67D;flex:none;transition:transform .2s}' +
      '#dmo-dock .orb.talk{background:#ECB22E;animation:dmoP .8s infinite alternate}@keyframes dmoP{to{transform:scale(1.18)}}#dmo-dock .hd b{display:block;font-size:14px}#dmo-dock .hd small{color:#9a9da2}' +
      '#dmo-dock .hd .tm{margin-left:auto;font:700 13px system-ui;color:#ECB22E}#dmo-dock .log{flex:1;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:8px;min-height:0}#dmo-dock.min .log,#dmo-dock.min .ft{display:none}' +
      '#dmo-dock .m{max-width:92%;padding:8px 10px;border-radius:10px;white-space:pre-wrap}#dmo-dock .m.u{align-self:flex-end;background:#3a2f12;color:#f5e6c4}#dmo-dock .m.a{align-self:flex-start;background:#25282e}#dmo-dock .m.s{align-self:center;background:none;color:#9a9da2;font-size:12px;text-align:center}' +
      '#dmo-dock .m img{display:block;max-width:100%;border-radius:6px}#dmo-dock .ft{display:flex;gap:6px;padding:10px;border-top:1px solid #2a2d33}#dmo-dock .ft button{flex:1;border:0;border-radius:8px;padding:9px 4px;font:700 13px system-ui;cursor:pointer;background:#2a2d33;color:#fff}' +
      '#dmo-dock .ft .end{background:#E01E5A}#dmo-dock .ft .on{background:#ECB22E;color:#1d1c1d}' +
      '#dmo-dock .ft{flex-wrap:wrap}#dmo-dock .ft .talk{flex:1 1 100%;padding:13px 4px;font-size:15px;background:#2EB67D}#dmo-dock .ft .talk.live{background:#E01E5A;animation:dmoP .8s infinite alternate}#dmo-dock .ft .talk.ask{background:#ECB22E;color:#1d1c1d}#dmo-dock.min .ft{display:none}' +
      '@media(min-width:761px){body.dmo-on #asm-fullpage{right:350px!important;width:auto!important}}' +
      'body.dmo-live #ecl-welcome{display:none!important}' +
      '@media(max-width:760px){#dmo-dock{left:8px;right:8px;width:auto;top:auto;height:42vh;bottom:8px}#dmo-dock.min{height:56px}}';
    document.head.appendChild(s);
  }

  /* ── gate: sign in, language, start ── */
  function gate(html) {
    css(); var g = $('dmo-gate'); if (!g) { g = document.createElement('div'); g.id = 'dmo-gate'; document.body.appendChild(g); }
    g.innerHTML = '<div class="box" role="dialog" aria-label="EasyCutList live demo"><h1>EasyCutList <span>Live Demo</span></h1>' + html + '</div>';
    return g;
  }
  async function showGate() {
    var email = await userEmail();
    if (!email) {
      gate('<p>Talk to our demo assistant. It shows you the whole software live, in your language.</p><p><b>Step 1:</b> sign in with the Google account your demo link was sent for.</p>' +
        '<button class="go" id="dmo-signin">Sign in with Google</button><div class="small">Allow the microphone when the browser asks. Best on Chrome.</div>');
      $('dmo-signin').onclick = function () { if (typeof signInGoogle === 'function') signInGoogle(); };
      return;
    }
    gate('<p>Checking your demo link…</p>');
    var info;
    try { info = await post('/asm/demo/check', { token: S.token }); }
    catch (e) {
      gate('<div class="err">' + esc(e.message) + '</div>' + (e.wrongEmail ? '<p>You are signed in as <b>' + esc(email) + '</b>.</p><button class="go" id="dmo-switch">Sign in with another Google account</button>' : '') +
        '<div class="small">Need help? WhatsApp +91 75077 44859</div>');
      if ($('dmo-switch')) $('dmo-switch').onclick = async function () { try { await supa.auth.signOut(); } catch (x) {} if (typeof signInGoogle === 'function') signInGoogle(); };
      return;
    }
    S.lang = info.lang || 'hi'; S.name = info.name || '';
    gate('<p>Namaste <b>' + esc(S.name || email) + '</b>! Your demo: <b>' + info.minutes + ' minutes</b>.</p><p><b>Choose your language:</b></p>' +
      '<div class="langs">' + LANGS.map(function (l) { return '<button type="button" data-l="' + l[0] + '" aria-pressed="' + (l[0] === S.lang) + '">' + l[1] + '</button>'; }).join('') + '</div>' +
      '<button class="go" id="dmo-go">▶ Start the demo</button><div class="small">You will talk with your voice. The assistant shows everything on the screen. You can also send a photo of your design or site measurements.</div>');
    $('dmo-gate').querySelector('.langs').onclick = function (e) { var b = e.target.closest('[data-l]'); if (!b) return; S.lang = b.dataset.l; this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); };
    $('dmo-go').onclick = start;
  }

  /* ── the conversation ── */
  function dock() {
    css(); if ($('dmo-dock')) return;
    var d = document.createElement('div'); d.id = 'dmo-dock';
    d.innerHTML = '<div class="hd"><div class="orb" id="dmo-orb"></div><div><b>Demo assistant</b><small id="dmo-st">Connecting…</small></div><span class="tm" id="dmo-tm"></span><button id="dmo-min" aria-label="Minimise" style="background:none;border:0;color:#ccc;font-size:18px;cursor:pointer">▁</button></div>' +
      '<div class="log" id="dmo-log" aria-live="polite"></div>' +
      '<div class="ft"><button class="talk" id="dmo-talk">🎤 Tap to talk</button><button id="dmo-photo" title="Send a photo of your design or measurements">📷 Photo</button><button class="end" id="dmo-end">End</button></div>' +
      '<input type="file" id="dmo-file" accept="image/*" hidden>';
    document.body.appendChild(d); document.body.classList.add('dmo-on', 'dmo-live');
    try { sessionStorage.setItem('ecl_contact_skip', '1'); } catch (e) {}       // no WhatsApp welcome form during a demo
    var w = $('ecl-welcome'); if (w) w.remove();
    $('dmo-min').onclick = function () { d.classList.toggle('min'); document.body.classList.toggle('dmo-on', !d.classList.contains('min')); };
    $('dmo-end').onclick = function () { if (confirm('End the demo?')) end('user'); };
    $('dmo-talk').onclick = function () { if (S.talk) closeTalk(); else openTalk(); };
    $('dmo-photo').onclick = function () { $('dmo-file').click(); };
    $('dmo-file').onchange = function () { var f = this.files && this.files[0]; this.value = ''; if (f) photo(f); };
  }
  function say(who, text, html) {
    var l = $('dmo-log'); if (!l) return; var m = document.createElement('div'); m.className = 'm ' + who;
    if (html) m.innerHTML = html; else m.textContent = text; l.appendChild(m); l.scrollTop = 1e6;
    if (who !== 's' && text) S.log.push({ who: who === 'u' ? 'user' : 'agent', text: text, at: new Date().toISOString() });
  }
  function status(t) { var s = $('dmo-st'); if (s) s.textContent = t; }
  function clock() { var t = $('dmo-tm'); if (!t) return; var l = Math.max(0, S.left - (Date.now() - S.lastBeatAt) / 60000), m = Math.floor(l), s = Math.floor((l - m) * 60); t.textContent = m + ':' + String(s).padStart(2, '0'); }

  /* ── mic: off by default. On only when the person taps "Tap to talk", or for a few seconds after the
     assistant asks a question (its sentence ends with ?). While they talk the assistant's sound is muted, so no echo. ── */
  function applyMic() {
    var on = S.talk || (S.ask && !S.speaking);
    try { S.conv && S.conv.setMicMuted(!on); } catch (e) {}
    var b = $('dmo-talk');
    if (b) { b.className = 'talk' + (S.talk ? ' live' : S.ask && !S.speaking ? ' ask' : ''); b.textContent = S.talk ? '🔴 Listening… tap when done' : (S.ask && !S.speaking) ? '🎤 Your answer — speak now' : '🎤 Tap to talk'; }
    status(S.talk ? 'Listening to you…' : S.speaking ? 'Speaking…' : on ? 'Listening for your answer…' : 'Tap the green button to talk');
  }
  function openTalk() {
    S.talk = true; S.ask = false; clearTimeout(S.askT); clearTimeout(S.talkT);
    try { S.conv && S.conv.setVolume({ volume: 0 }); } catch (e) {}        // assistant goes quiet while the person talks
    S.talkT = setTimeout(closeTalk, 25000); applyMic();
  }
  function closeTalk() {
    S.talk = false; S.ask = false; clearTimeout(S.talkT); clearTimeout(S.askT);
    try { S.conv && S.conv.setVolume({ volume: 1 }); } catch (e) {}
    applyMic();
  }
  function openAsk() {
    if (S.talk) return; S.ask = true; clearTimeout(S.askT);
    S.askT = setTimeout(function () { S.ask = false; applyMic(); }, 12000); applyMic();
  }

  async function start() {
    var b = $('dmo-go'); if (b) { b.disabled = true; b.textContent = 'Starting…'; }
    try {
      try { await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { gate('<div class="err">The microphone is blocked. Allow the microphone for easycutlist.com in the browser (the 🔒 icon next to the address), then reload this page.</div>'); return; }
      var r = await post('/asm/demo/start', { token: S.token, lang: S.lang });
      S.session = r.session; S.maxItems = r.maxItems || 1; S.itemsUsed = 0; S.minutes = S.left = r.minutes; S.lastBeatAt = Date.now(); S.name = r.name || S.name;
      if (window.ASMModule && ASMModule.openASM) { try { await ASMModule.openASM(); } catch (e) {} }
      $('dmo-gate').remove(); dock(); S.locked = true; say('s', 'Just talk — tell the assistant your sizes or what you want to see. It does everything on the screen for you.');
      var el = await import(EL_SDK);
      var L = LANGS.find(function (x) { return x[0] === S.lang; }) || LANGS[0], first = L[3].replace('{n}', S.name || '');
      var opts = {
        signedUrl: r.signedUrl,
        dynamicVariables: { user_name: S.name || 'ji', language_name: L[2], minutes: String(r.minutes), prices: r.prices, max_items: String(S.maxItems) },
        overrides: { agent: { language: S.lang, firstMessage: first }, conversation: { maxDurationSeconds: Math.round(r.minutes * 60) + 60 } },
        clientTools: {
          get_screen: async function (p) { var s = window.ASMDrive ? ASMDrive.screen(p && p.what === 'catalogue') : {}; S.events.push({ t: Date.now(), tool: 'get_screen' }); return JSON.stringify(s); },
          ecl_action: async function (p) {
            p = p || {};
            if (p.action === 'open_item' && S.itemsUsed >= S.maxItems) return 'error: this demo allows only ' + S.maxItems + ' item' + (S.maxItems > 1 ? 's' : '') + '. Do not open another. Keep explaining features on the item already made (change its sizes with set_input, 3D, elevations, cutlist, Match my Size, Optimizer, stickers, drilling).';
            var res = window.ASMDrive ? await ASMDrive.act(p) : 'error: not ready';
            if (p.action === 'open_item' && /^ok/.test(res)) S.itemsUsed++; S.events.push({ t: Date.now(), tool: 'ecl_action', args: p, res: res }); return res; }
        },
        onConnect: function () { S.started = Date.now(); setTimeout(applyMic, 0); },
        onDisconnect: function () { if (!S.ended) end('disconnect'); },
        onError: function (m) { console.error('[demo]', m); say('s', 'Voice error. If it stops, press End and open the link again.'); },
        onModeChange: function (m) {
          S.speaking = m.mode === 'speaking'; var o = $('dmo-orb'); if (o) o.classList.toggle('talk', S.speaking);
          clearTimeout(S.micT);
          if (S.speaking) { S.ask = false; clearTimeout(S.askT); applyMic(); }
          else S.micT = setTimeout(function () { if (S.askNext) { S.askNext = false; openAsk(); } else applyMic(); }, 400);
        },
        onMessage: function (m) {
          if (!m || !m.message) return; var u = m.source === 'user'; say(u ? 'u' : 'a', m.message);
          if (u) { if (S.talk) setTimeout(closeTalk, 600); else { S.ask = false; applyMic(); } }
          else S.askNext = /[?？؟]\s*["'”)]*\s*$/.test(m.message);              // assistant asked something → listen after it finishes
        }
      };
      try { S.conv = await el.Conversation.startSession(opts); }
      catch (e) {                                                       // that language's voice is not available: Hindi voice, chosen language text
        if (S.lang === 'hi') throw e;
        say('s', 'Voice for ' + L[2] + ' is not available yet — the assistant will speak Hindi.');
        opts.overrides.agent = { language: 'hi', firstMessage: LANGS[0][3].replace('{n}', S.name || '') };
        S.conv = await el.Conversation.startSession(opts);
      }
      applyMic();                                                        // mic off until they tap or the assistant asks
      S.beatT = setInterval(beat, 60000); S.tickT = setInterval(clock, 1000); clock();
    } catch (e) {
      console.error(e);
      if ($('dmo-gate')) gate('<div class="err">' + esc(e.message || 'The demo could not start.') + '</div><button class="go" onclick="location.reload()">Try again</button><div class="small">WhatsApp +91 75077 44859</div>');
      else { say('s', 'The demo could not start: ' + (e.message || e)); }
    }
  }
  async function beat() {
    try {
      var r = await post('/asm/demo/beat', { session: S.session }); S.left = r.left; S.lastBeatAt = Date.now();
      if (r.stop) { say('s', 'Demo time is over.'); end('time'); return; }
      if (r.left <= 2 && !S.warned) { S.warned = true; try { S.conv.sendContextualUpdate('Only about 2 minutes of demo time are left. Start wrapping up: ask what they liked, answer the last doubt, tell them Swapnil will call on WhatsApp.'); } catch (e) {} }
    } catch (e) { if (e.status === 404) end('stopped'); }
  }
  function shrink(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var k = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.85)); };
      img.onerror = function () { no(new Error('This file is not a photo.')); }; img.src = url;
    });
  }
  async function photo(file) {
    try {
      var data = await shrink(file); say('u', '', '<img src="' + data + '" alt="Your photo">'); S.log.push({ who: 'user', text: '[sent a photo]', at: new Date().toISOString() });
      say('s', 'Reading your photo…');
      var items = []; try { items = ASMModule.imageCtx().items.map(function (x) { return x.name; }); } catch (e) {}
      var r = await post('/asm/demo/photo', { session: S.session, image: data, items: items });
      S.events.push({ t: Date.now(), photo: r.text });
      S.conv.sendContextualUpdate('The customer just sent a photo. What it shows (read by the system, numbers marked (?) are not sure):\n' + r.text +
        '\nNow tell them in a few words what you see, ask about anything unclear (one question at a time), and after they confirm, build it on the screen with ecl_action.');
      say('s', 'Photo read. The assistant will talk about it now.');
    } catch (e) { say('s', e.message || 'Could not read the photo.'); }
  }
  async function end(why) {
    if (S.ended) return; S.ended = true;
    S.locked = false; clearInterval(S.beatT); clearInterval(S.tickT); if (window.ASMDrive) ASMDrive.unpoint();
    try { S.conv && await S.conv.endSession(); } catch (e) {}
    try { if (S.session) await post('/asm/demo/end', { session: S.session, transcript: S.log, events: S.events.concat([{ t: Date.now(), end: why }]) }); } catch (e) {}
    forget();
    var d = $('dmo-dock'); if (d) d.remove(); document.body.classList.remove('dmo-on', 'dmo-live');
    gate('<p>Thank you' + (S.name ? ', <b>' + esc(S.name) + '</b>' : '') + '! 🙏</p><p>Swapnil will contact you on WhatsApp with plans and pricing. You can also message now:</p>' +
      '<a class="go" style="display:block;text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/917507744859?text=' + encodeURIComponent('Hi, I just saw the EasyCutList demo.') + '">WhatsApp +91 75077 44859</a>' +
      '<button class="go" style="margin-top:8px;background:#2a2d33;color:#fff" onclick="location.href=\'/?app=1\'">Open EasyCutList</button>');
  }

  /* ── only the assistant works the app: the person's own clicks and typing are blocked ── */
  function guard(e) {
    if (!S.locked || !e.isTrusted) return;                                  // the assistant's actions are not "trusted" events, so they pass
    var t = e.target; if (t && t.closest && (t.closest('#dmo-dock') || t.closest('#dmo-gate'))) return;
    if (e.type === 'focusin') { if (t && t.blur) t.blur(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if ((e.type === 'pointerdown' || e.type === 'keydown') && Date.now() - S.nudgeAt > 5000) { S.nudgeAt = Date.now(); say('s', 'In the demo the assistant does everything for you — just tell it what you want (sizes, item, feature).'); }
  }
  ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'change', 'paste', 'drop', 'dragstart', 'focusin']
    .forEach(function (t) { document.addEventListener(t, guard, true); });

  window.ASMDemo = { end: end };
  function boot() {
    S.token = token(); if (!S.token) return;
    // wait for the Supabase client of app-auth.js
    var n = 0; (function go() { if (typeof supa !== 'undefined' && supa) showGate(); else if (n++ < 50) setTimeout(go, 200); })();
    try { supa.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN' && $('dmo-gate') && $('dmo-signin')) showGate(); }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
