/* asm-3d-css.js — styles for the SBS 3D viewer.
   Exposes window.ASM3D_CSS; injected once by asm-3d-core.js.
   Deploy on its own whenever only the viewer chrome changes. */
window.ASM3D_CSS = `
/* ── viewer shell ─────────────────────────────────────────────── */
/* The mount holds the 3D view and, under it, the toolbar. */
.asm3d-root{display:flex; flex-direction:column; width:100%; height:100%; min-height:300px; gap:7px;}
.asm3d-root > .asm3d-wrap{flex:1 1 auto; min-height:0;}
/* a part card in the strip under the view never squeezes the 3D: the view keeps at least 55%, the strip scrolls */
.asm3d-root > .asm3d-wrap{min-height:max(240px, 55%);}
.asm3d-root > .asm3d-info{max-height:45%; overflow:auto;}
/* full screen on every screen size (phones and tablets too); iPhone has no real full screen: the 3D covers the page */
.asm3d-root:fullscreen{width:100vw; height:100vh; background:#111318; padding:8px; box-sizing:border-box;}
.asm3d-root.asm3d-full{position:fixed !important; inset:0; z-index:99990; width:100vw !important; height:100vh; height:100dvh; margin:0;
  background:#111318; box-sizing:border-box; padding:max(8px, env(safe-area-inset-top)) 8px max(8px, env(safe-area-inset-bottom));}
.asm3d-root:fullscreen > .asm3d-wrap, .asm3d-root.asm3d-full > .asm3d-wrap{min-height:0; border-radius:0;}
.asm3d-wrap{
  position:relative; width:100%; height:100%; min-height:260px;
  background:radial-gradient(120% 120% at 50% 16%,#23262e 0%,#111318 82%);
  border-radius:8px; overflow:hidden;
}
.asm3d-host{position:absolute; inset:0;}
.asm3d-host canvas{display:block; width:100%; height:100%;}

/* ── chrome-style tabs (Image | 3D) ───────────────────────────── */
.asm3d-tabs{display:flex; align-items:flex-end; gap:4px; padding:0 4px;}
.asm3d-tab{
  display:inline-flex; align-items:center; gap:6px;
  background:#222529; border:1px solid #3A3D42; border-bottom:none;
  color:#9AA0AB; font-size:11.5px; font-weight:700; letter-spacing:.04em;
  text-transform:uppercase; padding:7px 16px 6px; cursor:pointer;
  border-radius:8px 8px 0 0; font-family:inherit; transition:background .15s,color .15s;
}
.asm3d-tab:hover{background:#2A2D31; color:#E8EAF0;}
.asm3d-tab.on{background:#1A1D21; color:#ECB22E; border-color:#ECB22E; border-bottom:1px solid #1A1D21;}
.asm3d-tab .dot{width:7px; height:7px; border-radius:50%; background:#3A3D42;}
.asm3d-tab.on .dot{background:#ECB22E;}

/* ── floating toolbar ─────────────────────────────────────────── */
/* It sits over a bright room, so the bar carries its own near-black ground
   rather than relying on translucency. No amber anywhere: idle is white on
   black, active is white on brand purple. */
.asm3d-bar{
  position:static; flex:0 0 auto;
  display:flex; gap:5px; flex-wrap:wrap; align-items:center;
  background:#111318; border:1px solid #3A3D42; border-radius:9px; padding:6px;
}
.asm3d-bar button{
  background:#1E2125; border:1px solid #3A3D42; color:#E8EAF0;
  border-radius:6px; padding:5px 11px; font-size:10.5px; font-weight:700;
  cursor:pointer; font-family:inherit;
  letter-spacing:.03em; text-transform:uppercase;
  transition:background .15s, color .15s, border-color .15s;
}
.asm3d-bar button:hover{ background:#2A2D31; border-color:#5A5D62; color:#fff; }
.asm3d-bar button.on{ background:#4A154B; border-color:#7A3C7C; color:#fff; }
.asm3d-bar button.on:hover{ background:#611f64; }
.asm3d-ctl{
  display:inline-flex; align-items:center; gap:7px;
  background:#1E2125; border:1px solid #3A3D42; border-radius:6px;
  padding:4px 10px;
}
.asm3d-pick{height:24px;background:#222529;color:#E8E8E8;border:1px solid #3A3D42;border-radius:5px;
  font:inherit;font-size:11px;font-weight:700;padding:0 4px;cursor:pointer}
.asm3d-pick:focus{outline:none;border-color:#4DA3FF}
.asm3d-ctl .lb{
  font-size:10.5px; font-weight:700; letter-spacing:.03em;
  text-transform:uppercase; color:#E8EAF0;
}
.asm3d-ctl .val{
  font-size:10.5px; color:#fff; min-width:26px; text-align:right;
  font-family:'Inconsolata',ui-monospace,monospace;
}
.asm3d-ctl input[type=range]{ width:86px; accent-color:#7A3C7C; cursor:pointer; margin:0; }

/* ── hud + notes ──────────────────────────────────────────────── */
/* The figures and the selection sit in a strip under the view. */
.asm3d-info{
  display:flex; flex:0 0 auto; gap:7px; align-items:stretch; flex-wrap:wrap;
}
.asm3d-hud{
  flex:1 1 240px; min-width:0;
  background:#111318; border:1px solid #3A3D42; border-radius:8px;
  padding:7px 10px; font-size:10.5px; line-height:1.5; color:#9AA0AB;
}
.asm3d-hud b{color:#E8EAF0;}
/* Notes live behind a button. Printed in full across the top right they
   covered the model they were describing. */
.asm3d-notebtn{
  position:absolute; right:10px; top:10px; z-index:15;
  background:#111318; border:1px solid #3A3D42; color:#E8EAF0;
  border-radius:8px; padding:5px 10px; cursor:pointer;
  font:800 11.5px/1 inherit; letter-spacing:.04em;
  box-shadow:0 3px 12px rgba(0,0,0,.5);
}
.asm3d-notebtn:hover{border-color:#9AA0AB;}
.asm3d-notebtn.warn{color:#ECB22E; border-color:rgba(236,178,46,.6);}
.asm3d-notebtn.err {color:#F6889F; border-color:rgba(224,30,90,.65);}
.asm3d-notebtn.ok  {color:#7fe0b4; border-color:rgba(46,182,125,.5);}
.asm3d-notebtn.on{background:#1E2125; border-color:#ECB22E;}
.asm3d-notes{
  position:absolute; right:10px; top:44px; z-index:14;
  width:min(320px, calc(100% - 20px)); max-height:calc(100% - 60px); overflow-y:auto;
  display:none; flex-direction:column; gap:5px;
}
.asm3d-notes.open{display:flex;}
.asm3d-note{
  font-size:11px; line-height:1.45; padding:6px 9px; border-radius:6px;
  border-left:3px solid; backdrop-filter:blur(6px);
}
.asm3d-note.warn{background:rgba(236,178,46,.14); border-color:#ECB22E; color:#F2E3C0;}
.asm3d-note.err {background:rgba(224,30,90,.16); border-color:#E01E5A; color:#F6C9D8;}
.asm3d-note.ok  {background:rgba(46,182,125,.14); border-color:#2EB67D; color:#BFE8D6;}

/* ── projected labels (dimensions + material codes) ───────────── */
.asm3d-labels{position:absolute; inset:0; pointer-events:none; z-index:12; overflow:hidden;}
.asm3d-labels .lb{
  position:absolute; left:0; top:0; white-space:nowrap;
  font-size:11px; font-weight:700; padding:2px 6px; border-radius:4px; letter-spacing:.02em;
}
.asm3d-labels .dim{
  background:rgba(17,19,26,.82); color:#ECB22E; border:1px solid rgba(236,178,46,.45);
  font-family:'Inconsolata',ui-monospace,monospace;
}
.asm3d-labels .gap{
  background:#1F6FD1; color:#fff; border-radius:999px; padding:1px 7px;
  font-family:'Inconsolata',ui-monospace,monospace; box-shadow:0 1px 3px rgba(0,0,0,.35);
}
.asm3d-labels .shw{
  background:#12A37F; color:#fff; border-radius:999px; padding:1px 7px;
  font-family:'Inconsolata',ui-monospace,monospace; box-shadow:0 1px 3px rgba(0,0,0,.35);
}
.asm3d-labels .mat{
  background:rgba(255,255,255,.93); color:#1A1D21; border:1px solid rgba(0,0,0,.25);
  font-size:10.5px;
}

/* ── selection badge ───────────────────────────── */
/* There is no hover widget. A click selects, and this says what is selected
   and what can be done with it. */
.asm3d-sel{
  display:none; flex:1 1 240px; min-width:0;
  background:rgba(14,22,34,.94); border:1px solid #4DA3FF; border-radius:8px;
  padding:6px 10px; pointer-events:none;
}
.asm3d-sel b{
  display:block; font-size:11px; font-weight:800; letter-spacing:.04em;
  text-transform:uppercase; color:#9ED0FF;
}
.asm3d-sel span{display:block; font-size:10.5px; color:#7A8795; margin-top:2px;}
.asm3d-pk{width:100%; border-collapse:collapse; margin-top:6px; font-size:11px; color:#DDE3EA;}
.asm3d-pk th{text-align:left; font-weight:600; color:#7A8795; padding:2px 4px; border-bottom:1px solid rgba(77,163,255,.35);}
.asm3d-pk td{padding:3px 4px; border-bottom:1px solid rgba(255,255,255,.06);}
.asm3d-pk td:nth-child(2),.asm3d-pk td:nth-child(3),.asm3d-pk th:nth-child(2),.asm3d-pk th:nth-child(3){text-align:right; white-space:nowrap;}
.asm3d-sel em{
  display:block; font-style:normal; font-size:11px; line-height:1.4; margin-top:5px;
  padding-top:5px; border-top:1px solid rgba(77,163,255,.35); color:#ECB22E;
}

/* ── right-click move menu ─────────────────────── */
.asm3d-mvbox{position:absolute; display:none; z-index:20; width:228px; background:#1A1D21; border:1px solid #3A3D42;
  border-radius:8px; padding:8px 10px; color:#E8E8E8; font-size:12px; box-shadow:0 8px 24px rgba(0,0,0,.45);}
.asm3d-mvbox .hd{display:flex; align-items:center; gap:6px; margin-bottom:6px;}
.asm3d-mvbox .hd b{color:#ECB22E; font-weight:700; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;}
.asm3d-mvbox .hd span{color:#8B8E94; font-size:11px;}
.asm3d-mvbox .x{background:none; border:none; color:#8B8E94; cursor:pointer; font-size:13px; padding:0 2px;}
.asm3d-mvbox .rw{display:flex; align-items:center; gap:6px; margin-bottom:5px;}
.asm3d-mvbox .rw span{width:56px; color:#D1D2D3;}
.asm3d-mvbox input{width:64px; height:28px; background:#222529; color:#fff; border:1px solid #3A3D42; border-radius:5px;
  padding:0 6px; font:inherit; font-family:'Inconsolata',ui-monospace,monospace;}
.asm3d-mvbox input:focus{outline:none; border-color:#4DA3FF;}
.asm3d-mvbox .rw button{height:28px; padding:0 9px; background:#2A2D31; border:1px solid #3A3D42; border-radius:5px;
  color:#E8E8E8; cursor:pointer; font:inherit; font-weight:700; white-space:nowrap;}
.asm3d-mvbox .rw button:hover{background:#4DA3FF; color:#0f1217;}
.asm3d-mvbox .ms{color:#8B8E94; font-size:11px; margin-top:4px;}
.asm3d-mvbox .ms.bad{color:#F28B8B;}
.asm3d-menu{
  position:absolute; display:none; z-index:26; min-width:184px; max-width:260px;
  background:#15181d; border:1px solid #3A3D42; border-radius:9px; padding:5px;
  box-shadow:0 10px 30px rgba(0,0,0,.65);
}
.asm3d-menu .hd{
  font-size:9.5px; font-weight:800; letter-spacing:.06em; text-transform:uppercase;
  color:#4DA3FF; padding:4px 7px 6px; border-bottom:1px solid #2b2e33; margin-bottom:4px;
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
.asm3d-menu button{
  display:block; width:100%; text-align:left; background:none; border:0;
  color:#E8EAF0; font:12px/1.3 inherit; padding:7px 9px; border-radius:6px; cursor:pointer;
}
.asm3d-menu button:hover:not(:disabled){background:#4DA3FF; color:#0f1217;}
.asm3d-menu button:disabled{cursor:default;}
.asm3d-menu button.cur{color:#9AA0AB;}
.asm3d-menu button:disabled:not(.cur){opacity:.34;}
.asm3d-menu .tick{font-size:10px; color:#4DA3FF; margin-left:4px;}
.asm3d-menu .none{padding:7px 9px; font-size:11.5px; color:#7A7D82;}

/* ── states ───────────────────────────────────────────────────── */
.asm3d-msg{
  position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
  text-align:center; padding:24px; color:#7A7D82; font-size:12.5px; line-height:1.6;
}
.asm3d-msg b{display:block; color:#9AA0AB; font-size:13px; margin-bottom:5px;}
.asm3d-spin{
  width:22px; height:22px; border:2px solid #3A3D42; border-top-color:#ECB22E;
  border-radius:50%; animation:asm3dspin .8s linear infinite; margin:0 auto 10px;
}
@keyframes asm3dspin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.asm3d-spin{animation:none}}
/* engine tags over the model (a wardrobe's BAY 1 with swap arrows) */
.asm3d-tags{position:absolute; inset:0; pointer-events:none; z-index:6;}
.asm3d-tag{position:absolute; transform:translate(-50%,-50%); display:flex; align-items:center; gap:4px; pointer-events:auto;}
.asm3d-tag span{background:#2f7cf6; color:#fff; font:700 12px Inter,system-ui,sans-serif; padding:3px 11px; border-radius:999px; white-space:nowrap;}
.asm3d-tag button{width:24px; height:24px; border-radius:50%; border:1px solid #2f7cf6; background:#1A1D21; color:#7fb0ff; font-size:11px; cursor:pointer; padding:0; line-height:1;}
.asm3d-tag button:hover{background:#2f7cf6; color:#fff;}
.asm3d-mvbox .rw .ch{flex:1; background:#22252a; border:1px solid #3A3D42; color:#d1d5db; border-radius:6px; padding:5px 6px; cursor:pointer; font-size:12px;}
.asm3d-mvbox .rw .ch.on{border-color:#ECB22E; color:#ECB22E; font-weight:700;}
.asm3d-mvbox .rw .rm{background:none; border:1px solid #5a2a2a; color:#ff8a8a; border-radius:6px; padding:5px 8px; cursor:pointer; font-size:12px;}
.asm3d-mvbox .rw .k{color:#8B8E94; font-size:10.5px; margin-left:auto;}
.asm3d-menu button.rm{color:#ff8a8a;}

/* ── new 3D layout (switch 'ui3d' → html.ui3d) ─────────────────────
   Tools float on the 3D instead of taking rows under it. Old layout: the
   extra pieces are hidden and the sliders sit in the bar as before.
   Phones keep the old layout (the bar would cover the model there). */
.asm3d-bar2,.asm3d-size,.asm3d-viewbtn{display:none;}
.asm3d-more{display:contents;}
@media (min-width:900px){
  html.ui3d .asm3d-root{position:relative; gap:0;}
  html.ui3d .asm3d-info{display:contents;}
  html.ui3d .asm3d-hud{position:absolute; left:10px; bottom:10px; z-index:16; flex:none; max-width:55%;
    background:rgba(17,19,24,.9); border-radius:8px; padding:5px 10px; backdrop-filter:blur(6px);}
  html.ui3d .asm3d-sel{position:absolute; right:10px; top:54px; z-index:17; width:300px; flex:none;
    max-height:calc(100% - 110px); overflow:auto; box-shadow:0 6px 20px rgba(0,0,0,.45);}
  html.ui3d .asm3d-bar, html.ui3d .asm3d-bar2{position:absolute; top:10px; z-index:18; flex-wrap:nowrap; gap:3px; padding:4px;
    background:rgba(17,19,24,.9); backdrop-filter:blur(6px); box-shadow:0 4px 14px rgba(0,0,0,.4);}
  html.ui3d .asm3d-bar{left:10px; max-width:calc(100% - 250px); flex-wrap:wrap;}
  html.ui3d .asm3d-bar2{right:10px; display:flex;}
  html.ui3d .asm3d-bar button, html.ui3d .asm3d-bar2 button{border-color:transparent; background:transparent; padding:5px 9px;}
  html.ui3d .asm3d-bar2 button{color:#E8EAF0; border:1px solid transparent; border-radius:6px; font-weight:700; font-size:10.5px;
    letter-spacing:.03em; text-transform:uppercase; cursor:pointer; font-family:inherit;}
  html.ui3d .asm3d-bar button:hover, html.ui3d .asm3d-bar2 button:hover{background:#2A2D31;}
  html.ui3d .asm3d-bar button.on, html.ui3d .asm3d-bar2 button.on{background:#4A154B; border-color:#7A3C7C;}
  html.ui3d .asm3d-bar2 button:disabled{opacity:.35; cursor:default;}
  html.ui3d .asm3d-bar2 .asm3d-undo{font-size:15px; padding:2px 9px;}
  html.ui3d .asm3d-old{display:none;}
  html.ui3d .asm3d-viewbtn{display:inline-block;}
  html.ui3d .asm3d-more{display:none; position:absolute; top:calc(100% + 6px); left:0; z-index:19;
    flex-direction:column; align-items:stretch; gap:6px; min-width:270px; padding:8px;
    background:#14161A; border:1px solid #3A3D42; border-radius:9px; box-shadow:0 8px 24px rgba(0,0,0,.5);}
  html.ui3d .asm3d-more.open{display:flex;}
  html.ui3d .asm3d-more .asm3d-ctl{justify-content:space-between;}
  html.ui3d .asm3d-more .asm3d-ctl input[type=range]{flex:1; width:auto;}
  html.ui3d .asm3d-notebtn{top:54px;}
  html.ui3d .asm3d-notes{top:88px;}
  html.ui3d .asm3d-isfull .asm3d-size{display:flex; position:absolute; left:10px; top:54px; z-index:17; gap:8px; align-items:center;
    background:rgba(17,19,24,.9); border:1px solid #3A3D42; border-radius:9px; padding:6px 9px;}
  html.ui3d .asm3d-size label{display:flex; align-items:center; gap:5px; font-size:11px; font-weight:700; color:#9AA0AB;}
  html.ui3d .asm3d-size input{width:72px; background:#111318; border:1px solid #3A3D42; color:#fff; border-radius:5px;
    padding:4px 6px; font:12px 'Inconsolata',ui-monospace,monospace; text-align:right;}
  html.ui3d .asm3d-size input:focus{outline:none; border-color:#ECB22E;}
  .asm3d-root:fullscreen{width:100vw; height:100vh; background:#111318;}
  .asm3d-root.asm3d-full{position:fixed; inset:0; z-index:99990; width:100vw; height:100vh; background:#111318;}
  .asm3d-root:fullscreen .asm3d-wrap, .asm3d-root.asm3d-full .asm3d-wrap{border-radius:0;}
}
`;
