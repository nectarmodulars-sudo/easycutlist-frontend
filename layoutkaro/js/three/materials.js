/* LayoutKaro · 3D materials
   Basic and Realistic looks. Realistic textures are drawn in code (wood grain, planks, fabric), no image downloads.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const has3D = !!(window.THREE && THREE.OrbitControls);
function M(c, o){ return new THREE.MeshStandardMaterial(Object.assign({color:c, roughness:.7}, o||{})); }
let real = true;
const MATS = {};
// procedural textures (no image downloads): wood grain, planks, fabric, paint
function ctex(w, h, draw, rep){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (rep) t.repeat.set(rep[0], rep[1]); return t;
}
let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
function shade(hex, f){ const n = parseInt(hex.slice(1),16), c = [n>>16, (n>>8)&255, n&255].map(v => Math.max(0, Math.min(255, Math.round(v*f)))); return `rgb(${c[0]},${c[1]},${c[2]})`; }
function grain(ctx, w, h, base, lines){
  ctx.fillStyle = base; ctx.fillRect(0,0,w,h);
  for (let i=0;i<(lines||160);i++){
    const y = rnd()*h, a = .04 + rnd()*.12, amp = 1 + rnd()*4, f = .004 + rnd()*.01;
    ctx.strokeStyle = rnd() < .5 ? `rgba(40,20,5,${a})` : `rgba(255,240,220,${a*0.6})`; ctx.lineWidth = .6 + rnd()*1.8; ctx.beginPath();
    for (let x=0;x<=w;x+=8){ const yy = y + Math.sin(x*f + i)*amp; x ? ctx.lineTo(x,yy) : ctx.moveTo(x,yy); } ctx.stroke();
  }
}
function noise(ctx, w, h, base, amt){
  ctx.fillStyle = base; ctx.fillRect(0,0,w,h); const d = ctx.getImageData(0,0,w,h);
  for (let i=0;i<d.data.length;i+=4){ const n = (rnd()-.5)*amt; d.data[i]+=n; d.data[i+1]+=n; d.data[i+2]+=n; } ctx.putImageData(d,0,0);
}
function planks(ctx, w, h){
  const rows = 8, rh = h/rows;
  for (let r=0;r<rows;r++){ const off = (r%3)*w/3; for (let k=-1;k<3;k++){ const x = off + k*w/2.2;
    const f = .85 + rnd()*.3; ctx.save(); ctx.beginPath(); ctx.rect(x, r*rh, w/2.2, rh); ctx.clip();
    grain(ctx, w, h, shade('#B98A5E', f), 40); ctx.restore(); ctx.strokeStyle = 'rgba(60,35,15,.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(x, r*rh, w/2.2, rh); } }
}
function weave(ctx, w, h, base){ noise(ctx, w, h, base, 26); ctx.strokeStyle = 'rgba(0,0,0,.06)'; for (let i=0;i<w;i+=3){ ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i,h); ctx.stroke(); } for (let j=0;j<h;j+=3){ ctx.beginPath(); ctx.moveTo(0,j); ctx.lineTo(w,j); ctx.stroke(); } }
const TM = (map, o) => new THREE.MeshStandardMaterial(Object.assign({color:'#ffffff', map, roughness:.6}, o||{}));
let MAT = null;
function mats(){ MAT = MATS[real ? 'r' : 'b']; if (MAT) return MAT; if (real){ MATS.r = MAT = realMats(); return MAT; } MATS.b = MAT = {
  car: M('#E9E2D3'), steel: M('#B9BEC4',{metalness:.6,roughness:.3}), black: M('#1D1D20',{roughness:.4}), granite: M('#2E2E33',{roughness:.3}),
  sheet: M('#EDEBE6',{roughness:.95}), pillow: M('#FFFFFF',{roughness:.95}), fabric: M('#5E6E7E',{roughness:.95}),
  gold: M('#D8A63A',{metalness:.5,roughness:.35}), screen: M('#0E1116',{roughness:.2}), mirror: M('#C9DCE6',{roughness:.12}),
  wallIn: M('#EEEAE2'), floor: M('#8F8677'), wood: M('#B98A5E',{roughness:.6}), plank: M('#9C7048'), grass: M('#5E8C3A',{roughness:1}), paving: M('#9A9A9A',{roughness:.95}), step: M('#B5B2AC'), cap: M('#3A3A40'), tileW: M('#D8DDE2'), tile: M('#7D7466'), floor2: M('#3A3A40'), loose: M('#8A8A92',{roughness:.9}), fridge: M('#D6D9DD',{metalness:.3,roughness:.4}), glass: M('#9CC9EE',{transparent:true,opacity:.35})
}; return MAT; }
function realMats(){
  const b = MATS.b || (real = false, mats()); real = true;
  return Object.assign({}, b, {
    car: TM(ctex(256,256,(c,w,h)=>noise(c,w,h,'#ECE6DA',10)), {roughness:.8}),
    wallIn: TM(ctex(256,256,(c,w,h)=>noise(c,w,h,'#E4DCCF',8),[4,4]), {roughness:.95}),
    wood: TM(ctex(1024,1024,(c,w,h)=>planks(c,w,h),[7,7]), {roughness:.45}),
    plank: M('#9C7048',{transparent:true,opacity:0}),
    fabric: TM(ctex(256,256,(c,w,h)=>weave(c,w,h,'#6B7A88'),[2,2]), {roughness:1}),
    sheet: TM(ctex(256,256,(c,w,h)=>weave(c,w,h,'#F1EEE8'),[3,3]), {roughness:1}),
    pillow: TM(ctex(128,128,(c,w,h)=>weave(c,w,h,'#FBFAF7'),[2,2]), {roughness:1}),
    loose: TM(ctex(256,256,(c,w,h)=>weave(c,w,h,'#7E8C99'),[2,2]), {roughness:1}),
    looseWood: TM(ctex(512,512,(c,w,h)=>grain(c,w,h,'#6E4A2E')), {roughness:.5}),
    rug: TM(ctex(512,512,(c,w,h)=>{ weave(c,w,h,'#C9B79A'); c.strokeStyle='rgba(120,60,40,.6)'; c.lineWidth=10; c.strokeRect(24,24,w-48,h-48); c.lineWidth=3; c.strokeRect(48,48,w-96,h-96); }), {roughness:1}),
    curtain: TM(ctex(256,256,(c,w,h)=>{ weave(c,w,h,'#E4D8C4'); for (let x=0;x<w;x+=16){ const g=c.createLinearGradient(x,0,x+16,0); g.addColorStop(0,'rgba(0,0,0,.10)'); g.addColorStop(.5,'rgba(255,255,255,.08)'); g.addColorStop(1,'rgba(0,0,0,.10)'); c.fillStyle=g; c.fillRect(x,0,16,h);} }), {roughness:1, side:THREE.DoubleSide}),
    door: TM(ctex(512,512,(c,w,h)=>grain(c,w,h,'#8A5A34')), {roughness:.5}),
    frame: M('#F4F2EE',{roughness:.5}), skirt: M('#E9E4DA',{roughness:.6}), leaf: M('#4E7A3A',{roughness:.8}), pot: M('#B4673E',{roughness:.7}),
    ceiling: M('#F7F5F1',{roughness:1, side:THREE.DoubleSide}), lamp: new THREE.MeshBasicMaterial({color:'#FFF6E0'}),
    steel: M('#C4C9CF',{metalness:.85,roughness:.25}), granite: TM(ctex(256,256,(c,w,h)=>{ noise(c,w,h,'#2C2C31',40); for (let i=0;i<400;i++){ c.fillStyle=`rgba(255,255,255,${rnd()*.25})`; c.fillRect(rnd()*w,rnd()*h,1.5,1.5);} }), {roughness:.18}),
    glass: new THREE.MeshPhysicalMaterial({color:'#CFE6F5', transparent:true, opacity:.22, roughness:.05, metalness:0}),
    fridge: M('#D9DCE0',{metalness:.6,roughness:.3})
  });
}
const lamMat = {};
// wood laminate: grain across ('h') or up and down ('v')
function lamGrain(ctx, w, h, l){ if (l.wood !== 'v') return grain(ctx, w, h, l.c); ctx.save(); ctx.translate(w, 0); ctx.rotate(Math.PI/2); grain(ctx, h, w, l.c); ctx.restore(); }
const WOODY = {'GRN-1220':1, 'GRN-880':1};
function LM(code){
  const k = (real ? 'r:' : 'b:') + code;
  if (!lamMat[k]){
    const c = lam(code).c;
    if (!real) lamMat[k] = M(c, {roughness:.55});
    else if (lam(code).wood) lamMat[k] = TM(ctex(512,512,(x,w,h)=>lamGrain(x,w,h,lam(code))), {roughness:.5});
    else if (WOODY[code]) lamMat[k] = TM(ctex(512,512,(x,w,h)=>grain(x,w,h,c)), {roughness:.45});
    else if (code==='ROY-330') lamMat[k] = new THREE.MeshPhysicalMaterial({color:c, roughness:.12, clearcoat:1, clearcoatRoughness:.08});
    else lamMat[k] = TM(ctex(256,256,(x,w,h)=>noise(x,w,h,c,9)), {roughness:.5});
  }
  return lamMat[k];
}
