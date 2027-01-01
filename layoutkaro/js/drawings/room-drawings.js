/* LayoutKaro · room drawings
   Wall elevations A–D and sections X–X / Y–Y for a room, plus the key plan.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
let dwRoom = 'Bed 1', dwView = 'C';
const WALL_MM = 3048, IN = 25.4;
function viewsOf(room){
  const [rx,ry,rw,rh] = ROOMS[room], cx = rx+rw/2, cy = ry+rh/2;
  return {
    A:{t:'Elevation A', n:'South wall', face:'N', o:'h', line:ry,    len:rw, u:(x,y)=>x-rx,         dist:f=>f.y0-ry},
    B:{t:'Elevation B', n:'West wall',  face:'E', o:'v', line:rx+rw, len:rh, u:(x,y)=>y-ry,         dist:f=>rx+rw-f.x1},
    C:{t:'Elevation C', n:'North wall', face:'S', o:'h', line:ry+rh, len:rw, u:(x,y)=>rx+rw-x,      dist:f=>ry+rh-f.y1},
    D:{t:'Elevation D', n:'East wall',  face:'W', o:'v', line:rx,    len:rh, u:(x,y)=>ry+rh-y,      dist:f=>f.x0-rx},
    X:{t:'Section X–X', n:'cut across, looking north', face:'S', o:'h', line:ry+rh, len:rw, u:(x,y)=>rx+rw-x, dist:f=>ry+rh-f.y1, cut:f=>f.y1>cy, cutAt:f=>f.y0<cy&&f.y1>cy, sec:1},
    Y:{t:'Section Y–Y', n:'cut along, looking west',   face:'E', o:'v', line:rx+rw, len:rh, u:(x,y)=>y-ry,      dist:f=>rx+rw-f.x1, cut:f=>f.x1>cx, cutAt:f=>f.x0<cx&&f.x1>cx, sec:1}
  };
}
function fpRect(it){ const f = footprint(it); return {x0:it.x, y0:it.y, x1:it.x+f.w, y1:it.y+f.d}; }
function vRange(it){ // mm from floor
  const b = it.type==='mandir' ? 0 : (it.elev || 0);
  if (it.type==='bed') return [0, 1067];
  if (it.type==='foldtable') return [0, 762];
  return [b, b + it.H + (it.loft||0)];
}
function keyPlan(room){
  const [rx,ry,rw,rh] = ROOMS[room], pad = 30, cx = rx+rw/2, cy = ry+rh/2;
  let s = `<svg viewBox="${rx-pad} ${ry-pad} ${rw+pad*2} ${rh+pad*2}" style="width:100%;height:auto;background:#FBFAF7;border-radius:8px" role="img" aria-label="Key plan of ${room}">
    <rect x="${rx-4.5}" y="${ry-4.5}" width="${rw+9}" height="${rh+9}" fill="#2B3440"/><rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="#fff"/>`;
  ITEMS().filter(i => i.room===room).forEach(it => { const f = fpRect(it); s += `<rect x="${f.x0}" y="${f.y0}" width="${f.x1-f.x0}" height="${f.y1-f.y0}" fill="${it.type==='wall'?'none':lam(it.lam).c}" fill-opacity=".8" stroke="#7A5A1E" stroke-width=".8" ${it.type==='wall'?'stroke-dasharray="3 2"':''}/>`; });
  LOOSE().filter(l => l.room===room).forEach(l => s += `<rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.d}" fill="#D9DCE0" stroke="#9AA3AE" stroke-width=".6"/>`);
  const tag = (k, x, y, rot) => `<g data-dwview="${k}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="9" fill="${k===dwView?'#ECB22E':'#2A0A2C'}"/><text x="${x}" y="${y+3.6}" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="10" font-weight="800" fill="${k===dwView?'#2A0A2C':'#fff'}">${k}</text><path d="M${x} ${y} l0 0" /><polygon points="${rot}" fill="${k===dwView?'#ECB22E':'#2A0A2C'}"/></g>`;
  s += tag('A', cx, ry+16, `${cx-5},${ry+5} ${cx+5},${ry+5} ${cx},${ry-1}`);
  s += tag('C', cx, ry+rh-16, `${cx-5},${ry+rh-5} ${cx+5},${ry+rh-5} ${cx},${ry+rh+1}`);
  s += tag('B', rx+rw-16, cy, `${rx+rw-5},${cy-5} ${rx+rw-5},${cy+5} ${rx+rw+1},${cy}`);
  s += tag('D', rx+16, cy, `${rx+5},${cy-5} ${rx+5},${cy+5} ${rx-1},${cy}`);
  const on = k => k===dwView ? '#E0245E' : '#E0245E99';
  s += `<g data-dwview="X" style="cursor:pointer"><line x1="${rx-18}" y1="${cy}" x2="${rx+rw+18}" y2="${cy}" stroke="${on('X')}" stroke-width="1.4" stroke-dasharray="7 3 2 3"/>
    <text x="${rx-24}" y="${cy-4}" font-family="Plus Jakarta Sans,sans-serif" font-size="9" font-weight="800" fill="#E0245E">X</text><text x="${rx+rw+20}" y="${cy-4}" font-family="Plus Jakarta Sans,sans-serif" font-size="9" font-weight="800" fill="#E0245E">X</text>
    <polygon points="${rx-18},${cy} ${rx-14},${cy+8} ${rx-22},${cy+8}" fill="#E0245E"/><polygon points="${rx+rw+18},${cy} ${rx+rw+14},${cy+8} ${rx+rw+22},${cy+8}" fill="#E0245E"/></g>`;
  s += `<g data-dwview="Y" style="cursor:pointer"><line x1="${cx}" y1="${ry-18}" x2="${cx}" y2="${ry+rh+18}" stroke="${on('Y')}" stroke-width="1.4" stroke-dasharray="7 3 2 3"/>
    <text x="${cx+4}" y="${ry-20}" font-family="Plus Jakarta Sans,sans-serif" font-size="9" font-weight="800" fill="#E0245E">Y</text><text x="${cx+4}" y="${ry+rh+26}" font-family="Plus Jakarta Sans,sans-serif" font-size="9" font-weight="800" fill="#E0245E">Y</text>
    <polygon points="${cx},${ry-18} ${cx+8},${ry-14} ${cx+8},${ry-22}" fill="#E0245E"/><polygon points="${cx},${ry+rh+18} ${cx+8},${ry+rh+14} ${cx+8},${ry+rh+22}" fill="#E0245E"/></g>`;
  return s + '</svg>';
}
function sheet(room, v, key){
  const L = v.len*IN, ML = 700, MR = 500, MT = 600, MB = 1500, W = L+ML+MR, Hh = WALL_MM+MT+MB;
  const X = u => ML + u, Y = h => MT + (WALL_MM - h);
  const items = ITEMS().filter(i => i.room===room), loose = LOOSE().filter(l => l.room===room);
  let s = `<svg viewBox="0 0 ${W} ${Hh}" xmlns="http://www.w3.org/2000/svg" font-family="Plus Jakarta Sans, sans-serif" role="img" aria-label="${room} ${v.t}">
    <defs><pattern id="hatch" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="60" height="60" fill="#E6E1D8"/><line x1="0" y1="0" x2="0" y2="60" stroke="#6B6B6B" stroke-width="8"/></pattern></defs>
    <rect width="${W}" height="${Hh}" fill="#FBFAF7"/>`;
  const R = (u,h,w,hh,f,st,sw,ex) => `<rect x="${X(u)}" y="${Y(h+hh)}" width="${Math.max(w,1)}" height="${Math.max(hh,1)}" fill="${f}" stroke="${st||'#2A2A2A'}" stroke-width="${sw||5}" ${ex||''}/>`;
  const T = (x,y,t,sz,c,an,w) => `<text x="${x}" y="${y}" font-size="${sz||70}" fill="${c||'#2A2A2A'}" text-anchor="${an||'middle'}" font-weight="${w||600}">${t}</text>`;
  // walls, floor, ceiling
  if (v.sec){
    s += R(-230, -150, 230, WALL_MM+300, 'url(#hatch)', '#2A2A2A', 6) + R(L, -150, 230, WALL_MM+300, 'url(#hatch)', '#2A2A2A', 6);
    s += R(0, -150, L, 150, 'url(#hatch)', '#2A2A2A', 6) + R(0, WALL_MM, L, 150, 'url(#hatch)', '#2A2A2A', 6);
  } else {
    s += `<line x1="${X(-120)}" y1="${Y(0)}" x2="${X(L+120)}" y2="${Y(0)}" stroke="#2A2A2A" stroke-width="16"/>`;
    s += `<line x1="${X(0)}" y1="${Y(WALL_MM)}" x2="${X(L)}" y2="${Y(WALL_MM)}" stroke="#888" stroke-width="5" stroke-dasharray="40 25"/>`;
    s += `<line x1="${X(0)}" y1="${Y(-60)}" x2="${X(0)}" y2="${Y(WALL_MM)}" stroke="#2A2A2A" stroke-width="12"/><line x1="${X(L)}" y1="${Y(-60)}" x2="${X(L)}" y2="${Y(WALL_MM)}" stroke="#2A2A2A" stroke-width="12"/>`;
  }
  s += R(0,0,L,WALL_MM,'#F3EFE8','none',0);
  // openings on the far wall
  OPEN.filter(o => o.o===v.o && (Math.abs(o.w[0]-v.line)<.6 || Math.abs(o.w[1]-v.line)<.6)).forEach(o => {
    const u1 = v.o==='h' ? v.u(o.a,0) : v.u(0,o.a), u2 = v.o==='h' ? v.u(o.b,0) : v.u(0,o.b);
    let a = Math.min(u1,u2)*IN, b = Math.max(u1,u2)*IN; a = Math.max(a,0); b = Math.min(b,L); if (b-a < 10) return;
    if (o.t==='win'){ s += R(a,914,b-a,1220,'#DCEBF6','#2A2A2A',6) + `<line x1="${X((a+b)/2)}" y1="${Y(914)}" x2="${X((a+b)/2)}" y2="${Y(2134)}" stroke="#2A2A2A" stroke-width="5"/>` + R(a-40,880,b-a+80,34,'#2A2A2A','none',0) + T(X((a+b)/2), Y(2134)-30, 'WINDOW', 55, '#555'); }
    else { s += R(a,0,b-a,2134,'#FFFFFF','#2A2A2A',6) + `<path d="M${X(a)} ${Y(0)} L${X(b)} ${Y(1067)} L${X(a)} ${Y(2134)}" fill="none" stroke="#999" stroke-width="4" stroke-dasharray="25 18"/>` + T(X((a+b)/2), Y(2134)-30, o.t==='open'?'OPENING':'DOOR', 55, '#555'); }
  });
  // furniture: nearest the far wall first, so nearer pieces draw over them
  const list = items.map(it => ({it, f:fpRect(it)})).filter(o => v.sec ? v.cut(o.f) : v.dist(o.f) < v.len*0.55 + 2).sort((a,b) => v.dist(a.f) - v.dist(b.f));
  const front = [], sideFill = '#E9E2D3';
  let n = 0;
  list.forEach(({it, f}) => {
    const ua = v.o==='h' ? v.u(f.x0,0) : v.u(0,f.y0), ub = v.o==='h' ? v.u(f.x1,0) : v.u(0,f.y1);
    const u0 = Math.min(ua,ub)*IN, uw = Math.abs(ub-ua)*IN, [h0,h1] = vRange(it), isCut = v.sec && v.cutAt(f);
    if (it.face === v.face){ n++; front.push({it, u0, uw, n}); s += drawFront(it, u0, uw, h0, R, X, Y, T); s += `<circle cx="${X(u0+uw/2)}" cy="${Y(h1)-90}" r="55" fill="#2A0A2C"/>` + T(X(u0+uw/2), Y(h1)-68, n, 60, '#fff', 'middle', 800); }
    else if (it.type==='bed'){ s += R(u0, 0, uw, 450, isCut?'url(#hatch)':sideFill, '#2A2A2A', isCut?9:5) + R(u0, 450, uw, 120, '#FFFFFF', '#2A2A2A', 4) + (it.face==='E' ? (v.face==='N' ? R(u0+uw-80,0,80,1067,lam(it.lam).c) : v.face==='S' ? R(u0,0,80,1067,lam(it.lam).c) : '') : ''); }
    else s += R(u0, h0, uw, h1-h0, isCut ? 'url(#hatch)' : sideFill, '#2A2A2A', isCut ? 9 : 5) + (uw > 500 ? T(X(u0+uw/2), Y((h0+h1)/2)+20, esc(it.name.split(' ')[0]), 55, '#777') : '');
  });
  loose.forEach(l => {
    const f = {x0:l.x, y0:l.y, x1:l.x+l.w, y1:l.y+l.d}; if (v.sec ? !v.cut(f) : v.dist(f) >= v.len*0.55) return;
    const ua = v.o==='h' ? v.u(f.x0,0) : v.u(0,f.y0), ub = v.o==='h' ? v.u(f.x1,0) : v.u(0,f.y1), u0 = Math.min(ua,ub)*IN, uw = Math.abs(ub-ua)*IN;
    const hh = {sofa:813, dining:762, fridge:1676}[l.kind];
    s += R(u0, 0, uw, hh, 'none', '#8A8A92', 5, 'stroke-dasharray="30 20"') + T(X(u0+uw/2), Y(hh/2)+20, esc(l.name.split(',')[0]) + ' (loose)', 50, '#8A8A92');
  });
  // dimensions: overall width and height, chain of front items
  const dim = (x1,y1,x2,y2,t,vert) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#C98A12" stroke-width="5"/>` +
    `<line x1="${x1-(vert?30:0)}" y1="${y1-(vert?0:30)}" x2="${x1+(vert?30:0)}" y2="${y1+(vert?0:30)}" stroke="#C98A12" stroke-width="5"/><line x1="${x2-(vert?30:0)}" y1="${y2-(vert?0:30)}" x2="${x2+(vert?30:0)}" y2="${y2+(vert?0:30)}" stroke="#C98A12" stroke-width="5"/>` +
    (vert ? `<text transform="translate(${x1-40} ${(y1+y2)/2}) rotate(-90)" font-size="65" fill="#C98A12" text-anchor="middle" font-weight="700">${t}</text>` : `<text x="${(x1+x2)/2}" y="${y1-25}" font-size="65" fill="#C98A12" text-anchor="middle" font-weight="700">${t}</text>`);
  s += dim(X(0), Y(WALL_MM)-200, X(L), Y(WALL_MM)-200, Math.round(L));
  s += dim(X(0)-300, Y(0), X(0)-300, Y(WALL_MM), WALL_MM, true);
  front.sort((a,b)=>a.u0-b.u0).forEach(fr => { s += dim(X(fr.u0), Y(0)+160, X(fr.u0+fr.uw), Y(0)+160, Math.round(fr.it.W)); const [h0,h1] = vRange(fr.it); if (h1-h0 > 600) s += dim(X(fr.u0+fr.uw)+90, Y(h0), X(fr.u0+fr.uw)+90, Y(h1), Math.round(h1-h0), true); if (h0 > 0) s += dim(X(fr.u0)-70, Y(0), X(fr.u0)-70, Y(h0), h0, true); });
  // legend + title block
  let ly = Y(0) + 380;
  s += T(X(0), ly, 'ITEMS FACING THIS WALL', 60, '#555', 'start', 800); ly += 90;
  front.forEach((fr,i) => { s += T(X(0), ly + i*85, `${fr.n}  ${esc(fr.it.name)} · ${fr.it.W}×${fr.it.H}${fr.it.loft?'+'+fr.it.loft:''}×${fr.it.D} · ${lam(fr.it.lam).code}`, 55, '#2A2A2A', 'start', 600); });
  if (!front.length) s += T(X(0), ly, 'No Cutlist items face this wall. Side profiles shown in beige.', 55, '#777', 'start', 600);
  s += `<rect x="${W-1900}" y="${Hh-260}" width="1850" height="220" fill="#fff" stroke="#2A2A2A" stroke-width="5"/>` + T(W-1870, Hh-180, 'LayoutKaro · ' + esc(P().name), 58, '#2A0A2C', 'start', 800) + T(W-1870, Hh-90, `${esc(room)} · ${v.t} · ${v.n} · mm · ceiling 3048`, 50, '#555', 'start', 600);
  if (!P().unlocked) s += `<text x="${W/2}" y="${Hh/2}" font-size="${Math.min(W,Hh)/7}" fill="#E0245E" fill-opacity=".10" text-anchor="middle" font-weight="800" transform="rotate(-18 ${W/2} ${Hh/2})">PREVIEW</text>`;
  return s + '</svg>';
}
function drawFront(it, u0, uw, h0, R, X, Y, T){
  const Wd = uw, H = it.H, Lc = lam(it.lam).c, st = '#2A2A2A', hdl = (u,h,len,vert) => R(u, h, vert?14:len, vert?len:14, '#9AA0A6', '#6B6B6B', 2);
  let s = '';
  const shutters = (n, b, top) => { const sw = Wd/Math.max(n,1); for (let i=0;i<n;i++){ s += R(u0+i*sw, b, sw, top-b, Lc, st, 5); s += hdl(i%2===0 ? u0+(i+1)*sw-60 : u0+i*sw+46, (b+top)/2-120, 240, true); } };
  const drawers = (n, b, top, x, w) => { const dh = (top-b)/n; for (let i=0;i<n;i++){ s += R(x, b+i*dh, w, dh, Lc, st, 5) + hdl(x+w/2-100, b+i*dh+dh/2-7, 200); } };
  const shelvesOpen = (n, b, top) => { s += R(u0, b, Wd, top-b, '#EFE7D6', st, 5); for (let i=1;i<=n;i++){ const y = b+(top-b)*i/(n+1); s += R(u0+18, y, Wd-36, 18, Lc, st, 3); } };
  if (it.type==='wardrobe'){
    if (it.slide){ s += R(u0, 0, Wd/2+25, H, Lc, st, 5) + R(u0+Wd/2-25, 0, Wd/2+25, H, Lc, st, 6, 'fill-opacity=".9"') + R(u0, H-50, Wd, 50, '#9AA0A6', st, 3) + hdl(u0+Wd/2-70, H/2-150, 300, true) + hdl(u0+Wd/2+56, H/2-150, 300, true); }
    else shutters(it.sh, 0, H);
    if (it.loft) shutters(Math.max(2,it.sh), H, H+it.loft);
  } else if (it.type==='base'){
    const bm = baseMode(it), b0 = bm === 'floor' ? 0 : 100; s += bm === 'skirt' ? R(u0, 0, Wd, 100, '#2A2A2A', st, 3) : bm === 'legs' ? R(u0+40, 0, 40, 100, '#2A2A2A', st, 3) + R(u0+Wd-80, 0, 40, 100, '#2A2A2A', st, 3) : ''; const dw = it.dr ? (it.sh ? Math.min(Wd, 610) : Wd) : 0;
    if (it.dr) drawers(it.dr, b0, H-40, u0, dw);
    const n = it.dr ? it.sh : Math.max(1,it.sh), sw = (Wd-dw)/Math.max(1,n); for (let i=0;i<n;i++) s += R(u0+dw+i*sw, b0, sw, H-40-b0, Lc, st, 5) + hdl(u0+dw+i*sw+sw/2-90, H-160, 180);
    s += R(u0-20, H-40, Wd+40, 40, '#3A3A40', st, 3);
    if (it.extra==='hob') s += R(u0+Wd/2-450, H+600, 900, 300, '#B9BEC4', st, 4) + R(u0+Wd/2-120, H+900, 240, WALL_MM-H-900, '#B9BEC4', st, 4);
  } else if (it.type==='mandir'){
    drawers(Math.max(1,it.dr), 0, 760, u0, Wd); s += R(u0, 760, Wd, H-760, Lc, st, 5) + R(u0, H-150, Wd, 150, '#D8A63A', st, 4) + R(u0+Wd/2-120, 760, 240, 300, '#D8A63A', st, 3);
  } else if (it.type==='dresser' || it.type==='side' || it.id==='b4'){
    drawers(Math.max(1,it.dr), h0, h0+H, u0, Wd);
    if (it.type==='dresser' || it.id==='b4') s += R(u0+Wd*0.15, h0+H+150, Wd*0.7, 800, '#D5E4EC', st, 5);
  } else if (it.type==='study'){
    s += R(u0, H-25, Wd, 25, Lc, st, 5) + R(u0, 0, 18, H-25, Lc, st, 4) + R(u0+Wd-18, 0, 18, H-25, Lc, st, 4); if (it.dr) s += R(u0+Wd-420, H-175, 400, 150, Lc, st, 4); if (it.shelves) s += R(u0, H+350, Wd, 25, Lc, st, 4);
  } else if (it.type==='bed'){
    s += R(u0, 0, Wd, 1067, Lc, st, 5) + R(u0+10, 0, Wd-20, 450, Lc, st, 5) + R(u0+30, 450, Wd-60, 150, '#FFFFFF', st, 4);
  } else if (it.type==='murphy'){
    s += R(u0, 0, Wd, H, Lc, st, 5) + hdl(u0+Wd*0.25, H*0.45, H*0.2, true) + hdl(u0+Wd*0.75, H*0.45, H*0.2, true) + T(X(u0+Wd/2), Y(H*0.75), 'WALL BED', 60, '#fff', 'middle', 800);
    if (it.desk) s += R(u0+Wd*0.2, 740, Wd*0.6, 30, '#A9733C', st, 4);
  } else if (it.type==='foldtable'){
    s += R(u0, 500, Wd, 262, Lc, st, 5) + R(u0, 740, Wd, 22, '#5A3A1E', st, 3) + R(u0+Wd/2-20, 0, 40, 740, '#9AA0A6', st, 2);
  } else if (it.type==='tv'){
    drawers(1, h0, h0+H*0.45, u0, Wd); shutters(it.sh, h0+H*0.45, h0+H);
    const tw = Math.min(Wd*0.64, 1450); s += R(u0+Wd/2-tw/2, h0+H+250, tw, tw*0.56, '#111317', st, 5);
  } else {
    if (it.sh) shutters(it.sh, h0, h0+H); else shelvesOpen(it.shelves, h0, h0+H);
  }
  return s;
}
