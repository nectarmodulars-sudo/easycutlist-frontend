// ============================================================================
// ASM MODULE — Auto Size Module
// 3-Panel Layout: Catalogue | Size Building Space (SBS) | Ready Items (RIS)
// ============================================================================

const ASMModule = (() => {
  // ── Configuration ──
  // Auto-detect API base: localhost in dev, production URL when deployed
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:3001/asm'
    : 'https://api.easycutlist.com/asm';
  function fillCells(html){ const n=(html.match(/class="asm-input-row"/g)||[]).length; const need=(4-(n%4))%4; let f=''; for(let i=0;i<need;i++) f+='<div class="asm-input-row asm-input-fill"></div>'; return f; }

  // ── State ──
  let catalogue = [];          // All available items (left panel)
  let currentCatalogue = '';   // active catalogue key
  let catalogueList = [];      // accessible catalogues
  let sbsItems = [];           // Items currently being built (middle panel)
  let readyItems = [];         // Saved/finalized items (right panel)
  let activeItemSchemas = {};  // Cache of item schemas by id
  let _videoLabel = 'Video';
  let _showElev = false;        // Elevations tab, switched on/off in the local admin   // global label for the per-item Video button (admin-editable)
  let currentProjectId = null;
  let currentProjectName = '';
  let currentClientName = '';
  function syncProjectName() {
    const el = document.getElementById('asm-project-name');
    if (!el) return;
    const nm = currentProjectName || 'Untitled';
    el.textContent = currentClientName ? (currentClientName + ' · ' + nm) : nm;
    // save status after the name: Saved / Saving… / Unsaved / Save failed
    const _ss = _save.saveState();
    const st = _ss === 'saving' ? 'Saving…'
             : _ss === 'error'  ? 'Save failed'
             : (_save.isDirty() && readyItems.length) ? 'Unsaved'
             : (currentProjectId ? 'Saved' : '');
    if (st) {
      const s = document.createElement('span');
      s.className = 'asm-save-state';
      s.style.cssText = 'margin-left:8px;font-size:11px;font-weight:600;color:' +
        (st === 'Saved' ? '#2BAC76' : st === 'Saving…' ? '#ABABAD' : '#ECB22E');
      s.textContent = st;
      el.appendChild(s);
    }
  }

  // Unsaved-changes tracking + auto-save live in asm-autosave.js.
  const _save = window.ASMAutosave.create({
    getProjectId: () => currentProjectId, getReady: () => readyItems, getSbs: () => sbsItems,
    syncProjectName: () => syncProjectName(), projectsCtx: () => projectsCtx(), useProjects: () => useProjects(),
    escapeHtml: s => escapeHtml(s), showToast: (m, t) => showToast(m, t)
  });
  const markDirty = _save.markDirty, markClean = _save.markClean, guardUnsaved = _save.guardUnsaved;

  let asmPlan = 'free'; // 'free' | 'pro' | 'expired'
  const FREE_ITEM_ID = 'standard-sliding-wardrobe'; // Only this item is free

  // ========================================================================
  // INITIALIZATION
  // ========================================================================

  function init() {
    console.log('ASMModule v5 initialized — auth fix applied');
  }

  // ========================================================================
  // OPEN / CLOSE
  // ========================================================================


  // Settings come from the API. When it is down, use the last good copy saved in this browser,
  // so an outage never hides the Elevations tab or resets fonts/colours. Retries twice.
  async function fetchUiSettings() {
    for (let i = 0; i < 3; i++) {
      try {
        const res = await fetch(apiBase() + '/asm/ui-settings');
        if (res.ok) {
          const j = await res.json();
          if (j && j.settings) { try { localStorage.setItem('ecl_ui_settings', JSON.stringify(j.settings)); } catch (e) {} return j.settings; }
        }
      } catch (e) { /* retry */ }
      if (i < 2) await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
    try { return JSON.parse(localStorage.getItem('ecl_ui_settings') || 'null'); } catch (e) { return null; }
  }
  async function applyUiSettings() {
    try {
      const s = (await fetchUiSettings()) || {};
      const root = document.getElementById('asm-fullpage'); if (!root) return;
      const P = { title:'--asm-title', sect:'--asm-sect', inlabel:'--asm-inlabel', inbox:'--asm-inbox', outlabel:'--asm-outlabel', outbox:'--asm-outbox' };
      Object.keys(P).forEach(k => {
        const g = s[k]; if (!g) return; const pre = P[k];
        if (g.size   != null) root.style.setProperty(pre + '-size', g.size + 'px');
        if (g.color)          root.style.setProperty(pre + '-color', g.color);
        if (g.weight != null) root.style.setProperty(pre + '-weight', g.weight);
      });
      if (typeof s.videoLabel === 'string' && s.videoLabel.trim()) _videoLabel = s.videoLabel.trim();
      // the setting can arrive after items are already drawn: redraw once
      const elev = s.showElevations === true;
      if (elev !== _showElev) { _showElev = elev; if (sbsItems.length) renderSBS(); }
    } catch (e) { /* non-blocking */ }
  }

  // Video popup + reference-image viewer live in asm-media.js.
  const _media = window.ASMMedia.create({
    getVideoLabel: () => _videoLabel, getSbs: () => sbsItems, getSchemas: () => activeItemSchemas,
    escapeHtml: s => escapeHtml(s)
  });
  const { buildVideoBtn, openVideo, closeVideo, openImageModal, modalNav, closeImageModal } = _media;

  // Image | 3D | Output tabs and the shared WebGL view live in asm-3d-view.js.
  const _view = window.ASMView.create({
    getSbs: () => sbsItems, getSchemas: () => activeItemSchemas,
    showToast: (m, t) => showToast(m, t), buildVideoBtn: s => buildVideoBtn(s),
    showElev: () => _showElev
  });
  const { has3D, buildDiagramBody, setViewTabs, showOutView, showImageView, show3DView, remount3D, push3D, showElevView } = _view;

  // Ready Items panel lives in asm-ris.js.
  const _ris = window.ASMRis.create({
    getReady: () => readyItems, setReady: v => { readyItems = v; },
    markDirty: () => markDirty(), showToast: (m, t) => showToast(m, t),
    updateRisBadge: () => updateRisBadge(), getDimOrder: () => dimOrder
  });
  const { renderReadyItems, setRisSort, duplicateReady, removeReady, reviewCheck, clearReady } = _ris;

  // Export to optimizer / Export Files live in asm-export.js.
  const _export = window.ASMExport.create({
    getReady: () => readyItems, getSbs: () => sbsItems,
    afterLam: () => { renderSBS(); renderReadyItems(); markDirty(); },
    getOrderName: () => [currentClientName, currentProjectName].filter(Boolean).join(' ') || '',
    showToast: (m, t) => showToast(m, t), trackAsm: e => trackAsm(e),
    closeASM: () => closeASM(), exportToPDF: () => exportToPDF()
  });
  const { exportReady, exportFilesRIS } = _export;

  async function openASM() {
    // asm-support.js holds no reference to this closure; hand it the three
    // things it needs the first time the page is opened.
    if (window.ASMSupport) ASMSupport.init({ apiBase: apiBase, authH: authH, showToast: showToast });
    let container = document.getElementById('asm-fullpage');
    if (!container) {
      container = buildPageShell();
      document.body.appendChild(container);
      injectStyles();
      applyUiSettings();
    }
    container.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    applyCSState();

    // Backup binding for Review Check (in case inline handler is stripped/cached)
    if (!container._reviewBound) {
      container.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-review-check]');
        if (btn) { e.preventDefault(); reviewCheck(); }
      });
      container._reviewBound = true;
    }

    await loadCatalogueList();
    await loadCatalogue();
    renderCatalogue();
    renderSBS();
    renderReadyItems();

    // Show user email + login/logout state
    updateAsmAuthUI();

    // Check ASM plan status
    await checkASMPlan();
  }

  function updateAsmAuthUI() {
    const emailEl = document.getElementById('asm-user-email');
    const loginBtn = document.getElementById('asm-login-btn');
    const logoutBtn = document.getElementById('asm-logout-btn');
    const loggedIn = (typeof CURRENT_USER !== 'undefined' && CURRENT_USER);
    if (emailEl) emailEl.textContent = loggedIn ? (CURRENT_USER.email || '') : '';
    if (loginBtn) loginBtn.style.display = loggedIn ? 'none' : '';
    if (logoutBtn) logoutBtn.style.display = loggedIn ? '' : 'none';
    const bell = document.getElementById('asm-bell-btn');
    if (bell) bell.style.display = 'none';   // notifications retired — messaging replaces it
    const msgsBtn = document.getElementById('asm-msgs-btn');
    if (msgsBtn) msgsBtn.style.display = 'none';            // Messages lives in the ☰ menu now
    if (loggedIn) { refreshMyProblemsBadge(); }
  }

  function asmLogin() {
    // Reuse the main app's Google login.
    if (typeof signInGoogle === 'function') return signInGoogle();
    if (typeof signInWithGoogle === 'function') return signInWithGoogle();
    if (typeof handleGoogleLogin === 'function') return handleGoogleLogin();
    if (typeof login === 'function') return login();
    showToast('Login unavailable — open the main page to sign in', 'error');
  }

  function asmLogout() { guardUnsaved('Logout', _doLogout); }
  function _doLogout() {
    if (typeof signOut === 'function') { signOut(); }
    else if (typeof logout === 'function') { logout(); }
    else if (typeof handleLogout === 'function') { handleLogout(); }
    else { showToast('Logout unavailable', 'error'); return; }
    // reflect immediately
    setTimeout(updateAsmAuthUI, 300);
  }

  function closeASM() {
    const container = document.getElementById('asm-fullpage');
    if (container) container.style.display = 'none';
    document.body.style.overflow = '';
  }
  // X / ← Optimizer buttons: warn first if work is unsaved.
  function requestClose() { guardUnsaved('Close', closeASM); }

  // ========================================================================
  // PAGE SHELL (3-panel layout)
  // ========================================================================

  function buildPageShell() {
    const el = document.createElement('div');
    el.id = 'asm-fullpage';
    el.innerHTML = `
      <div class="asm-topbar">
        <div class="asm-title">
          <button class="asm-drawer-btn asm-drawer-cs" onclick="ASMModule.toggleDrawer('cs')" aria-label="Catalogue">☰</button>
          <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABwAAAAcCAIAAAD9b0jDAAAD1UlEQVR42o1Vz2sdVRg95947P/KDvhTTSjCSFlNLhBbtsquCrkQ3iiiImyIIuhFcKbhxIV2IO7sQseBWBKH+Da5KF6UQxJ9Nk0pTheQlTWbezHzHxbyZN/OShcMsZu7c79zvO9/5zvDy4AqOXAQA6Lh1/Y9tbrwoSQLU7FOzVZ0b6iOoh6h2LUAAAZLjsDodEhgvHVMDxnn0cp2UEer1GqgJlCeqipX1UabgCe+lcVHs4ob6SU0WjsoLjnIOTpjzqnM+ltyywnDo40RJLLO2SAIKHVrkiCzn6VPl+1f/vfhcFrljG1QHozTcWU+vf/vEw+2QJjJNqAjtbhJlycGJ6vq1rZW1DI/9pBFsodoVAVw+l184n139cHlv34cgjXHh6i6BcA77B+71V4Yra1n2KCpyliXhML494AjWr6pKV4x4uO2fPp+98eru4wM6TjoZevpyeubMSIVzDlGMssRfGzGP6FPC8lIRxTKjCrd6duRcj6fQp40QKDiv3X330adLd9bTNBnXpbrNDnnuLqxlX362NZeKAkCyJ5LQ5b7tRJixWz/Pr/+W3PzuXpqYGQRCAuEd8hFfu7py6/bciy8Na3GrkZU6oGMtsCNCE+MIt+/OkJAQRQBQjEBHQFHUjhzR5CmIYFs+p0dYCEG7Q3f9xkkz0mH7UQBw+lQpg3PYHfrgNVUhm5fQh2qPV1Hg1GL5440NEm6h+uTjpyB9fu2B7XgAL799ZlRw7Bzqh6sHSk7OZf3ZDHRwxqoCABis7syxg4u6bQrd8e5bDgGaSIPZOMoqmE1z1Z7Q0MHQgevtFBC8kkSAkJhzAORSxZlAed9Vrbr4agxl6kgACNTO0N27H0eR/H51mBHgw8242vOlcXfPe9dlalqnmuaIKA/cpRcOVs+O3npvOU0ksCwB4M13zpDIc6yezS89f1geuDBr6vCndkwbYajxblUVTg7s6y+2NjajmhZ2dkhcWS6SGY0yqCuZRpqh03GY4c/7MWPIWOQIQeeezY+4qUBUuStymJEx/rgXVTaxMAJu4qbi3Kz98NNg89ckXSyiWN4BBVACJVG2D0RB7xVFSheLB78n398czM2a1TZQp3x5cIUTl8JhxqUniw/e/efiWh5c56d15CqNd39JvvpmcfPvaCY1M06S7YKOTWjEYsSFhcr7CV8iWHtKo5yqws6OjyIkicy6Hs7Q0acImiGOlMbKM07aKjUC6elvft4kNqPRaL2dqPbHV/fPBOenpkutttsQGTt/YrWDGto0NGWrmqJzgqgjHsxmCOsI1/oe+wHHVNCxJDV2qinfkAT8B++6/aS1MZ2hAAAAAElFTkSuQmCC" width="22" height="22" style="border-radius:6px">
          <span>Easy<span style="color:#ECB22E">CutList</span></span>
          <nav class="asm-mod-tabs" aria-label="Modules"><button type="button" class="asm-mod-tab" aria-pressed="false" onclick="ASMModule.requestClose()">OPTIMIZER</button><button type="button" class="asm-mod-tab active" aria-pressed="true">CUTLIST BUILDER</button><button type="button" class="asm-mod-tab r3-tab" aria-pressed="false" onclick="window.Real3D && Real3D.open()">REAL 3D</button><button type="button" class="asm-mod-tab lk-tab" aria-pressed="false" onclick="window.LayoutKaro && LayoutKaro.open()">LAYOUTKARO</button></nav>
          <span id="asm-project-name" style="margin-left:14px;padding-left:14px;border-left:1px solid rgba(255,255,255,.2);font-size:13px;font-weight:500;color:rgba(255,255,255,.75)">Untitled</span>
        </div>
        <div class="asm-topbar-actions">
          <button class="asm-drawer-btn asm-drawer-ris" onclick="ASMModule.toggleDrawer('ris')" aria-label="Ready items">▤ <span id="asm-ris-badge">0</span></button>
          <span id="asm-user-email" style="font-size:11px;color:rgba(255,255,255,.5);margin-right:8px"></span>
          <span id="asm-plan-badge" style="font-size:10px;padding:2px 8px;border-radius:3px;font-weight:700;margin-right:4px"></span>
          <button class="asm-top-btn" id="asm-login-btn" onclick="ASMModule.asmLogin()" style="display:none;background:rgba(66,133,244,.25);color:#8AB4F8">Login</button>

          
          <button class="asm-top-btn" id="asm-msgs-btn" hidden onclick="ASMModule.openMyProblems()" title="My messages" style="position:relative;display:none"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg><span id="asm-msgs-badge" style="position:absolute;top:-4px;right:-4px;background:#E01E5A;color:#fff;font-size:9px;font-weight:800;min-width:15px;height:15px;border-radius:8px;display:none;align-items:center;justify-content:center;padding:0 3px">0</span></button>
          <button class="asm-top-btn asm-newproj-btn" onclick="ASMModule.newProject()" title="Start a new project">+ New</button>
          <button class="asm-top-btn asm-save-btn" onclick="ASMModule.saveProject()">Save</button>
          <button class="asm-top-btn" id="asm-upgrade-btn" onclick="ASMModule.showPricing()" style="background:rgba(236,178,46,.3);color:#ECB22E">UPGRADE</button>
          <button class="asm-top-btn asm-menu-btn" type="button" onclick="window.ASMLaminates && ASMLaminates.openMenu()" aria-label="Menu: Laminates, My ASM Projects, Messages, Logout" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
          <button class="asm-close" onclick="ASMModule.requestClose()" title="Close">&#10005;</button>
        </div>
      </div>

      <div class="asm-scrim" id="asm-scrim" onclick="ASMModule.closeDrawers()"></div>
      <div class="asm-body">
        <!-- LEFT: Catalogue -->
        <div class="asm-col asm-catalogue">
          <div class="asm-cs-rail" onclick="ASMModule.toggleCS()" title="Show catalogue (hover to peek)">
            <span class="ico">&#9654;</span><span class="txt">Catalogue</span>
          </div>
          <div class="asm-col-head" style="display:block">
            <div style="margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:8px">
              <span>CATALOGUE SPACE (CS)</span>
              <button class="asm-cs-toggle" onclick="ASMModule.toggleCS()" title="Collapse catalogue">&#10094;</button>
            </div>
            <select id="asm-cat-select" onchange="ASMModule.switchCatalogue(this.value)" style="width:100%;background:#222529;border:0.5px solid #3A3D42;border-radius:8px;color:#fff;font-size:13px;font-family:inherit;padding:8px 10px;box-sizing:border-box;cursor:pointer"></select>
          </div>
          <input type="text" id="asm-cat-search" class="asm-search"
                 placeholder="Search items…" oninput="ASMModule.filterCatalogue(this.value)">
          <button type="button" class="asm-img-btn" onclick="window.ASMImageRead && ASMImageRead.open()" title="Drop a design drawing — the inputs are filled for you"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/></svg>Build from image<span class="asm-img-new">NEW</span></button>
          <button type="button" class="acal-btn acal-btn-add" onclick="window.ASMCalibrate && ASMCalibrate.newItem()" title="Design your own item from a photo and its outer size"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add a new item<span class="asm-img-new">NEW</span></button>
          <button type="button" class="acal-btn" onclick="window.ASMCalibrate && ASMCalibrate.open('cats')" title="Your catalogues and PIN"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>Calibrate catalogue<span class="asm-img-new">NEW</span></button>
          <div id="asm-catalogue-list" class="asm-cat-list"></div>
        </div>

        <!-- MIDDLE: Size Building Space -->
        <div class="asm-col asm-sbs">
          <div class="asm-col-head" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <span style="display:flex;align-items:baseline;gap:10px;min-width:0">
              <span class="asm-sbs-title">SIZE BUILDING SPACE (SBS)</span>
              <span id="asm-cat-head-name" style="font-size:15px;font-weight:700;color:#fff;letter-spacing:-.2px;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span>
              <span id="asm-cat-head-desc" style="display:none;background:rgba(236,178,46,.14);color:#ECB22E;font-size:11px;font-weight:600;padding:2px 9px;border-radius:20px;text-transform:none"></span>
            </span>
            <button type="button" class="asm-sbs-prefs-btn" title="Units, font and size format" aria-label="Units, font and size format" onclick="var p=document.querySelector('.asm-sbs-prefs');if(p){p.classList.toggle('open');this.classList.toggle('on')}">&#9881;</button>
            <span class="asm-sbs-prefs" style="display:flex;align-items:center;gap:10px;font-size:11px;color:#7A7D82">
              <span style="display:flex;align-items:center;gap:5px">units
                <select id="asm-units-select" onchange="ASMModule.setUnit(this.value)" title="Display units — all calculations stay in mm" style="background:#2A2D31;border:1px solid #3A3D42;color:#E8E8E8;border-radius:6px;padding:3px 6px;font-size:11px;cursor:pointer;max-width:150px"></select>
              </span>
              <span style="display:flex;align-items:center;gap:6px">font
                <button onclick="ASMModule.sbsFont(-1)" style="width:22px;height:22px;background:#2A2D31;border:1px solid #3A3D42;border-radius:4px;color:#fff;cursor:pointer">−</button>
                <span id="asm-sbs-font-val" style="min-width:20px;text-align:center;color:#ECB22E;font-weight:700">14</span>
                <button onclick="ASMModule.sbsFont(1)" style="width:22px;height:22px;background:#2A2D31;border:1px solid #3A3D42;border-radius:4px;color:#fff;cursor:pointer">+</button>
              </span>
              <span style="display:flex;align-items:center;gap:5px">format
                <button id="asm-dimord-btn" onclick="ASMModule.toggleDimOrder()" title="Swap size display: W×H / H×W (display only)" style="background:#2A2D31;border:1px solid #3A3D42;color:#ECB22E;border-radius:6px;padding:3px 8px;font-size:11px;font-weight:700;cursor:pointer"><span id="asm-dimord-val">${dimOrder === 'hw' ? 'H×W' : 'W×H'}</span></button>
              </span>
            </span>
          </div>
          <div id="asm-sbs-body" class="asm-sbs-body"></div>
        </div>

        <!-- RIGHT: Ready Items -->
        <div class="asm-col asm-ris">
          <div class="asm-ris-rail" onclick="ASMModule.toggleRIS()" title="Show ready items (hover to peek)">
            <span class="ico">&#9664;</span><span class="txt">Ready Items</span>
            <span class="cnt" id="asm-ris-rail-count">0</span>
          </div>
          <div class="asm-col-head" style="display:flex;align-items:center;justify-content:space-between">
            <span>READY ITEMS SPACE (RIS)</span>
            <span style="display:flex;align-items:center;gap:6px">
              <button class="asm-cs-toggle" onclick="ASMModule.toggleRIS()" title="Collapse ready items">&#10095;</button>
              <select id="asm-ris-sort" onchange="ASMModule.setRisSort(this.value)" title="Sort" style="background:#2A2D31;border:1px solid #3A3D42;color:#E8E8E8;border-radius:6px;padding:3px 6px;font-size:11px;cursor:pointer">
                <option value="none">Sort</option>
                <option value="room">Room</option>
                <option value="item">Item</option>
              </select>
              <button onclick="ASMModule.showImportModal()" title="Add / Import sizes from Excel" style="background:rgba(46,182,125,.2);color:#2EB67D;border:none;border-radius:6px;height:26px;padding:0 8px;font-size:12px;font-weight:700;line-height:1;cursor:pointer;display:flex;align-items:center;gap:4px">▦ +</button>
            </span>
          </div>
          <div id="asm-ris-list" class="asm-ris-list"></div>
          <div class="asm-ris-foot">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">
              <button class="asm-btn asm-btn-secondary" style="font-size:12px;padding:8px 4px" onclick="ASMModule.exportFilesRIS()">Export Files</button>
              <button class="asm-btn asm-btn-primary" style="font-size:12px;padding:8px 4px" onclick="ASMModule.exportReady()">Export Optimizer</button>
              <button class="asm-btn asm-btn-ghost" style="font-size:12px;padding:8px 4px" onclick="ASMModule.clearReady()">Clear</button>
              <button class="asm-btn" style="background:#2EB67D;color:#fff;font-weight:700;font-size:12px;padding:8px 4px" onclick="ASMModule.makeQuotation()">Make Quotation</button>
              <button class="asm-btn" data-review-check style="background:#ECB22E;color:#111;font-weight:700;font-size:12px;padding:8px 4px;transition:background .15s" onmouseover="this.style.background='#F5C443'" onmouseout="this.style.background='#ECB22E'" onclick="ASMModule.reviewCheck()">Review</button>
              <button class="asm-btn asm-btn-ghost" style="font-size:12px;padding:8px 4px" onclick="ASMModule.openShare()" title="Share saved projects with another Pro user">🔗 Share</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Image Modal -->
      <div class="asm-modal-overlay" id="asm-modal" onclick="if(event.target===this)ASMModule.closeImageModal()">
        <div class="asm-modal-content">
          <button class="asm-modal-close" onclick="ASMModule.closeImageModal()">&#10005;</button>
          <button id="asm-modal-prev" onclick="ASMModule.modalNav(-1)" style="display:none;position:absolute;left:10px;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.5);color:#fff;border:none;font-size:22px;cursor:pointer;align-items:center;justify-content:center;z-index:2">‹</button>
          <button id="asm-modal-next" onclick="ASMModule.modalNav(1)" style="display:none;position:absolute;right:10px;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.5);color:#fff;border:none;font-size:22px;cursor:pointer;align-items:center;justify-content:center;z-index:2">›</button>
          <img id="asm-modal-image" class="asm-modal-image" src="" alt="Reference">
        </div>
      </div>
    `;
    return el;
  }

  // ========================================================================
  // CATALOGUE (Left Panel)
  // ========================================================================

  function authH() {
    try { const h = (typeof authHeader === 'function') ? authHeader() : null; return h || {}; } catch(e) { return {}; }
  }

  async function loadCatalogueList() {
    try {
      const res = await fetch(`${API_BASE}/catalogues`, { headers: authH() });
      const data = await res.json();
      if (data.success) {
        catalogueList = data.catalogues || [];
        if (!currentCatalogue && catalogueList.length) currentCatalogue = catalogueList[0].key;
        renderCatalogueDropdown();
        updateCatBanner();
      }
    } catch (err) { console.error('loadCatalogueList error:', err); }
  }

  /* The catalogue name used to have a band of its own under the header, which
     cost ~55px of height directly above the 3D view. It sits in the header row
     now, beside the SBS label. */
  function updateCatBanner() {
    const nameEl = document.getElementById('asm-cat-head-name');
    const descEl = document.getElementById('asm-cat-head-desc');
    if (!nameEl) return;
    const cat = catalogueList.find(c => c.key === currentCatalogue);
    nameEl.textContent = cat ? (cat.name || '') : '';
    if (descEl) {
      descEl.textContent = cat ? (cat.description || '') : '';
      descEl.style.display = (cat && cat.description) ? 'inline-block' : 'none';
    }
  }

  function renderCatalogueDropdown() {
    const sel = document.getElementById('asm-cat-select');
    if (!sel) return;
    sel.innerHTML = catalogueList.map(c =>
      `<option value="${c.key}" ${c.key===currentCatalogue?'selected':''}>${c.name}${c.mine?' (my calibrated)':c.standard?'':' ⭐'}</option>`
    ).join('') + (window.ASMCalibrate ? '<option disabled>──────────</option><option value="__new">+ Create catalogue</option>' : '');
  }

  async function switchCatalogue(key) {
    if (key === '__new') { renderCatalogueDropdown(); if (window.ASMCalibrate) ASMCalibrate.open('create'); return; }     // the dropdown's last line
    if (key === currentCatalogue) return;
    currentCatalogue = key;
    catalogue = [];
    updateCatBanner();
    await loadCatalogue(true);
    renderCatalogue();
  }

  let thumbnails = {};   // itemId -> {base64} loaded lazily
  async function loadCatalogue(force) {
    if (catalogue.length > 0 && !force) return;
    if (!currentCatalogue) { await loadCatalogueList(); }
    try {
      const res = await fetch(`${API_BASE}/items?catalogue=${encodeURIComponent(currentCatalogue)}`, { headers: authH() });
      const data = await res.json();
      if (data.success) {
        catalogue = data.items;
        thumbnails = {};
        loadThumbnailsInBackground(currentCatalogue); // don't await — non-blocking
      } else {
        showToast('Failed to load catalogue', 'error');
      }
    } catch (err) {
      console.error('loadCatalogue error:', err);
      showToast('Cannot reach server. Is backend running?', 'error');
    }
  }

  async function loadThumbnailsInBackground(catKey) {
    try {
      const res = await fetch(`${API_BASE}/thumbnails?catalogue=${encodeURIComponent(catKey)}`, { headers: authH() });
      const data = await res.json();
      if (data.success && catKey === currentCatalogue) {
        thumbnails = data.thumbnails || {};
        // if a gallery is currently open, refresh its thumbs
        if (typeof refreshGalleryThumbs === 'function') refreshGalleryThumbs();
      }
    } catch (e) { /* thumbnails are optional; ignore */ }
  }

  function renderCatalogue(filter = '') {
    const list = document.getElementById('asm-catalogue-list');
    if (!list) return;

    // Group items by category
    const groups = {};
    catalogue
      .filter(it => { const f = (filter||'').toLowerCase(); return !f || it.name.toLowerCase().includes(f) || (it.category||'').toLowerCase().includes(f); })
      .forEach(it => {
        const cat = (it.category || 'other').toUpperCase();
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(it);
      });

    if (Object.keys(groups).length === 0) {
      list.innerHTML = `<div class="asm-empty">No items found</div>`;
      return;
    }

    // families fold: only the ones you open show their items (searching opens every family with a match)
    let html = '';
    for (const [cat, items] of Object.entries(groups)) {
      const open = !!filter || openCats.has(cat), c2 = cat.replace(/'/g, "");
      html += `<div class="asm-cat-group-label" style="cursor:pointer;display:flex;align-items:center;gap:6px" onclick="ASMModule.toggleCat('${c2}')" title="Show or hide ${cat}">` +
        `<span style="display:inline-block;width:10px;transition:transform .15s;transform:rotate(${open ? 90 : 0}deg)">▸</span>${cat} <span style="color:#8B8E94;font-weight:400">(${items.length})</span>` +
        `<span class="asm-cat-explore" onclick="event.stopPropagation();ASMModule.showCategoryGallery('${c2}')" title="Explore all ${cat}">Explore ▦</span></div>`;
      if (!open) continue;
      items.forEach(it => {
        const isFree = !!it.is_free;
        const isLocked = asmPlan !== 'pro' && !isFree;
        html += `
          <div class="asm-cat-item ${isLocked ? 'asm-cat-locked' : ''}" onclick="ASMModule.addToSBS('${it.id}')" title="${isLocked ? 'PRO only — click to upgrade' : (it.description || '')}">
            <span class="asm-cat-item-name">${isLocked ? '🔒 ' : ''}${it.name}${it.userItem ? '<span class="acal-mine" title="An item you designed">YOURS</span>' : ''}</span>
            <span class="asm-cat-item-add">${isLocked ? '🔒' : '+'}</span>
          </div>`;
      });
    }
    list.innerHTML = html;
  }

  function filterCatalogue(value) {
    renderCatalogue(value);
  }
  const openCats = new Set((() => { try { return JSON.parse(localStorage.getItem('asm_open_cats') || '[]'); } catch (e) { return []; } })());
  function toggleCat(cat) {
    if (openCats.has(cat)) openCats.delete(cat); else openCats.add(cat);
    try { localStorage.setItem('asm_open_cats', JSON.stringify([...openCats])); } catch (e) {}
    const f = document.getElementById('asm-cat-search') || document.querySelector('#asm-catalogue-search, .asm-cat-search input');
    renderCatalogue(f ? f.value : '');
  }

  // ========================================================================
  // SIZE BUILDING SPACE (Middle Panel)
  // ========================================================================

  function showCategoryGallery(cat) {
    const body = document.getElementById('asm-sbs-body');
    if (!body) return;
    const items = catalogue.filter(it => (it.category || 'other').toUpperCase() === cat);
    if (!items.length) { body.innerHTML = '<div class="asm-sbs-empty">No items in ' + cat + '</div>'; return; }
    let html = '<div style="padding:16px"><div style="display:flex;align-items:center;gap:12px;margin-bottom:14px"><button onclick="ASMModule.exitGallery()" style="background:#2A2D31;border:1px solid #3A3D42;color:#fff;border-radius:6px;padding:5px 12px;font-size:12px;cursor:pointer">← Back</button><span style="font-size:14px;font-weight:700;color:#ECB22E">' + cat + '</span></div>';
    html += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">';
    items.forEach(it => {
      const isLocked = asmPlan !== 'pro' && !it.is_free;
      const t = thumbnails[it.id];
      let mainImg = null;
      if (it.mainImage) mainImg = (typeof it.mainImage === 'string') ? it.mainImage : (it.mainImage.base64 || null);
      const src = (t && t.base64) ? t.base64 : mainImg;
      const thumb = src
        ? `<img src="${src}" style="width:100%;height:190px;object-fit:contain;background:#fff;border-radius:6px" onerror="this.style.display='none'">`
        : `<div class="asm-thumb-ph" data-item="${it.id}" style="width:100%;height:190px;display:flex;align-items:center;justify-content:center;background:#222529;border-radius:6px;color:#555;font-size:30px">📦</div>`;
      html += `<div onclick="ASMModule.addToSBS('${it.id}')" style="cursor:pointer;background:#1e2024;border:1px solid #2A2D31;border-radius:8px;padding:10px;transition:border-color .15s" onmouseover="this.style.borderColor='#ECB22E'" onmouseout="this.style.borderColor='#2A2D31'">
        ${thumb}
        <div style="margin-top:8px;font-size:13px;color:#E8E8E8;text-align:center">${isLocked ? '🔒 ' : ''}${it.name}</div>
      </div>`;
    });
    html += '</div></div>';
    body.innerHTML = html;
  }

  function exitGallery() { renderSBS(); }

  function refreshGalleryThumbs() {
    document.querySelectorAll('.asm-thumb-ph').forEach(ph => {
      const id = ph.getAttribute('data-item');
      const t = thumbnails[id];
      if (t && t.base64) {
        const img = document.createElement('img');
        img.src = t.base64;
        img.style.cssText = 'width:100%;height:190px;object-fit:contain;background:#fff;border-radius:6px';
        ph.replaceWith(img);
      }
    });
  }

  // One item at a time in the Size Builder (31 Dec): another item opens only after the open one is saved or closed.
  function sbsBusy() {
    if (!sbsItems.length) return false;
    const open = sbsItems[0];
    showToast(`Save or close "${open.itemName}" first. Only one item can be open at a time.`, 'error');
    const el = document.getElementById(open.instanceId); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }

  async function addToSBS(itemId, presetInputs) {
    if (sbsBusy()) return;
    // Plan gating — free users can only use free-flagged items
    const catItem = catalogue.find(x => x.id === itemId);
    const itemIsFree = catItem ? !!catItem.is_free : false;
    if (asmPlan !== 'pro' && !itemIsFree) {
      showPricing();
      return;
    }

    // Fetch schema if not cached — or cached from ANOTHER catalogue (items of the same name share an id:
    // the Standard Catalogue's old 2-door wardrobe must not stand in for your catalogue's new 3D one)
    if (!activeItemSchemas[itemId] || (activeItemSchemas[itemId]._cat && activeItemSchemas[itemId]._cat !== currentCatalogue)) {
      try {
        const res = await fetch(`${API_BASE}/item/${itemId}?catalogue=${encodeURIComponent(currentCatalogue)}`, { headers: authH() });
        if (res.status === 403) { showPricing(); return; }
        const data = await res.json();
        if (!data.success) {
          showToast('Failed to load item', 'error');
          return;
        }
        data._cat = currentCatalogue;
        activeItemSchemas[itemId] = data; if (data && data.gen && window.ASMGen) window.ASMGen.set(data.id, data.gen);
      } catch (err) {
        console.error('addToSBS error:', err);
        showToast('Cannot load item', 'error');
        return;
      }
    }

    const schema = activeItemSchemas[itemId];

    // Build a fresh instance with default inputs
    const instanceId = 'sbs_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const inputs = {};
    schema.inputs.forEach(inp => { inputs[inp.key] = inp.default; });
    // Build from image hands over the inputs it read (same keys, already in mm).
    if (presetInputs && typeof presetInputs === 'object')
      schema.inputs.forEach(inp => { if (presetInputs[inp.key] !== undefined) inputs[inp.key] = presetInputs[inp.key]; });

    const instance = {
      instanceId,
      itemId,
      itemName: schema.name,
      catalogueKey: currentCatalogue,
      inputs,
      outputs: []
    };

    sbsItems.push(instance);
    renderSBS();

    // Calculate immediately with defaults
    await recalc(instanceId);

    // Scroll to the new item
    setTimeout(() => {
      const el = document.getElementById(instanceId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return instanceId;
  }

  // What asm-image-read.js needs: where the API is, which catalogue is open, the plan.
  function imageCtx() {
    return { api: API_BASE, catalogue: currentCatalogue, plan: asmPlan, auth: authH(),
             cats: (catalogueList || []).map(c => ({ key: c.key, name: c.name, mine: !!c.mine, standard: !!c.standard, base: c.base || null, description: c.description || '' })),
             items: (catalogue || []).filter(c => !c.manualEntry).map(c => ({ id: c.id, name: c.name, category: c.category || '' })) };
  }
  // custom catalogues: refresh the list (one was created / renamed / deleted) and open one
  async function useCatalogue(key, force) {
    await loadCatalogueList();
    if (force && key && key === currentCatalogue) { await loadCatalogue(true); renderCatalogue(); }
    else if (key && key !== currentCatalogue && catalogueList.some(c => c.key === key)) await switchCatalogue(key);
    else if (!catalogueList.some(c => c.key === currentCatalogue) && catalogueList.length) await switchCatalogue(catalogueList[0].key);
    renderCatalogueDropdown(); updateCatBanner();
  }
  // after a calibration changes the formulas: recalculate every item in the Size Builder
  function recalcAll() {
    sbsItems.forEach(i => { try { recalc(i.instanceId); } catch (e) {} });
  }

  let _sbsFont = 14;
  function sbsFont(delta) {
    _sbsFont = Math.max(10, Math.min(22, _sbsFont + delta));
    const body = document.getElementById('asm-sbs-body');
    if (body) body.style.setProperty('--sbs-font', _sbsFont + 'px');
    const v = document.getElementById('asm-sbs-font-val');
    if (v) v.textContent = _sbsFont;
  }

  function setUnit(mode) {
    UNITS.set(mode);
    // Re-render everything so inputs/outputs show in the new unit.
    renderSBS();
    if (typeof renderReadyItems === 'function') renderReadyItems();
  }

  function populateUnitSelect() {
    const sel = document.getElementById('asm-units-select');
    if (sel) sel.innerHTML = UNITS.optionsHTML(UNITS.get());
  }

  function scrollPath(root, el) {
    const p = []; for (let e = el; e && e !== root; e = e.parentElement) p.unshift(Array.prototype.indexOf.call(e.parentElement.children, e)); return p.join('.');
  }
  function keepScrolls(root) {
    const out = [{ p: '', t: root.scrollTop, l: root.scrollLeft }];
    root.querySelectorAll('*').forEach(e => { if (e.scrollTop > 0 || e.scrollLeft > 0) out.push({ p: scrollPath(root, e), t: e.scrollTop, l: e.scrollLeft }); });
    return out;
  }
  function restoreScrolls(root, list) {
    list.forEach(x => {
      let e = root;
      if (x.p) for (const i of x.p.split('.')) { e = e && e.children[+i]; }
      if (e) { e.scrollTop = x.t; e.scrollLeft = x.l; }
    });
  }
  function renderSBS() {
    populateUnitSelect();
    const body = document.getElementById('asm-sbs-body');
    if (!body) return;

    if (sbsItems.length === 0) {
      body.innerHTML = `
        <div class="asm-sbs-empty">
          <div class="asm-sbs-empty-icon">📐</div>
          <div>Click an item from the Catalogue<br>to start building sizes</div>
        </div>`;
      return;
    }

    // a full re-render (e.g. a select in Material / Construction) threw away every scroll
    // position, so the inputs panel jumped back to the top: remember them and put them back
    const _scrolls = keepScrolls(body), _up = [];
    for (let e = body.parentElement; e; e = e.parentElement) if (e.scrollTop > 0) _up.push([e, e.scrollTop]);   // panels around it shrink for a moment too
    body.innerHTML = sbsItems.map(inst => renderSBSItem(inst)).join('');
    restoreScrolls(body, _scrolls);
    _up.forEach(x => { x[0].scrollTop = x[1]; });

    // Manual items: material/remark come from formulas driven by the inputs,
    // so populate them once the table exists (including for empty rows).
    sbsItems.forEach(inst => {
      const s = activeItemSchemas[inst.itemId];
      if (s && s.manualEntry) refreshManualRows(inst.instanceId);
    });

    // renderSBS replaces the whole panel, so any mounted 3D canvas went with
    // it. Put it back on the same item.
    remount3D();
  }

  function renderManualItem(inst, schema) {
    const SC = sizeCols();
    const catObj = catalogue.find(x => x.id === inst.itemId) || {};
    if (!inst.manualRows) inst.manualRows = Array.from({ length: 15 }, () => ({ w:'', h:'', qty:'', material:'', remark:'' }));
    const imagesHtml = schema.referenceImages && schema.referenceImages.length > 0
      ? `<div class="asm-ref-images">${schema.referenceImages.map((img, ii) => `<div class="asm-ref-image-item" onclick="ASMModule.openImageModal('${inst.instanceId}',${ii})"><img src="${img.base64}"><div class="asm-ref-label">${img.label}</div></div>`).join('')}</div>` : '';

    const rowsHtml = inst.manualRows.map((row, idx) => `
      <tr>
        <td style="text-align:center;color:#7A7D82">${idx+1}</td>
        <td>${bandCell(inst, row, SC[0].f, idx, true) || `<input class="asm-cell asm-cell-num" type="number" value="${row[SC[0].f] === '' ? '' : UNITS.fromMMNum(row[SC[0].f])}" onchange="ASMModule.editManualRow('${inst.instanceId}',${idx},'${SC[0].f}',this.value)">`}</td>
        <td>${bandCell(inst, row, SC[1].f, idx, true) || `<input class="asm-cell asm-cell-num" type="number" value="${row[SC[1].f] === '' ? '' : UNITS.fromMMNum(row[SC[1].f])}" onchange="ASMModule.editManualRow('${inst.instanceId}',${idx},'${SC[1].f}',this.value)">`}</td>
        <td><input class="asm-cell asm-cell-num" type="number" value="${row.qty}" onchange="ASMModule.editManualRow('${inst.instanceId}',${idx},'qty',this.value)"></td>
        <td><input class="asm-cell" value="${row.material||''}" onchange="ASMModule.editManualRow('${inst.instanceId}',${idx},'material',this.value)"></td>
        <td><input class="asm-cell asm-cell-remark" value="${row.remark||''}" onchange="ASMModule.editManualRow('${inst.instanceId}',${idx},'remark',this.value)"></td>
        <td style="text-align:center"><button class="asm-row-del" title="Delete row" onclick="ASMModule.deleteManualRow('${inst.instanceId}',${idx})">&#10005;</button></td>
      </tr>`).join('');

    return `
      <div class="asm-sbs-item" id="${inst.instanceId}">
        <div class="asm-sbs-item-head">
          <div class="asm-item-switch" style="position:relative;flex:1;min-width:0"><div style="font-size:10px;font-weight:800;letter-spacing:.06em;color:#ECB22E;text-transform:uppercase">${(catObj.category||'').toUpperCase()}</div><button onclick="ASMModule.toggleItemSwitch('${inst.instanceId}')" style="background:none;border:none;color:#fff;cursor:pointer;display:flex;align-items:center;gap:8px;padding:0;font-size:15px;font-weight:800;max-width:100%" title="Switch item in this category"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${inst.itemName}</span><span style="color:#ECB22E;font-size:22px;line-height:1;flex:0 0 auto">\u25be</span></button><div id="switch_${inst.instanceId}" class="asm-item-switch-list" style="display:none;position:absolute;top:100%;left:0;z-index:200;background:#1E2124;border:1px solid #3A3D42;border-radius:8px;margin-top:4px;max-height:340px;overflow:auto;min-width:280px;box-shadow:0 8px 24px rgba(0,0,0,.5)"></div></div>
          <span class="asm-lam-slot" data-lambadge="${inst.instanceId}">${lamBadge(inst)}</span>
          <span class="asm-preset-slot" data-inst="${inst.instanceId}"></span>
          <button class="asm-sbs-item-remove" onclick="ASMModule.removeFromSBS('${inst.instanceId}')">&#10005;</button>
        </div>
        <div class="asm-sbs-item-diagram-section" id="diagram_${inst.instanceId}">${buildDiagramBody(inst, schema, imagesHtml)}</div>
        ${buildInputZones(inst, schema)}
        ${outHead(inst, inst.manualRows)}<div class="asm-sbs-item-outputs">
          <table class="asm-out-table" id="manual_tbody_wrap_${inst.instanceId}">
            <thead><tr><th>Sr</th><th>${SC[0].l}</th><th>${SC[1].l}</th><th>Qty</th><th>Material</th><th>Remark</th><th></th></tr></thead>
            <tbody id="manual_tbody_${inst.instanceId}">${rowsHtml}</tbody>
          </table>
          <button onclick="ASMModule.addManualRow('${inst.instanceId}')" style="margin:10px 8px 10px 0;background:#2A2D31;border:1px solid #3A3D42;color:#ECB22E;border-radius:6px;padding:6px 14px;font-size:12px;cursor:pointer">+ Add Row</button>
          <button onclick="ASMModule.addManualRowsPrompt('${inst.instanceId}')" style="margin:10px 0;background:#2A2D31;border:1px solid #3A3D42;color:#ECB22E;border-radius:6px;padding:6px 14px;font-size:12px;cursor:pointer">+ Add Multiple Rows</button>
        </div>
        <div class="asm-sbs-item-actions">
          <button class="asm-btn asm-btn-ghost" onclick="ASMModule.adjustEBand('${inst.instanceId}')">Adjust EBand</button>
          <button class="asm-btn" style="background:#E01E5A;color:#fff" onclick="ASMModule.reportProblem('${inst.instanceId}')">Report Problem</button>
          <button class="asm-btn asm-btn-ghost" onclick="ASMModule.removeFromSBS('${inst.instanceId}')">Cancel</button>
          <button class="asm-btn asm-btn-primary" onclick="ASMModule.saveToReady('${inst.instanceId}')">Save → Ready</button>
        </div>
      </div>`;
  }

  function addManualRow(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;
    if (!inst.manualRows) inst.manualRows = [];
    inst.manualRows.push({ w:'', h:'', qty:'', material:'', remark:'' });
    const tbody = document.getElementById('manual_tbody_' + instanceId);
    if (!tbody) { renderSBS(); return; }   // fallback
    const idx = inst.manualRows.length - 1;
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td style="text-align:center;color:#7A7D82">' + (idx + 1) + '</td>' +
      '<td><input class="asm-cell asm-cell-num" type="number" value="" onchange="ASMModule.editManualRow(\'' + instanceId + '\',' + idx + ',\'w\',this.value)"></td>' +
      '<td><input class="asm-cell asm-cell-num" type="number" value="" onchange="ASMModule.editManualRow(\'' + instanceId + '\',' + idx + ',\'h\',this.value)"></td>' +
      '<td><input class="asm-cell asm-cell-num" type="number" value="" onchange="ASMModule.editManualRow(\'' + instanceId + '\',' + idx + ',\'qty\',this.value)"></td>' +
      '<td><input class="asm-cell" value="" onchange="ASMModule.editManualRow(\'' + instanceId + '\',' + idx + ',\'material\',this.value)"></td>' +
      '<td><input class="asm-cell asm-cell-remark" value="" onchange="ASMModule.editManualRow(\'' + instanceId + '\',' + idx + ',\'remark\',this.value)"></td>' +
      '<td style="text-align:center"><button class="asm-row-del" title="Delete row" onclick="ASMModule.deleteManualRow(\'' + instanceId + '\',' + idx + ')">&#10005;</button></td>';
    tbody.appendChild(tr);
  }

  async function editManualRow(instanceId, idx, field, value) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst || !inst.manualRows[idx]) return;
    const row = inst.manualRows[idx];
    // w/h are dimensions -> store mm. qty stays a count. Empty stays empty.
    if ((field === 'w' || field === 'h') && value !== '' && value != null) {
      value = UNITS.toMM(value);
    }
    row[field] = value;
    // Mark material/remark as user-overridden so the server round-trip won't wipe them.
    if (field === 'material' || field === 'remark') {
      if (!row._editedFields) row._editedFields = {};
      row._editedFields[field] = (value !== '' && value != null);
      return; // no server call needed for a manual material/remark edit
    }
    // For w/h/qty edits, ask server for suggested material/remark — but never
    // overwrite a field the user has already typed into.
    if (row.w && row.h) {
      try {
        const res = await fetch(`${API_BASE}/manual-row`, {
          method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, authH()),
          body: JSON.stringify({ itemId: inst.itemId, inputs: inst.inputs, row, catalogue: inst.catalogueKey || currentCatalogue, unit: UNITS.get() })
        });
        const data = await res.json();
        if (data.success) {
          applySuggest(row, data);
          const ef = row._editedFields || {};
          const tbody = document.getElementById('manual_tbody_' + instanceId);
          if (tbody && tbody.rows[idx]) {
            const ins = tbody.rows[idx].querySelectorAll('input');
            // ins: [w,h,qty,material,remark]
            if (!ef.material && ins[3]) ins[3].value = row.material || '';
            if (!ef.remark && ins[4])   ins[4].value = row.remark || '';
          }
        }
      } catch (e) {}
    }
  }

  function deleteManualRow(instanceId, idx) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst || !inst.manualRows) return;
    inst.manualRows.splice(idx, 1);
    if (!inst.manualRows.length) inst.manualRows.push({ w:'', h:'', qty:'', material:'', remark:'' });
    renderSBS();
  }

  // Summary under the output table. Deleting a row is otherwise invisible once
  // the page re-renders, so the count and the way back are stated here.
  function outSummary(inst) {
    const n = (inst.outputs || []).length;
    const panels = (inst.outputs || []).reduce((a, o) => a + (o.qty || 0), 0);
    const hidden = Object.keys(inst.deletedRows || {}).length;
    const edited = (inst.outputs || []).reduce((a, o) => a + (o._manual ? 0 : Object.keys(o._editedFields || {}).filter(k => o._editedFields[k]).length), 0);
    let s = n + ' components \u00b7 ' + panels + ' total panels';
    if (hidden) s += ' \u00b7 <span style="color:#E01E5A">' + hidden + ' deleted</span>';
    if (edited) s += ' \u00b7 <span style="color:#38BDF8">' + edited + ' manual ' + (edited === 1 ? 'entry' : 'entries') + '</span>';
    if (hidden || edited) {
      s += '<button class="asm-sum-reset" onclick="ASMModule.restoreOutputRows(\'' +
           inst.instanceId + '\')" title="Bring back deleted rows and clear manual edits (can be undone)">RESET</button>';
    }
    return s;
  }

  // A formula row's identity across recalcs. The Master Sheet cell reference is
  // stable for a given item, so it survives a recalculation; component name +
  // sub-item is the fallback for rows the parser gave no cellRefs.
  function outKey(o) {
    if (o && o.cellRefs && o.cellRefs.w) return 'c:' + o.cellRefs.w;
    return 'n:' + (o.subItem || '') + '|' + (o.component || '');
  }

  // Deleting a formula row records the deletion on the instance, so the next
  // recalc keeps it deleted instead of regenerating it.
  function deleteOutputRow(instanceId, idx) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst || !inst.outputs || !inst.outputs[idx]) return;
    pushUndo(inst, 'delete row');
    const o = inst.outputs[idx];
    const key = o._manual ? null : outKey(o);
    if (key) {
      if (!inst.deletedRows) inst.deletedRows = {};
      inst.deletedRows[key] = true;
    }
    inst.outputs.splice(idx, 1);
    updateSBSItemOutputs(inst);
    refreshUndoBtn(inst);
  }

  /* ── Undo ────────────────────────────────────────────────────────────────
     One stack per SBS item. Every manual action on the output table snapshots
     the rows first: a cell edit, + Add Rows, deleting a row, RESET.
     UNDO restores the last snapshot exactly — values, edited flags, deleted
     rows. 30 steps deep, in memory only; a page reload starts it empty.
     Changing an input (W/H/D…) is not recorded: it recalculates from the
     formulas and keeps every manual edit anyway. */
  const UNDO_MAX = 30;
  function pushUndo(inst, label) {
    if (!inst._hist) inst._hist = [];
    inst._hist.push({
      label: label,
      outputs: JSON.parse(JSON.stringify(inst.outputs || [])),
      deletedRows: Object.assign({}, inst.deletedRows || {})
    });
    if (inst._hist.length > UNDO_MAX) inst._hist.shift();
  }
  function refreshUndoBtn(inst) {
    const b = document.getElementById('undo_' + inst.instanceId);
    if (!b) return;
    const h = inst._hist || [];
    b.disabled = !h.length;
    b.title = h.length ? ('Undo ' + h[h.length - 1].label + ' (' + h.length + ' step' + (h.length > 1 ? 's' : '') + ')') : 'Nothing to undo';
  }
  function undoLast(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst || !inst._hist || !inst._hist.length) return;
    const last = inst._hist.pop();
    recalcSeq[instanceId] = (recalcSeq[instanceId] || 0) + 1;   // drop any recalc still in flight
    const rowCountChanged = (inst.outputs || []).length !== last.outputs.length;
    inst.outputs = last.outputs;
    inst.deletedRows = last.deletedRows;
    if (rowCountChanged) renderSBS(); else updateSBSItemOutputs(inst);
    refreshUndoBtn(inst);
    showToast('Undone: ' + last.label, 'success');
  }
  // kept for any old onclick still pointing here
  function undoDeleteRow(instanceId) { undoLast(instanceId); }

  // Read-only view of one SBS instance, for asm-presets.js. A copy, not the
  // live object — nothing outside this module mutates inputs directly.
  function getInstance(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return null;
    return {
      instanceId: inst.instanceId,
      itemId: inst.itemId,
      itemName: inst.itemName,
      inputs: Object.assign({}, inst.inputs),
      extra: snapshotExtra(inst),
      // a loaded setting is still being applied (first recalc not back yet)
      pending: !!inst._pendingRows || inst._calc === 'busy'
    };
  }

  // Everything a user sets on an item besides its inputs, for Save setting:
  // edge banding and typed-over cells per formula row, deleted rows, rows
  // added by hand, and the table of a manual-entry item.
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
  function snapshotExtra(inst) {
    // A setting that was just loaded keeps its rows here until the first
    // recalc lands; count them, or an Update in that gap would save none.
    const rows = clone(inst._pendingRows || {});
    (inst.outputs || []).forEach(o => {
      if (o._manual) return;
      const ef = o._editedFields || {};
      const fields = Object.keys(ef).filter(f => ef[f]);
      if (!o.band && !fields.length) return;
      const r = {};
      if (o.band) r.band = Object.assign({}, o.band);
      if (fields.length) { r._editedFields = {}; fields.forEach(f => { r._editedFields[f] = true; r[f] = o[f]; }); }
      rows[outKey(o)] = r;
    });
    return {
      v: 1,
      rows,
      deletedRows: Object.assign({}, inst.deletedRows || {}),
      added: clone((inst.outputs || []).filter(o => o._manual)),
      manualRows: clone(inst.manualRows || null)
    };
  }

  // Load a saved setting. Stored values are already in mm, the canonical unit
  // inst.inputs uses, so nothing is converted on the way in.
  function applyInputs(instanceId, inputs, extra) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst || !inputs || typeof inputs !== 'object') return false;
    const schema = activeItemSchemas[inst.itemId];
    const keys = (schema && schema.inputs) ? schema.inputs.map(i => i.key).filter(k => k !== '__extra') : Object.keys(inputs).filter(k => k !== '__extra');
    // a NEW inputs object: the open 3D keeps the old one, so it sees what changed (the saved design
    // among it) instead of comparing the object with itself and writing its own design back over the model
    const nextIn = Object.assign({}, inst.inputs);
    keys.forEach(k => { if (inputs[k] !== undefined) nextIn[k] = inputs[k]; });
    inst.inputs = nextIn;
    // Loading a setting replaces the item's edits with the setting's. Settings
    // saved before Nov 2026 have no extra: they load as plain formula results
    // (old edits on this item used to survive and mix with the setting).
    const ex = (extra && extra.v === 1) ? extra : { rows: {}, deletedRows: {}, added: [] };
    inst.deletedRows = Object.assign({}, ex.deletedRows || {});
    if (!(schema && schema.manualEntry)) {               // manual items never recalc: nothing to hold
      inst._pendingRows = clone(ex.rows || {});
      inst.outputs = clone(ex.added || []);   // the next recalc adds the formula rows
    }
    if (ex.manualRows) inst.manualRows = clone(ex.manualRows);
    inst._hist = []; refreshUndoBtn(inst);   // undo history belonged to the old setting
    renderSBS();
    push3D(instanceId);
    if (schema && schema.manualEntry) refreshManualRows(instanceId);
    else recalc(instanceId);
    return true;
  }

  // Bring back every row deleted on this item, and drop the manual overrides
  // so the next recalc recomputes them from the formulas.
  function restoreOutputRows(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;
    pushUndo(inst, 'RESET');
    inst.deletedRows = {};
    (inst.outputs || []).forEach(o => { delete o._edited; delete o._editedFields; });
    recalc(instanceId);
    refreshUndoBtn(inst);
    showToast('Reset to formulas — press UNDO to go back', 'success');
  }

  function addManualRowsPrompt(instanceId) {
    const n = parseInt(prompt('How many rows to add?', '5'), 10);
    if (!n || n < 1) return;
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;
    if (!inst.manualRows) inst.manualRows = [];
    for (let i = 0; i < n; i++) inst.manualRows.push({ w:'', h:'', qty:'', material:'', remark:'' });
    renderSBS();
  }

  // ---- W×H / H×W display order (display-only; packer keeps true w/h) ----
  let dimOrder = 'wh';
  try { if (localStorage.getItem('asm_dim_order') === 'hw') dimOrder = 'hw'; } catch (e) {}
  /* "Deduct edge band" view: show cut sizes (final size − band) in the Output Area. Export already deducts; this is display only. */
  let bandView = false;
  try { bandView = localStorage.getItem('asm_band_view') === '1'; } catch (e) {}
  const hasBand = rows => (rows || []).some(o => o && o.band && (+o.band.l || +o.band.r || +o.band.t || +o.band.b));
  function bandRows(inst) { return inst ? (inst.manualRows && !(inst.outputs || []).length ? inst.manualRows : inst.outputs) : []; }
  function setBandView(on, instanceId, el) {
    const inst = instanceId && sbsItems.find(i => i.instanceId === instanceId);
    if (on && inst && !hasBand(bandRows(inst)) && !hasBand(inst.manualRows)) {   // nothing to deduct: refuse the tick
      if (el) el.checked = false;
      showToast('No edge band set on this item — set it in Adjust EBand first', 'error');
      return;
    }
    bandView = !!on;
    try { localStorage.setItem('asm_band_view', bandView ? '1' : '0'); } catch (e) {}
    if (typeof renderSBS === 'function') renderSBS();
  }
  function bandOff(b, f) { if (!bandView || !b) return 0; return f === 'w' ? (+b.l || 0) + (+b.r || 0) : f === 'h' ? (+b.t || 0) + (+b.b || 0) : 0; }
  // one size cell: normal input, or (band view) the cut size, read-only
  function bandCell(inst, o, f, idx, manual) {
    if (!bandView || !hasBand(manual ? inst.manualRows : inst.outputs)) return null;   // ticked: no size can be edited (avoids typing a cut size as a final size)
    const raw = o[f], ok = raw !== '' && raw != null && isFinite(+raw), d = ok ? bandOff(o.band, f) : 0;
    if (!ok) return `<input class="asm-cell asm-cell-num" type="number" readonly value="" title="Untick 'Deduct edge band' to edit" style="cursor:not-allowed;opacity:.6">`;
    const cut = +raw - d;
    return d ? `<input class="asm-cell asm-cell-num" type="number" readonly value="${UNITS.fromMMNum(cut)}" title="Cut size: ${UNITS.fromMM(+raw)} − band ${d} = ${UNITS.fromMM(cut)}. Untick 'Deduct edge band' to edit." style="background:#16382a;border-color:#2EB67D;color:#bff0d6;cursor:not-allowed">`
      : `<input class="asm-cell asm-cell-num" type="number" readonly value="${UNITS.fromMMNum(+raw)}" title="No edge band on this side. Untick 'Deduct edge band' to edit." style="cursor:not-allowed;opacity:.75">`;
  }
  function outHead(inst, rows) {
    const any = hasBand(rows);
    return `<div class="asm-out-head" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">Output Area
      <label style="display:inline-flex;align-items:center;gap:6px;text-transform:none;letter-spacing:0;font-size:12.5px;font-weight:600;color:#e6e6e6;cursor:pointer">
        <input type="checkbox" ${bandView && any ? 'checked' : ''} onchange="ASMModule.setBandView(this.checked,'${inst.instanceId}',this)" style="accent-color:#2EB67D;width:15px;height:15px"> Deduct edge band</label>
      ${bandView && any ? (any ? `<span style="text-transform:none;letter-spacing:0;font-size:11.5px;font-weight:400;color:#9fe1cb">green = cut size after edge band · sizes locked while ticked</span>`
        : `<span style="text-transform:none;letter-spacing:0;font-size:11.5px;font-weight:400;color:#ECB22E">No edge band set on this item — use <a href="#" onclick="ASMModule.adjustEBand('${inst.instanceId}');return false" style="color:#ECB22E">Adjust EBand</a></span>`) : ''}</div>`;
  }
  function sizeCols() { return dimOrder === 'hw' ? [{ f: 'h', l: 'H' }, { f: 'w', l: 'W' }] : [{ f: 'w', l: 'W' }, { f: 'h', l: 'H' }]; }
  function setDimOrder(o) {
    dimOrder = (o === 'hw') ? 'hw' : 'wh';
    try { localStorage.setItem('asm_dim_order', dimOrder); } catch (e) {}
    const v = document.getElementById('asm-dimord-val'); if (v) v.textContent = dimOrder === 'hw' ? 'H×W' : 'W×H';
    if (typeof renderSBS === 'function') renderSBS();
  }
  function toggleDimOrder() { setDimOrder(dimOrder === 'hw' ? 'wh' : 'hw'); }

  // ---- Category item switcher (thumbnail dropdown; swap item in place, reset inputs) ----
  if (typeof window !== 'undefined' && !window._asmSwitchClose) {
    window._asmSwitchClose = true;
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.asm-item-switch'))
        document.querySelectorAll('.asm-item-switch-list').forEach(function (el) { el.style.display = 'none'; });
    });
  }
  function toggleItemSwitch(instanceId) {
    const box = document.getElementById('switch_' + instanceId); if (!box) return;
    if (box.style.display !== 'none') { box.style.display = 'none'; return; }
    document.querySelectorAll('.asm-item-switch-list').forEach(function (el) { el.style.display = 'none'; });
    const inst = sbsItems.find(i => i.instanceId === instanceId); if (!inst) return;
    const cat = ((catalogue.find(x => x.id === inst.itemId) || {}).category || '').toUpperCase();
    const items = catalogue.filter(it => (it.category || '').toUpperCase() === cat);
    box.innerHTML = items.map(function (it) {
      let mainImg = null; if (it.mainImage) mainImg = (typeof it.mainImage === 'string') ? it.mainImage : (it.mainImage.base64 || null);
      const t = thumbnails[it.id]; const src = (t && t.base64) ? t.base64 : mainImg;
      const thumb = src
        ? '<img src="' + src + '" style="width:40px;height:40px;object-fit:contain;background:#fff;border-radius:4px;flex:0 0 auto" onerror="this.style.display=\'none\'">'
        : '<div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;background:#222529;border-radius:4px;flex:0 0 auto;font-size:18px">📦</div>';
      const cur = it.id === inst.itemId;
      return '<div onclick="ASMModule.switchSBSItem(\'' + instanceId + '\',\'' + it.id + '\')" style="display:flex;align-items:center;gap:10px;padding:7px 10px;cursor:pointer;border-bottom:1px solid #2A2D31;' + (cur ? 'background:#2A2D31' : '') + '" onmouseover="this.style.background=\'#2A2D31\'" onmouseout="this.style.background=\'' + (cur ? '#2A2D31' : '') + '\'">' + thumb + '<span style="font-size:13px;color:#E8E8E8">' + (cur ? '\u2713 ' : '') + escapeHtml(it.name) + '</span></div>';
    }).join('');
    box.style.display = 'block';
  }
  async function switchSBSItem(instanceId, newItemId) {
    const idx = sbsItems.findIndex(i => i.instanceId === instanceId); if (idx < 0) return;
    const box = document.getElementById('switch_' + instanceId); if (box) box.style.display = 'none';
    if (sbsItems[idx].itemId === newItemId) return;
    const catItem = catalogue.find(x => x.id === newItemId);
    if (asmPlan !== 'pro' && !(catItem && catItem.is_free)) { showPricing(); return; }
    if (!activeItemSchemas[newItemId] || (activeItemSchemas[newItemId]._cat && activeItemSchemas[newItemId]._cat !== currentCatalogue)) {
      try {
        const res = await fetch(`${API_BASE}/item/${newItemId}?catalogue=${encodeURIComponent(currentCatalogue)}`, { headers: authH() });
        if (res.status === 403) { showPricing(); return; }
        const data = await res.json();
        if (!data.success) { showToast('Failed to load item', 'error'); return; }
        data._cat = currentCatalogue;
        activeItemSchemas[newItemId] = data; if (data && data.gen && window.ASMGen) window.ASMGen.set(data.id, data.gen);
      } catch (e) { showToast('Cannot load item', 'error'); return; }
    }
    const schema = activeItemSchemas[newItemId];
    const inputs = {}; schema.inputs.forEach(inp => { inputs[inp.key] = inp.default; });
    sbsItems[idx] = { instanceId: 'sbs_' + Date.now() + '_' + Math.floor(Math.random() * 1000), itemId: newItemId, itemName: schema.name, catalogueKey: currentCatalogue, inputs, outputs: [] };
    renderSBS();
  }

  // One input control. Pulled out of renderSBSItem so the Dimensions zone, the
  // Material zone and the manual-entry card all render a row the same way.
  function buildInputRow(inst, inp) {
    const val = inst.inputs[inp.key];
    let control = '';
    if (inp.type === 'number') {
      const dispVal = (val != null && UNITS.isDimension(inp)) ? UNITS.fromMMNum(val) : val;
      const sid = 'in_' + inst.instanceId + '_' + inp.key;
      // A dimension steps in 10s, a count in 1s — nobody nudges a wardrobe
      // width one millimetre at a time, and nobody wants 10 shelves per click.
      const stp = (inp.unit === 'mm') ? 10 : 1;
      control = `<span class="asm-num"><input id="${sid}" type="number" value="${dispVal}"
        min="${inp.min ?? ''}" max="${inp.max ?? ''}"
        oninput="ASMModule.updateInput('${inst.instanceId}','${inp.key}',this.value,'number')"><span class="asm-step"
        ><button type="button" tabindex="-1" title="+${stp}" onclick="ASMModule.stepInput('${inst.instanceId}','${inp.key}','${sid}',${stp})">&#9650;</button
        ><button type="button" tabindex="-1" title="-${stp}" onclick="ASMModule.stepInput('${inst.instanceId}','${inp.key}','${sid}',${-stp})">&#9660;</button
        ></span></span>`;
    } else if (inp.type === 'select') {
      const _tb = Array.isArray(inp.textbOptions) && inp.textbOptions.indexOf(val) !== -1;
      const _tv = inst.inputs[inp.key + '_txt'];
      control = `<select ${inp.section === 'build' ? `data-cons="${inst.instanceId}|${inp.key}"` : ''} onchange="ASMModule.updateInput('${inst.instanceId}','${inp.key}',this.value,'select')">
        ${inp.options.map(o => `<option value="${o}" ${o === val ? 'selected' : ''}>${inp.section === 'build' && o === 'Standard' ? consStd(inst, inp.key) : o}</option>`).join('')}
      </select>` + (_tb ? `<input type="number" value="${(_tv != null && _tv !== '') ? UNITS.fromMMNum(_tv) : ''}" placeholder="value" oninput="ASMModule.updateInput('${inst.instanceId}','${inp.key}_txt',this.value,'number')" style="width:80px;margin-left:6px">` : '');
    } else if (inp.type === 'boolean') {
      control = `<label class="asm-switch">
        <input type="checkbox" ${val ? 'checked' : ''}
          onchange="ASMModule.updateInput('${inst.instanceId}','${inp.key}',this.checked,'boolean')">
        <span class="asm-slider"></span>
      </label>`;
    } else {
      // Material boxes search the user's Laminate list (asm-laminates.js).
      // Edge band and profile handle are not laminates, so they stay plain.
      const lam = sectionOf(inp) === 'mat' && !/edge|e\s*band|\bband\b|handle|profile/i.test(inp.label || '');
      control = `<input type="text" value="${val == null ? '' : val}"${lam ? ' data-lam="1" autocomplete="off"' : ''}
        oninput="ASMModule.updateInput('${inst.instanceId}','${inp.key}',this.value,'text')">`;
    }
    return `
      <div class="asm-input-row">
        <label title="${inp.help || ''}">${inp.label}</label>
        ${control}
      </div>`;
  }

  // Up/down arrows on a number input. Works in the displayed unit and then
  // hands the value to updateInput, which converts back to mm, so a stepper
  // behaves the same whether the user is in mm, inches or feet.
  function stepInput(instanceId, key, sid, delta) {
    const el = document.getElementById(sid);
    if (!el) return;
    let v = parseFloat(el.value);
    if (!isFinite(v)) v = 0;
    v = Math.round((v + delta) * 1000) / 1000;
    const mn = parseFloat(el.min), mx = parseFloat(el.max);
    if (isFinite(mn) && v < mn) v = mn;
    if (isFinite(mx) && v > mx) v = mx;
    el.value = v;
    updateInput(instanceId, key, v, 'number');
  }

  // inputs the 3D view keeps up to date (never typed): left out of printouts
  function hiddenKeysOf(schema) {
    return ((schema && schema.inputs) || []).filter(i => i.section === '3d').map(i => i.key);
  }

  function visibleInputs(schema) {
    return (schema.inputs || []).filter(inp => {
      const l = String(inp.label || '').trim().toLowerCase();
      // section "3d" = kept up to date by the item's 3D view, never typed by the user
      return l && l !== 'mm' && !inp.textFor && inp.section !== '3d';
    });
  }

  // Master Sheet column E says "dim" or "mat" (the parser sends it as section).
  // Items without it fall back on the type: a number or a dropdown is a
  // dimension (Yes/No, Full/Partial... are construction choices), free text is
  // a material.
  /* Construction boxes (new 3D items): "Standard" says what Match my Size / the catalogue gives this item */
  function consStd(inst, key) {
    const b = inst && inst._std3d && inst._std3d.base; if (!b) return 'Standard';
    const v = key === 'c_top_outer' ? (b.T ? 'Yes' : 'No') : key === 'c_bottom_outer' ? (b.B ? 'Yes' : 'No') : (b.S ? 'Outer' : 'Groove');
    return 'Standard (' + v + ')';
  }
  function consRelabel(inst) {
    document.querySelectorAll('select[data-cons^="' + inst.instanceId + '|"]').forEach(sel => {
      const k = sel.getAttribute('data-cons').split('|')[1], o = Array.from(sel.options).find(x => x.value === 'Standard');
      if (o) o.textContent = consStd(inst, k);
    });
  }
  function sectionOf(inp) {
    if (inp.section === 'dim' || inp.section === 'mat' || inp.section === 'build') return inp.section;
    return (inp.unit === 'mm' || inp.type === 'number' || inp.type === 'select') ? 'dim' : 'mat';
  }

  // The two input zones plus the room-name row and the item note.
  function buildInputZones(inst, schema) {
    const all = visibleInputs(schema);
    const dim = all.filter(i => sectionOf(i) === 'dim').map(i => buildInputRow(inst, i)).join('');
    const mat = all.filter(i => sectionOf(i) === 'mat').map(i => buildInputRow(inst, i)).join('');
    const build = all.filter(i => sectionOf(i) === 'build').map(i => buildInputRow(inst, i)).join('');
    const room = `<div class="asm-in-room" style="margin:10px 16px"><label style="font-size:12px;color:#9A9DA2;margin-right:8px">Room Name (optional)</label><input type="text" value="${inst.roomName ? String(inst.roomName).replace(/"/g, '&quot;') : ''}" placeholder="e.g. Master Bedroom" oninput="ASMModule.setRoomName('${inst.instanceId}',this.value)" style="background:#2A2D31;border:1px solid #3A3D42;color:#E8E8E8;border-radius:6px;padding:6px 10px;font-size:13px;width:240px"></div>`;
    const note = schema.notes
      ? `<div class="asm-in-note" onclick="this.classList.toggle('open')" title="Click to read it all" style="margin:10px 16px;padding:10px 12px;background:rgba(236,178,46,.1);border-left:3px solid #ECB22E;border-radius:4px;font-size:13px;color:#E8E8E8"><strong style="color:#ECB22E">Note:</strong> ${schema.notes}</div>`
      : '';
    // the rail and the « button show only in the new 3D layout (html.ui3d)
    const W = inst.inputs.w, H = inst.inputs.h, D = inst.inputs.d;
    const sz = [W, H, D].every(v => v != null && v !== '') ? [W, H, D].map(v => UNITS.fromMM(v)).join(' \u00d7 ') : '';
    return `<div class="asm-sbs-inputs-col">
      <div class="asm-in-rail" onclick="ASMModule_inCol(this)" title="Show the inputs"><button type="button" class="asm-incol-btn" tabindex="-1">\u00bb</button><span>INPUTS${sz ? ' \u00b7 ' + sz : ''}</span></div>
      <div class="asm-input-zone">
        <div class="asm-zone-title"><span>Input Area \u00b7 Dimensions</span><button type="button" class="asm-incol-btn" onclick="ASMModule_inCol(this)" title="Hide the inputs — more room for the 3D">\u00ab</button></div>
        ${room}${note}
        <div class="asm-sbs-item-inputs">${dim}${fillCells(dim)}</div>
      </div>
      ${mat ? `<div class="asm-input-zone asm-zone-mat">
        <div class="asm-zone-title">Material</div>
        <div class="asm-sbs-item-inputs">${mat}${fillCells(mat)}</div>
      </div>` : ''}
      ${build ? `<div class="asm-input-zone asm-zone-mat asm-zone-build">
        <div class="asm-zone-title">Carcass</div>
        <div class="asm-sbs-item-inputs">${build}${fillCells(build)}</div>
      </div>` : ''}
    </div>`;
  }

  /* New 3D layout: the input column folds to a rail. Remembered on this browser. */
  function inColMini() { try { return localStorage.getItem('asmInColMini') === '1'; } catch (e) { return false; } }
  window.ASMModule_inCol = function (btn) {
    const split = btn && btn.closest('.asm-sbs-split');
    if (!split) return;
    const mini = split.classList.toggle('inmini');
    try { localStorage.setItem('asmInColMini', mini ? '1' : '0'); } catch (e) {}
    setTimeout(function () { try { window.ASM3D && ASM3D.resize(); } catch (e) {} }, 30);
  };

  function renderSBSItem(inst) {
    const SC = sizeCols();
    const catObj = catalogue.find(x => x.id === inst.itemId) || {};
    const schema = activeItemSchemas[inst.itemId];
    if (!schema) return '';
    if (schema.manualEntry) return renderManualItem(inst, schema);

    // Build output table (with sub-item headings)
    const subDims = {};
    (inst.subItems || []).forEach(si => { subDims[si.name] = si; });
    let lastSub = undefined;
    const outputsHtml = inst.outputs.length === 0
      ? `<tr><td colspan="7" class="asm-out-empty">${emptyOutMsg(inst)}</td></tr>`
      : ASMGroups.order(inst.outputs).map(idx => {
          const o = inst.outputs[idx], gk = ASMGroups.group(o);
          let headerRow = '';
          if (gk !== lastSub && gk) {
            const d = o.subItem ? subDims[o.subItem] : null;
            const dimLine = d ? `${d.w!=null?UNITS.fromMM(d.w):'-'} × ${d.h!=null?UNITS.fromMM(d.h):'-'}${d.d!=null? ' × '+UNITS.fromMM(d.d) : ''}${d.qty? ' · Qty '+d.qty : ''}` : '';
            headerRow = `<tr><td colspan="7" style="background:#2A2D31;padding:8px 10px;border-top:2px solid #ECB22E">
              <span style="color:#ECB22E;font-weight:700;font-size:13px">${gk}</span>
              ${dimLine ? `<span style="color:#9A9DA2;font-size:11px;margin-left:10px">${dimLine}</span>` : ''}
            </td></tr>`;
          }
          lastSub = gk;
          return headerRow + `
          <tr class="${o.conditional ? 'asm-out-conditional' : ''}">
            <td class="asm-out-name" data-label="Component"><input class="asm-cell" value="${o.component}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'component',this.value)"></td>
            <td class="asm-out-num" data-label="${SC[0].l}">${bandCell(inst, o, SC[0].f, idx) || `<input class="asm-cell asm-cell-num${manCls(o,SC[0].f)}" type="number" value="${UNITS.fromMMNum(o[SC[0].f])}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'${SC[0].f}',this.value,this)">`}</td>
            <td class="asm-out-num" data-label="${SC[1].l}">${bandCell(inst, o, SC[1].f, idx) || `<input class="asm-cell asm-cell-num${manCls(o,SC[1].f)}" type="number" value="${UNITS.fromMMNum(o[SC[1].f])}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'${SC[1].f}',this.value,this)">`}</td>
            <td class="asm-out-num" data-label="Qty" data-short="QTY"><input class="asm-cell asm-cell-num${manCls(o,'qty')}" type="number" value="${o.qty}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'qty',this.value,this)"></td>
            <td data-label="Color" data-short="COL"><input class="asm-cell${lamCls(o)}${manCls(o,'color')}" data-lam="1" data-lam-change="1" autocomplete="off" value="${lamVal(o)}" placeholder="${lamPh(o)}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'color',this.value,this)"></td>
            <td class="asm-out-remark" data-label="Remark"><input class="asm-cell asm-cell-remark${manCls(o,'remark')}" value="${o.remark || ''}" placeholder="remark" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'remark',this.value,this)"></td>
            <td style="text-align:center"><button class="asm-row-del" title="Delete row" onclick="ASMModule.deleteOutputRow('${inst.instanceId}',${idx})">&#10005;</button></td>
          </tr>`;
        }).join('');

    // Build reference images HTML
    const imagesHtml = schema.referenceImages && schema.referenceImages.length > 0
      ? `<div class="asm-ref-images">
           ${schema.referenceImages.map((img, ii) => `
             <div class="asm-ref-image-item" onclick="ASMModule.openImageModal('${inst.instanceId}',${ii})">
               <img src="${img.base64}" alt="${img.label}" title="Click to enlarge">
               <div class="asm-ref-label">${img.label}</div>
             </div>
           `).join('')}
         </div>`
      : '';

    return `
      <div class="asm-sbs-item" id="${inst.instanceId}">
        <div class="asm-sbs-item-head">
          <div class="asm-item-switch" style="position:relative;flex:1;min-width:0"><div style="font-size:10px;font-weight:800;letter-spacing:.06em;color:#ECB22E;text-transform:uppercase">${(catObj.category||'').toUpperCase()}</div><button onclick="ASMModule.toggleItemSwitch('${inst.instanceId}')" style="background:none;border:none;color:#fff;cursor:pointer;display:flex;align-items:center;gap:8px;padding:0;font-size:15px;font-weight:800;max-width:100%" title="Switch item in this category"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${inst.itemName}</span><span style="color:#ECB22E;font-size:22px;line-height:1;flex:0 0 auto">\u25be</span></button><div id="switch_${inst.instanceId}" class="asm-item-switch-list" style="display:none;position:absolute;top:100%;left:0;z-index:200;background:#1E2124;border:1px solid #3A3D42;border-radius:8px;margin-top:4px;max-height:340px;overflow:auto;min-width:280px;box-shadow:0 8px 24px rgba(0,0,0,.5)"></div></div>
          ${schema && schema.userItem ? `<button type="button" class="acal-item-btn acal-item-edit" onclick="window.ASMCalibrate && ASMCalibrate.editItem('${inst.itemId}')" title="Change the design of your item">Edit item</button>` : ''}
          ${schema && /^wdg:/i.test(String(schema.ruleCode || '')) ? `<button type="button" class="acal-item-btn" onclick="window.ASMMMS2 && ASMMMS2.open('${inst.itemId}','${inst.instanceId}')" title="Adjust this item's sizes to your workshop standards"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>Adjust Sizes</button>` : ''}
          <span class="asm-lam-slot" data-lambadge="${inst.instanceId}">${lamBadge(inst)}</span>
          <span class="asm-preset-slot" data-inst="${inst.instanceId}"></span>
          <button class="asm-sbs-item-remove" onclick="ASMModule.removeFromSBS('${inst.instanceId}')" title="Remove">&#10005;</button>
        </div>

        <div class="asm-sbs-split${has3D(schema) ? ' on' : ''}${has3D(schema) && inColMini() ? ' inmini' : ''}">
        <div class="asm-sbs-item-diagram-section" id="diagram_${inst.instanceId}">
          ${buildDiagramBody(inst, schema, imagesHtml)}
        </div>

        ${buildInputZones(inst, schema)}

        </div><div id="outhome_${inst.instanceId}"></div><div id="out_${inst.instanceId}" class="asm-out-block"${has3D(schema) ? ' style="display:none"' : ''}>${outHead(inst, inst.outputs)}<div class="asm-sbs-item-outputs">
          <table class="asm-out-table asm-out-cards">
            <thead>
              <tr>
                <th>Component</th><th>${SC[0].l}</th><th>${SC[1].l}</th><th>Qty</th><th>Color</th><th>Remark</th><th></th>
              </tr>
            </thead>
            <tbody>${outputsHtml}</tbody>
          </table>
          <div class="asm-sbs-item-summary">${outSummary(inst)}</div>
        </div></div>

        <div class="asm-sbs-item-actions">
          <button class="asm-btn asm-btn-ghost asm-undo-btn" id="undo_${inst.instanceId}" onclick="ASMModule.undoLast('${inst.instanceId}')" ${(inst._hist || []).length ? '' : 'disabled'} title="${(inst._hist || []).length ? 'Undo ' + inst._hist[inst._hist.length - 1].label : 'Nothing to undo'}">\u21b6 UNDO</button>
          <button class="asm-btn asm-btn-ghost" onclick="ASMModule.addSBSRows('${inst.instanceId}')">+ Add Rows</button>
          <button class="asm-btn asm-btn-ghost" onclick="ASMModule.adjustEBand('${inst.instanceId}')">Adjust EBand</button>
          <button class="asm-btn" style="background:#E01E5A;color:#fff" onclick="ASMModule.reportProblem('${inst.instanceId}')">Report Problem</button>
          <button class="asm-btn asm-btn-ghost" onclick="ASMModule.removeFromSBS('${inst.instanceId}')">Cancel</button>
          <button class="asm-btn asm-btn-primary" onclick="ASMModule.saveToReady('${inst.instanceId}')">Save → Ready</button>
        </div>
      </div>`;
  }

  // Update a single input and recalc live (debounced)
  let recalcTimers = {};
  // One counter per SBS item, bumped on every /calculate request. Typing
  // "400" with a pause after the 4 fires two requests; without this the
  // slower d=4 reply could land last and overwrite the correct d=400 one,
  // leaving stale sizes on screen until the next edit.
  let recalcSeq = {};
  function setRoomName(instanceId, value) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;
    inst.roomName = value;
    // no re-render (avoid input focus loss); value persists on inst
  }
  function updateInput(instanceId, key, value, type) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;

    if (type === 'number') {
      value = parseFloat(value) || 0;
      // Display units -> mm (canonical). Use schema unit when available so the
      // setter matches the render logic exactly; else denylist by key.
      const schema = activeItemSchemas[inst.itemId];
      const inpDef = schema && schema.inputs ? schema.inputs.find(i => i.key === key) : null;
      if (UNITS.isDimension(inpDef || key)) value = UNITS.toMM(value);
    }
    if (type === 'boolean') value = !!value;

    inst.inputs[key] = value;
    push3D(instanceId);          // live 3D follows the typing, no debounce

    if (type === 'select') {
      renderSBS();
      clearTimeout(recalcTimers[instanceId]);
      recalcTimers[instanceId] = setTimeout(() => recalc(instanceId), 150);
      return;
    }

    // Manual-entry items have no formula outputs — recalc would wipe the manual table.
    const mSchema = activeItemSchemas[inst.itemId];
    if (mSchema && mSchema.manualEntry) {
      clearTimeout(recalcTimers[instanceId]);
      recalcTimers[instanceId] = setTimeout(() => refreshManualRows(instanceId), 300);
      return;
    }

    // Debounce recalc per instance (live on keystroke, but not flooding)
    clearTimeout(recalcTimers[instanceId]);
    recalcTimers[instanceId] = setTimeout(() => recalc(instanceId), 150);
  }

  /* Put the server's suggested material/remark into a manual row — but only into a
     cell that is empty or still holds the previous suggestion. A value the user
     typed (this session, or saved earlier and reopened from Ready) is never
     replaced. Before this, reopening a saved item or any re-render wiped typed
     materials, because reopened rows had lost their "edited" flags. */
  function applySuggest(row, data) {
    const ef = row._editedFields || {};
    ['material', 'remark'].forEach(f => {
      const cur = row[f] == null ? '' : String(row[f]);
      const auto = row['_auto_' + f];
      if (ef[f]) return;
      if (cur === '' || (auto != null && cur === String(auto))) {
        row[f] = data[f] == null ? '' : data[f];
        row['_auto_' + f] = row[f];
      }
    });
  }

  // Re-evaluate material/remark for filled manual rows when inputs (GSEC/SINGLE etc.) change.
  async function refreshManualRows(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst || !inst.manualRows) return;
    for (let idx = 0; idx < inst.manualRows.length; idx++) {
      const row = inst.manualRows[idx];
      try {
        const res = await fetch(`${API_BASE}/manual-row`, {
          method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, authH()),
          body: JSON.stringify({ itemId: inst.itemId, inputs: inst.inputs, row, catalogue: inst.catalogueKey || currentCatalogue, unit: UNITS.get() })
        });
        const data = await res.json();
        if (data.success) applySuggest(row, data);
      } catch (e) { /* ignore per-row failure */ }
    }
    paintManualRows(inst);
  }

  // Update only the material/remark cells in place — never re-render the whole item
  // (re-rendering would lose focus and, historically, wipe the manual table).
  function paintManualRows(inst) {
    const tbody = document.getElementById('manual_tbody_' + inst.instanceId);
    if (!tbody) return;
    Array.prototype.forEach.call(tbody.rows, function(tr, idx) {
      const row = inst.manualRows[idx];
      if (!row) return;
      const cells = tr.querySelectorAll('input');
      if (cells[3]) cells[3].value = row.material || '';
      if (cells[4]) cells[4].value = row.remark || '';
    });
  }

  async function recalc(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;

    // Manual items have no formula outputs — calling /calculate would blank the table.
    const rSchema2 = activeItemSchemas[inst.itemId];
    if (rSchema2 && rSchema2.manualEntry) return;

    const myReq = (recalcSeq[instanceId] = (recalcSeq[instanceId] || 0) + 1);

    // Show "Calculating…" instead of "Fill inputs" while the first answer is on its way.
    inst._calc = 'busy';
    if (!inst.outputs || !inst.outputs.length) updateSBSItemOutputs(inst);

    try {
      // The API can be slow or drop a request (Render waking up, a 502 during a
      // deploy). It used to fail silently, leaving the table empty until the user
      // typed something. Now: retry twice, then show a Try again button.
      let data = null, lastErr = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(`${API_BASE}/calculate`, {
            method: 'POST',
            headers: Object.assign({ 'Content-Type': 'application/json' }, authH()),
            body: JSON.stringify({ itemId: inst.itemId, inputs: inst.inputs, catalogue: inst.catalogueKey || currentCatalogue, unit: UNITS.get() })
          });
          if (!res.ok && res.status >= 500) throw new Error('HTTP ' + res.status);
          data = await res.json();
          break;
        } catch (e) {
          lastErr = e;
          if (myReq !== recalcSeq[instanceId]) return;      // a newer request took over
          if (attempt < 2) await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
        }
      }
      if (!data) throw lastErr || new Error('no reply');

      // A newer request went out while this one was in flight — drop this reply.
      if (myReq !== recalcSeq[instanceId]) return;
      inst._calc = null;

      if (data.success) {
        // new 3D items: the rules sheet's values for the 3D (shelf depth, back, top / bottom over the sides)
        inst._std3d = data.std3d || null; consRelabel(inst);
        if (window.ASM3D && ASM3D.setStd && _view.active() === instanceId) { try { ASM3D.setStd(inst._std3d); } catch (e) { } }
        // A recalc replaces every formula row, so anything the user did to the
        // old rows has to be carried across by hand: rows they deleted stay
        // deleted, and cells they typed into keep their typed value.
        const manualRows = (inst.outputs || []).filter(o => o._manual);
        const prev = {};
        (inst.outputs || []).forEach(o => { if (!o._manual) prev[outKey(o)] = o; });
        const gone = inst.deletedRows || {};
        const pend = inst._pendingRows || {};          // from a loaded setting
        inst._pendingRows = null;
        const fresh = data.outputs.filter(o => !gone[outKey(o)]).map(o => {
          const was = prev[outKey(o)] || pend[outKey(o)];
          if (was && was._editedFields) {
            Object.keys(was._editedFields).forEach(f => {
              if (was._editedFields[f]) o[f] = was[f];
            });
            o._editedFields = Object.assign({}, was._editedFields);
            o._edited = true;
          }
          // Edge banding is set by hand on a row; a recalc must not wipe it.
          if (was && was.band) o.band = Object.assign({}, was.band);
          return o;
        });
        inst.outputs = fresh.concat(manualRows);
        inst.subItems = data.subItems || [];
        try { if (window.ASM3D && ASM3D.rowsChanged) ASM3D.rowsChanged(); } catch (e) {}   // the 3D selection box shows the new sizes
        updateSBSItemOutputs(inst);
      } else {
        inst._calc = 'error';
        if (!inst.outputs || !inst.outputs.length) updateSBSItemOutputs(inst);
        showToast(data.details || data.error || 'Calculation failed', 'error');
      }
    } catch (err) {
      console.error('recalc error:', err);
      if (myReq !== recalcSeq[instanceId]) return;
      inst._calc = 'error';
      if (!inst.outputs || !inst.outputs.length) updateSBSItemOutputs(inst);
      showToast('Could not calculate. Check your connection and press Try again.', 'error');
    }
  }

  function emptyOutMsg(inst) {
    if (inst._calc === 'busy') return 'Calculating…';
    if (inst._calc === 'error') return `Couldn't calculate. <button type="button" class="asm-btn asm-btn-ghost" style="margin-left:8px" onclick="ASMModule.retryCalc('${inst.instanceId}')">Try again</button>`;
    return 'Fill inputs to calculate…';
  }
  function retryCalc(instanceId) { recalc(instanceId); }

  // Update only the output table (don't re-render whole item — keeps focus in inputs)
  function updateSBSItemOutputs(inst) {
    const SC = sizeCols();
    // Manual-entry items own their table (manualRows). This function would
    // overwrite it with the formula-output rendering — never run it for them.
    const uSchema = activeItemSchemas[inst.itemId];
    if (uSchema && uSchema.manualEntry) return;

    const itemEl = document.getElementById(inst.instanceId);
    if (!itemEl) return;
    // the block may be parked in the Output sizes pane — it is still inside
    // the item either way, so one query finds it
    const tbody = itemEl.querySelector('.asm-out-table tbody');
    const summary = itemEl.querySelector('.asm-sbs-item-summary');

    if (tbody) {
      const subDims2 = {};
      (inst.subItems || []).forEach(si => { subDims2[si.name] = si; });
      let lastSub2 = undefined;
      tbody.innerHTML = inst.outputs.length === 0
        ? `<tr><td colspan="7" class="asm-out-empty">${emptyOutMsg(inst)}</td></tr>`
        : ASMGroups.order(inst.outputs).map(idx => {
            const o = inst.outputs[idx], gk = ASMGroups.group(o);
            let hr = '';
            if (gk !== lastSub2 && gk) {
              const d = o.subItem ? subDims2[o.subItem] : null;
              const dl = d ? `${d.w!=null?UNITS.fromMM(d.w):'-'} × ${d.h!=null?UNITS.fromMM(d.h):'-'}${d.d!=null? ' × '+UNITS.fromMM(d.d) : ''}${d.qty? ' · Qty '+d.qty : ''}` : '';
              hr = `<tr><td colspan="7" style="background:#2A2D31;padding:8px 10px;border-top:2px solid #ECB22E"><span style="color:#ECB22E;font-weight:700;font-size:13px">${gk}</span>${dl?`<span style="color:#9A9DA2;font-size:11px;margin-left:10px">${dl}</span>`:''}</td></tr>`;
            }
            lastSub2 = gk;
            return hr + `
            <tr class="${o.conditional ? 'asm-out-conditional' : ''}">
              <td class="asm-out-name"><input class="asm-cell" value="${o.component}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'component',this.value)"></td>
              <td class="asm-out-num"><input class="asm-cell asm-cell-num${manCls(o,SC[0].f)}" type="number" value="${UNITS.fromMMNum(o[SC[0].f])}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'${SC[0].f}',this.value,this)"></td>
              <td class="asm-out-num"><input class="asm-cell asm-cell-num${manCls(o,SC[1].f)}" type="number" value="${UNITS.fromMMNum(o[SC[1].f])}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'${SC[1].f}',this.value,this)"></td>
              <td class="asm-out-num"><input class="asm-cell asm-cell-num${manCls(o,'qty')}" type="number" value="${o.qty}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'qty',this.value,this)"></td>
              <td><input class="asm-cell${lamCls(o)}${manCls(o,'color')}" data-lam="1" data-lam-change="1" autocomplete="off" value="${lamVal(o)}" placeholder="${lamPh(o)}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'color',this.value,this)"></td>
              <td class="asm-out-remark"><input class="asm-cell asm-cell-remark${manCls(o,'remark')}" value="${o.remark || ''}" onchange="ASMModule.editOutput('${inst.instanceId}',${idx},'remark',this.value,this)"></td>
              <td style="text-align:center"><button class="asm-row-del" title="Delete row" onclick="ASMModule.deleteOutputRow('${inst.instanceId}',${idx})">&#10005;</button></td>
            </tr>`;
          }).join('');
    }

    if (summary) summary.innerHTML = outSummary(inst);

    // Update diagram with reference images
    const diagramEl = document.getElementById('diagram_' + inst.instanceId);
    if (diagramEl) {
      const schema = activeItemSchemas[inst.itemId];
      const imagesHtml = schema && schema.referenceImages && schema.referenceImages.length > 0
        ? `<div class="asm-ref-images">
             ${schema.referenceImages.map((img, ii) => `
               <div class="asm-ref-image-item" onclick="ASMModule.openImageModal('${inst.instanceId}',${ii})">
                 <img src="${img.base64}" alt="${img.label}" title="Click to enlarge">
                 <div class="asm-ref-label">${img.label}</div>
               </div>
             `).join('')}
           </div>`
        : '';
      /* A live 3D canvas lives in this same section, and so does the output
         table when its tab is picked — it is MOVED into a pane in here.
         Rewriting the whole section would destroy either one on every
         keystroke: the WebGL context in the 3D case, the output block in the
         other, which is why the table went blank and the tabs snapped back to
         Image as soon as a value was typed. In both cases only the hidden
         image pane is refreshed. */
      const vm = _view.mode(inst.instanceId);
      if (_view.active() === inst.instanceId || vm === 'out') {
        const ip = document.getElementById('paneimg_' + inst.instanceId);
        if (ip) ip.innerHTML = imagesHtml + buildVideoBtn(schema);
      } else {
        diagramEl.innerHTML = buildDiagramBody(inst, schema, imagesHtml);
        setViewTabs(inst.instanceId, vm || 'img');
        // an item with a 3D opens on its 3D view the first time it is shown (Image is the last tab)
        if (!vm && has3D(schema)) { const id3 = inst.instanceId; setTimeout(function () { if (!_view.mode(id3) || _view.mode(id3) === 'img') { try { show3DView(id3); } catch (e) {} } }, 0); }
      }
    }
  }

  // Edit a single output cell (manual override)
  async function recalcDependents(inst, idx, field, value) {
    const fmap = { w: 'w', h: 'h', qty: 'q' };
    // rows from the rules sheet (new 3D items) have no catalogue cell: the typed value just stays
    if (inst.outputs[idx].rule || !inst.outputs[idx].cellRefs || !inst.outputs[idx].cellRefs[fmap[field]]) return;
    const editedCell = inst.outputs[idx].cellRefs[fmap[field]];
    // Build current cellValues map from all outputs
    const cellValues = {};
    inst.outputs.forEach(o => {
      if (!o.cellRefs) return;
      if (o.cellRefs.w) cellValues[o.cellRefs.w] = o.w;
      if (o.cellRefs.h) cellValues[o.cellRefs.h] = o.h;
      if (o.cellRefs.q) cellValues[o.cellRefs.q] = o.qty;
    });
    cellValues[editedCell] = value;
    try {
      const res = await fetch(`${API_BASE}/recalc`, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, authH()),
        body: JSON.stringify({
          itemId: inst.itemId, inputs: inst.inputs, cellValues,
          editedCell, catalogue: inst.catalogueKey || currentCatalogue
        })
      });
      const data = await res.json();
      if (data.success && data.updates) {
        const changed = [];
        // Build cellRef → {outputIndex, field} map so updates land on the RIGHT
        // row regardless of array order (idx from server can be stale after reopen,
        // causing values to leak into unrelated rows). Match by cell reference.
        const cellToTarget = {};
        inst.outputs.forEach((o, oi) => {
          if (!o.cellRefs) return;
          if (o.cellRefs.w) cellToTarget[o.cellRefs.w] = { oi, field: 'w' };
          if (o.cellRefs.h) cellToTarget[o.cellRefs.h] = { oi, field: 'h' };
          if (o.cellRefs.q) cellToTarget[o.cellRefs.q] = { oi, field: 'qty' };
        });
        data.updates.forEach(u => {
          if (u.value === '' || u.value == null) return;
          // Prefer matching by the update's cell reference; fall back to idx only
          // if the server didn't send one.
          let oi, field;
          if (u.cell && cellToTarget[u.cell]) {
            ({ oi, field } = cellToTarget[u.cell]);
          } else if (u.idx != null && inst.outputs[u.idx]) {
            oi = u.idx; field = { w: 'w', h: 'h', qty: 'qty' }[u.field] || u.field;
          } else {
            return; // can't safely locate target → skip (prevents cross-row leak)
          }
          const tgt = inst.outputs[oi];
          if (!tgt) return;
          const cf = { w: 'w', h: 'h', qty: 'q' }[field] || field;
          if (tgt.cellRefs && tgt.cellRefs[cf] === editedCell) return;     // just-edited cell
          if (tgt._editedFields && tgt._editedFields[field]) return;        // manual override
          tgt[field] = u.value;
          changed.push({ idx: oi, field, value: u.value });
        });
        patchOutputCells(inst, changed);
      }
    } catch (e) { console.error('recalc failed', e); }
  }

  // Update only specific output cells' displayed values, leaving the DOM
  // (and focus) intact. field is one of w/h/qty/component/color/remark.
  function patchOutputCells(inst, changed) {
    if (!changed || !changed.length) return;
    const itemEl = document.getElementById(inst.instanceId);
    if (!itemEl) return;
    const tbody = itemEl.querySelector('.asm-out-table tbody');
    if (!tbody) return;
    // Map display row index → data output index. The tbody may contain
    // sub-item header rows (colspan) interleaved with data rows, so walk
    // data rows in order and match against outputs sequentially.
    const dataRows = Array.prototype.filter.call(tbody.rows, tr => !tr.querySelector('td[colspan]'));
    changed.forEach(ch => {
      const tr = dataRows[ch.idx];
      if (!tr) return;
      const inputs = tr.querySelectorAll('input');
      // column order: [component, w, h, qty, color, remark]
      const _sc = sizeCols(); const colMap = { component: 0, qty: 3, color: 4, remark: 5 }; colMap[_sc[0].f] = 1; colMap[_sc[1].f] = 2;
      const ci = colMap[ch.field];
      if (ci == null || !inputs[ci]) return;
      const active = document.activeElement;
      if (inputs[ci] === active) return; // never stomp the focused field
      let disp = ch.value;
      if (ch.field === 'w' || ch.field === 'h') disp = UNITS.fromMMNum(ch.value);
      inputs[ci].value = disp;
    });
    const summary = itemEl.querySelector('.asm-sbs-item-summary');
    if (summary) summary.innerHTML = outSummary(inst);
  }

  // A size/text typed over a formula result gets the blue "manual entry" look.
  // Rows the user added with + Add Rows are all manual, so they are not marked.
  /* Missing laminate (21 Dec): a panel row whose colour is blank or the catalogue's "MATERIAL"
     placeholder shows a red "⚠ Select laminate" cell, and the item head counts them. */
  function lamMiss(o) { return !!(window.ASMLam && ASMLam.missing(o)); }
  function lamCls(o) { return lamMiss(o) ? ' asm-nolam' : ''; }
  function lamVal(o) { return lamMiss(o) ? '' : String(o.color || '').replace(/"/g, '&quot;'); }
  function lamPh(o) { return lamMiss(o) ? '\u26a0 Select laminate' : ''; }
  function lamBadge(inst) {
    const n = window.ASMLam ? ASMLam.count(inst.outputs) : 0;
    return n ? '<span class="asm-lam-badge" title="These parts have no laminate code — they would go to the optimizer as UNASSIGNED">\u26a0 ' + n + ' part' + (n > 1 ? 's' : '') + ' need laminate</span>' : '';
  }
  function manCls(o, f) {
    return (o && !o._manual && o._editedFields && o._editedFields[f]) ? ' asm-man" title="Manual entry' : '';
  }

  function editOutput(instanceId, idx, field, value, el) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst || !inst.outputs[idx]) return;

    if (field === 'w' || field === 'h' || field === 'qty') {
      value = parseFloat(value) || 0;
      if (field === 'qty') value = Math.round(value);
      else value = UNITS.toMM(value); // w/h: display units -> mm
    }

    if (inst.outputs[idx][field] === value) return;   // nothing changed
    pushUndo(inst, 'edit ' + (inst.outputs[idx].component || 'row ' + (idx + 1)));
    inst.outputs[idx][field] = value;
    inst.outputs[idx]._edited = true;
    if (!inst.outputs[idx]._editedFields) inst.outputs[idx]._editedFields = {};
    inst.outputs[idx]._editedFields[field] = true;
    if (el && !inst.outputs[idx]._manual) { el.classList.add('asm-man'); el.title = 'Manual entry'; }
    if (field === 'color' || field === 'w' || field === 'h' || field === 'qty') {
      const o9 = inst.outputs[idx], cEl = el && field === 'color' ? el : null;
      if (cEl) { cEl.classList.toggle('asm-nolam', lamMiss(o9)); cEl.placeholder = lamPh(o9); }
      if (o9.material && field === 'color') o9.material = value;      // export reads material first
      const bEl = document.querySelector('[data-lambadge="' + instanceId + '"]');
      if (bEl) bEl.innerHTML = lamBadge(inst);
    }

    // A manual edit changes ONLY this cell. It used to push the new value
    // through recalcDependents into every row whose formula reads this cell
    // (e.g. editing Fix shelf depth changed every other shelf). Removed on
    // request — other rows follow their formulas from the inputs only.
    refreshUndoBtn(inst);

    // Update summary
    const itemEl = document.getElementById(instanceId);
    if (itemEl) {
      const summary = itemEl.querySelector('.asm-sbs-item-summary');
      if (summary) summary.innerHTML = outSummary(inst);
    }
  }

  // Add 5 blank panel rows to an SBS item
  function addSBSRows(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;
    if (!inst.outputs) inst.outputs = [];
    pushUndo(inst, 'add rows');
    for (let i = 0; i < 5; i++) {
      inst.outputs.push({ component: '', w: 0, h: 0, qty: '', material: '', remark: '', _edited: true, _manual: true });
    }
    renderSBS();
  }

  // Edge Band modal lives in asm-eband.js. It writes o.band straight onto
  // this instance's output rows, so it needs the instance, not a copy.
  function adjustEBand(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;
    if (!window.ASMEBand) { showToast('Edge band module not loaded', 'error'); return; }
    ASMEBand.open(inst, showToast, function onBandSaved() {
      // Manual items rebuild outputs from manualRows on Save → Ready: keep the band there too.
      if (inst.manualRows) inst.outputs.forEach((o, i) => { if (inst.manualRows[i]) inst.manualRows[i].band = o.band; });
      // Item reopened from Ready Items: the project saves readyItems, so copy the band
      // there now; otherwise it is lost unless the user also clicks Save → Ready.
      const ri = inst._readyId && readyItems.find(r => r.readyId === inst._readyId);
      if (ri && Array.isArray(ri.outputs)) {
        const byKey = {};
        inst.outputs.forEach(o => { byKey[outKey(o)] = o; });
        const sameLen = ri.outputs.length === inst.outputs.length;
        ri.outputs.forEach((ro, i) => {
          const src = byKey[outKey(ro)] || (sameLen ? inst.outputs[i] : null);
          if (src) ro.band = src.band ? Object.assign({}, src.band) : undefined;
        });
        renderReadyItems();
      }
      markDirty();   // auto-saves the project if it has been saved once
    });
  }

  function removeFromSBS(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;

    if (inst._readyId) {
      // This was opened from RIS for editing — show options
      showCloseEditModal(instanceId, inst._readyId);
    } else {
      // New item, just remove
      sbsItems = sbsItems.filter(i => i.instanceId !== instanceId);
      renderSBS();
    }
  }

  function showCloseEditModal(instanceId, readyId) {
    let modal = document.getElementById('asm-close-edit-modal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'asm-close-edit-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:10003;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center';

    const box = document.createElement('div');
    box.style.cssText = 'background:#1A1D21;border:1px solid #3A3D42;border-radius:12px;width:380px;overflow:hidden';

    const hdr = document.createElement('div');
    hdr.style.cssText = 'padding:16px 20px;background:#222529;border-bottom:1px solid #3A3D42';
    hdr.innerHTML = '<h3 style="margin:0;color:#ECB22E;font-size:15px">Close Editing</h3>';
    box.appendChild(hdr);

    const body = document.createElement('div');
    body.style.cssText = 'padding:20px;color:#ABABAD;font-size:13px';
    body.textContent = 'What do you want to do with this item?';
    box.appendChild(body);

    const foot = document.createElement('div');
    foot.style.cssText = 'padding:12px 20px;background:#222529;border-top:1px solid #3A3D42;display:flex;justify-content:flex-end;gap:8px';

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'asm-btn asm-btn-ghost';
    deleteBtn.style.cssText = 'color:#E01E5A;border-color:#E01E5A';
    deleteBtn.textContent = 'Delete from RIS';
    deleteBtn.onclick = function() {
      sbsItems = sbsItems.filter(i => i.instanceId !== instanceId);
      readyItems = readyItems.filter(i => i.readyId !== readyId);
      renderSBS(); renderReadyItems(); modal.remove();
      markDirty();
    };

    const keepBtn = document.createElement('button');
    keepBtn.className = 'asm-btn asm-btn-ghost';
    keepBtn.textContent = 'Keep in RIS';
    keepBtn.onclick = function() {
      const ri = readyItems.find(i => i.readyId === readyId);
      if (ri) { ri._editing = false; ri._editInstanceId = null; }
      sbsItems = sbsItems.filter(i => i.instanceId !== instanceId);
      renderSBS(); renderReadyItems(); modal.remove();
    };

    const saveBtn = document.createElement('button');
    saveBtn.className = 'asm-btn asm-btn-primary';
    saveBtn.textContent = 'Save & Close';
    saveBtn.onclick = function() {
      const inst = sbsItems.find(i => i.instanceId === instanceId);
      const ri = readyItems.find(i => i.readyId === readyId);
      if (inst && ri) {
        ri.inputs = { ...inst.inputs };
        ri.outputs = inst.outputs.map(o => ({ ...o }));
        ri.deletedRows = Object.assign({}, inst.deletedRows || {});
        ri._editing = false; ri._editInstanceId = null;
      }
      sbsItems = sbsItems.filter(i => i.instanceId !== instanceId);
      renderSBS(); renderReadyItems(); modal.remove();
      markDirty();
      showToast('Item updated', 'success');
    };

    foot.appendChild(deleteBtn);
    foot.appendChild(keepBtn);
    foot.appendChild(saveBtn);
    box.appendChild(foot);
    modal.appendChild(box);
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
    document.body.appendChild(modal);
  }

  // ========================================================================
  // READY ITEMS (Right Panel)
  // ========================================================================

  function saveToReady(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!inst) return;

    /* A picture of the 3D view as the user framed it — same camera, same open
       doors — so the PDF can carry it beside that item's sizes. Only possible
       while the view is actually open, so it is taken here, at save time. An
       earlier snapshot is kept when the view is not open this time. */
    let snap3d = inst.snap3d || '';
    if (_view.active() === instanceId && window.ASM3D && ASM3D.snapshot) {
      try { snap3d = ASM3D.snapshot(1100) || snap3d; } catch (e) {}
    }

    const schema = activeItemSchemas[inst.itemId];
    // Manual items: convert filled manualRows -> outputs format so RIS/PDF/export work
    if (schema && schema.manualEntry) {
      const rows = (inst.manualRows || []).filter(r =>
        Number(r.w) > 0 && Number(r.h) > 0 && Number(r.qty) > 0);
      if (rows.length === 0) {
        showToast('Nothing to save — fill at least one row (W, H, Qty)', 'error');
        return;
      }
      inst.outputs = rows.map(r => ({
        component: r.material || inst.itemName,
        w: Number(r.w), h: Number(r.h), qty: Number(r.qty),
        color: r.material || '', remark: r.remark || '',
        band: r.band ? Object.assign({}, r.band) : undefined,
        _editedFields: r._editedFields ? Object.assign({}, r._editedFields) : undefined,
        _auto_material: r._auto_material, _auto_remark: r._auto_remark
      }));
    }

    if (!inst.outputs || inst.outputs.length === 0) {
      showToast('Nothing to save — fill inputs first', 'error');
      return;
    }

    // Check if this was an edited item (has _readyId linking back to RIS)
    if (inst._readyId) {
      // Update existing ready item
      const existing = readyItems.find(i => i.readyId === inst._readyId);
      if (existing) {
        existing.inputs = { ...inst.inputs };
        existing.hiddenKeys = hiddenKeysOf(schema);
        existing.outputs = inst.outputs.map(o => ({ ...o }));
        existing.deletedRows = Object.assign({}, inst.deletedRows || {});
        existing.roomName = inst.roomName || '';
        if (snap3d) existing.snap3d = snap3d;
        existing._editing = false;
        existing._editInstanceId = null;
      }
    } else {
      // New item — add to ready
      readyItems.push({
        readyId: 'ready_' + Date.now(),
        itemId: inst.itemId,
        itemName: inst.itemName,
        roomName: inst.roomName || '',
        catalogueKey: inst.catalogueKey || currentCatalogue,
        inputs: { ...inst.inputs },
        hiddenKeys: hiddenKeysOf(schema),
        outputs: inst.outputs.map(o => ({ ...o })),
        deletedRows: Object.assign({}, inst.deletedRows || {}),
        snap3d: snap3d
      });
    }

    // Remove from SBS
    sbsItems = sbsItems.filter(i => i.instanceId !== instanceId);

    renderSBS();
    renderReadyItems();
    markDirty();   // auto-saves the project if it has been saved once
    showToast(`${inst.itemName} saved to Ready Items`, 'success');
  }

  async function reopenReady(readyId) {
    const it = readyItems.find(i => i.readyId === readyId);
    if (!it) return;
    if (it._editing) {
      // Already open in the builder → just scroll to it.
      const open = sbsItems.find(s => s.instanceId === it._editInstanceId || s._readyId === readyId);
      if (open) {
        const el = document.getElementById(open.instanceId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      // Stale flag (saved into the project earlier, or the builder copy is
      // gone) — clear it and open the item normally.
      it._editing = false; it._editInstanceId = null;
    }
    if (sbsBusy()) return;

    const wantCat = it.catalogueKey || currentCatalogue;
    if (!activeItemSchemas[it.itemId] || (activeItemSchemas[it.itemId]._cat && activeItemSchemas[it.itemId]._cat !== wantCat)) {
      try {
        const res = await fetch(`${API_BASE}/item/${it.itemId}?catalogue=${encodeURIComponent(wantCat)}`, { headers: authH() });
        const data = await res.json();
        if (data.success) { data._cat = wantCat; activeItemSchemas[it.itemId] = data; } if (data && data.gen && window.ASMGen) window.ASMGen.set(data.id, data.gen);
      } catch (e) { console.error(e); }
    }
    const instanceId = 'sbs_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    
    // Mark as editing (keep in RIS but show status)
    it._editing = true;
    it._editInstanceId = instanceId;

    const newInst = { instanceId, itemId: it.itemId, itemName: it.itemName, roomName: it.roomName || '', catalogueKey: it.catalogueKey || currentCatalogue, inputs: { ...it.inputs }, outputs: it.outputs.map(o => ({ ...o })), deletedRows: Object.assign({}, it.deletedRows || {}), snap3d: it.snap3d || '', _readyId: readyId };
    const rSchema = activeItemSchemas[it.itemId];
    if (rSchema && rSchema.manualEntry) {
      newInst.manualRows = it.outputs.map(o => ({ w: o.w, h: o.h, qty: o.qty, material: o.color || '', remark: o.remark || '', band: o.band ? Object.assign({}, o.band) : undefined,
        _editedFields: o._editedFields ? Object.assign({}, o._editedFields) : undefined, _auto_material: o._auto_material, _auto_remark: o._auto_remark }));
    }
    sbsItems.push(newInst);
    renderSBS();
    renderReadyItems();
  }

  // ========================================================================
  // PROJECT SAVE / LOAD (Supabase)
  // ========================================================================

  function getAuthToken() {
    // authHeader() is defined in app-auth.js as a global function
    try { var hdr = authHeader(); if (hdr && hdr.Authorization) return hdr.Authorization.replace('Bearer ', ''); } catch(e) {}
    try { if (CURRENT_SESSION && CURRENT_SESSION.access_token) return CURRENT_SESSION.access_token; } catch(e) {}
    return null;
  }

  function apiBase() { return API_BASE.replace('/asm', ''); }

  // fire-and-forget analytics; never blocks UI, never throws
  function trackAsm(event) {
    try {
      var token = getAuthToken();
      if (!token) return;
      fetch(apiBase() + '/asm/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ event: event })
      }).catch(function(){});
    } catch (e) {}
  }

  // Notifications retired — the messaging thread replaced them and the bell
  // is hidden in updateAsmAuthUI. Kept as a no-op so the public API, which
  // every generated onclick depends on, does not change shape.
  function toggleNotifications() {}

  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Share lives in asm-share.js.
  function openShare() {
    if (!window.ASMShare) { showToast('Share module not loaded', 'error'); return; }
    ASMShare.init({ apiBase: apiBase, getToken: getAuthToken, showToast: showToast, escapeHtml: escapeHtml });
    ASMShare.open();
  }

  // Projects live in asm-projects.js: it owns the modals and the HTTP. The
  // state swap stays here, because loading a project REASSIGNS sbsItems and
  // readyItems, and only this closure can do that.
  function projectsCtx() {
    return {
      apiBase: apiBase,
      getToken: getAuthToken,
      showToast: showToast,
      hasWork: function () { return readyItems.length > 0 || sbsItems.length > 0; },
      // UI-only flags (EDITING badge) are not saved, or a reopened project
      // would show items stuck in "editing".
      getReadyItems: function () {
        return readyItems.map(function (it) {
          const c = Object.assign({}, it);
          delete c._editing; delete c._editInstanceId;
          return c;
        });
      },
      guard: guardUnsaved,
      getMeta: function () {
        return { id: currentProjectId, name: currentProjectName, client: currentClientName };
      },
      setMeta: function (m) {
        currentProjectId = m.id;
        currentProjectName = m.name || '';
        currentClientName = m.client || '';
        const sb = document.querySelector('.asm-save-btn');
        if (sb) sb.textContent = currentProjectId ? 'Edit' : 'Save';
        if (currentProjectId) markClean();   // just saved
        else _save.setDirty(readyItems.length > 0);   // project deleted
      },
      applyProject: function (proj) {
        sbsItems = [];
        readyItems = proj.readyItems || [];
        currentProjectId = proj.id;
        currentProjectName = proj.name;
        currentClientName = proj.clientName || '';
        readyItems.forEach(function (it) { it._editing = false; it._editInstanceId = null; });
        _save.cancel();
        markClean();
        const sb = document.querySelector('.asm-save-btn');
        if (sb) sb.textContent = 'Edit';
        renderSBS();
        renderReadyItems();
      }
    };
  }

  // Re-init on every call so the module always sees the current closure.
  function useProjects() {
    if (!window.ASMProjects) { showToast('Projects module not loaded', 'error'); return false; }
    ASMProjects.init(projectsCtx());
    return true;
  }
  function saveProject()        { if (useProjects()) ASMProjects.save(); }
  function showProjects()       { if (useProjects()) ASMProjects.list(); }
  function loadProject(id)      { if (useProjects()) ASMProjects.load(id); }
  function deleteProject(id)    { if (useProjects()) ASMProjects.remove(id); }
  function duplicateProject(id) { if (useProjects()) ASMProjects.duplicate(id); }

  // ========================================================================
  // PDF EXPORT (delegated to asm-pdf-export.js / window.ASMPdf)  // ========================================================================
  // PDF EXPORT (delegated to asm-pdf-export.js / window.ASMPdf)
  // ========================================================================

  function _pdfCtx() {
    return {
      readyItems,
      catalogue,
      asmPlan,
      currentClientName,
      showToast,
      showPricing,
      getSchema: id => activeItemSchemas[id],
      showElev: () => _showElev,
    };
  }
  function exportToPDF() {
    if (!window.ASMPdf) { showToast('PDF module not loaded', 'error'); return; }
    trackAsm('export_pdf');
    ASMPdf.exportToPDF(_pdfCtx());
  }
  function _runExport() {
    if (!window.ASMPdf) { showToast('PDF module not loaded', 'error'); return; }
    ASMPdf.runExport(_pdfCtx());
  }

  async function checkASMPlan() {
    const token = getAuthToken();
    const badge = document.getElementById('asm-plan-badge');
    const upgradeBtn = document.getElementById('asm-upgrade-btn');

    if (!token) {
      asmPlan = 'free';
      if (badge) { badge.textContent = 'FREE'; badge.style.background = '#3A3D42'; badge.style.color = '#ABABAD'; }
      if (upgradeBtn) upgradeBtn.style.display = '';
      return;
    }

    try {
      const res = await fetch(apiBase() + '/asm/payments/status', {
        headers: { 'Authorization': 'Bearer ' + token }
      });
      const data = await res.json();

      if (data.active) {
        asmPlan = 'pro';
        if (badge) { badge.textContent = 'PRO'; badge.style.background = '#2EB67D'; badge.style.color = '#fff'; }
        if (upgradeBtn) upgradeBtn.style.display = 'none';
      } else if (data.plan === 'expired') {
        asmPlan = 'expired';
        if (badge) { badge.textContent = 'EXPIRED'; badge.style.background = '#E01E5A'; badge.style.color = '#fff'; }
        if (upgradeBtn) upgradeBtn.style.display = '';
      } else {
        asmPlan = 'free';
        if (badge) { badge.textContent = 'FREE'; badge.style.background = '#3A3D42'; badge.style.color = '#ABABAD'; }
        if (upgradeBtn) upgradeBtn.style.display = '';
      }
    } catch (e) {
      asmPlan = 'free';
    }
    // Re-render catalogue to update lock icons
    renderCatalogue();
  }

  // Pricing, coupons and Razorpay live in asm-pricing.js. checkASMPlan()
  // stays here: the plan it resolves drives the catalogue lock icons.
  function pricingCtx() {
    return {
      apiBase: apiBase,
      getToken: getAuthToken,
      showToast: showToast,
      onActivated: function () { asmPlan = 'pro'; checkASMPlan(); }
    };
  }
  // Upgrade = the shared popup (Cutlist Builder + Optimizer plans side by side)
  function showPricing() {
    if (typeof window.openPricing === 'function') { window.openPricing(); return; }
    showASMCheckout();
  }
  // The ASM-only popup (has the coupon field)
  function showASMCheckout() {
    if (!window.ASMPricing) { showToast('Pricing module not loaded', 'error'); return; }
    ASMPricing.init(pricingCtx());
    ASMPricing.show();
  }
  function startASMPayment(planId) {
    if (!window.ASMPricing) return;
    ASMPricing.init(pricingCtx());
    ASMPricing.pay(planId);
  }

  // ========================================================================
  // TOAST NOTIFICATIONS  // ========================================================================
  // TOAST NOTIFICATIONS
  // ========================================================================

  // Support UI lives in asm-support.js — it only needs the item name.
  function reportProblem(instanceId) {
    const inst = sbsItems.find(i => i.instanceId === instanceId);
    if (!window.ASMSupport) { showToast('Support module not loaded', 'error'); return; }
    ASMSupport.report(inst ? (inst.itemName || 'Item') : 'Item');
  }

  // Thin delegates. They stay on ASMModule because the public API is part
  // of the contract with every inline onclick this file generates.
  function refreshMyProblemsBadge() {
    return window.ASMSupport ? ASMSupport.refreshBadge() : Promise.resolve([]);
  }
  function openMyProblems() {
    if (window.ASMSupport) ASMSupport.openMessages();
    else showToast('Support module not loaded', 'error');
  }
  function replyMyProblem(id) { if (window.ASMSupport) ASMSupport.reply(id); }
  function _onAttach(ev, previewId) { if (window.ASMSupport) ASMSupport._onAttach(ev, previewId); }
  function _rmAttach(previewId, idx, el) { if (window.ASMSupport) ASMSupport._rmAttach(previewId, idx, el); }

  function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `asm-toast asm-toast-${type}`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  // ========================================================================
  // STYLES
  // ========================================================================

  function injectStyles() {
    if (document.getElementById('asm-fullpage-styles')) return;
    const style = document.createElement('style');
    style.id = 'asm-fullpage-styles';
    style.textContent = window.ASM_CSS;
    document.head.appendChild(style);
  }

  // Import lives in asm-import.js. It parses the file and hands the ready
  // item back; pushing it onto readyItems stays here.
  function showImportModal() {
    if (!window.ASMImport) { showToast('Import module not loaded', 'error'); return; }
    ASMImport.open({
      catalogueKey: currentCatalogue,
      showToast: showToast,
      onImport: function (item) { readyItems.push(item); renderReadyItems(); markDirty(); }
    });
  }
  function downloadSample() { if (window.ASMImport) ASMImport.downloadSample(); }
  function doImport()       { if (window.ASMImport) ASMImport.run(); }

  // ── Public API ──  // ── Public API ──
  function newProject() { guardUnsaved('Start new', _startNewProject); }
  function _startNewProject() {
    sbsItems = [];
    readyItems = [];
    currentProjectId = null;
    currentProjectName = '';
    if (typeof currentClientName !== 'undefined') currentClientName = '';
    _save.cancel();
    const sb = document.querySelector('.asm-save-btn');
    if (sb) sb.textContent = 'Save';
    markClean();
    renderSBS();
    renderReadyItems();
    closeDrawers();
    showToast('New project started', 'success');
  }

  // Collapse either side panel to a rail so the SBS (and the 3D model) get the
  // width. Hovering a rail floats its panel back without moving anything else.
  function toggleSide(cls, key) {
    const root = document.getElementById('asm-fullpage');
    if (!root) return;
    const collapsed = root.classList.toggle(cls);
    try { localStorage.setItem(key, collapsed ? '1' : '0'); } catch (e) {}
    // the centre column just changed width — the WebGL canvas will not notice
    // on its own, so tell it once the CSS transition has settled
    setTimeout(function () { if (window.ASM3D) { try { ASM3D.resize(); } catch (e) {} } }, 240);
  }
  function toggleCS()  { toggleSide('cs-collapsed',  'asm_cs_collapsed'); }
  function toggleRIS() { toggleSide('ris-collapsed', 'asm_ris_collapsed'); }

  function applyCSState() {
    const root = document.getElementById('asm-fullpage');
    if (!root) return;
    const read = k => { try { return localStorage.getItem(k) || '0'; } catch (e) { return '0'; } };
    root.classList.toggle('cs-collapsed',  read('asm_cs_collapsed')  === '1');
    root.classList.toggle('ris-collapsed', read('asm_ris_collapsed') === '1');
  }

  function toggleDrawer(which) {
    const cs = document.querySelector('.asm-catalogue');
    const ris = document.querySelector('.asm-ris');
    const scrim = document.getElementById('asm-scrim');
    const target = which === 'cs' ? cs : ris;
    const other = which === 'cs' ? ris : cs;
    if (!target) return;
    const opening = !target.classList.contains('drawer-open');
    if (other) other.classList.remove('drawer-open');
    target.classList.toggle('drawer-open', opening);
    if (scrim) scrim.classList.toggle('show', opening);
  }
  function closeDrawers() {
    document.querySelectorAll('.asm-catalogue,.asm-ris').forEach(d => d.classList.remove('drawer-open'));
    const scrim = document.getElementById('asm-scrim');
    if (scrim) scrim.classList.remove('show');
  }
  function updateRisBadge() {
    const n = (readyItems && readyItems.length) || 0;
    const b = document.getElementById('asm-ris-badge');
    if (b) b.textContent = n;
    const r = document.getElementById('asm-ris-rail-count');
    if (r) { r.textContent = n; r.style.display = n ? 'flex' : 'none'; }
  }

  function makeQuotation() {
    if (typeof window !== 'undefined' && window.ASMQuote) {
      if (!readyItems || !readyItems.length) { showToast('No items in Ready Items — build and save first', 'error'); return; }
      trackAsm('make_quotation');
      window.ASMQuote.open(readyItems);
    } else { showToast('Quotation module not loaded', 'error'); }
  }

  return {
    init, openASM, closeASM, requestClose, makeQuotation, newProject, toggleDrawer, closeDrawers,
    showImportModal, downloadSample, doImport, toggleCS, toggleRIS, stepInput, restoreOutputRows,
    filterCatalogue, toggleCat, addToSBS, removeFromSBS, imageCtx, recalcAll, useCatalogue,
    undoDeleteRow, undoLast, getInstance, applyInputs,
    updateInput, setRoomName, editOutput, deleteOutputRow, saveToReady, reviewCheck, setRisSort, asmLogin, asmLogout,
    reopenReady, removeReady, duplicateReady, clearReady, exportReady, exportToPDF, _runExport, sbsFont, setUnit, switchCatalogue, showCategoryGallery, exitGallery, addManualRow, addManualRowsPrompt, deleteManualRow, editManualRow, addSBSRows, adjustEBand, reportProblem, exportFilesRIS, openMyProblems, replyMyProblem, _onAttach, _rmAttach,
    saveProject, showProjects, loadProject, deleteProject, duplicateProject,
    projectId: () => currentProjectId, openProject: id => guardUnsaved('Open', () => loadProject(id)),   // Real 3D opens its project here
    showPricing, startASMPayment, showASMCheckout,
    setDimOrder, toggleDimOrder, setBandView,
    toggleItemSwitch, switchSBSItem,
    toggleNotifications, openShare,
    openImageModal, closeImageModal, modalNav,
    openVideo, closeVideo,
    show3DView, showImageView, showOutView, showElevView,
    retryCalc
  };
})();

// `const` at top level does not land on window; helper modules (laminates menu,
// presets) look it up as window.ASMModule, so publish it there too.
window.ASMModule = ASMModule;

document.addEventListener('DOMContentLoaded', () => ASMModule.init());