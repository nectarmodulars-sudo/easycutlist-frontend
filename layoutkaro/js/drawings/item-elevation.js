/* LayoutKaro · item elevation
   Front and internal elevation of one item (used in the editor).
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function elevation(it, internal){
  const isBed = it.type==='bed', T = 18;
  const W = it.W, H = isBed ? it.D : (it.type==='foldtable' ? 762 : it.H + (it.loft||0)), body = it.H, pad = 160;
  const sc = 560/Math.max(W, H*0.9), vw = W*sc + pad*2, vh = H*sc + pad*1.6;
  const X = v => pad + v*sc, Y = v => pad*0.6 + (H - v)*sc, L = lam(it.lam).c;
  let s = `<svg viewBox="0 0 ${vw} ${vh}" xmlns="http://www.w3.org/2000/svg" font-family="JetBrains Mono, monospace" font-size="${Math.round(vw/42)}">`;
  const rect = (x,y,w,h,f,st,ex) => `<rect x="${X(x)}" y="${Y(y+h)}" width="${w*sc}" height="${h*sc}" fill="${f}" stroke="${st||'#2A2A2A'}" stroke-width="1.2" ${ex||''}/>`;
  const line = (x1,y1,x2,y2,c,d) => `<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}" stroke="${c||'#2A2A2A'}" stroke-width="1.2" ${d?'stroke-dasharray="6 4"':''}/>`;
  const txt = (x,y,t,c) => `<text x="${x}" y="${y}" text-anchor="middle" fill="${c||'#2A2A2A'}">${t}</text>`;
  s += `<line x1="${X(0)}" y1="${Y(H)-28}" x2="${X(W)}" y2="${Y(H)-28}" stroke="#C98A12"/><text x="${X(W/2)}" y="${Y(H)-34}" text-anchor="middle" fill="#C98A12">${W}</text>`;
  s += `<line x1="${X(0)-28}" y1="${Y(0)}" x2="${X(0)-28}" y2="${Y(H)}" stroke="#C98A12"/><text transform="translate(${X(0)-36} ${Y(H/2)}) rotate(-90)" text-anchor="middle" fill="#C98A12">${H}</text>`;
  if (isBed){
    s += rect(0,0,W,H,'#EDEBE6') + rect(0,H-80,W,80,L) + rect(60,H-420,W/2-90,260,'#FFFFFF') + rect(W/2+30,H-420,W/2-90,260,'#FFFFFF');
    if (it.hyd) s += line(0,H*0.35,W,H*0.35,'#888',true) + txt(X(W/2), Y(H*0.35)-8, 'hydraulic lift-up panel', '#666');
    return s + txt(X(W/2), Y(0)+34, 'TOP VIEW · ' + (internal ? 'storage below mattress' : 'mattress ' + (W-20) + ' × ' + (it.D-100))) + '</svg>';
  }
  if (it.type==='murphy'){
    s += rect(0,0,W,body,internal?'#F3EEE4':L);
    if (internal){ s += rect(T,T,W-2*T,body-2*T,'#FFFFFF','#888','stroke-dasharray="6 4"') + txt(X(W/2), Y(body/2), 'bed frame + mattress (folded)', '#666') + rect(0,0,T,body,'#D9CDB5') + rect(W-T,0,T,body,'#D9CDB5'); }
    else { s += rect(W*0.25-6, body*0.35, 12, body*0.3, '#B9BEC4') + rect(W*0.75-6, body*0.35, 12, body*0.3, '#B9BEC4') + txt(X(W/2), Y(body*0.8), 'WALL BED · folded', '#FFF'); if (it.desk) s += rect(W*0.2, 740, W*0.6, 30, '#A9733C') + txt(X(W/2), Y(800), 'fold-down desk', '#FFF'); }
    return s + txt(X(W/2), Y(0)+34, internal ? 'INTERNAL · mechanism both sides' : 'FRONT ELEVATION · ' + lam(it.lam).code) + '</svg>';
  }
  if (it.type==='foldtable'){
    s += rect(0,500,W,262,L) + rect(0,740,W,22,'#5A3A1E') + line(W/2,0,W/2,740,'#777') + txt(X(W/2), Y(620), internal ? 'brackets fold flat (6")' : 'TABLE OPEN · folds to 6"', '#FFF');
    return s + txt(X(W/2), Y(0)+34, 'FOLDING DINING · ' + lam(it.lam).code) + '</svg>';
  }
  const parts = [[0, body]]; if (it.loft) parts.push([body, body+it.loft]);
  parts.forEach(([yb, yt], pi) => {
    const loft = pi===1;
    if (internal){
      s += rect(0,yb,W,yt-yb,'#F3EEE4') + rect(0,yb,T,yt-yb,'#D9CDB5') + rect(W-T,yb,T,yt-yb,'#D9CDB5') + rect(0,yb,W,T,'#D9CDB5') + rect(0,yt-T,W,T,'#D9CDB5');
      if (loft) s += txt(X(W/2), Y((yb+yt)/2)+4, 'LOFT · open storage', '#666');
      else if (it.type==='wardrobe'){
        const mid = W/2; s += rect(mid-T/2,yb+T,T,yt-yb-2*T,'#D9CDB5');
        for (let i=0;i<it.dr;i++) s += rect(T+10, yb+T+i*180+6, mid-T-30, 168, '#FFFFFF', '#666');
        const rodY = yt-320; s += line(T,rodY,mid-T/2,rodY,'#777') + txt(X(mid/2), Y(rodY)-6, 'hanging rod', '#666');
        for (let i=1;i<=it.shelves;i++){ const y = yb+(yt-yb)*i/(it.shelves+1); s += rect(mid+T/2,y,W/2-T*1.5,T,'#D9CDB5'); }
      } else if (it.type==='base'){
        s += rect(0,0,W,100,'#2A2A2A'); const dw = it.dr ? Math.min(W,610) : 0;
        for (let i=0;i<it.dr;i++) s += rect(T+6, 100+i*((body-140)/it.dr)+6, dw-2*T, (body-140)/it.dr-12, '#FFFFFF', '#666');
        for (let i=1;i<=it.shelves;i++) s += rect(dw+T, 100+(body-100)*i/(it.shelves+1), W-dw-2*T, T, '#D9CDB5');
      } else {
        for (let i=1;i<=it.shelves;i++){ const y = yb+(yt-yb)*i/(it.shelves+1); s += rect(T,y,W-2*T,T,'#D9CDB5'); }
        for (let i=0;i<it.dr;i++) s += rect(T+6, yb+T+i*((yt-yb-2*T)/Math.max(it.dr,1))+6, W-2*T-12, (yt-yb-2*T)/Math.max(it.dr,1)-12, '#FFFFFF', '#666');
      }
    } else {
      if (it.type==='wardrobe' && it.slide && !loft){ s += rect(0,yb,W/2+25,yt-yb,L) + rect(W/2-25,yb,W/2+25,yt-yb,L,'#2A2A2A','fill-opacity=".92"') + line(0,yt-20,W,yt-20,'#555') + txt(X(W/2), Y((yb+yt)/2), 'SLIDING · 2 shutters', '#FFF'); }
      else if (it.type==='dresser' || it.type==='side' || it.id==='b4'){ const n = Math.max(1,it.dr); for (let i=0;i<n;i++) s += rect(0, yb+i*((yt-yb)/n), W, (yt-yb)/n, L) + rect(W/2-60, yb+i*((yt-yb)/n)+(yt-yb)/n/2-6, 120, 12, '#B9BEC4'); }
      else if (it.type==='base'){ s += rect(0,0,W,100,'#2A2A2A'); const dw = it.dr ? Math.min(W,610) : 0; for (let i=0;i<it.dr;i++) s += rect(0,100+i*((body-140)/it.dr),dw,(body-140)/it.dr,L); const n = Math.max(1,it.sh), sw = (W-dw)/n; for (let i=0;i<n;i++) s += rect(dw+i*sw,100,sw,body-140,L); s += rect(-10,body-40,W+20,40,'#3A3A40'); }
      else { const n = Math.max(loft ? Math.max(2,it.sh) : it.sh, 1), sw = W/n; for (let i=0;i<n;i++){ s += rect(i*sw,yb,sw,yt-yb,L); if (it.sh || loft){ const hx = i%2===0 ? (i+1)*sw-40 : i*sw+28; s += rect(hx,(yb+yt)/2-60,12,120,'#B9BEC4'); } } if (!it.sh && !loft) for (let i=1;i<=it.shelves;i++){ const y = yb+(yt-yb)*i/(it.shelves+1); s += rect(T,y,W-2*T,T,'#5A3A1E'); } }
      if (loft) s += txt(X(W/2), Y((yb+yt)/2)+4, 'LOFT', '#FFF');
    }
  });
  return s + txt(X(W/2), Y(0)+34, internal ? 'INTERNAL ELEVATION · shutters removed' : 'FRONT ELEVATION · ' + lam(it.lam).code + ' ' + lam(it.lam).name) + '</svg>';
}
