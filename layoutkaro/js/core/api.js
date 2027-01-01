/* LayoutKaro · API adapter
   One place for every server call. In "local" mode nothing leaves the browser (demo data + localStorage).
   In "api" mode these go to the EasyCutList API (Render) with the Supabase login token.
   Feature files call LK.api.*, never fetch() directly, so switching backends touches only this file.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
LK.api = (function(){
  const cfg = window.LK_CONFIG || {};
  const local = cfg.mode !== 'api';
  async function call(method, path, body){
    const token = (window.lkAuthToken && window.lkAuthToken()) || '';
    const r = await fetch(cfg.apiBase + path, {method, headers:{'Content-Type':'application/json', Authorization: token ? 'Bearer ' + token : ''}, body: body ? JSON.stringify(body) : undefined});
    const j = await r.json().catch(() => ({})); if (!r.ok || j.success === false) throw new Error(j.error || ('HTTP ' + r.status)); return j;
  }
  return {
    local,
    // projects
    listProjects: () => local ? Promise.resolve(S.projects) : call('GET', '/layout/projects'),
    saveProject: p => local ? Promise.resolve(p) : call('PUT', '/layout/projects/' + p.id, p),
    // plan reading (OCR first, Gemini fallback on the server)
    readPlan: file => local ? new Promise(res => setTimeout(() => res({rooms: READ}), 1600)) : call('POST', '/layout/read-plan', {name: file && file.name}),
    // AI plan reading (Claude). Local test: the local server (server.js) holds the key in .env.local. Live: the EasyCutList API.
    aiStatus: () => local ? fetch('/api/ai-status').then(r => r.ok ? r.json() : {ok:false}).catch(() => ({ok:false})) : Promise.resolve({ok:true}),
    readPlanAI: payload => local ? fetch('/api/read-plan', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)}).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status)); return j; })
      : call('POST', '/layout/read-plan', payload),
    // credits
    unlock: projectId => local ? Promise.resolve({ok:true}) : call('POST', '/layout/unlock', {projectId}),
    createOrder: (kind, index, yearly) => local ? Promise.resolve({orderId:'order_local'}) : call('POST', '/layout/payments/order', {kind, index, yearly}),
    verifyPayment: payload => local ? Promise.resolve({ok:true}) : call('POST', '/layout/payments/verify', payload),
    // admin
    adminAddCredits: (userId, n, why) => local ? Promise.resolve({ok:true}) : call('POST', '/layout/admin/credits', {userId, n, why})
  };
})();
