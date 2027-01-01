/* LayoutKaro · Trace · engine (rooms, OCR, AI read)
   Reads an uploaded plan image in the browser: tap inside a room → flood fill finds the walls around it
   (small gaps such as doors are closed first by thickening the dark lines) → the size label inside the box
   is read with Tesseract.js → the scale comes from the labelled rooms, so the user never sets a scale.
   PDFs are drawn with pdf.js. Nothing is uploaded.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const TR = {cv:null, W:0, H:0, dark:null, block:null, r:0, gap:'m', rot:0, fine:0, src:null, rooms:[], ocr:null, worker:null, mode:'tap', sel:null, name:''};
const loadScript = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('could not load ' + src)); document.head.appendChild(s); });

// ---------- image in ----------
async function traceLoadFile(file){
  if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)){
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({data: await file.arrayBuffer()}).promise, page = await pdf.getPage(1), vp = page.getViewport({scale:1});
    const k = Math.min(3, 2000 / Math.max(vp.width, vp.height)), v2 = page.getViewport({scale:k}), c = document.createElement('canvas'); c.width = v2.width; c.height = v2.height;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await page.render({canvasContext:x, viewport:v2}).promise; return traceSetSource(c, file.name);
  }
  const url = URL.createObjectURL(file); try { return await traceLoadUrl(url, file.name); } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
}
function traceLoadUrl(url, name){ return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(traceSetSource(im, name)); im.onerror = () => rej(new Error('This file is not an image we can open.')); im.src = url; }); }
function traceSetSource(src, name){ TR.src = src; TR.name = name || 'plan'; TR.rot = 0; TR.fine = 0; TR.quad = null; TR.pq = null; TR.rooms = []; TR.sel = null; TR.turned = false; traceRender(); traceStraighten(); return true; }
// photos and scans are often a few degrees off: find the angle at which the wall lines run exactly
// across and down (sharpest row + column profile of the dark pixels) and turn the plan by it
function traceSkew(){
  const {W, H} = TR, m = TR.wall || TR.dark, pts = [];
  const step = Math.max(1, Math.round(Math.sqrt(W*H / 250000)));
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (m[y*W+x]) pts.push(x - W/2, y - H/2);
  if (pts.length < 400) return 0;
  const n = Math.ceil(Math.hypot(W, H)) + 4, hx = new Float64Array(n), hy = new Float64Array(n);
  const score = deg => { const a = deg * Math.PI/180, c = Math.cos(a), s = Math.sin(a); hx.fill(0); hy.fill(0);
    for (let i = 0; i < pts.length; i += 2){ const x = pts[i], y = pts[i+1]; hx[(x*c + y*s + n/2) | 0]++; hy[(-x*s + y*c + n/2) | 0]++; }
    let t = 0; for (let i = 0; i < n; i++) t += hx[i]*hx[i] + hy[i]*hy[i]; return t; };
  let best = 0, bs = score(0);
  for (let d = -15; d <= 15; d += .5){ const v = score(d); if (v > bs){ bs = v; best = d; } }
  for (let d = best - .45; d <= best + .45; d += .05){ const v = score(d); if (v > bs * 1.0005){ bs = v; best = d; } }
  return Math.round(best * 10) / 10;   // the lines sit at this angle; turning by it lines them up
}
function traceStraighten(){
  const a = traceSkew(); if (Math.abs(a) < .2) return 0;
  TR.fine = Math.max(-15, Math.min(15, Math.round((TR.fine + a) * 10) / 10)); traceRender();
  setTimeout(() => toast(`Plan straightened by ${Math.abs(a)}°. Change it with Straighten if needed.`), 50);
  return a;
}
// draw the source (turned) into the working canvas, max 1600 px, then find dark lines
function traceRender(){
  const s = TR.src, sw = s.naturalWidth || s.width, sh = s.naturalHeight || s.height, k = Math.min(Math.max(1, 1200 / Math.max(sw, sh)), 1600 / Math.max(sw, sh)); // small photos are enlarged so thin walls and text survive
  const a = (TR.rot + TR.fine) * Math.PI/180, q = ((TR.rot % 180) + 180) % 180 === 90, w0 = sw*k, h0 = sh*k;
  const W = Math.round(Math.abs(w0*Math.cos(a)) + Math.abs(h0*Math.sin(a))), H = Math.round(Math.abs(w0*Math.sin(a)) + Math.abs(h0*Math.cos(a)));
  const c = TR.cv || document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', {willReadFrequently:true});
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.save(); x.translate(W/2, H/2); x.rotate(a); x.drawImage(s, -w0/2, -h0/2, w0, h0); x.restore();
  TR.cv = TR.quad && !TR.pq ? warpQuad(c, TR.quad) : c; TR.W = TR.cv.width; TR.H = TR.cv.height; tracePrep();
}
// ---------- perspective: a plan photographed at an angle ----------
// 3×3 homography taking the unit square corners to q (4 points, TL TR BR BL)
function homography(q){
  const A = [], b = [], src = [[0,0],[1,0],[1,1],[0,1]];
  for (let i = 0; i < 4; i++){ const [x, y] = src[i], [u, v] = q[i];
    A.push([x, y, 1, 0, 0, 0, -u*x, -u*y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v*x, -v*y]); b.push(v); }
  for (let c = 0; c < 8; c++){ let m = c; for (let r = c+1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
    [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
    for (let r = 0; r < 8; r++){ if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f*A[c][k]; b[r] -= f*b[c]; } }
  return b.map((v, i) => v / A[i][i]).concat(1);
}
// straighten the quad q of canvas c into a rectangle (each output pixel looks up its spot in the photo)
function warpQuad(c, q){
  const d = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]), w = Math.round(Math.max(d(q[0], q[1]), d(q[3], q[2]))), h = Math.round(Math.max(d(q[0], q[3]), d(q[1], q[2])));
  const Hm = homography(q), sw = c.width, sh = c.height, si = c.getContext('2d', {willReadFrequently:true}).getImageData(0, 0, sw, sh).data;
  const o = document.createElement('canvas'); o.width = w; o.height = h; const ox = o.getContext('2d', {willReadFrequently:true}), od = ox.createImageData(w, h), D = od.data;
  for (let y = 0; y < h; y++){ const v = (y + .5) / h; for (let x = 0; x < w; x++){ const u = (x + .5) / w, z = Hm[6]*u + Hm[7]*v + Hm[8];
    const sx = (Hm[0]*u + Hm[1]*v + Hm[2]) / z, sy = (Hm[3]*u + Hm[4]*v + Hm[5]) / z, j = (y*w + x)*4;
    const xi = sx | 0, yi = sy | 0; if (xi < 0 || yi < 0 || xi >= sw - 1 || yi >= sh - 1){ D[j] = D[j+1] = D[j+2] = 255; D[j+3] = 255; continue; }
    const fx = sx - xi, fy = sy - yi, i0 = (yi*sw + xi)*4, i1 = i0 + 4, i2 = i0 + sw*4, i3 = i2 + 4;
    for (let k = 0; k < 3; k++) D[j+k] = (si[i0+k]*(1-fx) + si[i1+k]*fx)*(1-fy) + (si[i2+k]*(1-fx) + si[i3+k]*fx)*fy;
    D[j+3] = 255; } }
  ox.putImageData(od, 0, 0); return o;
}
// a first guess for the 4 outer corners: the box around the wall lines (ignoring 1% stray marks on each side)
function guessQuad(){
  const {W, H} = TR, m = TR.wall || TR.dark, cx = new Uint32Array(W), cy = new Uint32Array(H); let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y*W+x]){ cx[x]++; cy[y]++; n++; }
  const cut = (h, L) => { let a = 0, s = 0; while (a < L-1 && (s += h[a]) < n*.01) a++; let b = L-1; s = 0; while (b > 0 && (s += h[b]) < n*.01) b--; return [a, b]; };
  if (!n) return [[0, 0], [W, 0], [W, H], [0, H]];
  const [x0, x1] = cut(cx, W), [y0, y1] = cut(cy, H);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}
function tracePrep(){
  const {W, H} = TR, d = TR.cv.getContext('2d', {willReadFrequently:true}).getImageData(0, 0, W, H).data, g = new Uint8Array(W*H), hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < g.length; i++, j += 4){ const v = (d[j]*299 + d[j+1]*587 + d[j+2]*114)/1000 | 0; g[i] = v; hist[v]++; }
  // Otsu threshold, kept on the dark side for line drawings
  let sum = 0, sB = 0, wB = 0, best = 0, thr = 128; for (let i = 0; i < 256; i++) sum += i*hist[i];
  for (let t = 0; t < 256; t++){ wB += hist[t]; if (!wB) continue; const wF = g.length - wB; if (!wF) break; sB += t*hist[t]; const mB = sB/wB, mF = (sum - sB)/wF, v = wB*wF*(mB - mF)*(mB - mF); if (v > best){ best = v; thr = t; } }
  thr = Math.min(thr, 170); const dark = new Uint8Array(W*H); for (let i = 0; i < g.length; i++) dark[i] = g[i] < thr ? 1 : 0;
  TR.dark = dark; TR.wall = wallMask(dark, W, H); TR.nofill = noFillMask(g, W, H); TR.cache = {}; traceGap(TR.gap);
}
// for plans drawn as grey-filled rooms with white walls: 1 = white (wall gap or outside), after a light blur
function noFillMask(g, W, H){
  const r = Math.max(1, Math.round(Math.max(W, H) * .003)), I = new Float64Array((W+1)*(H+1));
  for (let y = 0; y < H; y++){ let row = 0; for (let x = 0; x < W; x++){ row += g[y*W+x]; I[(y+1)*(W+1)+x+1] = I[y*(W+1)+x+1] + row; } }
  const b = new Uint8Array(W*H), hist = new Uint32Array(256);
  for (let y = 0; y < H; y++){ const y0 = Math.max(0, y-r), y1 = Math.min(H, y+r+1); for (let x = 0; x < W; x++){ const x0 = Math.max(0, x-r), x1 = Math.min(W, x+r+1);
    const v = (I[y1*(W+1)+x1] - I[y0*(W+1)+x1] - I[y1*(W+1)+x0] + I[y0*(W+1)+x0]) / ((x1-x0)*(y1-y0)); b[y*W+x] = v; hist[v|0]++; } }
  let c = 0, p95 = 250; for (let v = 0; v < 256; v++){ c += hist[v]; if (c >= W*H*.95){ p95 = v; break; } }
  const thr = Math.max(150, p95 - 11), out = new Uint8Array(W*H); for (let i = 0; i < W*H; i++) out[i] = b[i] >= thr ? 1 : 0;
  return out;
}
// walls only: drop small, thin dark blobs (letters, numbers, door marks) so text never closes a room off
function wallMask(dark, W, H){
  const out = dark.slice(), seen = new Uint8Array(W*H), q = new Int32Array(W*H), small = Math.max(W, H) * .035;
  for (let s0 = 0; s0 < W*H; s0++){
    if (!dark[s0] || seen[s0]) continue; let h = 0, t = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; q[t++] = s0; seen[s0] = 1;
    while (h < t){ const i = q[h++], x = i % W, y = (i - x)/W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ const xx = x+dx, yy = y+dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy*W+xx; if (dark[j] && !seen[j]){ seen[j] = 1; q[t++] = j; } } }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    // text: short pieces, or long but thin and sparse lines of letters; walls are long and/or solid
    if (Math.max(bw, bh) < small || (Math.min(bw, bh) < small && Math.max(bw, bh) < Math.max(W, H)*.3 && t/(bw*bh) < .62)) for (let k = 0; k < t; k++) out[q[k]] = 0;
  }
  return out;
}
// thicken dark lines by r px (square), using an integral image so it is fast at any r
const GAP_K = {s:.012, m:.024, l:.038, xl:.055};
function traceGap(gap){ TR.gap = gap; TR.cache = TR.cache || {}; const r = Math.max(2, Math.round(Math.max(TR.W, TR.H) * GAP_K[gap])); TR.r = r; TR.block = blockFor(r); }
function blockFor(r, src){
  src = src || 'wall'; const key = src + ':' + TR.W + 'x' + TR.H + ':' + TR.rot + ':' + TR.fine + ':' + r; TR.cache = TR.cache || {}; if (TR.cache[key]) return TR.cache[key];
  const {W, H} = TR, dark = TR[src];
  const I = new Uint32Array((W+1)*(H+1)); for (let y = 0; y < H; y++){ let row = 0; for (let x = 0; x < W; x++){ row += dark[y*W+x]; I[(y+1)*(W+1)+x+1] = I[y*(W+1)+x+1] + row; } }
  const b = new Uint8Array(W*H);
  for (let y = 0; y < H; y++){ const y0 = Math.max(0, y-r), y1 = Math.min(H, y+r+1); for (let x = 0; x < W; x++){ const x0 = Math.max(0, x-r), x1 = Math.min(W, x+r+1); b[y*W+x] = (I[y1*(W+1)+x1] - I[y0*(W+1)+x1] - I[y1*(W+1)+x0] + I[y0*(W+1)+x0]) > 0 ? 1 : 0; } }
  TR.cache[key] = b; return b;
}
// flood fill from a tap; returns the room box in working-canvas px, or null when it leaks out of the plan
// try the chosen gap first; a small room may need a smaller one, a room that runs into the next one a bigger one
function traceFill(px, py){
  const order = ['s','m','l','xl'], i0 = order.indexOf(TR.gap), tries = [order[i0]].concat(order.slice(i0+1), order.slice(0, i0).reverse());
  let first = null;
  for (const g of tries){ const r = Math.max(2, Math.round(Math.max(TR.W, TR.H) * GAP_K[g])), f = fillAt(px, py, blockFor(r), r);
    if (f && !f.leak) return f; if (!first) first = f; }
  return first;
}
// open areas (a passage that runs into the hall, a room with no door frame drawn): the flood fill leaks,
// so look outwards from the tap in the four directions and stop at the first wall or traced room.
function rayBox(px, py){
  const {W, H} = TR, dark = TR.wall, lim = Math.round(Math.max(W, H) * .35);
  const inRoom = (x, y) => TR.rooms.some(r => x >= r.box[0] && x <= r.box[0] + r.box[2] && y >= r.box[1] && y <= r.box[1] + r.box[3]);
  const go = (dx, dy) => { let x = Math.round(px), y = Math.round(py), run = 0;
    for (let i = 0; i < lim; i++){ x += dx; y += dy;
      if (x <= 0 || y <= 0 || x >= W-1 || y >= H-1) return i;
      if (inRoom(x, y)) return i;
      run = dark[y*W + x] ? run + 1 : 0; if (run >= 3) return i - run + 1; }
    return lim; };
  if (inRoom(px, py) || dark[Math.round(py)*W + Math.round(px)]) return null;
  const l = go(-1, 0), rr = go(1, 0), u = go(0, -1), d = go(0, 1);
  if (l + rr < 12 || u + d < 12) return null;
  return [Math.round(px - l), Math.round(py - u), l + rr, u + d];
}
function fillAt(px, py, block, r){
  const {W, H} = TR, dark = TR.wall; px = Math.round(px); py = Math.round(py); let seed = -1, bd = 1e9;
  // nearest open pixel within reach, but never across a thick dark line (a wall); thin text strokes are fine
  const crossesWall = (x1, y1) => { const n = Math.max(Math.abs(x1-px), Math.abs(y1-py)); let run = 0; for (let i = 0; i <= n; i++){ const x = Math.round(px + (x1-px)*i/n), y = Math.round(py + (y1-py)*i/n); if (dark[y*W+x]){ if (++run >= 6) return true; } else run = 0; } return false; };
  const R = Math.round(r*1.5 + 8);
  for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2){ const x = px+dx, y = py+dy, d = dx*dx+dy*dy; if (d >= bd || d > R*R || x < 0 || y < 0 || x >= W || y >= H || block[y*W+x]) continue; if (crossesWall(x, y)) continue; seed = y*W+x; bd = d; }
  if (seed < 0) return null;
  const seen = new Uint8Array(W*H), q = new Int32Array(W*H); let h = 0, t = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0; q[t++] = seed; seen[seed] = 1;
  while (h < t){ const i = q[h++], x = i % W, y = (i - x) / W; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (x === 0 || y === 0 || x === W-1 || y === H-1) return {leak:true};
    const nb = [i-1, i+1, i-W, i+W]; for (const j of nb) if (!seen[j] && !block[j]){ seen[j] = 1; q[t++] = j; } }
  if (n > W*H*0.45) return {leak:true};
  return {fill: n / ((x1-x0+1)*(y1-y0+1)), box: snapBox([Math.max(0, x0-r), Math.max(0, y0-r), Math.min(W, x1+r+1) - Math.max(0, x0-r), Math.min(H, y1+r+1) - Math.max(0, y0-r)], r).box};
}
// ---------- reading the label ----------
const ROOM_WORDS = [[/master|m\.?\s*bed/,'master'],[/kid|child/,'kids'],[/guest/,'guest'],[/bed|b\.?r\b/,'bedroom'],[/kitch|ktch/,'kitchen'],[/hall|living|drawing|lounge/,'living'],[/dining|dinning/,'dining'],
  [/pooja|puja|mandir|prayer/,'pooja'],[/c\.?\s*toilet|common\s*toilet/,'ctoilet'],[/toilet|bath|w\.?c|wash\s*room|t\s*&\s*b/,'toilet'],[/util|wash\b/,'utility'],[/store|stor/,'store'],[/balcon|sit\s*out/,'balcony'],[/dry/,'dry'],
  [/passage|lobby|corridor|pass/,'passage'],[/foyer|entr/,'foyer'],[/study|office/,'study'],[/servant|maid/,'servant'],[/porch|portico/,'portico'],[/parking|car/,'parking'],[/stair/,'stair'],[/terrace/,'terrace']];
// a feet-inch token, forgiving the usual reading slips: 10'0" · 10°0" · 100" (= 10'0") · 80" (= 8'0") · 4'3
function ftTok(tok){
  const t = tok.replace(/[\s-]/g, '').replace(/^["']+|'+$/g, m => m.includes("'") && /\d'$/.test(tok.trim()) ? m : '');
  const t2 = t.replace(/^(\d{1,2}'\d{1,2})'$/, '$1"'); // 4'5' = 4'5"
  let m = t2.match(/^(\d{1,2})'(\d{1,2}(?:\.\d+)?)"?$/); if (m && +m[2] < 12) return (+m[1])*12 + (+m[2]);
  m = t.match(/^(\d{1,2})'"?$/); if (m) return (+m[1])*12;
  m = t.match(/^(\d)(\d\d)"?$/); if (m && +m[1] >= 3 && +m[2] < 12) return (+m[1])*12 + (+m[2]);   // 910" = 9'10"
  m = t.match(/^(\d\d)(\d\d)"?$/); if (m && +m[2] < 12 && +m[1] <= 40) return (+m[1])*12 + (+m[2]); // 1210" = 12'10"
  m = t.match(/^(\d{1,2})(\d)"?$/); if (m && +m[1] >= 3) return (+m[1])*12 + (+m[2]);
  m = t.match(/^(\d{1,2})7(\d{1,2})"$/); if (m && +m[2] < 12) return (+m[1])*12 + (+m[2]);
  return NaN;
}
function parseLabel(text){
  const t = String(text||'').replace(/[’′‘`´°º]/g, "'").replace(/[”″“]|''/g, '"').replace(/\s+/g, ' '), low = t.toLowerCase(), out = {};
  for (const [re, ty] of ROOM_WORDS) if (re.test(low)){ out.type = ty; break; }
  const ok = v => v >= 24 && v <= 480;
  for (const m of t.matchAll(/([\d'". -]{1,10}?)\s*[xX×*]\s*([\d'". -]{1,10})/g)){
    if (/['"]/.test(m[0])){ const ta = m[1].trim(), tb = m[2].trim().split(' ')[0]; let a = ftTok(ta), b = ftTok(tb);
      if (isNaN(a) && /^\d{1,2}$/.test(ta) && +ta <= 40) a = +ta*12; if (isNaN(b) && /^\d{1,2}$/.test(tb) && +tb <= 40) b = +tb*12;
      if (ok(a) && ok(b)){ out.size = [a, b]; break; } }
    else { const a = parseFloat(m[1]), b = parseFloat(m[2]); if (a && b){ const f = a < 15 && b < 15 ? 39.37 : (a >= 500 ? 1/25.4 : 12); if (ok(a*f) && ok(b*f)){ out.size = [a*f, b*f]; break; } } }
  }
  return out;
}
function ensureOcr(){
  if (TR.ocr === false) return Promise.resolve(null);
  if (!TR.workerP) TR.workerP = loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js').then(() => Tesseract.createWorker('eng')).then(async w => { await w.setParameters({tessedit_pageseg_mode:'11'}); TR.worker = w; TR.ocr = true; return w; })
    .catch(e => { console.warn('[LayoutKaro] label reader unavailable', e); TR.ocr = false; return null; });
  return TR.workerP;
}
// one label at a time: the reader is a single worker
let ocrQueue = Promise.resolve();
function readRoomLabel(room){ const job = ocrQueue.then(() => readOne(room)); ocrQueue = job.catch(() => null); return job; }
async function readOne(room){
  const w = await ensureOcr(); if (!w) return null;
  // crop inside the walls (they confuse the reader), enlarge, white margin
  const inset = Math.min(TR.r * .7, room.box[2]*.15, room.box[3]*.15), x = room.box[0] + inset, y = room.box[1] + inset, bw = room.box[2] - inset*2, bh = room.box[3] - inset*2;
  const k = Math.max(1.5, Math.min(3, 600 / Math.max(bw, bh))), c = document.createElement('canvas'); c.width = Math.round(bw*k) + 40; c.height = Math.round(bh*k) + 40;
  const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.imageSmoothingEnabled = true; cx.drawImage(TR.cv, x, y, bw, bh, 20, 20, c.width - 40, c.height - 40);
  let r = await w.recognize(c), lab = parseLabel(r.data.text); room.ocrText = r.data.text;
  for (const deg of [90, 270]){ if (lab.size) break; const r2 = await w.recognize(turned(c, deg, 1)), l2 = parseLabel(r2.data.text); room.ocrText += ' || ' + r2.data.text; if (l2.size || l2.type) lab = {type: lab.type || l2.type, size: l2.size}; }
  if (!lab.size){ await w.setParameters({tessedit_pageseg_mode:'6'}); const r2 = await w.recognize(c); await w.setParameters({tessedit_pageseg_mode:'11'}); room.ocrText += ' || ' + r2.data.text; const l2 = parseLabel(r2.data.text); lab = {type: lab.type || l2.type, size: l2.size}; }
  return lab;
}
// ---------- scale + plan ----------
// ---------- automatic: every closed room on the plan ----------
const rFor = g => Math.max(2, Math.round(Math.max(TR.W, TR.H) * GAP_K[g]));
// move each side of a box out to the wall face: the first line (inside → out) that is mostly dark
function snapBox(box, r){
  const {W, H} = TR, dark = TR.wall; let [x0, y0, w, h] = box, x1 = x0 + w, y1 = y0 + h, found = 0;
  const colDark = (x, a, b) => { let n = 0, t = 0; for (let y = Math.round(a); y < b; y += 2){ t++; n += dark[y*W + x]; } return t ? n/t : 0; };
  const rowDark = (y, a, b) => { let n = 0, t = 0; for (let x = Math.round(a); x < b; x += 2){ t++; n += dark[y*W + x]; } return t ? n/t : 0; };
  const my0 = y0 + h*.15, my1 = y1 - h*.15, mx0 = x0 + w*.15, mx1 = x1 - w*.15, R = r + 10;
  for (let x = Math.min(W-1, Math.round(x0 + r)); x >= Math.max(0, x0 - R); x--) if (colDark(x, my0, my1) > .55){ x0 = x + 1; found++; break; }
  for (let x = Math.max(0, Math.round(x1 - r)); x < Math.min(W, x1 + R); x++) if (colDark(x, my0, my1) > .55){ x1 = x; found++; break; }
  for (let y = Math.min(H-1, Math.round(y0 + r)); y >= Math.max(0, y0 - R); y--) if (rowDark(y, mx0, mx1) > .55){ y0 = y + 1; found++; break; }
  for (let y = Math.max(0, Math.round(y1 - r)); y < Math.min(H, y1 + R); y++) if (rowDark(y, mx0, mx1) > .55){ y1 = y; found++; break; }
  return {box:[x0, y0, x1 - x0, y1 - y0], walls:found};
}
// open areas fully closed in by lines (after door gaps are bridged), with a row-span "rectangle-ness"
function components(r, src){
  const {W, H} = TR, block = blockFor(r, src), lab = new Int32Array(W*H), q = new Int32Array(W*H), out = []; let id = 0;
  for (let s0 = 0; s0 < W*H; s0++){
    if (block[s0] || lab[s0]) continue; id++; let h = 0, t = 0, n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, edge = false; q[t++] = s0; lab[s0] = id;
    while (h < t){ const i = q[h++], x = i % W, y = (i - x)/W; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x === 0 || y === 0 || x === W-1 || y === H-1) edge = true;
      if (x > 0 && !block[i-1] && !lab[i-1]){ lab[i-1] = id; q[t++] = i-1; } if (x < W-1 && !block[i+1] && !lab[i+1]){ lab[i+1] = id; q[t++] = i+1; }
      if (y > 0 && !block[i-W] && !lab[i-W]){ lab[i-W] = id; q[t++] = i-W; } if (y < H-1 && !block[i+W] && !lab[i+W]){ lab[i+W] = id; q[t++] = i+W; } }
    if (edge || n < 40) continue;
    out.push({id, n, b:[x0, y0, x1 - x0 + 1, y1 - y0 + 1]});
  }
  const big = Math.max(W, H);
  return out.filter(c => { const [x, y, w, h] = c.b, rw = w + 2*r, rh = h + 2*r;
      return Math.min(rw, rh) > big*.045 && rw*rh < W*H*.4 && Math.max(rw, rh)/Math.min(rw, rh) < 6; })
    .map(c => { const [x, y, w, h] = c.b; let span = 0; for (let yy = y; yy < y + h; yy++){ let a = -1, b = -1; for (let xx = x; xx < x + w; xx++) if (lab[yy*W+xx] === c.id){ if (a < 0) a = xx; b = xx; } if (a >= 0) span += b - a + 1; }
      return {box:[x - r, y - r, w + 2*r, h + 2*r], rect: span / (w*h)}; });
}
// a wall line running across the inside of a box means it is two rooms, not one
function hasInnerWall(box, r, src){
  const {W} = TR, dark = TR[src || 'wall'], [x0, y0, w, h] = box.map(Math.round), m = r + 6;
  for (let y = y0 + m; y < y0 + h - m; y += 2){ let n = 0, t = 0; for (let x = x0 + 4; x < x0 + w - 4; x += 2){ t++; n += dark[y*W+x]; } if (t && n/t > .55) return true; }
  for (let x = x0 + m; x < x0 + w - m; x += 2){ let n = 0, t = 0; for (let y = y0 + 4; y < y0 + h - 4; y += 2){ t++; n += dark[y*W+x]; } if (t && n/t > .55) return true; }
  return false;
}
const FILL_K = [.004, .008, .014, .022];
function traceAuto(){
  const pick = (src) => {
    const rooms = [], overlaps = b => rooms.some(a => { const ix = Math.max(0, Math.min(a[0]+a[2], b[0]+b[2]) - Math.max(a[0], b[0])), iy = Math.max(0, Math.min(a[1]+a[3], b[1]+b[3]) - Math.max(a[1], b[1])); return ix*iy > .3*Math.min(a[2]*a[3], b[2]*b[3]); });
    // small gaps first: a room that is already closed keeps its exact shape; rooms joined through a door separate at a bigger gap
    const radii = src === 'wall' ? ['s','m','l','xl'].map(rFor) : FILL_K.map(k => Math.max(2, Math.round(Math.max(TR.W, TR.H) * k)));
    for (const r of radii) components(r, src).forEach(c => { if (c.rect < .78) return;
      const sb = src === 'wall' ? snapBox(c.box, r) : {box:c.box, walls:4}; if (sb.walls < 3 || sb.box[2] < 20 || sb.box[3] < 20) return;
      if (hasInnerWall(sb.box, r, src === 'wall' ? 'wall' : 'nofill') || overlaps(sb.box)) return; rooms.push(sb.box); });
    return rooms;
  };
  const a = pick('wall'), b = pick('nofill'); TR.style = b.length > a.length ? 'fill' : 'line';
  return (b.length > a.length ? b : a).sort((p, q) => (p[1] - q[1]) || (p[0] - q[0]));
}
// read every label on the plan, upright and then turned a quarter each way (many plans print room names sideways),
// and give each room the text that sits inside it
function turned(src, deg, k){
  const W = src.width, H = src.height, c = document.createElement('canvas'), q = deg % 180 !== 0; c.width = Math.round((q ? H : W)*k); c.height = Math.round((q ? W : H)*k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = true;
  x.translate(c.width/2, c.height/2); x.rotate(deg*Math.PI/180); x.drawImage(src, -W*k/2, -H*k/2, W*k, H*k); return c;
}
// a point on the turned image back on the plan
function unturn(px, py, deg, k){ const W = TR.W, H = TR.H; px /= k; py /= k; if (deg === 90) return [py, H - px]; if (deg === 270) return [W - py, px]; return [px, py]; }
const linesOf = d => (d.lines && d.lines.length ? d.lines : (d.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => p.lines || []))) || [];
async function readAllLabels(){
  const w = await ensureOcr(); if (!w) return false;
  const k = Math.max(1, Math.min(2.5, 2400 / Math.max(TR.W, TR.H)));
  TR.rooms.forEach(room => { room.texts = []; room.ocrText = ''; });
  for (const deg of [0, 90, 270]){
    const todo = TR.rooms.filter(r => !r.size); if (!todo.length) break;
    if (deg) TR.busy = `Reading sideways labels (${todo.length} rooms left)…`, (S.screen === 'plan' && renderPlan());
    const d = (await w.recognize(turned(TR.cv, deg, k))).data, per = new Map();
    linesOf(d).forEach(l => { const bb = l.bbox, [cx, cy] = unturn((bb.x0 + bb.x1)/2, (bb.y0 + bb.y1)/2, deg, k);
      const room = todo.find(o => cx > o.box[0] && cx < o.box[0] + o.box[2] && cy > o.box[1] && cy < o.box[1] + o.box[3]); if (room){ if (!per.has(room)) per.set(room, []); per.get(room).push(l.text); } });
    per.forEach((texts, room) => { const lab = parseLabel(texts.join(' ')); room.ocrText += (room.ocrText ? ' || ' : '') + texts.join(' | '); if (lab.size || !room.type || room.name.startsWith('Room ')) applyLabel(room, lab); });
  }
  TR.rooms.forEach(r => { if (!r.size) r.st = 'need'; });
  return true;
}
// the size read must match the room's shape; near-square rooms take either way round
function applyLabel(room, lab){
  if (lab && lab.type){ room.type = lab.type; room.name = ROOM_TYPE[room.type].l.split(' /')[0]; }
  if (lab && lab.size){ const a = Math.max(...lab.size)/Math.min(...lab.size), b = Math.max(room.box[2], room.box[3])/Math.min(room.box[2], room.box[3]);
    if (Math.abs(Math.log(a/b)) < .35){ room.size = lab.size; room.st = 'read'; return true; } }
  if (!room.size) room.st = 'need'; return false;
}
// ---------- scale: separate across and down, so a photo taken a little off-square still fits ----------
function traceScale(){
  const xs = [], ys = [], sized = TR.rooms.filter(r => r.size);
  if (!sized.length) return null;
  const orient = (r, sx, sy) => { const [A, B] = r.size, [w, h] = [r.box[2], r.box[3]]; if (!sx) return (w >= h) === (A >= B) ? [A, B] : [B, A];
    return Math.abs(w*sx - A) + Math.abs(h*sy - B) <= Math.abs(w*sx - B) + Math.abs(h*sy - A) ? [A, B] : [B, A]; };
  const med = a => { const s = a.slice().sort((p, q) => p - q); return s[Math.floor(s.length/2)]; };
  sized.filter(r => Math.max(r.box[2], r.box[3])/Math.min(r.box[2], r.box[3]) >= 1.12).forEach(r => { const [A, B] = orient(r); xs.push(A/r.box[2]); ys.push(B/r.box[3]); });
  let sx = xs.length ? med(xs) : null, sy = ys.length ? med(ys) : null;
  if (!sx){ sized.forEach(r => { const [A, B] = orient(r); xs.push(A/r.box[2]); ys.push(B/r.box[3]); }); sx = med(xs); sy = med(ys); }
  // square rooms: pick the way round that fits, then the final median over all
  const X = [], Y = []; sized.forEach(r => { const [A, B] = orient(r, sx, sy); X.push(A/r.box[2]); Y.push(B/r.box[3]); });
  sx = med(X); sy = med(Y); if (Math.abs(Math.log(sx/sy)) > .25){ const m = Math.sqrt(sx*sy); sx = sy = m; } // very different = a bad read; use one scale
  return {sx, sy, orient:r => orient(r, sx, sy), n:sized.length};
}
// Clean walls: every room edge becomes a wall centre line (edge ± half a 4½" wall). Lines closer than `tol`
// are merged into one (weighted by the wall length), so neighbours share a single wall, nearly-touching rooms
// close their slivers and rooms in a row end on the same line. Small differences from printed sizes are accepted.
function snapWallLines(rs, tol){
  const t = 4.5;
  for (const ax of [0, 1]){
    const o = 1 - ax, E = [];
    rs.forEach(r => { E.push({r, side: 0, v: r.r[ax] - t/2, w: r.r[2+o]}); E.push({r, side: 1, v: r.r[ax] + r.r[2+ax] + t/2, w: r.r[2+o]}); });
    E.sort((a, b) => a.v - b.v);
    const groups = [];
    E.forEach(e => { const g = groups[groups.length - 1]; if (g && e.v - g[0].v <= tol) g.push(e); else groups.push([e]); });
    groups.forEach(g => { const W = g.reduce((s, e) => s + e.w, 0), m = Math.round(g.reduce((s, e) => s + e.v * e.w, 0) / W * 2) / 2; g.forEach(e => { e.line = m; e.g = g; }); });
    rs.forEach(r => {
      const a = E.find(e => e.r === r && e.side === 0), b = E.find(e => e.r === r && e.side === 1);
      if (a.g === b.g || b.line - a.line - t < 12) return;      // a room thinner than the tolerance keeps its own edges
      r.r[ax] = a.line + t/2; r.r[2+ax] = b.line - a.line - t;
    });
  }
}
function traceToPlan(){
  const k = traceScale(); if (!k) throw new Error('Type the size of at least one room.');
  let rs = TR.rooms.map(r => { let x = r.box[0]*k.sx, y = r.box[1]*k.sy, w = r.box[2]*k.sx, h = r.box[3]*k.sy;
    if (r.size){ const [W2, H2] = k.orient(r); x += (w - W2)/2; y += (h - H2)/2; w = W2; h = H2; }
    return {type:r.type, name:r.name, r:[x, y, w, h], fixedSize: !!r.size}; });
  const x0 = Math.min(...rs.map(r => r.r[0])), y0 = Math.min(...rs.map(r => r.r[1]));
  rs.forEach(r => { r.r[0] = Math.round((r.r[0] - x0 + 9)*2)/2; r.r[1] = Math.round((r.r[1] - y0 + 9)*2)/2; r.r[2] = Math.round(r.r[2]*2)/2; r.r[3] = Math.round(r.r[3]*2)/2; });
  snapWallLines(rs, TR.rooms.some(r => r.src === 'ai') ? 14 : 9);
  return rs;
}
// once the scale is known: a size that disagrees with the drawing is usually a reading slip (10'0" read as 10'07).
// try the usual slips; if none fits, flag the room so the user checks it. Rooms with no label get a type from their size.
function reconcileReads(){
  const k = traceScale(); if (!k) return;
  TR.rooms.forEach(r => {
    const pw = r.box[2]*k.sx, ph = r.box[3]*k.sy, area = pw*ph/144;
    if (!r.size){ if (r.name.startsWith('Room ')){ r.type = area < 32 ? 'toilet' : area < 55 ? 'store' : area < 90 ? 'study' : 'bedroom'; r.name = ROOM_TYPE[r.type].l.split(' /')[0]; } return; }
    if (r.st === 'typed' || r.src === 'ai') return;
    const [A, B] = k.orient(r), fix = (v, p) => { const alts = [v]; if (v % 12 === 7) alts.push(v - 7); return alts.reduce((best, a) => Math.abs(a - p) < Math.abs(best - p) ? a : best, v); };
    const A2 = fix(A, pw), B2 = fix(B, ph), ok = Math.abs(A2 - pw)/pw < .07 && Math.abs(B2 - ph)/ph < .07;
    r.size = [A2, B2]; r.st = ok ? 'read' : 'check';
  });
}

// ---------- AI reading (Claude): rooms, printed sizes and rough boxes in one go ----------
let aiState = null;
function aiReady(){ if (!aiState) aiState = LK.api.aiStatus().then(s => !!(s && s.ok)).catch(() => false); return aiState; }
const iou = (a, b) => { const ix = Math.max(0, Math.min(a[0]+a[2], b[0]+b[2]) - Math.max(a[0], b[0])), iy = Math.max(0, Math.min(a[1]+a[3], b[1]+b[3]) - Math.max(a[1], b[1])), I = ix*iy; return I / (a[2]*a[3] + b[2]*b[3] - I || 1); };
async function traceAI(){
  const k = Math.min(1, 1200 / Math.max(TR.W, TR.H)), c = document.createElement('canvas'); c.width = Math.round(TR.W*k); c.height = Math.round(TR.H*k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(TR.cv, 0, 0, c.width, c.height);
  const out = await LK.api.readPlanAI({image: c.toDataURL('image/jpeg', .9).split(',')[1], mediaType:'image/jpeg', w:c.width, h:c.height});
  const sx = TR.W / c.width, sy = TR.H / c.height;
  TR.aiInfo = {model: out.model, usage: out.usage, door: out.main_door_side, turn: +out.turn || 0};
  return (out.rooms || []).map((r, i) => {
    const b = r.box || {}, x0 = Math.min(b.x0, b.x1)*sx, y0 = Math.min(b.y0, b.y1)*sy, box = [x0, y0, Math.abs(b.x1 - b.x0)*sx, Math.abs(b.y1 - b.y0)*sy];
    if (!(box[2] > 8 && box[3] > 8)) return null;
    // the AI's box is approximate: when the drawing itself gives a closed room in the same place, use that edge instead
    let best = box; try { const f = traceFill(box[0] + box[2]/2, box[1] + box[3]/2); if (f && f.box && iou(f.box, box) > .6) best = f.box; } catch (e) {}
    const lab = parseLabel(r.size_label || ''), type = ROOM_TYPE[r.type] ? r.type : (lab.type || 'bedroom');
    return {id:'a' + i + Math.random().toString(36).slice(2, 6), box:best, type, name:(r.name || ROOM_TYPE[type].l).replace(/\s+/g, ' ').trim().slice(0, 28), st: lab.size ? 'read' : 'need', size: lab.size || null, src:'ai', label:r.size_label};
  }).filter(Boolean);
}
