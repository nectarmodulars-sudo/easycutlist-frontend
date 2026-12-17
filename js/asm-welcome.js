/* asm-welcome.js — after the first Google sign-in, ask once for WhatsApp number, business (optional),
   city and where they heard of us. "Skip for now" hides it for this browser session; it asks again
   next time until a number is saved. Backend: easycutlist-api/asm-contact.js. Load after app-auth.js. */
(function () {
  'use strict';
  var API = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:3001' : 'https://api.easycutlist.com';
  var SOURCES = ['YouTube', 'Google search', 'Instagram', 'Facebook', 'Meta ad', 'WhatsApp', 'Friend / reference', 'Other'];
  var CC = ['+91', '+971', '+966', '+974', '+968', '+965', '+973', '+977', '+880', '+94', '+1', '+44', '+61', '+65', '+60'];
  var asked = false;

  function hdr() { try { return typeof authHeader === 'function' ? authHeader() : {}; } catch (e) { return {}; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function skippedNow() { try { return sessionStorage.getItem('ecl_contact_skip') === '1'; } catch (e) { return false; } }

  async function check() {
    if (asked || skippedNow()) return;
    var h = hdr(); if (!h.Authorization) return;
    asked = true;
    try {
      var j = await (await fetch(API + '/asm/me/contact', { headers: h })).json();
      if (!j || !j.success) return;
      if (j.contact && j.contact.phone) return;           // already given
      show();
    } catch (e) { asked = false; }
  }

  function show() {
    if (document.getElementById('ecl-welcome')) return;
    var IN = 'width:100%;box-sizing:border-box;padding:9px 10px;background:#111315;border:1px solid #3A3D42;color:#fff;border-radius:7px;font-size:14px';
    var LB = 'display:block;font-size:12px;color:#9A9DA2;margin:10px 0 4px';
    var m = document.createElement('div');
    m.id = 'ecl-welcome';
    m.style.cssText = 'position:fixed;inset:0;z-index:100050;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:14px';
    m.innerHTML =
      '<div style="background:#1A1D21;border:1px solid #3A3D42;border-radius:14px;width:min(400px,100%);padding:20px 20px 16px;font-family:inherit;color:#eee">' +
        '<div style="font-size:18px;font-weight:700">Welcome to EasyCutList</div>' +
        '<div style="font-size:13px;color:#9A9DA2;margin-top:4px">Get free setup help and catalogue support on WhatsApp.</div>' +
        '<label style="' + LB + '">WhatsApp number</label>' +
        '<div style="display:flex;gap:6px"><select id="ecw-cc" style="' + IN + ';width:92px">' + CC.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select>' +
        '<input id="ecw-phone" type="tel" inputmode="numeric" maxlength="15" placeholder="98765 43210" style="' + IN + '"></div>' +
        '<label style="' + LB + '">Business name <span style="color:#6B6F75">(optional)</span></label><input id="ecw-biz" maxlength="80" placeholder="Sharma Interiors" style="' + IN + '">' +
        '<label style="' + LB + '">City</label><input id="ecw-city" maxlength="60" placeholder="Pune" style="' + IN + '">' +
        '<label style="' + LB + '">Where did you hear about us?</label><select id="ecw-src" style="' + IN + '"><option value="">— choose —</option>' + SOURCES.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select>' +
        '<input id="ecw-other" maxlength="80" placeholder="Tell us where" style="' + IN + ';margin-top:6px;display:none">' +
        '<div id="ecw-err" style="color:#E01E5A;font-size:12.5px;min-height:16px;margin-top:8px"></div>' +
        '<button id="ecw-go" style="width:100%;margin-top:6px;padding:11px;border:0;border-radius:8px;background:#ECB22E;color:#1a1a1a;font-weight:800;font-size:14px;cursor:pointer">Continue</button>' +
        '<div style="text-align:center;margin-top:10px"><a href="#" id="ecw-skip" style="color:#9A9DA2;font-size:12.5px">Skip for now</a></div>' +
        '<div style="font-size:11px;color:#6B6F75;margin-top:10px">We\'ll contact you on WhatsApp about EasyCutList. You can opt out anytime.</div>' +
      '</div>';
    document.body.appendChild(m);
    var $ = function (id) { return document.getElementById(id); };
    $('ecw-src').onchange = function () { $('ecw-other').style.display = this.value === 'Other' ? '' : 'none'; };
    $('ecw-phone').focus();
    $('ecw-skip').onclick = function (e) {
      e.preventDefault();
      try { sessionStorage.setItem('ecl_contact_skip', '1'); } catch (x) {}
      fetch(API + '/asm/me/contact', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, hdr()), body: JSON.stringify({ skip: true }) }).catch(function () {});
      m.remove();
    };
    $('ecw-go').onclick = async function () {
      var err = $('ecw-err'), cc = $('ecw-cc').value, ph = $('ecw-phone').value.replace(/\D/g, '');
      if (cc === '+91' ? !/^[6-9]\d{9}$/.test(ph) : !/^\d{6,14}$/.test(ph)) { err.textContent = 'Enter a valid WhatsApp number'; $('ecw-phone').focus(); return; }
      if (!$('ecw-city').value.trim()) { err.textContent = 'Enter your city'; $('ecw-city').focus(); return; }
      if (!$('ecw-src').value) { err.textContent = 'Choose where you heard about us'; $('ecw-src').focus(); return; }
      err.textContent = ''; this.disabled = true; this.textContent = 'Saving…';
      try {
        var r = await fetch(API + '/asm/me/contact', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, hdr()),
          body: JSON.stringify({ cc: cc, phone: ph, business: $('ecw-biz').value, city: $('ecw-city').value, source: $('ecw-src').value, sourceOther: $('ecw-other').value }) });
        var j = await r.json();
        if (!j.success) throw new Error(j.error || 'Could not save');
        m.remove();
      } catch (x) { err.textContent = x.message; this.disabled = false; this.textContent = 'Continue'; }
    };
  }

  // after sign-in (and on load for users already signed in)
  function start() {
    var tries = 0, t = setInterval(function () { check(); if (asked || ++tries > 20) clearInterval(t); }, 1500);
    try { if (typeof supa !== 'undefined' && supa) supa.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN') setTimeout(check, 1200); if (ev === 'SIGNED_OUT') asked = false; }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.ECLWelcome = { show: show, check: check };
})();
