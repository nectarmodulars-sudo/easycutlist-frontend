/* asm-csa-draw.js — live 2D drawing for Catalogue settings (asm-csa.js → "Drawing" tab).
   An ILLUSTRATION of the 4-door open wardrobe (1940 × 2200 × 520, 4 small drawers) redrawn with the
   values typed in the settings boxes; the setting being edited is drawn in red with its dimension.
   Exact cut sizes come from the server (What changes / Check an item), not from this file. */
(function () {
'use strict';
const DEF={"T": 18, "backT": 6, "sheetLen": 2440, "grain": 0, "backType": 0, "backRear": 0, "backDed": 20, "backSplit": 1200, "backJoint": 14, "backGroove": 8, "topPos": 0, "carDed": 20, "sk": 75, "skDed": 0, "shelfClr": 50, "push": 20, "shelfWClr": 0, "halfGap": 3, "vertClr": 50, "vertPos": 0, "vertJoint": 20, "doorType": 0, "doorGap": 2, "doorTop": 0, "doorOverlap": 10, "doorMid": 2, "sidePack": 36, "ctrPack": 18, "channel": 27, "facGap": 3, "facHt": 2, "chavi": 30, "faciaAllow": 20, "rearGap": 10, "boxLow": 30, "frontLow": 50, "ctrShort": 50, "bottomGroove": 20, "slBorder": 30, "slCentre": 3, "slOverlap": 36, "slDoorHt": 43, "slShelf": 130, "slVert": 120, "slPatta": 100, "golaDed": 30, "shutterGap": 5, "frontStrip": 70, "backStrip": 70, "kBackDed": 20, "bedClr": 50, "tableOver": 25, "legDed": 40};
let S={...DEF},I={W:1940,H:2200,D:520,n:4,dh:182,fix:2,rem:2},view='front',focus=null,doors=false,SVG=null,NOTE=null;
const f=x=>Number.isInteger(+x)?x:(+x).toFixed(1);
function calc(S){
 const {W,H,D,n,dh,fix,rem}=I,T=S.T;
 const bay=(W-3*T)/2,cd=D-S.carDed,sD=D-S.shelfClr,rows=Math.ceil(n/2),over=S.topPos===1,inset=S.doorType===1;
 const pp=Math.max(1,Math.round(S.sidePack/T)),cp=Math.max(0,Math.round(S.ctrPack/T));
 const facW=(bay-2*S.sidePack)/2-S.facGap,facH=dh-S.facHt;
 const boxW=(bay-2*S.sidePack-S.ctrPack)/2-S.channel-2*T;
 const bH=facH-S.boxLow,fH=bH-S.frontLow,sideD=sD-S.chavi-S.faciaAllow-S.rearGap;
 const bt=S.backType,bw0=bt===0?W-S.backDed:bt===1?W:W-2*T,split=bw0>S.backSplit;
 const bw=split?(bt===0?bay-S.backJoint:bt===1?W/2:bay):bw0,bh=bt===0?H-S.backDed-S.sk:bt===1?H:H-2*T-S.sk;
 const topL=over?W:W-2*T,topQ=topL>S.sheetLen?2:1;
 const r=[
  ['Top',cd,topQ>1?topL/2:topL,topQ,'carDed T topPos sheetLen',1],['Bottom',cd,W-2*T,1,'carDed T',1],['Sides (L+R)',cd,over?H-T:H,2,'carDed topPos T',1],
  ['Back',bw,bh,split?2:1,'backType backDed backSplit backJoint sk T',0],
  ['Centre partition',H-2*T-S.sk,cd,1,'T sk carDed',1],
  ['Fix shelf',sD,bay-S.shelfWClr,fix,'shelfClr shelfWClr T',1],['Removable shelf',sD-S.push,bay-S.shelfWClr,rem,'shelfClr push shelfWClr T',1],
  ['Doors',inset?bay/2-S.doorGap:W/4-S.doorGap,inset?H-S.sk-2*T-S.doorTop:H-S.sk-S.doorTop,4,'doorType doorGap doorTop sk T',0],['Skirting',S.sk,W-2*T-S.skDed,1,'sk skDed T',0]];
 if(n>0){r.push(['Drawer packing',dh,sD,rows*2*pp,'sidePack T shelfClr',0]);
  if(cp)r.push(['Centre patti',dh,sD-S.ctrShort,rows*cp,'ctrPack ctrShort shelfClr T',0]);
  r.push(['Drawer facia',facH,facW,n,'facHt facGap sidePack T',0],['Box back',bH,boxW,n,'boxLow facHt sidePack ctrPack channel T',0],
   ['Lock patti (front)',fH,boxW,n,'frontLow boxLow facHt sidePack ctrPack channel T',0],
   ['Box sides',bH,sideD,2*n,'chavi faciaAllow rearGap shelfClr boxLow facHt',0],
   ['Box bottom',boxW+2*T-S.bottomGroove,sideD-S.bottomGroove,n,'bottomGroove channel sidePack ctrPack chavi faciaAllow rearGap shelfClr T',0]);}
 return {rows:r.map(x=>S.grain&&x[5]?[x[0],x[2],x[1],x[3],x[4]]:x),bay,cd,sD,facW,facH,boxW,bH,sideD,split,bw,bh,rows2:rows,over,inset};
}

/* ---------- drawing ---------- */
let FS=20;
const R=(x,y,w,h,k='',c='')=>`<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" class="p ${c}" data-k="${k}"/>`;
function dim(x1,y1,x2,y2,label,k='',opt=1,off=0){
 const hz=Math.abs(y1-y2)<1e-6,t=FS*.4;let s=`<g class="dim ${opt?'opt':''}" data-k="${k}">`;
 if(hz){const y=y1+off;s+=`<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/><line x1="${x1}" y1="${y-t}" x2="${x1}" y2="${y+t}"/><line x1="${x2}" y1="${y-t}" x2="${x2}" y2="${y+t}"/><text x="${(x1+x2)/2}" y="${y-FS*.35}" text-anchor="middle">${label}</text>`}
 else{const x=x1+off;s+=`<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}"/><line x1="${x-t}" y1="${y1}" x2="${x+t}" y2="${y1}"/><line x1="${x-t}" y1="${y2}" x2="${x+t}" y2="${y2}"/><text transform="translate(${x-FS*.35},${(y1+y2)/2}) rotate(-90)" text-anchor="middle">${label}</text>`}
 return s+'</g>'}
const L=(x,y,t,a='start')=>`<text class="lbl" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
function draw(c){
 const {W,H,D,n,dh,fix,rem}=I,T=S.T,sk=S.sk,svg=SVG;
 let vw,vh,o='',note='',oy=0;
 if(view==='front'){vw=W;vh=H;const bay=c.bay,yb=H-sk-T,ib=yb-T,x1=2*T+bay,sy=c.over?T:0;
  o+=R(0,sy,T,H-sy,'T carDed topPos')+R(W-T,sy,T,H-sy,'T carDed topPos')+(c.over?R(0,0,W,T,'T topPos sheetLen'):R(T,0,W-2*T,T,'T carDed topPos sheetLen'))+R(T,yb,W-2*T,T,'T carDed')+R(T,H-sk,W-2*T-S.skDed,sk,'sk skDed')+R(T+bay,T,T,ib,'T sk vertPos');
  for(let i=1;i<=fix;i++)o+=R(T+S.shelfWClr/2,T+i*ib/(fix+1)-T/2,bay-S.shelfWClr,T,'shelfClr shelfWClr');
  for(let i=0;i<Math.min(rem,fix+1);i++)o+=R(T+S.shelfWClr/2,T+(i+.5)*ib/(fix+1),bay-S.shelfWClr,T,'push shelfWClr','dash');
  const rows=c.rows2,av=bay-2*S.sidePack;
  for(let r=0;r<rows;r++){const y=yb-(r+1)*dh;
   o+=R(x1,y,S.sidePack,dh,'sidePack T','pack')+R(x1+bay-S.sidePack,y,S.sidePack,dh,'sidePack T','pack');
   if(S.ctrPack>0)o+=R(x1+bay/2-S.ctrPack/2,y,S.ctrPack,dh,'ctrPack ctrShort','pack');
   [0,1].forEach(j=>{const fx=x1+S.sidePack+j*av/2+S.facGap/2;o+=R(fx,y+S.facHt/2,c.facW,c.facH,'facGap facHt')+`<circle cx="${fx+c.facW/2}" cy="${y+dh/2}" r="${FS*.25}" class="p"/>`})}
  if(rows)o+=R(x1,yb-rows*dh-T,bay,T,'shelfClr')+dim(x1,yb-dh,x1+S.sidePack,yb-dh,S.sidePack,'sidePack',1,-FS*.6)+dim(x1+bay/2-S.ctrPack/2,yb-dh,x1+bay/2+S.ctrPack/2,yb-dh,S.ctrPack,'ctrPack',1,-FS*.6)
   +dim(x1+S.sidePack+S.facGap/2,yb-dh/2,x1+S.sidePack+S.facGap/2+c.facW,yb-dh/2,'facia '+f(c.facW),'facGap',1)+dim(x1+bay+FS*.3,yb-dh+S.facHt/2,x1+bay+FS*.3,yb-dh+S.facHt/2+c.facH,'facia '+f(c.facH),'facHt',1,-FS*1.2);
  if(doors){const dw=c.inset?bay/2:W/4;for(let i=0;i<4;i++){const x0=c.inset?(i<2?T+i*dw:2*T+bay+(i-2)*dw):i*dw;o+=R(x0+S.doorGap/2,c.inset?T:0,dw-S.doorGap,c.inset?H-sk-2*T-S.doorTop:H-sk-S.doorTop,'doorGap doorTop doorType sk','door')}}
  o+=dim(0,0,W,0,'W '+W,'',0,-FS*1.4)+dim(W,0,W,H,'H '+H,'',0,FS*1.6)+dim(0,H-sk,0,H,'skirting '+sk,'sk',1,-FS*1.2)+dim(0,0,T,0,'T '+T,'T',1,FS*1.4)
   +dim(W/4-S.doorGap/2,H/2,W/4+S.doorGap/2,H/2,'gap '+S.doorGap,'doorGap',1)+dim(W/4,H-sk-S.doorTop,W/4,H-sk,'−'+S.doorTop,'doorTop',1,FS)+dim(T,T*3,T+bay,T*3,'shelf '+f(bay-S.shelfWClr),'shelfWClr',1,FS);
  note=`Front view, doors ${doors?'shown':'off'}. Top ${c.over?'over':'between'} the sides. Left bay: shelves (dashed = removable). Right bay: small drawers, packing hatched.`}
 else if(view==='side'){vw=D;const xs=D-6-S.backRear-c.sD,yb=H-sk-T,Hc=Math.min(H,Math.max(D*1.2,sk+T+(n>0?dh*1.6:0)+420)),t0=H-Hc;vh=Hc;oy=t0;
  const bx=S.backType===1?D:D-S.backRear-S.backT;
  o+=R(S.carDed,t0,c.cd,Hc,'carDed')+R(S.carDed,yb,c.cd,T,'T carDed')+R(S.carDed,H-sk,T,sk,'sk')+R(bx,t0,S.backT,H-sk-t0,'backType backRear backT backDed sk');
  if(S.backType===0)o+=R(bx-S.backGroove/2,yb-FS,S.backGroove,FS*.5,'backGroove','dash');
  o+=R(0,t0,Math.min(S.carDed,18),H-sk-S.doorTop-t0,'carDed doorTop doorType','door');
  const y1=t0+Hc*.14,y2=t0+Hc*.3;o+=R(xs,y1,c.sD,T,'shelfClr')+R(xs+S.push,y2,c.sD-S.push,T,'push','dash');
  o+=`<path d="M${-D*.05} ${t0} l${D*.3} 0 l${D*.04} ${-FS*.4} l${D*.04} ${FS*.8} l${D*.04} ${-FS*.4} l${D*.7} 0" fill="none" stroke="var(--mute)" stroke-width="${D/400}"/>`+L(D*.02,t0-FS*.6,'cut view: lower part');
  if(n>0){const y=yb-dh,bxx=xs+S.chavi+S.faciaAllow;
   o+=R(xs-T,y+S.facHt/2,T,c.facH,'facHt')+R(bxx,y+S.facHt/2+S.boxLow,c.sideD,c.bH,'chavi faciaAllow rearGap boxLow')+R(xs,yb-dh-T,c.sD,T,'shelfClr');
   o+=dim(xs,y,xs+S.chavi,y,'chavi '+S.chavi,'chavi',1,-FS*.5)+dim(xs+S.chavi,y,bxx,y,'facia '+S.faciaAllow,'faciaAllow',1,-FS*1.7)+dim(bxx,y,bxx+c.sideD,y,'side '+f(c.sideD),'chavi faciaAllow rearGap',1,-FS*.5)+dim(bxx+c.sideD,y,xs+c.sD,y,'gap '+S.rearGap,'rearGap',1,-FS*1.7)
    +dim(bxx+FS*.6,y+S.facHt/2,bxx+FS*.6,y+S.facHt/2+S.boxLow,'−'+S.boxLow,'boxLow',1)+dim(bxx+FS*2,y+S.facHt/2+S.boxLow,bxx+FS*2,y+S.facHt/2+S.boxLow+c.bH,'back '+f(c.bH),'frontLow',1)}
  o+=dim(0,t0,D,t0,'D '+D,'',0,-FS*1.6)+dim(0,t0+Hc*.07,S.carDed,t0+Hc*.07,'−'+S.carDed,'carDed',1)+dim(0,y1,xs,y1,'D−'+S.shelfClr,'shelfClr',1,-FS*.3)+dim(xs,y2,xs+S.push,y2,'push '+S.push,'push',1,-FS*.3)
   +dim(D-S.backRear,t0+Hc*.5,D,t0+Hc*.5,'gap '+S.backRear,'backRear',1)+dim(bx,t0+Hc*.6,bx+S.backT,t0+Hc*.6,S.backT+' mm','backT',1)+dim(bx,yb-FS,bx+S.backGroove,yb-FS,'groove '+S.backGroove,'backGroove',1,-FS*.6);
  note='Side section (lower part), front on the left. Drawer depth: chavi + facia + side + rear gap = shelf depth.'}
 else if(view==='plan'){vw=c.bay;vh=c.sD;const bw=c.boxW+2*T,y0=S.chavi+S.faciaAllow;
  o+=R(0,0,S.sidePack,c.sD,'sidePack T','pack')+R(c.bay-S.sidePack,0,S.sidePack,c.sD,'sidePack T','pack');
  if(S.ctrPack>0)o+=R(c.bay/2-S.ctrPack/2,0,S.ctrPack,c.sD-S.ctrShort,'ctrPack ctrShort','pack');
  [S.sidePack+S.channel/2,c.bay/2+S.ctrPack/2+S.channel/2].forEach((bx,j)=>{
   o+=R(bx,y0,T,c.sideD,'chavi faciaAllow rearGap T')+R(bx+bw-T,y0,T,c.sideD,'chavi faciaAllow rearGap T')+R(bx+T,y0,c.boxW,T,'frontLow channel sidePack ctrPack')+R(bx+T,y0+c.sideD-T,c.boxW,T,'boxLow channel sidePack ctrPack')+R(bx+T+S.bottomGroove/2,y0+T,c.boxW-S.bottomGroove,c.sideD-2*T,'bottomGroove','dash')
    +R(S.sidePack+j*(c.bay-2*S.sidePack)/2+S.facGap/2,-T*1.6,c.facW,T,'facGap');});
  const bx0=S.sidePack+S.channel/2;
  o+=dim(0,c.sD,c.bay,c.sD,'bay '+f(c.bay),'',0,FS*1.5)+dim(0,0,S.sidePack,0,S.sidePack,'sidePack',1,-FS*2.6)+dim(S.sidePack,y0+c.sideD/2,bx0,y0+c.sideD/2,'ch '+S.channel/2,'channel',1)
   +dim(bx0,y0+c.sideD*.7,bx0+bw,y0+c.sideD*.7,'box '+f(bw),'channel sidePack ctrPack T',1)+dim(c.bay/2-S.ctrPack/2,0,c.bay/2+S.ctrPack/2,0,S.ctrPack,'ctrPack',1,-FS*2.6)
   +dim(c.bay/2,c.sD-S.ctrShort,c.bay/2,c.sD,'−'+S.ctrShort,'ctrShort',1,FS*.5)+dim(bx0+T,y0+c.sideD*.4,bx0+T+S.bottomGroove/2,y0+c.sideD*.4,'groove '+S.bottomGroove/2+' ×2','bottomGroove',1)+L(c.bay/2,-T*2.4-FS*.2,'facias','middle');
  note=n>0?'Top view of one drawer row in the right bay: packing (hatched), channel gaps, drawer boxes (dashed = bottom), facias in front.':'No small drawers in this item.'}
 else{vw=W;vh=H;const y0=(H-c.bh-S.sk)/2;
  if(c.split){const g=W-2*c.bw;o+=R((W-2*c.bw-Math.max(g,0))/2,y0,c.bw,c.bh,'backType backDed backSplit backJoint sk')+R(W/2+Math.max(g,0)/2,y0,c.bw,c.bh,'backType backDed backSplit backJoint sk')+dim(W/2+Math.max(g,0)/2,y0+c.bh/2,W/2+Math.max(g,0)/2+c.bw,y0+c.bh/2,'each '+f(c.bw),'backJoint backSplit backType',1)}
  else o+=R((W-c.bw)/2,y0,c.bw,c.bh,'backType backDed backSplit sk')+dim((W-c.bw)/2,y0+c.bh/2,(W+c.bw)/2,y0+c.bh/2,'back '+f(c.bw),'backDed backSplit backType',1);
  o=`<rect x="0" y="0" width="${W}" height="${H}" class="p dash" data-k=""/>`+o+dim(0,0,W,0,'W '+W,'',0,-FS*1.4)+dim(W,y0,W,y0+c.bh,'back H '+f(c.bh),'backDed sk backType',1,FS*1.6);
  note=`Rear view, back ${['in groove','outer (full size)','inset between sides'][S.backType]}. ${c.split?`Wider than ${S.backSplit}: 2 pieces.`:`Not wider than ${S.backSplit}: 1 piece.`}`}
 const m=Math.max(vw,vh)*.14;
 svg.setAttribute('viewBox',`${-m} ${oy-m} ${vw+2*m} ${vh+2*m}`);
 svg.style.setProperty('--sw',Math.max(vw,vh)/600);svg.style.setProperty('--fs',FS+'px');
 svg.innerHTML=`<defs><pattern id="hatch" width="${FS*.5}" height="${FS*.5}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${FS*.5}" stroke="currentColor" stroke-width="${Math.max(vw,vh)/700}" opacity=".45"/></pattern><pattern id="hatchHot" width="${FS*.5}" height="${FS*.5}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${FS}" height="${FS}" fill="var(--accs)"/><line x1="0" y1="0" x2="0" y2="${FS*.5}" stroke="#c8371e" stroke-width="${Math.max(vw,vh)/500}"/></pattern></defs>`+o;
 if(focus)svg.querySelectorAll('[data-k]').forEach(e=>{if(e.dataset.k.split(' ').includes(focus))e.classList.add('hot')});
 if(NOTE)NOTE.textContent=note;
}


function render(svgEl,noteEl,opts){
 SVG=svgEl;NOTE=noteEl;S={...DEF};
 Object.keys(opts.values||{}).forEach(k=>{const v=opts.values[k];if(v!==''&&v!=null&&isFinite(+v)&&k in DEF)S[k]=+v});
 view=opts.view||'front';focus=opts.focus||null;doors=!!opts.doors;
 const c=calc(S);
 FS=Math.max(view==='plan'?c.bay:view==='side'?I.D:Math.max(I.W,I.H),100)/(view==='plan'?24:view==='side'?20:30);
 draw(c);
}
const VIEW={carDed:'side',carGap:'side',backDed:'back',backSplit:'back',backJoint:'back',shelfClr:'side',doorGap:'front',sidePack:'plan',ctrPack:'plan',channel:'plan',facGap:'front',facHt:'front',chavi:'side',faciaAllow:'side',rearGap:'side',boxLow:'side',frontLow:'side',ctrShort:'plan',bottomGroove:'plan',sheetLen:'front'};
window.ASMCSADraw={render:render,viewFor:k=>VIEW[k]||null,drawn:k=>!!VIEW[k]&&k!=='carGap'};
})();
