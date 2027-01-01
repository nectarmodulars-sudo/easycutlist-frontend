/* LayoutKaro · utilities
   Small helpers used by every feature: DOM lookup, escaping, money format, toast, modal.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const clone = o => JSON.parse(JSON.stringify(o));
const fmt = n => Math.round(n).toLocaleString('en-IN');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $ = id => document.getElementById(id);
// toast(message[, {label, fn}]) — optional action button, e.g. Undo
function toast(m, act){ const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t);
  if (act){ const b = document.createElement('button'); b.type = 'button'; b.className = 'toastbtn'; b.textContent = act.label; b.onclick = () => { t.hidden = true; act.fn(); }; t.append(' ', b); }
  toast.t = setTimeout(() => t.hidden = true, act ? 6000 : 2600); }
function modal(html){ $('mcard').className = 'mcard'; $('mcard').innerHTML = html; $('modal').hidden = false; const f = $('mcard').querySelector('button,input'); f && f.focus(); }
function closeModal(){ $('modal').hidden = true; }
$('modal').addEventListener('click', e => { if (e.target === $('modal') || e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').hidden) closeModal(); });
// save a Blob or data URL as a file
function download(name, blobOrUrl){ const a = document.createElement('a'); a.download = name; a.href = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl); document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); if (typeof blobOrUrl !== 'string') URL.revokeObjectURL(a.href); }, 500); }
