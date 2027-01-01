/* LayoutKaro · store
   App state: projects, credits, ledger. Saved in this browser (localStorage) while LK_CONFIG.mode is "local";
   in "api" mode the same calls go to the EasyCutList API (see core/api.js).
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const STORE_KEY = 'layoutkaro_state_v1';
const PC_SAVE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port !== '';
const S = loadState() || {
  credits: 2, bill:'m', screen:'projects',
  ledger:[{d:'01 Nov', t:'Bought 5-project pack', n:+5, by:'Razorpay · pay_P9x…', bal:5},{d:'04 Nov', t:'Unlocked: Shinde · 1BHK Hadapsar', n:-1, by:'you', bal:4},{d:'07 Nov', t:'Unlocked: Patil · 3BHK Baner', n:-1, by:'you', bal:3},{d:'09 Nov', t:'Unlocked: Joshi · 2BHK Wakad', n:-1, by:'you', bal:2}],
  projects:[
    {id:'P1', name:'Kulkarni · 2BHK Kothrud', status:'Draft', unlocked:false, read:false, opt:'standard', upd:'Today', vers:[]},
    {id:'P2', name:'Joshi · 2BHK Wakad', status:'Sent', unlocked:true, read:true, opt:'storage', upd:'09 Nov', vers:[{v:1,d:'09 Nov',note:'First quote',tot:612400},{v:2,d:'10 Nov',note:'Acrylic kitchen shutters',tot:648900}]},
    {id:'P3', name:'Patil · 3BHK Baner', status:'Won', unlocked:true, read:true, opt:'standard', upd:'07 Nov', vers:[{v:1,d:'07 Nov',note:'First quote',tot:845200}]}
  ],
  cur:'P1'
};
function freshProject(p){ p.items = p.items || {}; p.loose = p.loose || {}; Object.keys(OPTIONS).forEach(k => { if (!p.items[k]) p.items[k] = clone(OPTIONS[k].items); if (!p.loose[k]) p.loose[k] = clone(OPTIONS[k].loose); }); return p; }
S.projects.forEach(freshProject);
S.screen = 'projects';
// Saving: browser (localStorage) always, plus a file on this PC when the app runs from server.js
// (data/layoutkaro-projects.json, daily backups in data/backups). On load the newer of the two wins.
function loadState(){
  let br = null, pc = null;
  try { const j = localStorage.getItem(STORE_KEY); br = j ? JSON.parse(j) : null; } catch (e) {}
  if (PC_SAVE){ try { const x = new XMLHttpRequest(); x.open('GET', '/api/state', false); x.send(); if (x.status === 200 && x.responseText) pc = JSON.parse(x.responseText); } catch (e) {} }
  if (pc && br) return (br.savedAt || 0) > (pc.savedAt || 0) ? br : pc;
  return pc || br;
}
LK.saveStatus = PC_SAVE ? 'pc' : 'browser';
let pcTimer = null, pcFailed = false;
function pcPush(body, beacon){
  if (!PC_SAVE) return;
  if (beacon && navigator.sendBeacon){ navigator.sendBeacon('/api/state', new Blob([body], {type:'application/json'})); return; }
  fetch('/api/state', {method:'PUT', headers:{'Content-Type':'application/json'}, body}).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); if (pcFailed){ pcFailed = false; toast('Saving works again.'); } })
    .catch(e => { if (!pcFailed){ pcFailed = true; toast('Could not save.'); } console.warn('[save]', e.message); });
}
LK.save = function(now){
  S.savedAt = Date.now(); const body = JSON.stringify(S);
  try { localStorage.setItem(STORE_KEY, body); } catch (e) {}
  clearTimeout(pcTimer);
  if (now === 'unload') pcPush(body, true); else pcTimer = setTimeout(() => pcPush(body), 700);
};
LK.resetDemo = function(){ try { localStorage.removeItem(STORE_KEY); } catch (e) {} if (PC_SAVE) fetch('/api/state', {method:'DELETE'}).finally(() => location.reload()); else location.reload(); };
window.addEventListener('beforeunload', () => LK.save('unload'));
// also save every 20 s while the app is open, in case a change skipped LK.save()
setInterval(() => { const j = JSON.stringify(S); if (j !== LK._last){ LK._last = j; LK.save(); } }, 20000);
// paywall off (LK_CONFIG.paywall === false): every project counts as unlocked
const FREE = () => window.LK_CONFIG && LK_CONFIG.paywall === false;
const P = () => { const p = S.projects.find(p => p.id === S.cur); if (p && FREE()) p.unlocked = true; return p; };
const ITEMS = () => P().items[P().opt];
const LOOSE = () => P().loose[P().opt];
let selId = 'b3';
const lam = code => LAMS.find(l => l.code === code) || LAMS[0];
const byId = id => ITEMS().find(i => i.id === id);
const inch = mm => mm / 25.4;
function setCredits(n){ S.credits = n; $('credN').textContent = n; $('credW').textContent = n===1 ? 'credit' : 'credits'; $('balN').textContent = n; }
function addLedger(t, n, by){ S.ledger.push({d:LK.today(), t, n, by, bal:S.credits}); }
