/* r3-app.js — Real 3D: see real3d.html. Loaded as a module. */
import * as T from 'three';
const $=i=>document.getElementById(i),ui=$('ui');
const TYPES={loft:{n:'Loft',d:600},box:{n:'Storage box',d:300},wardrobe:{n:'Wardrobe',d:600},shelf:{n:'Open shelf',d:250}};
const COLS=[['Walnut','#6d4730',1],['Oak','#c39a68',1],['White','#ece9e2',0],['Grey','#7b8086',0],['Green','#4f6f62',0]];
/* ---------- scene ---------- */
const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,innerWidth/innerHeight,.02,40);
const R=new T.WebGLRenderer({antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.setSize(innerWidth,innerHeight);R.xr.enabled=true;
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.05;$('gl').append(R.domElement);
const hemi=new T.HemisphereLight('#fff4e4','#a3978a',2.1);scene.add(hemi);
const wall=new T.Group();wall.matrixAutoUpdate=false;wall.visible=false;scene.add(wall);      // the room: origin on the floor, x and z along the walls, y up
const sun=new T.DirectionalLight('#fff1dc',2.2);sun.position.set(-1.4,2.6,3.4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=5;sun.shadow.bias=-.0006;sun.shadow.normalBias=.012;
Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:12});wall.add(sun,sun.target);
/* surfaces: 0 = floor (x, y on the floor, z up), 1.. = walls (x along, y up, z into the room). lo/hi = where a wall ends at a corner */
const walls=[];
const shadeM=new T.ShadowMaterial({opacity:.2}),shadeF=new T.ShadowMaterial({opacity:.26,clippingPlanes:[]});R.localClippingEnabled=true;
{const e=new T.Scene();e.background=new T.Color('#8f8a82');const l=(w,h,x,y,z,c)=>{const q=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));q.position.set(x,y,z);q.lookAt(0,0,0);e.add(q)};
 l(3,2,-2,3,2,new T.Color(5,4.8,4.4));l(1.6,2.4,4,.6,2,new T.Color(3,3.1,3.3));l(8,8,0,-3,0,'#5b5149');const g=new T.PMREMGenerator(R);scene.environment=g.fromScene(e,.03).texture;scene.environmentIntensity=.45}
const halo=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),im=g.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const dx=Math.max(0,Math.abs(x-63.5)-32),dy=Math.max(0,Math.abs(y-63.5)-32),k=Math.max(0,1-Math.hypot(dx,dy)/31);im.data[(y*128+x)*4+3]=255*k*k*(3-2*k)*.42}g.putImageData(im,0,0);return new T.CanvasTexture(c)})();
function softEdge(g,w,h){const b=.16,m=new T.MeshBasicMaterial({map:halo,transparent:true,depthWrite:false,toneMapped:false}),X=[-b,0,w,w+b],Y=[-b,0,h,h+b],U=[0,.25,.75,1],p=[],u=[],n=[];                    // darkening where the unit meets the wall
 for(const y of Y)for(const x of X)p.push(x,y,0);for(const y of U)for(const x of U)u.push(x,y);for(let j=0;j<3;j++)for(let i=0;i<3;i++){const a=j*4+i;n.push(a,a+1,a+4,a+1,a+5,a+4)}
 const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setAttribute('uv',new T.Float32BufferAttribute(u,2));q.setIndex(n);const o=new T.Mesh(q,m);o.position.z=.002;o.raycast=()=>{};g.add(o)}
const grid=new T.GridHelper(4,16,'#ecb22e','#ecb22e');grid.rotation.x=Math.PI/2;grid.material.transparent=true;grid.material.opacity=.35;grid.removeFromParent();
function dress(w){if(w.shade){w.shade.removeFromParent();w.shade.geometry.dispose()}w.shade=new T.Mesh(new T.PlaneGeometry(w.hi-w.lo,w.floor?14:7),w.floor?shadeF:shadeM);w.shade.receiveShadow=true;w.shade.position.set((w.lo+w.hi)/2,w.floor?0:3.5,.001);w.shade.raycast=()=>{};w.shade.visible=!room;w.g.add(w.shade)}
const nrm=w=>new T.Vector3().setFromMatrixColumn(w.g.matrix,2),axis=w=>new T.Vector3().setFromMatrixColumn(w.g.matrix,0),org=w=>new T.Vector3().setFromMatrixPosition(w.g.matrix);      // in the room frame
function sunny(){const v=new T.Vector3();walls.forEach(w=>{if(!w.floor)v.add(nrm(w))});if(v.length()<.2)v.set(0,0,1);v.normalize();sun.position.set(v.x*2.8-(walls.length<3?1:0),3.6,v.z*2.8)}
/* a wall ends where another one crosses it; shadows on the floor end at the walls */
function trim(){wall.updateMatrixWorld(true);for(const w of walls){if(w.floor)continue;w.lo=-7;w.hi=7;const x=axis(w),o=org(w);for(const q of walls){if(q===w||q.floor)continue;const n=nrm(q),s=n.dot(x);if(Math.abs(s)<.7)continue;const cx=org(q).sub(o).dot(x);if(s>0)w.lo=Math.max(w.lo,cx);else w.hi=Math.min(w.hi,cx)}if(w.hi-w.lo<.2){w.lo=-7;w.hi=7}dress(w);w.grid.position.x=Math.max(w.lo+2,Math.min(w.hi-2,0))}
 shadeF.clippingPlanes=walls.filter(w=>!w.floor).map(w=>new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3().setFromMatrixColumn(w.g.matrixWorld,2).normalize(),new T.Vector3().setFromMatrixPosition(w.g.matrixWorld)));sunny()}
function newWall(m,floor){const g=new T.Group();g.matrixAutoUpdate=false;g.matrix.copy(m);wall.add(g);const w={g,lo:-7,hi:7,floor};w.grid=grid.clone();w.grid.position.y=floor?0:2;g.add(w.grid);w.grid.visible=showW;walls.push(w);dress(w);trim();return w}
const flash=w=>{w.grid.visible=true;clearTimeout(w.t);w.t=setTimeout(()=>w.grid.visible=showW,3500)};
const ret=new T.Mesh(new T.RingGeometry(.055,.075,40),new T.MeshBasicMaterial({color:'#ecb22e',side:T.DoubleSide}));ret.matrixAutoUpdate=false;ret.visible=false;scene.add(ret);
const dots=new T.Group();scene.add(dots);
/* ---------- laminate ---------- */
const texs={};
function mat(ci){if(texs[ci])return texs[ci];const [,c,wood]=COLS[ci],o={color:c,roughness:wood?.55:.38};
 if(wood){const k=document.createElement('canvas');k.width=256;k.height=1024;const g=k.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,256,1024);
  const rnd=(i=>()=>(i=(i*16807)%2147483647)/2147483647)(7+ci*31),wave=(x,y,q)=>x+Math.sin(y*.0035+q)*9+Math.sin(y*.011+q*2.3)*2.5;
  for(let i=0;i<26;i++){const x=rnd()*256,q=rnd()*6;g.strokeStyle=`rgba(50,24,8,${.03+rnd()*.05})`;g.lineWidth=8+rnd()*26;for(const o of[-256,0,256]){g.beginPath();for(let y=0;y<=1024;y+=16)g.lineTo(wave(x+o,y,q),y);g.stroke()}}
  for(let i=0;i<420;i++){const x=rnd()*256,q=rnd()*6,y0=rnd()*1024,L=120+rnd()*700;g.strokeStyle=rnd()<.8?`rgba(45,20,6,${.05+rnd()*.13})`:`rgba(255,238,210,${.05+rnd()*.12})`;g.lineWidth=.4+rnd()*1.1;g.beginPath();for(let y=y0;y<=y0+L;y+=16)g.lineTo(wave(x,y,q),y);g.stroke()}
  o.map=new T.CanvasTexture(k);o.map.colorSpace=T.SRGBColorSpace;o.map.wrapS=o.map.wrapT=T.RepeatWrapping}
 return texs[ci]=new T.MeshStandardMaterial(o)}
const inner=new T.MeshStandardMaterial({color:'#e6e0d4',roughness:.7}),metal=new T.MeshStandardMaterial({color:'#b9b4aa',roughness:.35,metalness:.55});
/* ---------- the user's catalogues: items, inputs and sizes come from EasyCutList ---------- */
const HOST=(()=>{try{return parent!==window&&parent.Real3D&&parent.Real3D.host?parent.Real3D.host:null}catch(e){return null}})();
const UID=HOST?HOST.uid():'';
async function api(path,body){const h=Object.assign({},HOST?HOST.auth():{});if(body)h['Content-Type']='application/json';const r=await fetch((HOST?HOST.api():'')+path,body?{method:'POST',headers:h,body:JSON.stringify(body)}:{headers:h,cache:'no-store'});const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||'failed');e.code=j.error;e.status=r.status;throw e}return j}
/* one entry per item, id = catalogue key | item id, so the same item in two catalogues stays apart */
const CAT=new Map();let CATS=[],catKey='',proUser=true,catSay='';
const baseOf=i=>String(i||'').slice(String(i||'').lastIndexOf('|')+1),keyOf=i=>String(i||'').slice(0,String(i||'').lastIndexOf('|')),cidOf=(b,k=catKey)=>CAT.has(k+'|'+b)?k+'|'+b:'';
const inCat=k=>[...CAT.values()].filter(q=>q.key===k&&q.listed);
const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const isWall=q=>/cabinet|loft|overhead|wall unit/.test(q.cat)&&!/kitchen carcass|base/.test(q.cat);
const ruleOf=c=>{c=String(c||'').trim().toLowerCase();const i=c.indexOf(':');return i<0?[c,'']:[c.slice(0,i),c.slice(i+1)]},hasRule=c=>{const q=ruleOf(c)[0];return !!q&&(q==='gen'||!!(window.ASM3D_RULES&&ASM3D_RULES.files[q]))};
/* only the Standard Catalogue is offered for now. false = the user's own catalogues too */
const STANDARD_ONLY=true;
async function loadCats(){try{const j=await api('/catalogues');CATS=j.catalogues||[];if(STANDARD_ONLY)CATS=CATS.filter(c=>c.standard).slice(0,1);let k='';try{k=localStorage.getItem('r3cat_'+UID)||''}catch(e){}const now=HOST&&HOST.catalogue(),own=CATS.filter(c=>!c.standard),has=q=>q&&CATS.some(c=>c.key===q);catKey=has(k)?k:has(now)&&!CATS.find(c=>c.key===now).standard?now:own.length?own[own.length-1].key:has(now)?now:(CATS[0]||{}).key||'';if(catKey)await loadItems(catKey)}catch(e){catSay=e.status===401?'Please sign in to EasyCutList first.':'Could not load your catalogue. Check the internet and tap Items again.'}}
async function loadItems(k){const j=await api('/real3d/items?catalogue='+encodeURIComponent(k));proUser=!!j.pro;catSay='';
 for(const it of j.items){const cat=String(it.category||'other').toLowerCase(),w=/cabinet|loft/.test(cat),q=CAT.get(k+'|'+it.id)||{};Object.assign(q,{id:k+'|'+it.id,key:k,base:it.id,name:it.name,cat,rule:it.rule,free:it.free,listed:true,d3:hasRule(it.rule),W:it.w||900,H:it.h||(w?600:/wardrobe|tall/.test(cat)?2100:750),D:it.d||(w?300:/tv|side/.test(cat)?400:560)});CAT.set(q.id,q)}
 for(const u of units)if(u.i&&keyOf(u.i)===k)need(u.i);
 api('/thumbnails?catalogue='+encodeURIComponent(k)).then(t=>{for(const b in t.thumbnails||{}){const q=CAT.get(k+'|'+b),z=t.thumbnails[b],v=z&&z.base64||z;if(q&&typeof v==='string'&&/^(data:image\/|https:\/\/)/.test(v))q.img=v}if(!$('rooms').classList.contains('hide')&&$('rooms').dataset.k==='cat')drawCat()}).catch(()=>{})}
/* 3D engines, loaded when an item needs one (same files and version as the Cutlist Builder) */
const got={};function script(f){return got[f]=got[f]||new Promise((ok,no)=>{const s=document.createElement('script');s.src=f;s.onload=ok;s.onerror=()=>{delete got[f];no(new Error('engine'))};document.head.append(s)})}
async function engine(c){if(ASM3D.reg[c])return ASM3D.reg[c];const M=window.ASM3D_RULES;let L=M&&M.files[c];if(!L)throw new Error('no 3D');for(const f of typeof L==='string'?[L]:L)await script((M.base||'js/rule-engines/')+f+'?v='+M.version);if(!ASM3D.reg[c])throw new Error('no 3D');return ASM3D.reg[c]}
/* everything about one item: its boxes, its factory standards, its engine. Units of it are drawn again when it is here */
const asking=new Map();
function need(id){let q=CAT.get(id);if(!q){const w=units.find(u=>u.i===id)||{};q={id,key:keyOf(id),base:baseOf(id),name:'Item',cat:'',d3:true,W:w.w||900,H:w.h||900,D:w.d||500};CAT.set(id,q)}if(q.ready||q.dead)return Promise.resolve(q);if(asking.has(id))return asking.get(id);
 const p=(async()=>{try{const j=await api('/item/'+encodeURIComponent(q.base)+'?catalogue='+encodeURIComponent(q.key)),raw={};(j.inputs||[]).forEach(i=>raw[i.key]=i.default);q.name=j.name;q.inp=j.inputs||[];q.rule=j.ruleCode;const [c,arg]=ruleOf(j.ruleCode);if(!c)throw new Error('no 3D');if(c==='gen'&&j.gen&&window.ASMGen)ASMGen.set(arg,j.gen);
   q.E=await engine(c);q.arg=arg;q.raw=raw;const p0=start(q,{});q.W=Math.round(+p0.W||q.W);q.H=Math.round(+p0.H||q.H);q.D=Math.round(+p0.D||q.D);
   if(c==='wdg'){const s=run(q,p0,null),inp={...p0._raw};inp.layout_3d=p0.layout||inp.layout_3d||'';const r=await api('/calculate',{itemId:q.base,inputs:inp,catalogue:q.key,unit:'mm'});q.std=r.std3d||null}
   q.ready=true}catch(e){q.dead=true;q.pro=e.code==='PRO_REQUIRED';q.d3=q.pro||!!e.status&&q.d3;if(!e.status&&e.message!=='no 3D')q.dead=false}
  asking.delete(id);let sized=false;for(const u of units)if(u.i===id){build(u);sized=true}if(sized&&sel&&sel.i===id)select(sel);return q})();asking.set(id,p);return p}
/* the engine's own numbers from the item's boxes */
function start(q,size,o){const E=q.E,raw={...q.raw,...o||{}},src={},p={};for(const k in raw)src[norm(k)]=k;
 const put=(n,v)=>{const S=E.inputs&&E.inputs[n],names=S?S.from:{W:['w','width'],H:['h','height','ht'],D:['d','depth']}[n]||[];for(const f of names){const k=src[norm(f)];if(k!==undefined){raw[k]=v;return}}raw[names[0]||n]=v;src[norm(names[0]||n)]=names[0]||n};for(const n in size)put(n,size[n]);
 for(const n in E.inputs||{}){const S=E.inputs[n];let v;for(const f of S.from){const k=src[norm(f)];if(k!==undefined&&raw[k]!==undefined&&raw[k]!==null&&raw[k]!==''){v=raw[k];break}}if(S.type==='str'){p[n]=v===undefined?S.def:String(v);continue}v=parseFloat(v);if(!isFinite(v))v=S.def;if(S.round)v=Math.round(v);if(S.min!=null)v=Math.max(S.min,v);if(S.max!=null)v=Math.min(S.max,v);p[n]=v}
 (E.hidden||[]).forEach(h=>{if(p[h]==null)p[h]=0});(E.controlsFor?E.controlsFor(q.arg):E.controls||[]).forEach(c=>p[c.id]=c.val);p._variant=q.arg;p._item=q.name;p._raw=raw;p._put=put;
 if(p.W==null&&!E.inputs?.W){p.W=parseFloat(raw.w)||q.W;p.H=parseFloat(raw.h)||q.H;p.D=parseFloat(raw.d)||q.D}return p}
function run(q,p,std,n=3){if(std)p._std=std;const st=p._st=p._st||(q.E.newState?q.E.newState():{});let r;for(let i=0;i<n;i++){r=q.E.solve(p,st);if(r&&r.inputsOut&&q.E.inputs){Object.assign(p,r.inputsOut);for(const k in r.inputsOut){if(k==='layout')p._raw.layout_3d=r.inputsOut.layout;else if(q.E.inputs[k])p._put(k,r.inputsOut[k])}}}return r}
/* factory standards for this design (asked once for each) */
const bare=o=>{const c={};for(const k in o||{})if(norm(k)!=='layout_3d')c[k]=o[k];return JSON.stringify(c)};
function stdOf(q,o){if(!q.std||!o)return q.std;const k=bare(o);if(k==='{}')return q.std;const m=q.stds=q.stds||{};if(m[k]===undefined){m[k]=null;api('/calculate',{itemId:q.base,inputs:{...q.raw,...o},catalogue:q.key,unit:'mm'}).then(r=>{m[k]=r.std3d||q.std;for(const u of units)if(u.i===q.id&&bare(u.o)===k)build(u)}).catch(()=>{delete m[k]})}return m[k]||q.std}
function solve9(q,p,D,o){run(q,p,null);const t=stdOf(q,o);if(!t)return null;const s={...t},dd=D-q.D;s.SD+=dd;s.CD+=dd;run(q,p,s);return s}
const isSize=(q,k)=>['W','H','D'].some(n=>{const S=q.E.inputs&&q.E.inputs[n];return(S?S.from:{W:['w','width'],H:['h','height','ht'],D:['d','depth']}[n]).some(f=>norm(f)===norm(k))});
/* what a design changes on the catalogue item, without its outer size and without what the 3D writes by itself */
function diff(q,raw){const o={},H=q.hid=q.hid||(()=>{const from=n=>(q.E.inputs[n]?q.E.inputs[n].from:[n]).map(norm),h=new Set(q.E.hidden||[]),own=new Set(Object.keys(q.E.inputs||{}).filter(n=>!h.has(n)).flatMap(from));return new Set([...h].flatMap(from).filter(k=>!own.has(k)))})();for(const k in raw)if(raw[k]!==undefined&&raw[k]!==null&&!H.has(norm(k))&&!/^(qty|item_qty)$/.test(norm(k))&&!isSize(q,k)&&String(raw[k])!==String(q.raw[k]??''))o[k]=raw[k];return Object.keys(o).length?o:undefined}
/* solves one item at a size. Gives its boards closed, and the same boards with doors and drawers open */
function solveItem(id,W,H,D,o){const q=CAT.get(id);if(!q||!q.ready){if(!q||!q.dead)need(id);throw new Error('wait')}
 const p=start(q,{W,H,D},o),s=solve9(q,p,D,o);
 const r=run(q,p,s,1),shut=r.parts.map(b=>({...b,pivot:b.pivot&&{...b.pivot}}));
 for(const c of q.E.controlsFor?q.E.controlsFor(q.arg):q.E.controls||[]){if(/^(dopen|draw|doorLR|doors?open|drawers?)$/i.test(c.id)&&c.type==='range')p[c.id]=c.max;else if(c.id==='door'&&c.type==='select')p.door='0'}
 return{shut,open:run(q,p,s,1).parts,notes:r.notes||[],p}}
/* ---------- units (sizes in mm, x/y = left/bottom on the wall, metres) ---------- */
var room=null;
let units=[],pend=[],sel=null,more=false,opened=false,mode='',col=0,hist=[],tapG=null,mv=false,showW=false;try{showW=localStorage.getItem('r3sw')==='1'}catch(e){}
const P=.018;
const gap=new T.MeshBasicMaterial({color:'#120c08'});
function bx(g,w,h,d,x,y,z,m){const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=q.receiveShadow=true;g.add(q);return q}
function tile(q,m,w,h,o){if(!m.map)return;const a=q.geometry.attributes.uv;for(let k=0;k<a.count;k++)a.setXY(k,(a.getX(k)*w+o)/.9,a.getY(k)*h/2.4);a.needsUpdate=true}
const newId=()=>'r3_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function build(u){if(u.oi!==undefined&&u.oi!==(u.i||'')){delete u.o;delete u.id}u.oi=u.i||'';if(u.i&&!u.id)u.id=newId();if(u.g){u.g.removeFromParent();u.g.traverse(o=>o.geometry&&o.geometry.dispose())}
 const G=u.g=new T.Group(),sk=u.a?0:.08,g=new T.Group();G.add(g);g.position.y=sk;const w=u.w/1e3,h=u.h/1e3-sk,d=u.d/1e3,m=mat(u.c),sh=u.t==='shelf'||!!u.i,cd=sh?d:d-.02,im=sh?m:inner;u.doorsG=[];
 if(u.i){const ask0=u.w;g.position.y=0;try{g.add(itemGroup(u,m))}catch(e){u.doorsG=[];g.add(bx(g,w,u.h/1e3,d,w/2,u.h/2e3,d/2,m))}u.lim=u.w<ask0-3;place(u);u.wait=!(CAT.get(u.i)||{}).ready;return finish9(u,G,g,0,u.w/1e3,u.h/1e3,u.d/1e3)}
 place(u);
 bx(g,P,h,cd,P/2,h/2,cd/2,m);bx(g,P,h,cd,w-P/2,h/2,cd/2,m);bx(g,w-2*P,P,cd,w/2,h-P/2,cd/2,m);bx(g,w-2*P,P,cd,w/2,P/2,cd/2,m);bx(g,w-2*P,h-2*P,.006,w/2,h/2,.006,im);
 const nd=sh?0:u.k||0,DR=Math.min(.18,h*.6/Math.max(1,nd)),DH=nd*DR;const n=u.n,bay=w/n,rows=u.t==='wardrobe'?4:u.t==='loft'?0:Math.max(0,Math.round(h/.35)-1),step=u.t==='loft'?1:sh?1:2;
 if(sh){for(let i=1;i<=rows;i++)bx(g,w-2*P,P,cd-.01,w/2,h*i/(rows+1),cd/2,m)}
 else{softEdge(g,w,h);for(let i=1;i<n;i++)bx(g,.008,h-DH-.004,.002,bay*i,DH+(h-DH)/2,cd,gap);
  if(nd)bx(g,w-2*P,P,cd-.02,w/2,DH,cd/2,im);for(let i=0;i<nd;i++){const dz=new T.Group();dz.position.set(w/2,DR*(i+.5),cd+.003);const f=bx(dz,w-.003,DR-.003,.018,0,0,.009,m);tile(f,m,w,DR,u.x);bx(dz,Math.min(.2,w*.4),.01,.012,0,DR/2-.035,.03,metal);
   for(const sx of[-1,1])bx(dz,.015,DR*.7,cd-.06,sx*(w/2-P-.02),-.01,-(cd-.06)/2,inner);bx(dz,w-2*P-.04,.008,cd-.06,0,-DR*.33,-(cd-.06)/2,inner);bx(dz,w-2*P-.04,DR*.7,.015,0,-.01,-(cd-.06),inner);bx(g,w-.004,.008,.002,w/2,DR*(i+1),cd,gap);dz.userData.dr=cd+.003;g.add(dz);u.doorsG.push(dz)}
  for(let i=step;i<n;i+=step)bx(g,P,h-DH-2*P,cd-.03,bay*i,DH+(h-DH)/2,cd/2,im);for(let i=1;i<=rows;i++)bx(g,w-2*P,P,cd-.05,w/2,DH+(h-DH)*i/(rows+1),cd/2-.01,im);
  for(let i=0;i<n;i++){const L=n===1||i%2===0,pv=new T.Group(),dw=bay-.003;pv.position.set(L?bay*i+.0015:bay*(i+1)-.0015,DH+(h-DH)/2,cd+.003);
   const dm=bx(pv,dw,h-DH-.003,.018,(L?1:-1)*dw/2,0,.009,m);tile(dm,m,dw,h,u.x+bay*i);
   const fh=h-DH,hl=Math.min(.16,fh*.4),hy=u.t==='wardrobe'?0:-fh/2+hl/2+.04;bx(pv,.01,hl,.012,(L?1:-1)*(dw-.035),hy,.03,metal);
   pv.userData.s=L?-1:1;g.add(pv);u.doorsG.push(pv)}}
 if(!u.a)bx(G,w-.004,sk,cd-.05,w/2,sk/2,(cd-.05)/2,m);finish9(u,G,g,sk,w,h,d)}
function finish9(u,G,g,sk,w,h,d){const sh=u.t==='shelf'||!!u.i;
 if(!u.a){const f=new T.Group();f.rotation.x=-Math.PI/2;f.position.z=d;softEdge(f,w,d);G.add(f)}
 G.traverse(o=>o.userData.u=u);
 if(sh)softEdge(g,w,h);
 if(u===sel){const mk=u.mk=new T.Group();G.add(mk);shown=performance.now();const e=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w+.01,h+sk+.01,d+.01)),new T.LineBasicMaterial({color:'#ecb22e'}));e.position.set(w/2,(h+sk)/2,d/2);mk.add(e);
  const l=label(`≈ ${fm(u.w)} × ${fm(u.h)} × ${fm(u.d)} ${unit}`);l.position.set(w/2,h+sk+.07,d);mk.add(l);u.tag=l}}
/* boards as few meshes: one per material, doors and drawers on their own so they can move */
const LAM={side:1,carcass:1,door:1,bigdrawer:1,drawer:1,lockerdoor:1,skirting:1,filler:1,border:1},MET={knob:1,runner:1,rod:1};
function boards(list,m){const g=new T.Group(),by=new Map();for(const b of list){const k=b.mt;if(!by.has(k))by.set(k,[]);by.get(k).push(b)}
 for(const [k,L] of by){const P=[],N=[],U=[],I=[];for(const b of L){const q=new T.BoxGeometry(Math.max(b.w,1)/1e3,Math.max(b.h,1)/1e3,Math.max(b.d,1)/1e3),p=q.attributes.position,n=q.attributes.normal,o=P.length/3,x=b.X/1e3,y=b.Y/1e3,z=b.Z/1e3,ux=(b.ux||0)/1e3,uy=(b.uy||0)/1e3,flat=b.w>b.h*1.6&&!b.front;
  for(let i=0;i<p.count;i++){const X=p.getX(i)+x,Y=p.getY(i)+y,Z=p.getZ(i)+z,nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));P.push(X,Y,Z);N.push(n.getX(i),n.getY(i),n.getZ(i));let a=nx>.5?Z:X+ux,c=ny>.5?Z:Y+uy;if(flat||ny>.5)[a,c]=[c,a];U.push(a/.9,c/2.4)}
  const id=q.index;for(let i=0;i<id.count;i++)I.push(id.getX(i)+o);q.dispose()}
  const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('normal',new T.Float32BufferAttribute(N,3));G.setAttribute('uv',new T.Float32BufferAttribute(U,2));G.setIndex(I);
  const M=new T.Mesh(G,k==='lam'?m:k==='met'||k==='metin'?metal:k==='gap'?gap:inner);M.castShadow=M.receiveShadow=k!=='gap';if(k==='metin'){g.userData.hid=M;M.visible=false}g.add(M)}
 return g}
function itemGroup(u,m){const s=solveItem(u.i,u.w,u.h,u.d,u.o),B=s.shut.filter(b=>b.role!=='zone'),O=s.open.filter(b=>b.role!=='zone'),same=B.length===O.length&&B.every((b,i)=>b.role===O[i].role);if(!B.some(b=>!MET[b.role]))throw 0;
 let x0=1e9,z0=1e9,z1=-1e9,x1=-1e9;for(const b of B)if(!MET[b.role]){const v=b.pivot||{x:0,z:0};x0=Math.min(x0,v.x+b.x-b.w/2);x1=Math.max(x1,v.x+b.x+b.w/2);z0=Math.min(z0,v.z+b.z-b.d/2);z1=Math.max(z1,v.z+b.z+b.d/2)}
 const stop=+((s.notes.find(n=>/Using \d+/.test(n[1]||''))||[])[1]||'').replace(/^.*Using (\d+).*$/,'$1')||0,w=stop&&stop<u.w?stop:Math.round(+s.p.W||u.w)||u.w,dp=z1-z0,odd=/^(klc|cablc|kcy)$/.test(s.p._variant)||!CAT.get(u.i).std&&Math.abs(x1-x0-w)>60;u.w=odd?Math.round(x1-x0):w;if(odd)u.d=Math.round(dp);const ox=odd?x0:Math.min(-w/2,x0),oz=odd?z0:Math.min(-u.d/2,z0),g=new T.Group(),still=[],mv=new Map();
 const drs=B.filter(b=>b.role==='door').map(b=>{const v=b.pivot||{x:0,y:0,z:0};return[v.x+b.x,v.y+b.y,b.w/2,b.h/2]}),hid=b=>!b.pivot&&b.role==='knob'&&drs.some(d=>Math.abs(b.x-d[0])<d[2]&&Math.abs(b.y-d[1])<d[3]);
 B.forEach((b,i)=>{const o=same?O[i]:b,v=b.pivot,e={...b,mt:MET[b.role]?hid(b)?'metin':'met':LAM[b.role]?'lam':'in',X:b.x,Y:b.y,Z:b.z,front:b.role==='door'||b.role==='bigdrawer'};
  if(v){const k='p'+[v.x,v.y,v.z].map(Math.round);if(!mv.has(k))mv.set(k,{at:[v.x-ox,v.y,v.z-oz],to:[v.x-ox,v.y,v.z-oz],ry:o.pivot&&o.pivot.ry||0,rx:o.pivot&&o.pivot.rx||0,L:[]});e.ux=v.x-ox;e.uy=v.y;mv.get(k).L.push(e)}
  else{const d=[o.x-b.x,o.y-b.y,o.z-b.z];e.X-=ox;e.Z-=oz;if(Math.hypot(...d)>1){const k='d'+d.map(Math.round)+(b.role==='door'?i:b.key||'');if(!mv.has(k))mv.set(k,{at:[0,0,0],to:d,ry:0,rx:0,L:[]});mv.get(k).L.push(e)}else still.push(e)}
  if(b.role==='door'&&b.w>60&&b.h>60)(v?mv.get('p'+[v.x,v.y,v.z].map(Math.round)).L:still).push({w:b.w+3.5,h:b.h+3.5,d:1,X:e.X,Y:e.Y,Z:e.Z-b.d/2-.6,mt:'gap'})});
 g.add(boards(still,m));for(const q of mv.values()){const c=boards(q.L,m);c.position.set(...q.at.map(v=>v/1e3));c.userData.mv={a:q.at.map(v=>v/1e3),b:q.to.map(v=>v/1e3),ry:q.ry,rx:q.rx};g.add(c);u.doorsG.push(c)}
 return g}
/* ---------- choosing an item ---------- */
const CATN={'wardrobes':'Wardrobes','kitchen carcass':'Kitchen base units','service table or shoe rack':'Service tables / shoe racks','tallunit':'Tall units','tv units':'TV units','sidetable':'Side tables','cabinets':'Wall cabinets','lofts':'Lofts'},catName=c=>CATN[c]||c.replace(/(^|\s)\S/,q=>q.toUpperCase());
const FAM={wardrobe:['1-door-open-wardrobe','2-door-open-wardrobe','3-door-open-wardrobe','4-door-open-wardrobe','5-door-open-wardrobe','6-door-open-wardrobe'],cab:['1-door-cabinet','2-doors-cabinet','3-doors-cabinet','4-doors-cabinet','5-doors-cabinet','6-doors-cabinet'],loft:['1-door-box-loft','2-doors-loft-box','3-doors-loft-box','4-doors-loft-box'],st:['1-doors-service-table-shoe-rack','2-doors-service-table-shoe-rack','3-doors-service-table-shoe-rack','4-doors-service-table-shoe-rack'],kdr:['base-drawer-unit-1-drawer','base-drawer-unit-2-drawers','base-drawer-unit-3-drawers','base-drawer-unit-4-drawers']};
/* the catalogue item that suits a kind of furniture at this width */
function suits(t,w,a,h,say=''){const b=wanted(t,w,a,h,say);return b?cidOf(b)||like(b):''}
/* a catalogue with other item names: the same kind with the nearest number of doors */
const KIND=[[/slid/,/wardrobe/,/slid/],[/wardrobe/,/wardrobe/,/^(?!.*slid)/],[/loft/,/loft/,/./],[/cabinet/,/cabinet/,/^(?!.*(hydraulic|rolling|purifier))/],[/service|shoe/,/service|shoe/,/./],[/tall/,/tall/,/./],[/tv/,/tv/,/./],[/side-table/,/side/,/./],[/sink/,/kitchen/,/sink/],[/base|unit/,/kitchen/,/./],[/purifier/,/./,/purifier/],[/rolling/,/./,/rolling/]];
function like(b){const k=KIND.find(q=>q[0].test(b));if(!k)return '';const n=+(b.match(/(\d)-/)||[])[1]||2;let best='',e=99;for(const q of inCat(catKey)){if(!q.d3||!k[1].test(q.cat+' '+q.name.toLowerCase())||!k[2].test(q.name.toLowerCase()))continue;const m=+(q.name.match(/(\d)\s*-?\s*doors?/i)||[])[1]||2,d=Math.abs(m-n)+(/drawer|bottom|partition|dishwasher|hob/i.test(q.name)&&!/drawer|hob/.test(b)?.5:0);if(d<e){e=d;best=q.id}}return best}
function wanted(t,w,a,h,say){if(/slid|स्लाइड/.test(say)&&t==='wardrobe')return w>2100?'3-door-sliding-wardrobe':'sliding-wardrobe';if(t==='wardrobe')return FAM.wardrobe[w<650?0:w<1250?1:w<1700?2:w<2250?3:w<2650?4:5];if(t==='loft')return FAM.loft[w<650?0:w<1100?1:w<1450?2:3];if(t==='box')return a?FAM.cab[w<650?0:w<1050?1:w<1400?2:w<1700?3:w<2100?4:5]:h>1300?'standard-tall-unit':FAM.st[w<600?0:w<1050?1:w<1420?2:3];return ''}
const SAY=[[/kitchen|किचन/,'base-unit-shutters-shelf'],[/sink|सिंक/,'sink-unit-drawers'],[/\btv\b|टीवी/,'tv-unit-drawer-line-equal-drawers'],[/side ?table|bedside|साइड टेबल/,'2-drawer-side-table'],[/tall ?unit|टॉल/,'standard-tall-unit'],[/shoe|service|शू/,'st'],[/purifier|प्यूरीफायर/,'purifier-box'],[/rolling|शटर कैबिनेट/,'rolling-shutter-cabinet-600mm']];
let catBack=null,catSel='',catFind='';
function catalogue(done){catBack=done;const p=pend[pend.length-1],a=p?p.a:sel&&done==='swap'?sel.a:-1;const L=inCat(catKey),pick=re=>(L.find(q=>q.d3&&re.test(q.cat))||{}).cat;catSel=(a>0?pick(/cabinet|loft/):a===0?pick(/wardrobe/):L.some(q=>q.cat===catSel)?catSel:'')||pick(/wardrobe/)||(L[0]||{}).cat||'';catFind='';drawCat();if(!L.length)loadCats().then(()=>{if($('rooms').dataset.k==='cat')catalogue(done)})}
function drawCat(){const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e},o=$('rooms'),b=el('div','cat');o.innerHTML='';o.dataset.k='cat';o.append(b);const p=pend[pend.length-1],hd=el('div','hd');hd.append(el('h2','','Choose an item'));const c=el('button','b','Close');c.onclick=()=>{o.dataset.k='';show('rooms',false);panel()};hd.append(c);b.append(hd);
 if(p){const w=(p.x1-p.x0)*1e3,h=(p.y1-p.y0)*1e3,q=p.a?[w,h]:facing(p.x0,p.y0,p.x1,p.y1)%2?[h,w,p.h*1e3]:[w,h,p.h*1e3];b.append(el('small','','It will be made to fit your box: '+q.filter(v=>v>30).map(v=>fm(r5(v))).join(' × ')+' '+unit))}
 if(CATS.length>1){const l=el('label','cs','Catalogue'),q=el('select');for(const c of CATS){const p=el('option','',c.name+(c.standard?'':' (yours)'));p.value=c.key;p.selected=c.key===catKey;q.append(p)}q.onchange=async()=>{catKey=q.value;try{localStorage.setItem('r3cat_'+UID,catKey)}catch(e){}try{await loadItems(catKey)}catch(e){catSay='Could not load that catalogue.'}catalogue(catBack)};l.append(q);b.append(l)}
 if(catSay||!inCat(catKey).length)b.append(el('p','',catSay||'Loading items…'));
 const f=el('input');f.type='search';f.placeholder='Search, for example sliding';f.value=catFind;f.setAttribute('aria-label','Search items');b.append(f);const ch=el('div','chips'),gr=el('div','cards');
 const fill=()=>{ch.innerHTML='';for(const k of new Set(inCat(catKey).map(q=>q.cat))){const q=el('button','b'+(!catFind&&k===catSel?' on':''),catName(k));q.onclick=()=>{catSel=k;catFind=f.value='';fill()};ch.append(q)}ch.classList.toggle('hide',!!catFind);gr.innerHTML='';const ws=catFind.toLowerCase().split(/\s+/).filter(Boolean);let n=0;
  for(const it of inCat(catKey)){if(ws.length?!ws.every(w=>(it.name+' '+catName(it.cat)).toLowerCase().includes(w)):it.cat!==catSel)continue;n++;const d=el('button','card'),im=el('img');const lock=!proUser&&!it.free,pic=it.d3&&/^wdg/i.test(it.rule||'')&&window.R3THUMBS&&R3THUMBS[it.base]||it.img;if(pic)im.src=pic;im.alt='';d.append(im,el('b','',(lock?'🔒 ':'')+it.name),el('small','',it.d3?[it.W,it.H,it.D].map(fm).join(' × ')+' '+unit:'No 3D yet'));if(!it.d3)d.classList.add('no');d.onclick=()=>{if(lock)return HOST&&HOST.pricing();if(!it.d3)return;o.dataset.k='';show('rooms',false);chosen(it.id)};gr.append(d)}if(!n&&ws.length)gr.append(el('p','','No item with that name.'))};
 f.oninput=()=>{catFind=f.value.trim();fill()};fill();b.append(ch,gr);show('rooms',true);o.scrollTop=0}
function chosen(id){const it=CAT.get(id),p=pend[pend.length-1];
 if(catBack==='swap'&&sel){save();const was=sel.i&&CAT.get(sel.i);if(was&&was.cat!==it.cat||!was){resize(sel,'d',it.D);sel.h=it.H}sel.t='cat';sel.i=id;sel.n=0;sel.k=0;if(sel.a)sel.d=it.D;build(sel);return done9(sel)}
 if(p){save();pend.pop();const u=make(p,'cat',id);build(u);mode='';more=false;select(u);return done9(u)}
 tip('First draw a Floor box or Wall box where it goes, then choose the item.');panel()}            /* Jan 2027: items go only into a drawn box (dropItem no longer used) */
function done9(u){panel();const q=CAT.get(u.i);if(!q.ready&&!q.dead){tip('Loading '+q.name+'…');need(u.i).then(q=>{if(!units.includes(u))return;if(q.ready){if(sel===u)done9(u)}else tip(q.pro?q.name+' needs the Cutlist Builder plan.':q.dead?q.name+' has no 3D, so a plain box is shown.':'Could not load '+q.name+'. Check the internet.')});return}tip(q.name+(u.w>=2400&&u.lim?' stops at '+fm(u.w)+' '+unit+' wide.':'. Type its size above, or tap Move.'))}
/* no box drawn: the item comes in its catalogue size where the middle of the screen points */
function dropItem(id){const it=CAT.get(id),wl=isWall(it);camera.updateMatrixWorld();const r=ray({clientX:innerWidth/2,clientY:innerHeight*.55});let u;
 if(wl){const p=wallPt(r)||wallPt(ray({clientX:innerWidth/2,clientY:innerHeight*.4}));if(!p)return tip('Point the phone at the wall it should hang on, then choose it again.');const y=/loft/.test(it.cat)?Math.max(2.1,(roomH||0)-it.H/1e3):1.4;u={x:p[0]-it.W/2e3,y,w:it.W,h:it.H,d:it.D,t:'cat',i:id,n:0,c:col,a:p[2]}}
 else{const p=floorPt(r)||(()=>{const c=camNow(),d=r.direction.clone().transformDirection(new T.Matrix4().copy(wall.matrixWorld).invert());return inside([c.x+d.x*2,-(c.z+d.z*2)])})(),W=it.W/1e3,D=it.D/1e3;let b=null,g=1.6;for(const q of bounds())if(Math.abs(p[q[0]]-q[1])<g){g=Math.abs(p[q[0]]-q[1]);b=q}
  let f;if(b){f=b[0]?(b[2]<0?0:2):(b[2]>0?1:3)}else f=facing(p[0]-W/2,p[1]-D/2,p[0]+W/2,p[1]+D/2);u={x:0,y:0,w:it.W,h:it.H,d:it.D,t:'cat',i:id,n:0,c:col,a:0,f};const [ex,ey]=ext(u);u.x=p[0]-ex/2;u.y=p[1]-ey/2;if(b){const c=b[0]?'y':'x',e=b[0]?ey:ex;u[c]=b[2]>0?b[1]:b[1]-e}
  for(const [i,v,k] of bounds()){const c=i?'y':'x',e=i?ey:ex;if(k>0)u[c]=Math.max(u[c],v);else u[c]=Math.min(u[c],v-e)}}
 /* beside, not inside, what already stands there */
 const over=()=>units.find(o=>{if(o.a!==u.a)return false;const e=ext(u),q=ext(o);return u.x<o.x+q[0]-.01&&o.x<u.x+e[0]-.01&&u.y<o.y+q[1]-.01&&o.y<u.y+e[1]-.01});let o,n=0;const x0=u.x,y0=u.y,ax=u.a||u.f%2===0?'x':'y',ei=ax==='x'?0:1,free=()=>u.a?u.x>=walls[u.a].lo-.02&&u.x+u.w/1e3<=walls[u.a].hi+.02:bounds().every(([i,v,k])=>{const c=i?u.y:u.x,e=ext(u)[i];return k>0?c>=v-.02:c+e<=v+.02});
 while((o=over())&&n++<8)u[ax]=o[ax]+ext(o)[ei];if(over()||!free()){u.x=x0;u.y=y0;n=0;while((o=over())&&n++<8)u[ax]=o[ax]-ext(u)[ei];if(over()||!free()){u.x=x0;u.y=y0}}
 save();units.push(u);build(u);mode='';more=false;select(u);done9(u)}
let shown=0;
/* space a unit takes on its surface, in metres. Floor units: f = which way the front looks (0..3) */
const ext=u=>u.a?[u.w/1e3,u.h/1e3]:u.f%2?[u.d/1e3,u.w/1e3]:[u.w/1e3,u.d/1e3];
const FRONT=[[0,-1],[1,0],[0,1],[-1,0]];
function place(u){const g=u.g;if(u.a)g.position.set(u.x,u.y,0);else{const [a,b]=ext(u),z=new T.Vector3(...FRONT[u.f],0),y=new T.Vector3(0,0,1),x=new T.Vector3().crossVectors(y,z);g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));g.position.set(u.x+a/2,u.y+b/2,0).addScaledVector(x,-u.w/2e3).addScaledVector(z,-u.d/2e3)}if(g.parent!==walls[u.a].g)walls[u.a].g.add(g)}
/* new size: floor units keep their back where it is */
function resize(u,k,v){const [a,b]=ext(u),bx=u.x+a,by=u.y+b;u[k]=v;if(!u.a){const [c,d]=ext(u);if(u.f===0)u.y=by-d;if(u.f===3)u.x=bx-c}}
/* which way should it look? Back to the wall it stands at, or else front to you */
function facing(x0,y0,x1,y1){const X=x1-x0,Y=y1-y0,long=X>Y*1.4?0:Y>X*1.4?1:-1;let best=null,b=.45;for(const w of walls){if(w.floor)continue;const n=nrm(w),o=org(w),f=FRONT.findIndex(q=>q[0]*n.x-q[1]*n.z>.7);if(f<0)continue;const gap=f===0?-o.z-y1:f===2?y0+o.z:f===1?x0-o.x:o.x-x1;const g2=gap+(long>=0&&f%2!==long?.6:0);if(gap>-.3&&g2<b){b=g2;best=f}}if(best!==null)return best;
 const c=camera.position.clone().applyMatrix4(new T.Matrix4().copy(walls[0].g.matrixWorld).invert()),dx=c.x-(x0+x1)/2,dy=c.y-(y0+y1)/2;return(long>=0?long===1:Math.abs(dx)>Math.abs(dy))?(dx>0?1:3):(dy>0?2:0)}
function label(t){const c=document.createElement('canvas');c.width=640;c.height=96;const g=c.getContext('2d');g.fillStyle='rgba(18,20,23,.88)';g.beginPath();g.roundRect(4,4,632,88,22);g.fill();g.fillStyle='#ffe2a0';g.font='600 46px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,320,50);
 const x=new T.CanvasTexture(c);x.colorSpace=T.SRGBColorSpace;const s=new T.Sprite(new T.SpriteMaterial({map:x,depthTest:false,toneMapped:false}));s.scale.set(.64,.096,1);s.renderOrder=9;s.raycast=()=>{};return s}
const doorsFor=(t,w)=>t==='shelf'?1:Math.max(1,Math.min(8,Math.round(w/450)));
const r5=v=>Math.round(v/5)*5,fm=v=>unit==='in'?+(v/25.4).toFixed(1):v;                // sizes are kept in mm, shown in the chosen unit
function snap(){return JSON.stringify({u:units.map(({x,y,w,h,d,t,n,c,k,a,f,i,o,id})=>({x,y,w,h,d,t,n,c,k,a,f,i,o,id})),p:pend.map(p=>({a:p.a,pts:p.pts,h:p.h}))})}
function save(){hist.push(snap());if(hist.length>40)hist.shift()}
const TALL={wardrobe:2100,box:750,shelf:1800,loft:600};
function make(p,t,id,say){p.line.removeFromParent();const W=(p.x1-p.x0)*1e3,H=(p.y1-p.y0)*1e3;let u;
 if(p.a){const w=Math.max(200,Math.round(W));u={x:p.x0,y:p.y0,w,h:Math.max(150,Math.round(H)),d:0,t,n:doorsFor(t,w),c:col,a:p.a};id=id||suits(t,w,p.a,u.h,say);u.d=id?CAT.get(id).D:TYPES[t].d}
 else{if(t==='loft')t='box';const f=facing(p.x0,p.y0,p.x1,p.y1),w=Math.max(200,Math.round(f%2?H:W)),d=Math.max(150,Math.round(f%2?W:H));id=id||suits(t,w,0,p.h>.12?p.h*1e3:TALL[t],say);u={x:p.x0,y:p.y0,w,d,h:p.h>.12?Math.round(p.h*1e3):id&&t==='cat'?CAT.get(id).H:TALL[t],t,n:doorsFor(t,w),c:col,a:0,f}}
 if(id){u.t='cat';u.i=id;u.n=0}units.push(u);return u}
function buildPend(list,say){if(!pend.length)return false;save();const q=pend;pend=[];let u;if(list.length===q.length)q.forEach((p,i)=>{if(p.a===0&&list[i]==='loft'){const j=q.findIndex((o,k)=>o.a&&list[k]!=='loft');if(j>=0){list[i]=list[j];list[j]='loft'}}});q.forEach((p,i)=>{{const k=list[Math.min(i,list.length-1)];u=CAT.has(k)?make(p,'cat',k):make(p,k,'',say)};build(u)});mode='';more=false;select(u);return true}
function select(u){const o=sel;sel=u;if(!u)mv=false;if(o&&units.includes(o))build(o);if(u)build(u);panel()}
/* ---------- doodle ---------- */
const lm=new T.MeshBasicMaterial({color:'#2f6bff',toneMapped:false});
const solidM=new T.MeshLambertMaterial({color:'#4f86ff',transparent:true,opacity:.62});
const fillM=new T.MeshBasicMaterial({color:'#2f6bff',transparent:true,opacity:.22,depthWrite:false,toneMapped:false,side:T.DoubleSide}),bar=new T.BoxGeometry(1,1,1),dotG=new T.SphereGeometry(.024,16,12),dotM=new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false});
function stroke(p){finish(p);const w=p.x1-p.x0,h=p.y1-p.y0,t=.012;if(!p.line){const g=p.line=new T.Group();g.add(new T.Mesh(new T.PlaneGeometry(1,1),fillM));for(let i=0;i<4;i++)g.add(new T.Mesh(bar,lm));for(let i=0;i<4;i++)g.add(new T.Mesh(dotG,dotM));walls[p.a].g.add(g)}
 const g=p.line,k=g.children;g.position.set(p.x0,p.y0,.008);k[0].position.set(w/2,h/2,0);k[0].scale.set(Math.max(w,.001),Math.max(h,.001),1);
 [[w/2,0,w+t,t],[w/2,h,w+t,t],[0,h/2,t,h],[w,h/2,t,h]].forEach((q,i)=>{k[i+1].position.set(q[0],q[1],.002);k[i+1].scale.set(Math.max(q[2],.001),Math.max(q[3],.001),.006)});[[0,0],[w,0],[0,h],[w,h]].forEach((q,i)=>k[i+5].position.set(q[0],q[1],.006));
 if(p.a===0&&p.h!==undefined){if(!p.box){p.solid=new T.Mesh(new T.BoxGeometry(1,1,1).translate(.5,.5,.5),solidM);p.solid.renderOrder=2;g.add(p.solid);p.box=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1).translate(.5,.5,.5)),new T.LineBasicMaterial({color:'#2f6bff',toneMapped:false}));p.arrow=new T.Group();const am=new T.MeshBasicMaterial({color:'#ecb22e',toneMapped:false,depthTest:false}),c=new T.Mesh(new T.ConeGeometry(.06,.12,20),am),s2=new T.Mesh(new T.CylinderGeometry(.018,.018,.2,12),am);c.rotation.x=s2.rotation.x=Math.PI/2;c.position.z=.25;s2.position.z=.1;c.renderOrder=s2.renderOrder=8;p.arrow.add(c,s2);g.add(p.box,p.arrow)}p.box.scale.set(w,h,Math.max(p.h,.002));p.solid.scale.copy(p.box.scale);p.solid.visible=p.h>.02;p.arrow.position.set(w/2,h/2,p.h)}
 const txt=`≈ ${fm(r5(w*1e3))} × ${fm(r5(h*1e3))}${p.h>.02?' × H '+fm(r5(p.h*1e3)):''} ${unit}`;if(p.txt!==txt){p.txt=txt;if(p.tag){p.tag.removeFromParent();p.tag.material.map.dispose();p.tag.material.dispose()}p.tag=label(txt);p.tag.scale.multiplyScalar(.85);g.add(p.tag)}if(p.a===0)p.tag.position.set(w/2,h/2,p.h>.02?p.h/2:.06);else p.tag.position.set(w/2,h/2,.03);p.tag.material.rotation=roll()}
function finish(p){const xs=p.pts.map(a=>a[0]),ys=p.pts.map(a=>a[1]);p.x0=Math.min(...xs);p.x1=Math.max(...xs);p.y0=Math.min(...ys);p.y1=Math.max(...ys);return p.x1-p.x0>.12&&p.y1-p.y0>.1}
/* sides jump to the sides of units and rectangles already on this wall, and to its corners */
function stick(a,v,ax,skip){let b=.055,o=v;const t=q=>{if(Math.abs(v-q)<b){b=Math.abs(v-q);o=q}};units.forEach(u=>{if(u.a===a&&u!==skip){const e=ext(u);ax?(t(u.y),t(u.y+e[1])):(t(u.x),t(u.x+e[0]))}});pend.forEach(p=>{if(p!==skip&&p.a===a)ax?(t(p.y0),t(p.y1)):(t(p.x0),t(p.x1))});
 if(a===0){for(const w of walls)if(!w.floor){const n=nrm(w),q=org(w);if(ax?Math.abs(n.z)>.7:Math.abs(n.x)>.7)t(ax?-q.z:q.x)}}else if(!ax){t(walls[a].lo);t(walls[a].hi)}else t(0);return o}
const slide=(a,x,y,w,h,me)=>{const l=stick(a,x,0,me),k=stick(a,x+w,0,me)-w,m=stick(a,y,1,me),n=stick(a,y+h,1,me)-h;return[l!==x?l:k,m!==y?m:n]};
/* ---------- screen touch to a ray on the wall ---------- */
function ray(e){const c=R.xr.isPresenting?R.xr.getCamera().cameras[0]:camera;if(!c)return null;const nx=e.clientX/innerWidth*2-1,ny=1-e.clientY/innerHeight*2;
 const inv=new T.Matrix4().copy(c.projectionMatrix).invert(),o=new T.Vector3().setFromMatrixPosition(c.matrixWorld),d=new T.Vector3(nx,ny,.5).applyMatrix4(inv).applyMatrix4(c.matrixWorld).sub(o).normalize();return new T.Ray(o,d)}
const inv4=new T.Matrix4();
function onWall(r,only){let best=99,out=null;walls.forEach((w,i)=>{if(only!==undefined&&only!==i)return;inv4.copy(w.g.matrixWorld).invert();const q=r.clone().applyMatrix4(inv4);if(q.direction.z>-.02)return;const k=-q.origin.z/q.direction.z;if(k<0||k>(w.floor?9:14)||k>best)return;const p=q.at(k,new T.Vector3());if(only===undefined&&(p.x<w.lo-.01||p.x>w.hi+.01))return;best=k;out=[p.x,p.y,i]});return out}
let edge=null,lift=null,before='',down=null;
const rc=new T.Raycaster();let cur=null,drag=null;
const eye=()=>R.xr.isPresenting?R.xr.getCamera().cameras[0]:camera;
/* where the marked walls stand, in floor coordinates: [axis, place, side the room is on] */
const bounds=()=>walls.filter(w=>!w.floor).map(w=>{const n=nrm(w),o=org(w);return Math.abs(n.x)>.7?[0,o.x,Math.sign(n.x)]:[1,-o.z,-Math.sign(n.z)]});
const inside=q=>{for(const [i,v,k] of bounds())if((q[i]-v)*k<0)q[i]=v;return q};
/* the finger on the floor. On a wall it means the foot of that wall */
function floorPt(r){const h=onWall(r);if(!h)return null;if(h[2]===0)return inside([h[0],h[1]]);const v=org(walls[h[2]]).addScaledVector(axis(walls[h[2]]),h[0]);return inside([v.x,-v.z])}
function wallPt(r,only){if(only)return onWall(r,only);let b=null,bd=99;walls.forEach((w,i)=>{if(w.floor)return;const h=onWall(r,i);if(!h||h[0]<w.lo-.01||h[0]>w.hi+.01)return;const d=w.g.localToWorld(new T.Vector3(h[0],h[1],0)).distanceTo(r.origin);if(d<bd){bd=d;b=h}});if(b)b[1]=Math.max(0,b[1]);return b}
/* a drag along one direction is the length: 600 deep is filled in, back to the wall when it is near */
function footprint(a,b){const p=[...a],q=[...b],d=[Math.abs(q[0]-p[0]),Math.abs(q[1]-p[1])],i=d[0]<d[1]?0:1,L=d[1-i];if(L<.12||d[i]>Math.min(.35,Math.max(.12,L*.25)))return[p,q];
 let v=(p[i]+q[i])/2,k=0,g=.4;for(const [ax,at,side] of bounds())if(ax===i&&Math.abs(v-at)<g){g=Math.abs(v-at);v=at;k=side}if(!k){const c=camNow();k=Math.sign((i?-c.z:c.x)-v)||1}p[i]=v;q[i]=v+k*.6;return[p,q]}
/* pull a finished footprint back inside the walls */
function fit(p){for(const [i,v,k] of bounds()){const lo=i?p.y0:p.x0,hi=i?p.y1:p.x1,m=k>0?v-lo:v-hi;if(m*k>0)p.pts=p.pts.map(q=>{q=[...q];q[i]+=m;return q}),finish(p)}}
/* metres for one pixel of finger travel, at a point of the floor */
function reach(x,y,z){const c=eye(),v=walls[0].g.localToWorld(new T.Vector3(x,y,z)),o=new T.Vector3().setFromMatrixPosition(c.matrixWorld),D=Math.max(.5,v.distanceTo(o));return{s:D/(c.projectionMatrix.elements[5]*innerHeight/2),dip:Math.abs(o.y-v.y)/D,D}}
/* finger travel to a move on the floor: sideways and away from you */
function glideBy(px,py,x,y){const q=reach(x,y,0),v=new T.Vector3().setFromMatrixColumn(eye().matrixWorld,0).transformDirection(new T.Matrix4().copy(walls[0].g.matrixWorld).invert()),l=Math.hypot(v.x,v.y)||1,a=v.x/l,b=v.y/l,f=-py*q.s/Math.max(.4,q.dip),k=px*q.s;return[a*k-b*f,b*k+a*f]}
function pickUnit(r){rc.ray.copy(r);const h=rc.intersectObjects(units.map(u=>u.g),true).find(h=>h.object.isMesh);return h&&h.object.userData.u}
ui.addEventListener('beforexrselect',e=>e.preventDefault());
ui.addEventListener('pointerdown',e=>{if(e.target!==ui||!fixed||step||down)return;const r=ray(e);if(!r)return;ui.setPointerCapture(e.pointerId);down={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,far:0};
 if(mode==='corner'){const p=onWall(r);if(!p)return tip('Touch the line where the wall meets the floor.');edge={a:p[2],x0:p[0],y0:p[1],x:p[0],y:p[1]};showEdge();return}
 before=snap();const top=pend[pend.length-1];
 const px=(q,x,y,z)=>{const c=eye(),v=walls[q.a].g.localToWorld(new T.Vector3(x,y,z||0)).applyMatrix4(new T.Matrix4().copy(c.matrixWorld).invert()).applyMatrix4(c.projectionMatrix);return Math.hypot((v.x+1)/2*innerWidth-e.clientX,(1-v.y)/2*innerHeight-e.clientY)};
 const pull=q=>{const c=reach((q.x0+q.x1)/2,(q.y0+q.y1)/2,Math.min(q.h,1));lift={p:q,h:q.h,k:c.s*1.4/Math.max(.45,Math.sqrt(1-c.dip*c.dip))}};
 const corner=q=>{for(const [x,y,ox,oy] of [[q.x0,q.y0,q.x1,q.y1],[q.x1,q.y0,q.x0,q.y1],[q.x0,q.y1,q.x1,q.y0],[q.x1,q.y1,q.x0,q.y0]])if(px(q,x,y)<30){q.pts=[[ox,oy],[x,y]];cur=q;q.old=1;return true}};
 if(mode==='raise'&&top){if(!corner(top))pull(top);return}
 for(const q of pend)if(q.a===0&&px(q,(q.x0+q.x1)/2,(q.y0+q.y1)/2,q.h+.2)<44)return pull(q);
 for(const q of pend)if(corner(q))return;
 for(const q of pend){if(q.a===0){if(mode!=='')continue;rc.ray.copy(r);if(!rc.intersectObject(q.h>.02?q.solid:q.line.children[0]).length)continue;cur=q;q.old=1;q.at=[q.x0,q.y0];return}
  if(mode==='floor')continue;const z=onWall(r,q.a);if(z&&z[0]>q.x0&&z[0]<q.x1&&z[1]>q.y0&&z[1]<q.y1){cur=q;q.old=1;q.grab=[z[0]-q.x0,z[1]-q.y0];return}}
 if(mode==='floor'){const p=floorPt(r);if(!p)return tip('Point the phone lower so the floor is in view.');const a=[stick(0,p[0],0),stick(0,p[1],1)];cur={pts:[a,a],from:a,a:0};$('dock').style.visibility='hidden';return}
 if(mode==='wallr'){const p=wallPt(r);if(!p)return tip('That wall is not marked yet. Tap ⋯ then Add wall.');const x=stick(p[2],p[0],0),y=stick(p[2],p[1],1);cur={pts:[[x,y],[x,y]],a:p[2]};$('dock').style.visibility='hidden';return}
 const u=pickUnit(r);
 if(u){if(sel!==u)select(u);if(mv){drag={u,s:snap(),m:0,at:[u.x,u.y]};if(u.a){const p=onWall(r,u.a);if(p)drag.off=[p[0]-u.x,p[1]-u.y];else drag=null}}}else if(sel&&!mv)select(null);else if(room)drag={orb:1}});
ui.addEventListener('pointermove',e=>{if(!down||e.pointerId!==down.id)return;const r=ray(e);if(!r)return;const mx=e.clientX-down.lx,my=e.clientY-down.ly;down.lx=e.clientX;down.ly=e.clientY;down.far=Math.max(down.far,Math.hypot(e.clientX-down.x,e.clientY-down.y));
 if(edge){const q=onWall(r,edge.a);if(q){edge.x=q[0];edge.y=q[1];showEdge()}return}
 if(lift){let h=Math.max(0,Math.min(3.2,lift.h+(down.y-e.clientY)*lift.k)),b=.03;for(const u of units){const t=u.a?u.y:u.h/1e3;if(Math.abs(t-h)<b){b=Math.abs(t-h);h=t}}lift.p.h=h;stroke(lift.p);return}
 if(drag&&drag.orb){yaw-=mx*.004;pit=Math.max(-.5,Math.min(.6,pit+my*.003));return}
 if(cur){const w=cur.x1-cur.x0,h=cur.y1-cur.y0;
  if(cur.at){const d=glideBy(mx,my,(cur.x0+cur.x1)/2,(cur.y0+cur.y1)/2);cur.at[0]+=d[0];cur.at[1]+=d[1];const [x,y]=slide(0,cur.at[0],cur.at[1],w,h,cur);cur.pts=[[x,y],[x+w,y+h]];finish(cur);fit(cur)}
  else if(cur.a===0){const p=floorPt(r);if(!p)return;const q=[stick(0,p[0],0,cur),stick(0,p[1],1,cur)];if(cur.from){if(down.far<10)return;cur.pts=footprint(cur.from,q)}else cur.pts[1]=q}
  else{const p=wallPt(r,cur.a);if(!p)return;if(cur.grab){const [x,y]=slide(cur.a,p[0]-cur.grab[0],p[1]-cur.grab[1],w,h,cur);cur.pts=[[x,y],[x+w,y+h]]}else cur.pts[1]=[stick(cur.a,p[0],0,cur),stick(cur.a,Math.max(0,p[1]),1,cur)]}
  stroke(cur);return}
 if(drag){const u=drag.u;if(!drag.m&&down.far<8)return;let p;if(u.a){p=onWall(r,u.a);if(!p)return;drag.at=[p[0]-drag.off[0],p[1]-drag.off[1]]}else{const e2=ext(u),d=glideBy(mx,my,u.x+e2[0]/2,u.y+e2[1]/2);drag.at[0]+=d[0];drag.at[1]+=d[1]}
  if(!drag.m){hist.push(drag.s);drag.m=1}const e2=ext(u);[u.x,u.y]=slide(u.a,drag.at[0],drag.at[1],...e2,u);if(!u.a)for(const [i,v,k] of bounds()){const c=i?'y':'x';if(k>0)u[c]=Math.max(u[c],v);else u[c]=Math.min(u[c],v-e2[i])}place(u);shown=performance.now()}});
const RAISE='Slide your finger UP anywhere to raise the box, or type the height below.';
const up=e=>{if(!down||e.pointerId!==down.id)return;const tap=down.far<10,r=tap&&ray(e);down=null;$('dock').style.visibility='';
 if(edge){const q=edge;edge=null;hideEdge();addWall(q);return}
 if(lift){const p=lift.p;lift=null;if(before!==snap())hist.push(before);panel();tip(p.h>.05?'Slide again to change the height. Tap Done when it is right.':RAISE);return}
 if(cur){const p=cur;cur=null;delete p.grab;delete p.at;delete p.from;
  if(p.old){delete p.old;if(!finish(p)){pend=pend.filter(q=>q!==p);p.line.removeFromParent();if(mode==='raise')mode='floor'}if(before!==snap())hist.push(before);panel()}
  else if(p.line&&finish(p)){pend.push(p);hist.push(before);if(p.a===0){p.h=0;stroke(p);mode='raise';panel();tip(RAISE)}else{tip('Rectangle ready. Pull a white corner to adjust, then choose what to build.');if(wait){const w=wait;wait='';hear(w)}panel()}}
  else{if(p.line)p.line.removeFromParent();const u=r&&pickUnit(r);if(u){mode='';select(u)}else tip(p.a?WALLSAY:FLOORSAY)}}
 if(drag&&drag.m)zones();drag=null};
ui.addEventListener('pointerup',up);ui.addEventListener('pointercancel',up);
const FLOORSAY='Put your finger on the floor and slide along the wall for the length. Or slide corner to corner.',WALLSAY='Slide corner to corner on the wall.';
function boxDone(){const p=pend[pend.length-1];if(p&&p.h<=.05){sizes();if(barF[2])barF[2][0].focus();return tip('Type the height below, or slide your finger up.')}mode='';panel();tip('Box ready. Choose what it is. Drag it to move it.');if(wait){const w=wait;wait='';hear(w)}}
/* length, depth and height typed in */
function putSize(p,L,D,H){const f=p.f0??(p.f0=facing(p.x0,p.y0,p.x1,p.y1)),lim=v=>Math.max(100,Math.min(6000,v))/1e3,nx=f%2?D:L,ny=f%2?L:D,at=bounds();
 const put=(i,v,lo,hi)=>{if(!v)return[lo,hi];v=lim(v);const end=at.some(b=>b[0]===i&&b[2]<0&&Math.abs(b[1]-hi)<.03)||(i?f===0:f===3);return end?[hi-v,hi]:[lo,lo+v]},x=put(0,nx,p.x0,p.x1),y=put(1,ny,p.y0,p.y1);p.pts=[[x[0],y[0]],[x[1],y[1]]];finish(p);fit(p);if(H)p.h=Math.max(50,Math.min(3500,H))/1e3;stroke(p)}
/* the size boxes at the top: for the box being made, or the unit that is selected */
let barT=null,barU='',barF=[];
function sizes(){const t=fixed&&!step&&mode!=='corner'&&(pend[pend.length-1]||sel)||null,hid=!t||!!(cur&&!cur.old)||mv;show('bar',!hid);if(!t){barT=null;return}
 const P=!t.t,fl=t.a===0;
 if(t!==barT||barU!==unit){barT=t;barU=unit;const b=$('bar');b.innerHTML='';const wr=(k,v)=>{if(P){if(fl)putSize(t,k==='L'&&v,k==='D'&&v,k==='H'&&v);else{const x=t.x0,y=t.y0,w=t.x1-x,h=t.y1-y,m=v/1e3;t.pts=k==='L'?[[x,y],[x+m,y+h]]:k==='H'?[[x,y],[x+w,y+m]]:[[x,m],[x+w,m+h]];stroke(t);finish(t)}}else{v=Math.round(v);if(k==='F')t.y=v/1e3;else{const q={L:['w',200,6000],D:['d',100,1200],H:['h',150,3500]}[k];resize(t,q[0],Math.max(q[1],Math.min(q[2],v)))}build(t);panel()}};
  const rd={L:()=>P?1e3*(fl&&t.f0%2?t.y1-t.y0:t.x1-t.x0):t.w,D:()=>P?1e3*(t.f0%2?t.x1-t.x0:t.y1-t.y0):t.d,H:()=>P?1e3*(fl?t.h||0:t.y1-t.y0):t.h,F:()=>1e3*(P?t.y0:t.y)};
  barF=(fl?[['Length','L'],['Depth','D'],['Height','H']]:[['Width','L'],['Height','H'],['From floor','F']]).map(([n,k])=>{const l=document.createElement('label'),i=document.createElement('input');l.textContent=n;i.type='number';i.step='any';i.inputMode='decimal';i.enterKeyHint='done';if(k==='H'){i.className='key';i.placeholder=unit==='in'?84:2100}i.setAttribute('aria-label',n);
   let was='';i.onfocus=()=>{was=snap();i.select()};i.oninput=()=>{const v=+i.value*(unit==='in'?25.4:1);if(v>=(k==='F'?0:50)&&i.value!=='')wr(k,v)};i.onblur=()=>{if(was&&was!==snap()){hist.push(was);zones()}was='';scrollTo(0,0)};i.onkeydown=e=>{if(e.key==='Enter')i.blur()};l.append(i);b.append(l);return[i,rd[k]]});
  const u=document.createElement('button');u.textContent=unit;u.setAttribute('aria-label','Switch inches or mm');u.onclick=()=>{unit=unit==='in'?'mm':'in';try{localStorage.setItem('r3u',unit)}catch(e){}units.forEach(build);pend.forEach(stroke);panel()};b.append(u);if(!P){/* an item: Move hides this box while it is dragged; Done closes it */const r=document.createElement('div'),m=document.createElement('button'),d=document.createElement('button');r.className='mvr';m.textContent='✥ Move';const od=document.createElement('button'),ed=document.createElement('button');od.textContent=opened?'Close doors':'Open doors';od.onclick=()=>{opened=!opened;od.textContent=opened?'Close doors':'Open doors';panel()};ed.textContent='✎ Edit inside';ed.onclick=()=>editInside(t);m.onclick=()=>{mv=true;panel();tip('Drag the item to place it. Tap the button below when it sits right.')};d.className='on';d.textContent='✓ Done';d.onclick=()=>{select(null);tip('Tap an item to change its size or move it.')};r.append(m,od,ed,d);b.append(r)}}
 if(P&&fl&&(t.f0===undefined||cur===t||mode!=='raise')&&!barF.some(q=>q[0]===document.activeElement))t.f0=facing(t.x0,t.y0,t.x1,t.y1);
 for(const [i,g] of barF)if(document.activeElement!==i){const v=g(),q=v>30||v>=0&&i.className!=='key'?String(fm(unit==='in'?v:Math.round(v))):'';if(i.value!==q)i.value=q}}
setInterval(()=>{if(fixed||barT)sizes()},150);
addEventListener('wheel',e=>{if(fixed&&room)dist=Math.max(1,Math.min(5,dist+e.deltaY*.002))},{passive:true});
/* ---------- talk ---------- */
const WORDS=[['loft',/loft|लॉफ्ट|लोफ्ट|लाफ्ट/],['wardrobe',/wardrobe|almari|almirah|cupboard|अलमारी|वार्डरोब|वॉर्डरोब|कपाट/],['shelf',/shel(f|ves)|rack|शेल्फ|रैक/],['box',/box|storage|cabinet|बॉक्स|स्टोरेज|कैबिनेट|कॅबिनेट/]];
const NUM={one:1,two:2,to:2,three:3,four:4,for:4,five:5,six:6,seven:7,eight:8,'एक':1,'दो':2,'तीन':3,'चार':4,'पांच':5,'पाँच':5,'छह':6};
let wait='',hush=0;
function hear(s){const said=s;s=' '+s.toLowerCase().replace(/storage box|स्टोरेज बॉक्स/g,'box').replace(/(\d+(?:\.\d+)?)\s*(?:inch(?:es)?|इंच|")/g,(q,n)=>Math.round(n*25.4)).replace(/(\d+(?:\.\d+)?)\s*(?:feet|foot|ft|फुट|फीट)/g,(q,n)=>Math.round(n*304.8))+' ';$('heard').textContent='“'+said.trim()+'”';clearTimeout(hush);hush=setTimeout(()=>$('heard').textContent='',5000);let did=false;
 if(look&&pend.length&&/mirror|शीशा|आईना|मिरर/.test(s)&&!/loft|box|wardrobe|shel/.test(s))return mask();
 const found=[];s.split(/\s+/).forEach(w=>{const t=WORDS.find(q=>q[1].test(w));if(t)found.push(t[0])});
 for(const [re,id] of SAY)if(re.test(s)){const p=pend[pend.length-1]||sel,w=p?p.t?p.w:Math.max(p.x1-p.x0,p.a?0:p.y1-p.y0)*1e3:900,q=id==='st'?FAM.st[w<600?0:w<1050?1:w<1420?2:3]:id;const c9=cidOf(q)||like(q);if(!c9)break;found.length=0;found.push(c9);break}
 let c=COLS.findIndex((q,i)=>new RegExp(q[0]+'|'+['वॉलनट','ओक','सफेद|व्हाइट|वाइट','ग्रे','हरा|ग्रीन'][i],'i').test(s));
 if(c>=0)col=c;
 if(found.length&&pend.length)did=buildPend(found,s);
 else if(found.length&&sel&&(sel.a||found[0]!=='loft')&&!/below|under|above|नीचे|ऊपर/.test(s)){save();const k=found[0],id=CAT.has(k)?k:suits(k,sel.w,sel.a,sel.h,s);if(id){sel.t='cat';sel.i=id;sel.n=0}else{sel.t=k;sel.i=undefined;sel.n=1}if(sel.a)sel.d=id?CAT.get(id).D:TYPES[k].d;build(sel);did=true}
 {const l=pend[pend.length-1],m=!did&&l&&l.a===0&&(s.match(/(?:height|high|tall|ऊंचाई|ऊँचाई|हाइट)\D*(\d{3,4})/)||s.match(/(\d{3,4})\s*(?:mm)?\s*(?:height|high|tall)/));if(m){save();l.h=Math.max(150,Math.min(3500,+m[1]))/1e3;stroke(l);return boxDone()}}
 if(!sel&&!found.length&&!pend.length&&units.length)select(units[units.length-1]);
 if(sel){let m=s.match(/(\S+)\s*(?:doors?|shutters?|दरवाज|डोर|शटर)/);const n=m&&(+m[1]||NUM[m[1]]);if(n>0&&n<=10){const fm9=sel.i&&Object.values(FAM).find(f=>f!==FAM.kdr&&f.includes(baseOf(sel.i)));if(!sel.i){if(!did)save();sel.n=n;build(sel);did=true}else if(fm9&&fm9[n-1]){const c9=cidOf(fm9[n-1],keyOf(sel.i));if(c9){if(!did)save();sel.i=c9;build(sel);did=true}}}
  m=s.match(/(?:depth|deep|गहराई|डेप्थ)\D*(\d{2,4})/)||s.match(/(\d{2,4})\s*(?:mm)?\s*(?:deep|depth)/);if(m){if(!did)save();resize(sel,'d',Math.max(100,Math.min(1200,+m[1])));build(sel);did=true}
  m=s.match(/(?:height|high|tall|ऊंचाई|ऊँचाई|हाइट)\D*(\d{3,4})/)||s.match(/(\d{3,4})\s*(?:mm)?\s*(?:height|high|tall)/);if(m){if(!did)save();sel.h=Math.max(150,Math.min(3500,+m[1]));build(sel);did=true}
  m=s.match(/(\S+)\s*(?:drawers?|draws?|ravan|raavan|drovers?|ड्रॉअर|ड्रावर|ड्रॉवर|दराज)/);const kd=m&&(+m[1]||NUM[m[1]]||(/^(a|with|and|add)$/.test(m[1])?1:0));if(kd>0&&kd<=5){if(!sel.i){if(!did)save();sel.k=kd;build(sel);did=true}else{const q=FAM.st.includes(baseOf(sel.i))?{2:'2-drawers-2-doors-service-table-shoe-rack',3:'3-drawers-3-doors-service-table-shoe-rack'}[kd]:/side-table/.test(sel.i)?{2:'2-drawer-side-table',3:'3-drawer-side-table'}[kd]:CAT.get(sel.i).cat==='kitchen carcass'?FAM.kdr[kd-1]:'';const c9=q&&cidOf(q,keyOf(sel.i));if(c9){if(!did)save();sel.i=c9;build(sel);did=true}}}
  if(c>=0){if(!did)save();sel.c=c;build(sel);did=true}
  if(/delete|remove|हटा/.test(s)){del();did=true}}
 if(/open|खोल/.test(s)&&!/open shelf/.test(s)){opened=true;did=true}if(/close|बंद/.test(s)){opened=false;did=true}
 if(!did&&found.length&&!pend.length){wait=said;mode=found[0]==='loft'?'wallr':'floor';panel();return tip('Heard. Now draw where it goes and I will build it.')}
 panel();tip(did?(look?'Done. Walk closer slowly to look at it.':'Done. Walk closer to look at it.'):found.length?'Drag a rectangle on the floor or a wall first, then say it again.':sel&&sel.i&&/door|drawer|दरवाज|दराज/.test(s)?'This item does not come that way. Tap ⋯ then Change item to see the others.':'Not understood. Try “build a sliding wardrobe here”, or tap Items to choose.')}
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
$('talk').onclick=()=>{if(!SR)return tip('Talking does not work in this browser. Tap what to build.');if(rec){rec.stop();return}
 rec=new SR();rec.lang='en-IN';rec.interimResults=true;$('talk').classList.add('live');$('talk').textContent='● Listening';let fin='';
 let quiet=0;const hush1=()=>{clearTimeout(quiet);quiet=setTimeout(()=>rec&&rec.stop(),1600)};
 rec.onresult=e=>{let t='';for(const r of e.results){const x=r[0].transcript.trim();if(!x)continue;t=x.toLowerCase().startsWith(t.toLowerCase())?x:t+' '+x}t=t.trim();if(!t)return;fin=t;clearTimeout(hush);$('heard').textContent='“'+t+'”';hush1()};
 rec.onerror=e=>tip(e.error==='not-allowed'?'Talking is not allowed here. Tap what to build.':'Could not hear you ('+e.error+'). Try again.');
 rec.onend=()=>{rec=null;clearTimeout(quiet);$('talk').classList.remove('live');$('talk').textContent='🎤 Talk';if(fin)hear(fin)};rec.start()};
/* ---------- panels ---------- */
const tip=t=>$('tip').textContent=t,show=(i,v)=>$(i).classList.toggle('hide',!v);
function panel(){zones();if(!sel)mv=false;if(!$('mvb'))mkMvb();if(!$('shw'))mkShw();show('mvb',fixed&&!step&&!!sel&&mv);show('rb',(look||room)&&!step);$('rb').textContent=(room?'Project':rid?RM.rooms[rid].name:goal?goal.name:'Rooms')+' ▾';if(goal&&goal.thumb&&$('ref').src!==goal.thumb)$('ref').src=goal.thumb;show('ref',!!(goal&&goal.thumb&&(!fixed||step)));show('scan',!fixed||step);$('lock').classList.toggle('pulse',!!goal&&goal!==tapG);show('tools',fixed&&!step&&!mv);show('dot',step);$('lock').textContent=step?'Set top':look||!session?'Set corner':'Fix floor';$('floor').classList.toggle('hide',!!goal&&!step);$('floor').textContent=step?'Skip':'Corner hidden? Floor only';const rz=mode==='raise'&&pend.length>0;if(rz)show('tools',false);$('draw').classList.toggle('on',mode==='floor');$('drawW').classList.toggle('on',mode==='wallr');$('addw').classList.toggle('on',mode==='corner');$('open').textContent=opened?'Close doors':'Open doors';
 show('xtra',fixed&&more&&!sel);$('more').classList.toggle('on',more);show('types',fixed&&!mv&&(pend.length||sel&&more));$('types').innerHTML='';$('types').classList.remove('grp');if(rz){show('xtra',false);show('size',false);show('cols',false);for(const [t,f,on] of [['Remove',()=>{save();pend.pop().line.removeFromParent();mode='floor';panel();tip(FLOORSAY)}],['Done',boxDone,1]]){const b=document.createElement('button');b.className='b big'+(on?' on':'');b.textContent=t;b.onclick=f;$('types').append(b)}return}{const b=document.createElement('button');b.className='b on';b.dataset.g='p';b.textContent=pend.length?'Choose item':'Change item';b.onclick=()=>catalogue(pend.length?'new':'swap');if(pend.length||sel)$('types').append(b)}const pl=pend[pend.length-1],onF=pend.length?pl.a===0:sel&&sel.a===0;for(const k in TYPES){if(!pend.length)break;if(onF?k==='loft':k==='wardrobe'&&!(sel&&sel.t===k&&!pend.length))continue;const b=document.createElement('button');b.className='b'+(sel&&!pend.length&&sel.t===k?' on':'');b.dataset.g='q';b.textContent=TYPES[k].n;
  b.onclick=()=>{if(pend.length)buildPend([k]);else if(sel){save();sel.t=k;if(sel.a)sel.d=TYPES[k].d;sel.n=doorsFor(k,sel.w);build(sel);panel()}tip(look?'Tap Move to move it. ⋯ changes the item.':'Tap Move to move it. Walk closer to look at it.')};$('types').append(b)}
 const chip=(t,f,on)=>{const b=document.createElement('button');b.className='b'+(on?' on':'');b.textContent=t;b.onclick=f;$('types').append(b)};
 if(pend.length&&pl.a===0){chip('Raise',()=>{mode='raise';panel();tip(RAISE)})}
 if(look&&pend.length&&pl.a)chip('It is a mirror',mask);
 if(sel&&!pend.length&&sel.a===0)chip('Turn front',()=>{save();sel.f=(sel.f+1)%4;const e=ext(sel);build(sel);panel()});
 if(look&&pend.length&&pl.a){const z=document.createElement('button');z.className='b'+(sized?'':' on');z.textContent='Set real size';z.onclick=realSize;$('types').append(z)}if(pend.length){const x=document.createElement('button');x.className='b';x.textContent='Remove';x.onclick=()=>{save();const p=pend.pop();p.line.removeFromParent();panel()};$('types').append(x)}
 if(sel&&!pend.length){const o=document.createElement('button');o.className='b';o.textContent=opened?'Close doors':'Open doors';o.onclick=()=>{opened=!opened;panel()};$('types').append(o);const b=document.createElement('button');b.className='b';b.textContent='Delete';b.onclick=del;$('types').append(b)}
 groupTypes();show('cols',fixed&&!!sel&&!pend.length&&!mv);$('cols').innerHTML='';COLS.forEach((c,i)=>{const b=document.createElement('button');b.className='sw'+((sel&&!pend.length?sel.c:col)===i?' on':'');b.style.background=c[1];b.setAttribute('aria-label',c[0]);b.onclick=()=>{col=i;if(sel&&!pend.length){save();sel.c=i;build(sel)}panel()};$('cols').append(b)});
 show('size',fixed&&sel&&more&&!pend.length);$('size').innerHTML='';if(sel)[['Width','w',50,200,6000],['Height','h',50,150,3500],['Depth','d',50,100,1200],['Doors','n',1,1,10],['Drawers','k',1,0,5]].slice(0,sel.i?3:5).forEach(([n,k,s,lo,hi])=>{const c=document.createElement('span');c.innerHTML=`<small>${n}</small><div><button aria-label="${n} less">−</button><b>${k==='n'||k==='k'?sel[k]||0:fm(sel[k])}</b><button aria-label="${n} more">+</button></div>`;
  const [a,z]=c.querySelectorAll('button'),f=v=>{save();resize(sel,k,Math.max(lo,Math.min(hi,Math.round((sel[k]||0)+v))));build(sel);panel()};if(unit==='in'&&k!=='n'&&k!=='k')s=50.8;a.onclick=()=>f(-s);c.querySelector('b').onclick=()=>{if(k!=='n'&&k!=='k')ask('Exact '+n.toLowerCase(),[[n,sel[k]]],([v])=>{save();resize(sel,k,Math.round(Math.max(lo,Math.min(hi,v))));build(sel);panel()})};z.onclick=()=>f(s);$('size').append(c)})}
/* the options after drawing a box, in three groups: the main button, quick builds, small links */
function groupTypes(){const T=$('types'),bs=[...T.children];if(!bs.length)return;const P=[],Q=[],L=[];for(const b of bs){const g=b.dataset.g||'l';if(g==='l'&&/^(Remove|Delete|Sure\?)$/.test(b.textContent))b.classList.add('red');(g==='p'?P:g==='q'?Q:L).push(b)}
 T.innerHTML='';T.classList.add('grp');const box=(c,a)=>{if(!a.length)return;const d=document.createElement('div');d.className=c;d.append(...a);T.append(d)};box('gp',P);if(Q.length){const s=document.createElement('small');s.textContent='Quick build';T.append(s)}box('gq',Q);box('gl',L)}
/* ⋯ Show walls: the marked walls stay visible as grids */
function mkShw(){const b=document.createElement('button');b.id='shw';b.className='b'+(showW?' on':'');b.textContent=showW?'Hide walls':'Show walls';b.onclick=()=>{showW=!showW;try{localStorage.setItem('r3sw',showW?'1':'0')}catch(e){}walls.forEach(w=>{clearTimeout(w.t);w.grid.visible=showW});b.textContent=showW?'Hide walls':'Show walls';b.classList.toggle('on',showW);tip(showW?'Walls show as grids. Tap Hide walls to hide them.':'Walls hidden.')};$('xtra').prepend(b)}
/* the bar shown while an item is being moved */
function mkMvb(){const d=document.createElement('div'),b=document.createElement('button');d.id='mvb';d.className='row hide';b.className='b big on';b.textContent='✓ Position set — back to sizes';b.onclick=()=>{mv=false;panel();if(sel){const q=CAT.get(sel.i);tip((q?q.name+'. ':'')+'Type its size above, or tap Move.')}};d.append(b);$('dock').insertBefore(d,$('tools'))}
function del(){if(!sel)return;save();sel.g.removeFromParent();units=units.filter(u=>u!==sel);sel=null;panel()}
$('items').onclick=()=>{if(!pend.length)return tip('First draw a Floor box or Wall box where it goes, then choose the item.');catalogue('new')};
$('undo').onclick=()=>{const s=hist.pop();if(!s)return tip('Nothing to undo.');
 if(s==='W'){const a=walls.length-1;if(a<1||units.some(u=>u.a===a)||pend.some(p=>p.a===a))return tip('Nothing to undo.');const w=walls.pop();w.g.removeFromParent();trim();replan();return tip('Wall removed.')}
 units.forEach(u=>u.g.removeFromParent());pend.forEach(p=>p.line.removeFromParent());sel=null;const o=JSON.parse(s);units=o.u;units.forEach(build);pend=o.p.map(q=>{const p={pts:q.pts,a:q.a,h:q.h};stroke(p);finish(p);return p});const l=pend[pend.length-1];if(l&&l.a===0&&!(l.h>.05))mode='raise';else if(mode==='raise')mode='floor';panel()};
const go=(m,t)=>{if(sel)select(null);mode=m;more=false;panel();tip(t)};$('draw').onclick=()=>go('floor',FLOORSAY);$('drawW').onclick=()=>go('wallr',WALLSAY);
$('more').onclick=()=>{more=!more;panel()};
$('open').onclick=()=>{opened=!opened;panel()};
/* ---------- the wall ---------- */
let step='',Pk=null,topH=0,roomH=0,rid='',goal=null,thumb='';let fixed=false,session=null,hts=null,hit=null,hitM=null,refS=null,anchor=null,anchorOff=null,known=false;
/* room frame: a point on the floor and the direction that faces you */
function setRoom(pos,n){const z=new T.Vector3(n.x,0,n.z).normalize(),y=new T.Vector3(0,1,0),x=new T.Vector3().crossVectors(y,z);wall.matrix.makeBasis(x,y,z).setPosition(pos);wall.updateMatrixWorld(true)}
newWall(new T.Matrix4().makeRotationX(-Math.PI/2),true);
/* surfaces as the follower needs them */
const plain=()=>walls.map(w=>{const e=w.g.matrixWorld.elements,n=[e[8],e[9],e[10]],o=[e[12],e[13],e[14]],m=Math.max(w.lo+.3,Math.min(w.hi-.3,0));return{n,o,d:n[0]*o[0]+n[1]*o[1]+n[2]*o[2],ax:[e[0],e[1],e[2]],ay:[e[4],e[5],e[6]],floor:!!w.floor,span:w.floor?[-.4,.4,-.4,.4]:[Math.max(w.lo+.3,m-.6),Math.min(w.hi-.3,m+.6),.7,2]}});
function replan(){wall.updateMatrixWorld(true);if(look&&fol&&fixed){fol.replan(plain());zones()}}
const camNow=()=>new T.Vector3().setFromMatrixPosition((R.xr.isPresenting?R.xr.getCamera():camera).matrixWorld).applyMatrix4(new T.Matrix4().copy(wall.matrixWorld).invert());
/* a wall from the finger: slid along its bottom line on the floor, or touched at the corner of a wall that is already there */
function wallFrom(q){const c=camNow();let P,n;
 if(q.a===0){const dx=q.x-q.x0,dy=q.y-q.y0;P=new T.Vector3((q.x+q.x0)/2,0,-(q.y+q.y0)/2);const along=Math.hypot(dx,dy)>.2?Math.abs(dx)>Math.abs(dy):Math.abs(c.z-P.z)>Math.abs(c.x-P.x);n=along?new T.Vector3(0,0,Math.sign(c.z-P.z)||1):new T.Vector3(Math.sign(c.x-P.x)||1,0,0)}
 else{const f=walls[q.a],x=axis(f);P=org(f).addScaledVector(x,q.x);n=x.multiplyScalar(c.clone().sub(P).dot(x)<0?-1:1).round()}
 const y=new T.Vector3(0,1,0);return{P,n,m:new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y,n),y,n).setPosition(P),far:c.clone().sub(P).dot(n)}}
let ghost=null;
function showEdge(){if(!edge)return;const w=wallFrom(edge);if(!ghost){ghost=new T.Group();ghost.matrixAutoUpdate=false;const g=grid.clone();g.position.y=2;ghost.add(g,new T.Mesh(new T.BoxGeometry(5,.02,.02),new T.MeshBasicMaterial({color:'#ecb22e',toneMapped:false,depthTest:false})),new T.Mesh(new T.PlaneGeometry(4,4).translate(0,2,0),new T.MeshBasicMaterial({color:'#ecb22e',transparent:true,opacity:.12,depthWrite:false})));wall.add(ghost)}ghost.matrix.copy(w.m);ghost.visible=true}
function hideEdge(){if(ghost)ghost.visible=false}
function addWall(q){if(!known&&walls.length<2&&q.a===0&&Math.hypot(q.x-q.x0,q.y-q.y0)>.4){                    // room direction not seen yet: take it from the finger's line
  const a=walls[0].g.localToWorld(new T.Vector3(q.x0,q.y0,0)),b=walls[0].g.localToWorld(new T.Vector3(q.x,q.y,0));let t=Math.atan2(q.y-q.y0,q.x-q.x0);t-=Math.round(t/(Math.PI/2))*Math.PI/2;twist(t);walls[0].g.worldToLocal(a);walls[0].g.worldToLocal(b);q={a:0,x0:a.x,y0:a.y,x:b.x,y:b.y};known=true}
 const w=wallFrom(q);if(w.far<.15)return tip('You are standing too close in line with that wall. Step to one side and try again.');
 const w2=newWall(w.m,false);hist.push('W');replan();flash(w2);panel();const n=walls.length-1;tip(`Wall ${n} added. Slide along the bottom of the next wall, or tap Floor box. Wrong place? Undo.`)}
const WALLTIP='Slide your finger along the line where a wall meets the floor. Bottom hidden? Touch its corner on a wall you already added.';
$('addw').onclick=()=>{if(sel)select(null);mode=mode==='corner'?'':'corner';more=false;panel();tip(mode==='corner'?WALLTIP:'Tap Floor box or Wall box to draw.')};
/* direction of the walls from the room's straight lines */
let room9=new Room(),fixT=0;
function square(n){const b=room9.best();if(!b||b.sure<.3||b.mass<1.5)return null;let best=null,bc=-2;for(let k=0;k<4;k++){const a=(b.deg+k*90)*Math.PI/180,v=new T.Vector3(Math.sin(a),0,Math.cos(a)),c=v.dot(n);if(c>bc){bc=c;best=v}}return best}
function twist(a){wall.matrix.multiply(new T.Matrix4().makeRotationY(a));replan()}
function straighten(quiet){const n=new T.Vector3().setFromMatrixColumn(wall.matrix,2),q=square(n);if(!q){if(!quiet)tip('Cannot see the wall direction. Point at a window, beam or headboard for a moment, then try again.');return}
 const a=Math.atan2(q.x,q.z)-Math.atan2(n.x,n.z),d=Math.atan2(Math.sin(a),Math.cos(a));known=true;if(Math.abs(d)<(quiet?.02:.004)){if(!quiet)tip('It is already straight.');return}twist(d);if(!quiet){walls.forEach(flash);tip('Straightened to the wall.')}}
$('str').onclick=()=>straighten();$('tl').onclick=()=>{twist(.035);walls.forEach(flash)};$('tr').onclick=()=>{twist(-.035);walls.forEach(flash)};
/* the corner where two walls meet the floor: gives the floor and both walls in one tap */
function setCorner(pos,c,q){let n=q;if(!q)n=c.clone().applyAxisAngle(new T.Vector3(0,1,0),Math.PI/4);setRoom(pos,n);const s=c.dot(axisX())<0?-1:1;                      // both walls face you
 for(const m of [new T.Vector3(0,0,1),new T.Vector3(s,0,0)]){const y=new T.Vector3(0,1,0);newWall(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y,m),y,m),false)}}
const axisX=()=>new T.Vector3().setFromMatrixColumn(wall.matrix,0);
const TOPTIP='Corner set. Tilt up along the same corner to the ceiling, put the circle on the top end, then tap Set top.';
let cam0=0;const camUp=()=>camera.position.y-new T.Vector3().setFromMatrixPosition(wall.matrix).y;
function askTop(){step='top';cam0=camUp();if(!Pk){Pk=new T.Group();const m=new T.MeshBasicMaterial({color:'#ecb22e',toneMapped:false,depthTest:false});const a=new T.Mesh(new T.BoxGeometry(.018,1,.018).translate(0,.5,0),m),b=new T.Mesh(new T.SphereGeometry(.04,16,12),m);a.renderOrder=b.renderOrder=8;Pk.add(a,b);wall.add(Pk)}Pk.visible=true;mode='';more=false;panel();tip(TOPTIP)}
/* how high up the corner line the middle of the picture points */
function pole(){const inv=new T.Matrix4().copy(wall.matrixWorld).invert(),o=camera.position.clone().applyMatrix4(inv),d=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion).transformDirection(inv),D=Math.hypot(o.x,o.z),l=Math.hypot(d.x,d.z),al=-(d.x*o.x+d.z*o.z)/(D*l||1);topH=al>.97?o.y+d.y/l*D*al:0;Pk.children[0].scale.y=Math.max(.01,topH);Pk.children[1].position.y=topH}
function endTop(){step='';Pk.visible=false;mode=units.length||pend.length?'':'floor';panel();if(!units.length&&!pend.length&&!hist.includes('W'))for(let i=1;i<walls.length;i++)hist.push('W')}
function setTop(){if(topH<.4)return tip('Keep the circle on the same corner and point higher up.');const h=topH,cam=camUp();if(Math.abs(cam-cam0)>.5)return tip('I lost track while you tilted. Tap Skip, then ⋯ and Start again, and tilt more slowly.');
 const done=([v])=>{const k=v/1e3/h,p=cam0*k;if(p<.5||p>2.4)return tip(`That would put your phone ${Math.round(p*39.37)} inches above the floor. Check the number, or mark the top again.`);
  rescale(k,true);roomH=v/1e3;sized=true;camH=p;try{localStorage.setItem('r3h',camH)}catch(e){}step='';Pk.visible=false;refix(`Size set, your phone is about ${Math.round(p*39.37)} inches above the floor. Last step: point back down at the same floor corner and tap Set corner.`)};
 ask('Room height, from floor to the point you marked',[['Height',roomH?roomH*1e3:2895]],done,'in')}
$('rh').onclick=()=>{if(!look)return tip('Only needed with the live camera.');if(units.length||pend.length||walls.length>1)askTop()};
function fix(){fixed=true;if(look)startFollow();fixT=performance.now();wall.visible=true;walls.forEach(flash);ret.visible=false;mode='corner';panel();tip('Floor fixed. '+WALLTIP)}
/* Set corner pulses when you come back to a saved room, until it is tapped (tapG: declared with units) */
$('lock').onclick=()=>{tapG=goal;$('lock').classList.remove('pulse');if(step)return setTop();lockFloor(look)};
function lockFloor(corner){if(!hitM)return tip('Point the phone down at the floor until the ring appears.');
 const pos=new T.Vector3().setFromMatrixPosition(hitM),n=new T.Vector3().setFromMatrixColumn(hitM,1).normalize();if(n.y<.8)return tip('That is not the floor. Point lower.');
 const c=new T.Vector3().setFromMatrixPosition((R.xr.isPresenting?R.xr.getCamera():camera).matrixWorld).sub(pos);c.y=0;c.normalize();const q=look?square(c):null;known=!!q;anchor=null;if(corner){if(!goal)thumb=photo();setCorner(pos,c,q);fix();walls.forEach(flash);if(goal)return putBack();return askTop()}setRoom(pos,q||c);
 if(hit&&hit.createAnchor)hit.createAnchor().then(a=>{anchor=a;anchorOff=null}).catch(()=>{});fix()}
/* phone height above the floor sets the size of everything until one real size is typed */
let camH=1.4;try{const q=+localStorage.getItem('r3h');if(q>.6&&q<2.2)camH=q}catch(e){}
$('floor').onclick=()=>{if(step){endTop();return tip('Skipped. Sizes are a guess until you tap ⋯ then Room height, or Set real size.')}lockFloor(false)};
$('again').onclick=()=>{keep();goal=null;rid='';wipe()};
function wipe(same){units.forEach(u=>u.g.removeFromParent());pend.forEach(p=>p.line.removeFromParent());units=[];pend=[];sel=null;hist=[];masks=[];while(walls.length>1)walls.pop().g.removeFromParent();trim();step='';if(Pk)Pk.visible=false;anchor=null;more=false;mode='';sized=false;fixed=!!room;wall.visible=!!room;if(look)camera.position.set(0,camH,0);if(fol){fol.yb=0;fol.off=null}said1=-1;if(!same){room9=new Room();known=false;roomH=0;thumb=''}barT=null;panel();tip(room?FLOORSAY:goal?GOALTIP():LOOKTIP)}
/* ---------- rooms of the project: kept on the phone at once, and with the account when that is available ---------- */
/* Jan 2027: several projects. ST.P holds the projects (the first one keeps the id 'project'), ST.rooms every room with
   its project in pj. RM stands for the open project, so the rest reads as before. */
let ST={cur:'project',P:{project:{name:'My project',t:0}},rooms:{}},DB=null,dbSay='',last='';try{const q=JSON.parse(localStorage.getItem('r3rooms_'+UID));if(q&&q.rooms)ST=q.P?q:{cur:'project',P:{project:{name:q.name||'My project',t:q.t||0,pid:q.pid||'',sent:q.sent||''}},rooms:q.rooms}}catch(e){}
const CP=()=>{let p=ST.P[ST.cur];if(!p||p.del){ST.cur='project';p=ST.P.project||(ST.P.project={name:'My project',t:0})}return p};
const RM={get name(){return CP().name},set name(v){CP().name=v},get t(){return CP().t},set t(v){CP().t=v},get pid(){return CP().pid},set pid(v){CP().pid=v},get sent(){return CP().sent},set sent(v){CP().sent=v},get rooms(){return ST.rooms}};
const isPj=k=>k==='project'||/^pj[a-z0-9]+$/.test(k),pjOf=q=>q.pj||'project';
const list=()=>Object.entries(RM.rooms).filter(q=>!q[1].del&&pjOf(q[1])===ST.cur).sort((a,b)=>a[0]<b[0]?-1:1);
const hold=()=>{try{localStorage.setItem('r3rooms_'+UID,JSON.stringify(ST));return true}catch(e){return false}};
const GOALTIP=()=>goalSay||`${goal.name}: ${goal.n?`your ${goal.n} item${goal.n===1?' is':'s are'} saved. To bring ${goal.n===1?'it':'them'} back, `:''}${goal.thumb?'find the corner in the small photo':'find the corner you used before'}, put the ring in it and tap Set corner.`;
/* small picture of the corner, to find it again */
function photo(){try{const v=$('vid'),H=192,W=Math.round(H*Math.max(.45,Math.min(1.3,innerWidth/innerHeight))),k=Math.max(W/v.videoWidth,H/v.videoHeight),c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(v,(W-v.videoWidth*k)/2,(H-v.videoHeight*k)/2,v.videoWidth*k,v.videoHeight*k);return c.toDataURL('image/jpeg',.55)}catch(e){return ''}}
/* of two walls that meet, the direction of the one on your right when you face the corner */
function rightOf(a,b){const c=a.clone().add(b),q=new T.Vector3(c.z,0,-c.x);return b.dot(q)>0?a:b}
/* the corner a room is found again by: where two marked walls cross */
function cornerOf(){for(let i=1;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){const a=nrm(walls[i]),b=nrm(walls[j]);if(Math.abs(a.dot(b))>.3)continue;const o=org(walls[i]),p=org(walls[j]),x=Math.abs(a.x)>.7?o.x:p.x,z=Math.abs(a.x)>.7?p.z:o.z,q=rightOf(a,b);return{p:[x,0,z],r:[Math.round(q.x),Math.round(q.z)]}}return null}
const r4=v=>+v.toFixed(4),pack=()=>JSON.stringify({rh:r4(roomH),c:cornerOf(),w:walls.slice(1).map(w=>w.g.matrix.elements.map(r4)),s:JSON.parse(snap()),m:masks.map(m=>m.map(r4)),sized});
/* saves the open room. Without a name it becomes Room 1, Room 2 ... */
function keep(name){if(!look||!fixed||step||goal||walls.length<2)return false;const d=pack();if(!rid){if(!name&&!units.length&&!pend.length)return false;rid='r'+Date.now().toString(36);RM.rooms[rid]={name:name||'Room '+(list().length+1),thumb,pj:ST.cur};last=''}const q=RM.rooms[rid];if(d===last&&(!name||name===q.name))return true;if(name)q.name=name;q.data=d;q.n=units.length;q.t=Date.now();last=d;hold();send(rid);$('rb').textContent=q.name+' ▾';return true}
setInterval(()=>{if(!cur&&!drag&&!lift&&!edge&&(units.length||rid))keep()},1500);addEventListener('pagehide',()=>keep());document.addEventListener('visibilitychange',()=>{if(document.hidden)keep()});
/* the furniture goes back, measured from the corner that was just set */
function putBack(){const d=JSON.parse(goal.data),at=new T.Vector3().setFromMatrixPosition(wall.matrix),wn=i=>new T.Vector3().setFromMatrixColumn(walls[i].g.matrixWorld,2);wall.updateMatrixWorld(true);const R1=rightOf(wn(1),wn(2)),me=goal;
 step='';if(Pk)Pk.visible=false;while(walls.length>1)walls.pop().g.removeFromParent();
 if(d.c){const t=Math.atan2(R1.x,R1.z)-Math.atan2(d.c.r[0],d.c.r[1]);setRoom(at,new T.Vector3(Math.sin(t),0,Math.cos(t)));wall.matrix.multiply(new T.Matrix4().makeTranslation(-d.c.p[0],0,-d.c.p[2]));wall.updateMatrixWorld(true)}
 for(const e of d.w)newWall(new T.Matrix4().fromArray(e),false);masks=d.m||[];units=d.s.u;pend=d.s.p.map(q=>({pts:q.pts,a:q.a,h:q.h}));units.forEach(build);pend.forEach(p=>{stroke(p);finish(p)});
 roomH=d.rh;sized=d.sized;thumb=me.thumb||'';hist=[];adopt(units);sel=null;goal=null;rid=Object.keys(RM.rooms).find(k=>RM.rooms[k]===me)||'';last=rid?pack():'';mode=units.length||pend.length?'':'floor';known=true;const say=goalSay;goalSay='';startFollow();walls.forEach(flash);panel();tip(mode==='floor'?'Corner fixed. '+FLOORSAY:say?'Position fixed.':`${me.name} is back. ${d.c?'If it does not sit right, tap ⋯ then Fix position.':'This room had only one wall, so check its place.'}`)}
/* same room, same sizes: only its place is taken again from the corner */
let goalSay='';
function refix(say){if(!cornerOf())return tip('This needs two walls that meet. Tap ⋯ then Add wall.');if(sel)select(null);keep();const g={name:rid?RM.rooms[rid].name:'This room',data:pack(),thumb};goal=rid?RM.rooms[rid]:g;goal.data=g.data;rid='';wipe(true);goalSay=say;tip(say)}
$('fixp').onclick=()=>refix('Point at the corner in the small photo, put the ring in it and tap Set corner. Your furniture will jump back into place.');
function openRoom(id){keep();goalSay='';goal=RM.rooms[id];rid='';wipe();show('rooms',false)}
function newRoom(){keep();goalSay='';goal=null;rid='';wipe();show('rooms',false)}
/* account copy */
let busy=false;const wait4=new Set();
async function send(id){if(id)wait4.add(id);if(!DB||busy)return;busy=true;while(wait4.size){const k=[...wait4][0],q=isPj(k)?ST.P[k]:RM.rooms[k];if(!q){wait4.delete(k);continue}try{await api('/real3d/rooms',q.del?{id:k,del:true,t:q.t}:{id:k,name:q.name,t:q.t,pid:q.pid||'',sent:q.sent||'',n:q.n||0,thumb:q.thumb||'',data:q.data,pj:q.pj||'',q:isPj(k)?q.q:undefined});wait4.delete(k);dbSay='Saved on this phone and in your account.'}catch(e){if(e.status===400)wait4.delete(k);dbSay='Saved on this phone only.';if(e.status!==400)break}await new Promise(f=>setTimeout(f,400))}busy=false}
async function link(){if(!HOST)return;const j=await api('/real3d/rooms'),there=new Map(j.rooms.map(q=>[q.id,q.t]));
 for(const q of j.rooms){const id=q.id;delete q.id;if(isPj(id)){const h=ST.P[id];if(!h||q.t>(h.t||0))ST.P[id]={name:String(q.name||'Project'),t:q.t,pid:q.pid||'',sent:q.sent||'',del:!!q.del,q:q.q||(h&&h.q)};continue}const h=RM.rooms[id];if((q.del||typeof q.data==='string')&&(!h||h.t<q.t)&&id!==rid&&!(goal&&goal===h))RM.rooms[id]=q}
 DB=true;hold();pull().catch(()=>{});for(const k in RM.rooms)if(!(there.get(k)>=RM.rooms[k].t))wait4.add(k);for(const k in ST.P)if(ST.P[k].t&&!(there.get(k)>=ST.P[k].t))wait4.add(k);dbSay='Saved on this phone and in your account.';send();home9();if(!$('rooms').classList.contains('hide')&&!$('rooms').dataset.k)sheet()}
setInterval(()=>{if(HOST&&!DB)link().catch(()=>{});else if(wait4.size)send()},30000);
link().catch(()=>{dbSay='Saved on this phone only.'});loadCats();
function home9(){const n=list().length;$('saved').textContent=n?`${RM.name}: ${n} room${n>1?'s':''} saved`:''}home9();
/* ---------- Real 3D project → Cutlist Builder project ----------
   Every catalogue item in every room becomes an item in RIS, with its size, room name and cutlist, worked out by the
   same engine and the same /calculate as in the Cutlist Builder. An item that is there already keeps its inside design. */
let INCUT=new Map(),demoPid='',sending=false,cutSay='';
const pidNow=()=>room?demoPid:RM.pid||'';
async function pull(){const id=pidNow();if(!id)return;let j;try{j=await api('/real3d/project/'+encodeURIComponent(id))}catch(e){if(e.status===404){INCUT.clear();if(room)demoPid='';else{RM.pid='';RM.t=Date.now();hold();send(ST.cur)}return}throw e}INCUT=new Map(j.items.map(i=>[i.id,i]));await adopt(units)}
/* the design as it is now in the cutlist project shows in the room */
async function adopt(L){for(const u of [...L]){const c=u.i&&INCUT.get(u.id);if(!c||c.key+'|'+c.itemId!==u.i)continue;const q=await need(u.i);if(!q.ready||!units.includes(u))continue;const o=diff(q,{...q.raw,...c.inputs}),p=start(q,{},c.inputs),z=[p.W,p.H,p.D].map(v=>Math.round(+v)||0);let ch=JSON.stringify(o||0)!==JSON.stringify(u.o||0);
  if(c.r3&&u.w===c.r3.w&&u.h===c.r3.h&&u.d===c.r3.d)[['w',z[0]],['h',z[1]],['d',z[2]]].forEach(([k,v])=>{if(v&&v!==u[k]){resize(u,k,v);ch=true}});if(ch){u.o=o;build(u)}}}
function collect(){const R=[];if(room){if(units.length)R.push({name:'Room',u:units})}else for(const [id,q] of list()){let u=[];if(id===rid)u=units;else try{u=JSON.parse(q.data).s.u;if(u.some(x=>x.i&&!x.id)){u.forEach(x=>{if(x.i&&!x.id)x.id=newId()});const d=JSON.parse(q.data);d.s.u=u;q.data=JSON.stringify(d);q.t=Date.now();send(id)}}catch(e){}R.push({name:q.name,u})}return R}
async function toCutlist(say){keep();await pull();const R=collect(),out=[],memo=new Map();let plain=0,bad=[],n=0;const all=R.reduce((a,q)=>a+q.u.filter(u=>u.i).length,0);if(!all)throw new Error('Place an item first. Boxes without an item are not sent.');
 for(const q9 of R)for(const u of q9.u){if(!u.i){plain++;continue}say(`Working out item ${++n} of ${all}…`);const q=await need(u.i);if(!q.ready){bad.push(q.name);continue}const c=INCUT.get(u.id),base={id:u.id,room:q9.name,r3:{w:u.w,h:u.h,d:u.d}};
  if(c&&c.r3&&c.r3.w===u.w&&c.r3.h===u.h&&c.r3.d===u.d){out.push(base);continue}
  const o=c?{...c.inputs}:u.o||{},key=u.i+JSON.stringify([u.w,u.h,u.d,o]);let m=memo.get(key);
  if(!m){const p=start(q,{W:u.w,H:u.h,D:u.d},o);solve9(q,p,u.d,c?diff(q,{...q.raw,...o}):u.o);const inputs={};for(const i of q.inp)inputs[i.key]=p._raw[i.key]!==undefined?p._raw[i.key]:i.default;
   const a=await api('/calculate',{itemId:q.base,inputs,catalogue:q.key,unit:'mm'});m={itemId:q.base,name:q.name,key:q.key,inputs,hiddenKeys:q.inp.filter(i=>i.section==='3d').map(i=>i.key),outputs:a.outputs||[]};memo.set(key,m)}
  out.push({...base,...m})}
 say('Saving…');const first=!pidNow(),j=await api('/real3d/project',{id:pidNow(),name:first||RM.sent!==RM.name?RM.name:'',items:out});
 if(room)demoPid=j.id;else{RM.pid=j.id;RM.sent=RM.name;RM.t=Date.now();hold();send(ST.cur)}await pull().catch(()=>{});if(HOST&&HOST.saved)HOST.saved(j.id);
 return `Saved. ${out.length} item${out.length===1?' is':'s are'} in RIS of “${j.name}”.`+(plain?` ${plain} plain box${plain===1?'':'es'} not sent: choose an item for ${plain===1?'it':'them'}.`:'')+(bad.length?' Not sent: '+bad.join(', ')+'.':'')+(j.extra?` ${j.extra} item${j.extra===1?'':'s'} no longer in Real 3D ${j.extra===1?'is':'are'} still in the project.`:'')}
function cutBox(b,el){if(!HOST)return;const d=el('div','cut'),g=el('button','go','Save project to Cutlist Builder'),p=el('small','',cutSay||'Items go to RIS with their sizes and cutlists. Edit their inside there.');g.disabled=sending;
 g.onclick=async()=>{if(sending)return;sending=true;g.disabled=true;const say=t=>{cutSay=t;p.textContent=t};try{cutSay=await toCutlist(say)}catch(e){cutSay=e.code==='PRO_REQUIRED'?'These items need the Cutlist Builder plan.':e.status===401?'Please sign in to EasyCutList first.':e.status?'Could not save the project. Try again.':e.message==='Failed to fetch'||e instanceof TypeError?'Could not save. Check the internet and try again.':e.message}sending=false;if(!$('rooms').classList.contains('hide')&&!$('rooms').dataset.k)sheet(false,true)};
 d.append(g,p);if(pidNow()){const o=el('button','alt','Open in Cutlist Builder');o.onclick=()=>{keep();HOST.openProject(pidNow())};d.append(o)}b.append(d)}
/* the list */
function sheet(start,stay){keep();if(!stay&&!sending)cutSay='';const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e},o=$('rooms'),b=el('div');o.innerHTML='';o.append(b);
 o.dataset.k='';b.append(el('h2','',start?'Which room are you in?':room?'Project':'Rooms'));if(room){const pl=el('label','','Project'),pi=el('input');pi.value=RM.name;pi.maxLength=60;pi.onchange=()=>{RM.name=pi.value.trim()||'My project';RM.t=Date.now();hold();send(ST.cur);home9()};pl.append(pi);b.append(pl)}else b.append(pjBox(el,start));
 if(room){cutBox(b,el);const c=el('button','alt','Back');c.onclick=()=>{show('rooms',false);panel()};b.append(c,el('small','','The sample room itself is not kept. Its items are, once you save the project.'));show('rooms',true);o.scrollTop=0;return}
 const live=fixed&&!step&&walls.length>1&&!goal;if(live){const l=el('label','','Name of this room'),w=el('div','row'),i=el('input'),s2=el('button','b on','Save');i.value=rid?RM.rooms[rid].name:'';i.placeholder='Master bedroom';i.maxLength=40;i.style.flex='1';i.style.width='auto';w.style.flexWrap='nowrap';s2.onclick=()=>{if(keep(i.value.trim()||(rid?RM.rooms[rid].name:'Room '+(list().length+1)))){sheet();panel()}};w.append(i,s2);l.append(w);b.append(l)}
 for(const [id,q] of list()){const d=el('div','rm'+(id===rid?' now':'')),im=q.thumb?el('img'):el('i'),m=el('div');if(q.thumb){im.src=q.thumb;im.alt=''}m.append(el('b','',q.name),el('small','',id===rid?'Open now':`${q.n||0} unit${q.n===1?'':'s'}`));const x=el('button','b','Delete');let sure=0;x.onclick=()=>{if(!sure){sure=1;x.textContent='Sure?';setTimeout(()=>{sure=0;x.textContent='Delete'},3000);return}if(id===rid){rid='';goal=null;wipe()}RM.rooms[id]={del:true,t:Date.now()};hold();send(id);home9();sheet()};const op=el('button','b on','Open');op.onclick=()=>openRoom(id);if(id===rid)op.style.visibility='hidden';d.append(im,m,op,x);b.append(d)}
 const a=el('button','go','＋ Add new room');a.onclick=newRoom;b.append(a);if(!start&&list().length)cutBox(b,el);const c=el('button','alt',start?'Skip':'Back');c.onclick=()=>{show('rooms',false);panel()};if(!start)b.append(c);if(dbSay||list().length)b.append(el('small','',(dbSay||'Saved on this phone.')+' Changes save by themselves.'));show('rooms',true);o.scrollTop=0}
/* project picker on the rooms screen: switch, rename, new */
function pjBox(el,start){const w=el('div','pj'),row=el('div','pjr'),s=el('select'),rn=el('button','b','Rename');s.setAttribute('aria-label','Project');
 const P=Object.entries(ST.P).filter(q=>!q[1].del).sort((a,b)=>a[0]==='project'?-1:b[0]==='project'?1:a[0]<b[0]?-1:1);
 for(const [k,p] of P){const n=Object.values(ST.rooms).filter(q=>!q.del&&pjOf(q)===k).length,o=el('option','',`${p.name} · ${n} room${n===1?'':'s'}`);o.value=k;o.selected=k===ST.cur;s.append(o)}
 const nw=el('option','','＋ New project');nw.value='+';s.append(nw);s.onchange=()=>{if(s.value==='+')newProject(start);else switchProject(s.value,start)};
 rn.onclick=()=>{const i=el('input'),ok=el('button','b on','Save'),save=()=>{RM.name=i.value.trim()||RM.name;RM.t=Date.now();hold();send(ST.cur);home9();sheet(start)};i.value=RM.name;i.maxLength=60;i.setAttribute('aria-label','Project name');ok.onclick=save;i.onkeydown=e=>{if(e.key==='Enter')save()};row.innerHTML='';row.append(i,ok);i.focus();i.select()};
 row.append(s,rn);const two=el('div','pj2'),qb=el('button','b qbtn','₹ Quotation'),cb=el('button','b','👥 Customers');qb.onclick=()=>quote();cb.onclick=()=>customers();two.append(qb,cb);w.append(el('small','','Project'),row,two);return w}
function switchProject(k,start){keep();rid='';goal=null;ST.cur=k;INCUT.clear();wipe();hold();home9();pull().catch(()=>{});sheet(start)}
function newProject(start){const k='pj'+Date.now().toString(36),n=Object.values(ST.P).filter(p=>!p.del).length;ST.P[k]={name:'Project '+(n+1),t:Date.now(),pid:'',sent:''};send(k);switchProject(k,start);const r=document.querySelector('#rooms .pjr .b');if(r)r.click()}
$('rb').onclick=()=>sheet();
/* ---------- Edit inside (Jan 2027): the Cutlist Builder's own 3D editor opens over Real 3D for this item ---------- */
async function editInside(u){if(!u)return;if(room)return tip('Editing the inside works in your own rooms, not the sample room.');if(!HOST||!HOST.editItem)return tip('Open Real 3D from EasyCutList to edit the inside.');
 if(!u.i)return tip('Choose an item for this box first. A plain box has no inside to edit.');tip('Saving to the Cutlist Builder…');
 try{await toCutlist(t=>tip(t))}catch(e){return tip(e.code==='PRO_REQUIRED'?'Editing the inside needs the Cutlist Builder plan.':e.status===401?'Please sign in to EasyCutList first.':e.message||'Could not save. Check the internet.')}
 if(!u.id||!RM.pid)return tip('Could not find this item in the Cutlist Builder.');HOST.editItem(RM.pid,u.id)}
addEventListener('message',e=>{if(e.source!==parent)return;const d=e.data||{};if(d.r3!=='edited')return;tip('Loading the new inside…');const go=()=>pull().catch(()=>{});go();setTimeout(go,2500);setTimeout(()=>go().then(()=>tip('Inside updated from the Cutlist Builder.')),6000)});
/* ---------- Quotation (Jan 2027): like LayoutKaro's. Default rates are LayoutKaro's: ₹1,000 per sq ft of front,
   kitchen base ₹6,000 per running ft when switched to running ft, discount 5 %, install 8 %, GST 18 %. ---------- */
const QT={wardrobe:{l:'Wardrobe'},base:{l:'Kitchen base'},wall:{l:'Wall / overhead unit'},tv:{l:'TV unit'},shoe:{l:'Shoe rack'},unit:{l:'Tall unit / shelf'},dresser:{l:'Dresser'},side:{l:'Side table'},mandir:{l:'Mandir'},study:{l:'Study table',top:1},bed:{l:'Bed',top:1}};
const QDEF=()=>({rates:Object.fromEntries(Object.keys(QT).map(k=>[k,1000])),kb:'sqft',rft:6000,disc:5,inst:8,gst:18,ov:{},x:[],cust:{name:'',phone:''},vers:[]});
function qOf(k){const p=ST.P[k||ST.cur]||CP(),q=p.q;if(q&&q.rates&&q.ov&&q.x&&q.cust&&q.vers){for(const t in QT)if(q.rates[t]==null)q.rates[t]=1000;return q}   /* same object every time: the screen keeps a reference */
 const d=QDEF(),o=q||{};p.q=Object.assign(d,o,{rates:Object.assign(d.rates,o.rates||{}),ov:o.ov||{},x:o.x||[],cust:Object.assign(d.cust,o.cust||{}),vers:o.vers||[]});return p.q}
function qKeep(){CP().t=Date.now();hold();send(ST.cur)}
/* rooms of any project: the open room as it is now, the others from their saved copy */
function roomsOf(k){k=k||ST.cur;if(k===ST.cur&&!room)return collect();const R=[];for(const [id,q] of Object.entries(ST.rooms))if(!q.del&&pjOf(q)===k){let u=[];try{u=JSON.parse(q.data).s.u}catch(e){}R.push({name:q.name,u})}return R}
function qType(u){if(!u.i)return u.t==='wardrobe'||u.t==='loft'?'wardrobe':u.a?'wall':'unit';const c=CAT.get(u.i)||{},s=((c.cat||'')+' '+(c.name||'')+' '+u.i).toLowerCase();
 if(!u.a&&/kitchen|carcass|sink|hob|oven|base.?unit/.test(s))return 'base';if(/loft|wardrobe/.test(s))return 'wardrobe';if(/\btv\b|tv.?unit/.test(s))return 'tv';if(/shoe|service/.test(s))return 'shoe';if(/dress/.test(s))return 'dresser';if(/side/.test(s))return 'side';if(/mandir|pooja/.test(s))return 'mandir';if(/study/.test(s))return 'study';if(/\bbed/.test(s))return 'bed';if(u.a||/cabinet|wall/.test(s))return 'wall';return 'unit'}
function qLines(k){k=k||ST.cur;const q=qOf(k),L=[];roomsOf(k).forEach((r,ri)=>r.u.forEach((u,i)=>{const ty=qType(u),key=u.id||'p'+ri+'_'+i,ov=q.ov[key]||{},rft=ty==='base'&&q.kb==='rft',top=QT[ty].top;
  const qty=ov.qty!=null?+ov.qty:Math.round((rft?u.w/304.8:top?u.w*u.d/92903:u.w*u.h/92903)*100)/100,rate=ov.rate!=null?+ov.rate:rft?q.rft:q.rates[ty];const c=u.i&&CAT.get(u.i);
  L.push({key,room:r.name,name:(c&&c.name)||QT[ty].l,size:`${fm(u.w)} × ${fm(top?u.d:u.h)} ${unit}`,ty,qty,per:rft?'rft':'sq ft',rate,no:!!ov.no,amt:ov.no?0:qty*rate})}));
 q.x.forEach(x=>L.push({key:x.id,room:x.room||'Other',name:x.n||'Extra',x,qty:+x.qty||0,per:x.unit||'nos',rate:+x.rate||0,amt:(+x.qty||0)*(+x.rate||0)}));return L}
function qTotals(k){k=k||ST.cur;const q=qOf(k),L=qLines(k),sub=L.reduce((a,l)=>a+l.amt,0),d=sub*q.disc/100,ins=(sub-d)*q.inst/100,tx=sub-d+ins,g=tx*q.gst/100;return{L,sub,d,ins,g,total:tx+g}}
const amountOf=k=>{if(!ST.P[k]||ST.P[k].del)return null;const t=qTotals(k);return t.L.length?Math.round(t.total):null};
const rs=n=>'₹'+Math.round(n).toLocaleString('en-IN');
let qRates=false;
function quote(){if(room)return tip('The quotation works in your own projects, not the sample room.');keep();const q=qOf(),T=qTotals(),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e},o=$('rooms'),b=el('div','qt');o.innerHTML='';o.dataset.k='quote';o.append(b);
 const num=(v,f,w)=>{const i=el('input');i.type='number';i.min='0';i.step='any';i.value=v;i.inputMode='decimal';if(w)i.style.width=w;i.onchange=()=>{f(i.value===''?null:+i.value);qKeep();quote()};return i};
 const hd=el('div','qhd');hd.append(el('h2','','Quotation'),el('small','',RM.name+(q.vers.length?' · v'+q.vers[q.vers.length-1].v+' saved':'')));b.append(hd);
 const cu=el('div','qrow2'),cn=el('input'),cp=el('input');cn.placeholder='Customer name';cn.value=q.cust.name;cp.placeholder='Phone';cp.type='tel';cp.value=q.cust.phone;cn.setAttribute('aria-label','Customer name');cp.setAttribute('aria-label','Customer phone');
 let ct=0;const cs=()=>{q.cust.name=cn.value.trim();q.cust.phone=cp.value.trim();clearTimeout(ct);ct=setTimeout(qKeep,600)};cn.oninput=cs;cp.oninput=cs;cn.onchange=cp.onchange=()=>{cs();quote()};cu.append(cn,cp);b.append(cu);
 if(qRates){const rc=el('div','qcard');rc.append(el('b','','Rate card (₹ per sq ft of front)'));for(const k in QT){const r=el('label','qrate',QT[k].l+(QT[k].top?' (top)':''));r.append(num(q.rates[k],v=>q.rates[k]=v==null?1000:v,'110px'));rc.append(r)}
  const kb=el('label','qrate','Kitchen base priced by'),ks=el('select');[['sqft','sq ft of front'],['rft','running ft']].forEach(([v,n])=>{const op=el('option','',n);op.value=v;op.selected=q.kb===v;ks.append(op)});ks.onchange=()=>{q.kb=ks.value;qKeep();quote()};kb.append(ks);rc.append(kb);
  if(q.kb==='rft'){const r=el('label','qrate','Kitchen base ₹ per running ft');r.append(num(q.rft,v=>q.rft=v==null?6000:v,'110px'));rc.append(r)}b.append(rc)}
 const rooms=[...new Set(T.L.map(l=>l.room))];
 if(!T.L.length)b.append(el('small','','No items yet. Place items in the rooms of this project, or add a line below.'));
 rooms.forEach(rn=>{const ls=T.L.filter(l=>l.room===rn),h=el('div','qroom');h.append(el('b','',rn),el('b','',rs(ls.reduce((a,l)=>a+l.amt,0))));b.append(h);
  ls.forEach(l=>{const r=el('div','ql'+(l.no?' off':'')),m=el('div');
   if(l.x){const n=el('input');n.value=l.x.n||'';n.placeholder='What (handles, glass, labour…)';n.onchange=()=>{l.x.n=n.value;qKeep()};m.append(n);const w=el('div','qx'),us=el('select');['nos','sq ft','rft','lump sum'].forEach(v=>{const op=el('option','',v);op.selected=(l.x.unit||'nos')===v;us.append(op)});us.onchange=()=>{l.x.unit=us.value;qKeep()};
    const dx=el('button','b red','✕');dx.setAttribute('aria-label','Remove line');dx.onclick=()=>{q.x=q.x.filter(x=>x!==l.x);qKeep();quote()};w.append(num(l.x.qty,v=>l.x.qty=v||0,'64px'),us,el('span','','× ₹'),num(l.x.rate,v=>l.x.rate=v||0,'84px'),dx);m.append(w)}
   else{m.append(el('b','',l.name),el('small','',l.size+' · '));const w=el('div','qx'),ov=q.ov[l.key]=q.ov[l.key]||{};w.append(num(l.qty,v=>{ov.qty=v},'64px'),el('span','',l.per+' × ₹'),num(l.rate,v=>{ov.rate=v},'84px'));
    const nb=el('button','b lnk',l.no?'Add back':'Leave out');nb.onclick=()=>{ov.no=!ov.no;qKeep();quote()};w.append(nb);m.append(w)}
   r.append(m,el('b','qa',rs(l.amt)));b.append(r)})});
 const ad=el('button','b','＋ Add line');ad.onclick=()=>{q.x.push({id:'x'+Date.now().toString(36),room:rooms[rooms.length-1]||'Other',n:'',qty:1,unit:'nos',rate:0});qKeep();quote()};b.append(ad);
 const tt=el('div','qcard'),line=(n,v,inp)=>{const r=el('div','qtot'),l=el('span','',n);if(inp)l.append(inp,document.createTextNode(' %'));r.append(l,el('span','',v));tt.append(r)};
 line('Woodwork',rs(T.sub));line('Discount ',T.d?'− '+rs(T.d):rs(0),num(q.disc,v=>q.disc=v||0,'58px'));line('Install & transport ',rs(T.ins),num(q.inst,v=>q.inst=v||0,'58px'));line('GST ',rs(T.g),num(q.gst,v=>q.gst=v||0,'58px'));
 const tot=el('div','qtot big');tot.append(el('span','','Total'),el('span','',rs(T.total)));tt.append(tot);b.append(tt);
 const bt=el('div','qbtns'),rb=el('button','b'+(qRates?' on':''),'Rates'),vb=el('button','b','Save version'),pb=el('button','b','PDF'),wb=el('button','b on','WhatsApp');
 rb.onclick=()=>{qRates=!qRates;quote()};vb.onclick=()=>{q.vers.push({v:q.vers.length+1,at:Date.now(),tot:Math.round(T.total)});qKeep();quote();tip('Version '+q.vers.length+' saved.')};
 pb.onclick=()=>qPdf(T,q);wb.onclick=()=>{const ph=String(q.cust.phone||'').replace(/\D/g,''),tx=`Quotation — ${RM.name}${q.cust.name?'\n'+q.cust.name:''}\n\n`+rooms.map(r=>`${r}: ${rs(T.L.filter(l=>l.room===r).reduce((a,l)=>a+l.amt,0))}`).join('\n')+`\n\nTotal (with GST ${q.gst}%): ${rs(T.total)}`;window.open('https://wa.me/'+(ph.length===10?'91'+ph:ph)+'?text='+encodeURIComponent(tx),'_blank')};
 bt.append(rb,vb,pb,wb);b.append(bt);
 const cb=el('button','b','👥 '+(q.cust.name?'Customer: '+q.cust.name:'Add to Customers'));cb.onclick=()=>customers({name:q.cust.name,phone:q.cust.phone,r3:ST.cur});b.append(cb);
 const bk=el('button','alt','Back');bk.onclick=()=>sheet();b.append(bk,el('small','','Woodwork prices only. Add hardware, handles or labour as lines.'));show('rooms',true);o.scrollTop=0}
/* printable quotation: opens in a new tab, save it as PDF from the print screen */
function qPdf(T,q){const e=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),rooms=[...new Set(T.L.map(l=>l.room))],d=new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
 const rows=rooms.map(r=>`<tr class="r"><td colspan="4">${e(r)}</td><td>${rs(T.L.filter(l=>l.room===r).reduce((a,l)=>a+l.amt,0))}</td></tr>`+T.L.filter(l=>l.room===r&&!l.no).map(l=>`<tr><td>${e(l.name)}${l.size?'<br><small>'+e(l.size)+'</small>':''}</td><td>${l.qty}</td><td>${e(l.per)}</td><td>${rs(l.rate)}</td><td>${rs(l.amt)}</td></tr>`).join('')).join('');
 const h=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Quotation — ${e(RM.name)}</title><style>body{font-family:Arial,sans-serif;color:#222;margin:28px}h1{font-size:22px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}td,th{border-bottom:1px solid #ddd;padding:7px 6px;text-align:right}td:first-child,th:first-child{text-align:left}tr.r td{background:#f4f1ea;font-weight:bold}small{color:#777}.t td{border:0}.t .big td{font-size:16px;font-weight:bold;border-top:2px solid #222}</style></head><body>
 <h1>Quotation</h1><div>${e(RM.name)} · ${d}${q.vers.length?' · v'+q.vers.length:''}</div>${q.cust.name||q.cust.phone?`<div style="margin-top:8px"><b>${e(q.cust.name)}</b> ${e(q.cust.phone)}</div>`:''}
 <table><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Amount</th></tr>${rows}</table>
 <table class="t"><tr><td>Woodwork</td><td>${rs(T.sub)}</td></tr><tr><td>Discount ${q.disc}%</td><td>− ${rs(T.d)}</td></tr><tr><td>Install &amp; transport ${q.inst}%</td><td>${rs(T.ins)}</td></tr><tr><td>GST ${q.gst}%</td><td>${rs(T.g)}</td></tr><tr class="big"><td>Total</td><td>${rs(T.total)}</td></tr></table>
 <p><small>Sizes are approximate until measured on site.</small></p><script>setTimeout(()=>print(),400)<\/script></body></html>`;
 const u=URL.createObjectURL(new Blob([h],{type:'text/html'})),a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
/* ---------- Customers: one CRM shared with LayoutKaro (js/ecl-crm.js) ---------- */
function customers(lead){if(!window.ECLCRM)return tip('Customers could not load. Reload the page.');keep();const o=$('rooms');o.dataset.k='crm';show('rooms',true);
 ECLCRM.open({box:o,uid:UID,api,back:()=>sheet(),lead,projects:()=>Object.entries(ST.P).filter(q=>!q[1].del).map(([id,p])=>({id,name:p.name})),amountOf,
  openProject:k=>{if(ST.P[k])switchProject(k,false)},openQuote:k=>{if(ST.P[k]){if(k!==ST.cur)switchProject(k,false);quote()}}})}

$('near').onclick=()=>{rescale(1.04,false);tip('Room 4% bigger: units look smaller.')};$('far').onclick=()=>{rescale(1/1.04,false);tip('Room 4% smaller: units look bigger.')};
function rescale(k,grow){roomH*=k;const c=camera.position.clone(),o=new T.Vector3().setFromMatrixPosition(wall.matrix);                         // the room grows or shrinks around you, so nothing moves in the picture
 wall.matrix.setPosition(c.clone().add(o.sub(c).multiplyScalar(k)));walls.forEach(w=>{const e=w.g.matrix.elements;e[12]*=k;e[13]*=k;e[14]*=k});
 units.forEach(u=>{const e=ext(u),cx=(u.x+e[0]/2)*k,cy=u.a?(u.y+e[1]/2)*k:(u.y+e[1]/2)*k;if(grow){u.w=r5(u.w*k);u.h=r5(u.h*k);if(!u.a)u.d=r5(u.d*k)}const q=ext(u);u.x=cx-q[0]/2;u.y=cy-q[1]/2;build(u)});pend.forEach(p=>{p.pts=p.pts.map(q=>[q[0]*k,q[1]*k]);if(p.h)p.h*=k;stroke(p)});masks=masks.map(m=>[m[0]*k,m[1]*k,m[2]*k,m[3]*k,m[4]]);hist=[];trim();if(look)startFollow();panel()}
/* type a number */
let unit='in';try{if(localStorage.getItem('r3u')==='mm')unit='mm'}catch(e){}
function ask(title,rows,ok,first){let u=first||unit;const d=$('ask');d.innerHTML='';const h=document.createElement('b');h.textContent=title;d.append(h);const un=document.createElement('div');un.className='row';const ub=['in','mm'].map(k=>{const b=document.createElement('button');b.textContent=k==='in'?'Inches':'mm';b.onclick=()=>{f.forEach(i=>{if(i.value)i.value=k===u?i.value:k==='in'?+(i.value/25.4).toFixed(1):Math.round(i.value*25.4)});u=k;if(!first){unit=k;try{localStorage.setItem('r3u',k)}catch(e){}units.forEach(build);pend.forEach(stroke);panel()}pick()};un.append(b);return b});d.append(un);
 const f=rows.map(([n])=>{const l=document.createElement('label'),i=document.createElement('input');l.textContent=n;i.type='number';i.step='any';i.inputMode='decimal';l.append(i);d.append(l);return i}),pick=()=>{ub.forEach((b,i)=>b.className='b'+((i?'mm':'in')===u?' on':''));f.forEach((i,k)=>i.placeholder=u==='in'?+(rows[k][1]/25.4).toFixed(1):Math.round(rows[k][1]))};pick();
 const w=document.createElement('div');w.className='row';for(const [t,g] of [['Cancel',null],['OK',ok]]){const b=document.createElement('button');b.className='b'+(g?' on':'');b.textContent=t;b.onclick=()=>{const v=f.map(i=>(+i.value||0)*(u==='in'?25.4:1));if(g&&!v.some(q=>q>0))return f[0].focus();d.classList.add('hide');if(document.activeElement)document.activeElement.blur();if(g)g(v)};w.append(b)}d.append(w);d.classList.remove('hide');f[0].focus()}
function realSize(){const p=pend[pend.length-1];if(!p)return;const W=(p.x1-p.x0)*1e3,H=(p.y1-p.y0)*1e3;ask('Real size of this rectangle. Fill one or both.',[['Width',r5(W)],[p.a?'Height':'Depth',r5(H)]],([w,h])=>{const ks=[];if(w)ks.push(w/W);if(h)ks.push(h/H);if(ks.some(k=>k<.3||k>4))return tip('That is too far from the drawn size. Check the number and the unit.');
  if(ks.length>1&&Math.abs(ks[0]/ks[1]-1)>.15)return tip('The two numbers do not match this shape. Pull the corners to fit exactly, then try again.');const k=ks.reduce((a,b)=>a+b)/ks.length;rescale(k,true);sized=true;panel();tip(`All sizes corrected (× ${k.toFixed(2)}). ${units.length?'Your units were resized too. ':''}Now build, or tap Remove.`)})}
var sized=false;
/* ---------- start ---------- */
const enter=()=>{$('home').classList.add('hide');ui.classList.add('on');panel()};
try{const q=+localStorage.getItem('r3lens');if(q>.75&&q<1.3){setTimeout(()=>{lensK=q;lensOK=true},0)}}catch(e){}
const LOOKTIP='Stand 2 to 3 m from a corner of the room and point the phone down at it.';
const glide=new T.Vector3(),shownP=new T.Vector3();let tick=0,fol=null,small=null,sctx=null,bgT=null,gyro=[],fresh=0,warned=0;
let look=false,stream=null,ori=null;
let perm=null;try{window.claude&&claude.use('permissions').then(p=>perm=p).catch(()=>{})}catch(e){}
$('start').onclick=async()=>{const w=$('why');w.textContent='';
 if(!isSecureContext)return w.textContent='The camera works only on https://easycutlist.com.';
 let mo=Promise.resolve('granted');try{if(window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission)mo=DeviceOrientationEvent.requestPermission().catch(()=>'denied')}catch(e){}      // iPhone: must be asked first, inside the tap
 let ok=false;
 if(ok)try{session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test'],optionalFeatures:['dom-overlay','anchors','light-estimation','local-floor'],domOverlay:{root:ui}})}catch(e){ok=false}
 if(ok)return startWalk();
 await startLook(await mo)};
async function startWalk(){enter();fixed=false;panel();tip('Point at the floor and move the phone slowly side to side.');$('floor').classList.add('hide');['near','far','str'].forEach(i=>$(i).classList.add('hide'));
 session.addEventListener('end',()=>location.reload());
 R.xr.setReferenceSpaceType('local');await R.xr.setSession(session);refS=R.xr.getReferenceSpace();
 const v=await session.requestReferenceSpace('viewer');hts=await session.requestHitTestSource({space:v});
 try{probe=await session.requestLightProbe()}catch(e){}}
/* camera picture + turning the phone: works where walk-around AR is not allowed */
async function startLook(mo){const w=$('why'),no='The camera is not available here. Open EasyCutList in Chrome or Safari on your phone and allow the camera.';
 if(perm)try{const st=await perm.state('camera');if(st==='unavailable')return w.textContent=no;if(st!=='granted'){w.textContent='Tap Allow. If the page reloads, tap Start again.';await perm.request(['camera','motion','speech'])}}catch(e){}
 try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})}
 catch(e){return w.textContent=e&&e.name==='NotFoundError'?'No camera found on this device.':no}
 w.textContent='';const v=$('vid');v.srcObject=stream;v.style.display='block';v.onloadedmetadata=v.onresize=fov;await v.play().catch(()=>{});
 look=true;camera.position.set(0,camH,0);fov();addEventListener('deviceorientation',e=>{if(e.beta!=null){ori=e;gyro.push([performance.now(),quat(e)]);if(gyro.length>60)gyro.shift()}});frames(v);
 enter();fixed=false;panel();tip(LOOKTIP);if(list().length)sheet(true);setTimeout(()=>{if(!ori)tip('Phone movement is '+(mo==='denied'?'not allowed':'not available')+', so keep the phone still. You can still draw and build.')},1500)}
let masks=[];
function zones(){if(!fol||!look||!fol.walls)return;fol.focus(units.map(u=>{const e=ext(u);return[u.x,u.x+e[0],u.y,u.y+e[1],u.a]}).concat(pend.map(p=>[p.x0,p.x1,p.y0,p.y1,p.a])))}
function mask(){const p=pend.pop();if(!p)return;p.line.removeFromParent();masks.push([p.x0,p.x1,p.y0,p.y1,p.a]);if(fol)fol.block(masks);zones();mode='wallr';panel();tip('Mirror ignored. Now drag a rectangle for your unit.')}
function startFollow(){if(!fol)return;glide.set(0,0,0);shownP.copy(camera.position);wall.updateMatrixWorld(true);fol.off=masks.length?masks:null;fol.start(plain(),camera.position.toArray());zones()}
/* room light and tint from the camera picture */
let lit=null;function light(d,w,h){let a=0,b=0,c=0,n=0;for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16){const i=(y*w+x)*4;a+=d[i];b+=d[i+1];c+=d[i+2];n++}a/=n;b/=n;c/=n;const m=Math.max(1,(a+b+c)/3),v=[a/m,b/m,c/m,Math.pow(m/255,2.2)];lit=lit?lit.map((q,i)=>q+(v[i]-q)*.15):v;
 const L=Math.max(.35,Math.min(1.5,lit[3]/.24)),mix=k=>1+(lit[k]-1)*.5;hemi.color.setRGB(mix(0),mix(1),mix(2));sun.color.setRGB(mix(0),mix(1),mix(2));hemi.intensity=1.5*L;sun.intensity=1.7*L;scene.environmentIntensity=.4*L}
function fov(){const v=$('vid'),a=v.videoWidth||1080,b=v.videoHeight||1920,k=Math.max(innerWidth/a,innerHeight/b),f=Math.max(a,b)*k/2/Math.tan(33*Math.PI/180)*lensK;      // long side of a phone camera is about 66 degrees
 camera.aspect=innerWidth/innerHeight;camera.fov=2*Math.atan(innerHeight/2/f)*180/Math.PI;camera.updateProjectionMatrix();
 if(bgT){const x=innerWidth/(a*k),y=innerHeight/(b*k);bgT.repeat.set(x,y);bgT.offset.set((1-x)/2,(1-y)/2)}}
var eu=new T.Euler(),q1=new T.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2),q0=new T.Quaternion(),zee=new T.Vector3(0,0,1); 
function quat(e){const D=Math.PI/180,o=((screen.orientation&&screen.orientation.angle)||0)*D;eu.set(e.beta*D,e.alpha*D,-e.gamma*D,'YXZ');return new T.Quaternion().setFromEuler(eu).multiply(q1).multiply(q0.setFromAxisAngle(zee,-o))}
function gyroAt(t){if(!gyro.length)return camera.quaternion.clone();let i=gyro.length-1;while(i>0&&gyro[i][0]>t)i--;const a=gyro[i],b=gyro[Math.min(i+1,gyro.length-1)];return b===a||t<=a[0]?a[1].clone():a[1].clone().slerp(b[1],Math.min(1,(t-a[0])/(b[0]-a[0])))}
/* every new camera picture is measured first and then shown together with the units, so both move as one */
function frames(v){const go=(now,m)=>{fresh=m&&m.captureTime&&now-m.captureTime<250?m.captureTime:performance.now()-55;v.requestVideoFrameCallback(go)};
 if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(go);else{let last=-1;setInterval(()=>{if(v.currentTime!==last){last=v.currentTime;fresh=performance.now()-60}},12)}}
const m3=q=>{const e=new T.Matrix4().makeRotationFromQuaternion(q).elements;return[e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]]},rm=new T.Matrix4();
var lensK=1;
/* learn the lens from views in different directions, keep it for next time */
let lens=null,lensQ=[],lensOK=false,lastLens=0;
function learnLens(L,q,w,h){if(!lens)lens=new Lens(Math.max(w,h)/2/Math.tan(33*Math.PI/180));const n=gyro.length;if(n<12)return;const g=gyro[n-10],dt=(gyro[n-1][0]-g[0])/1e3;if(dt>0&&gyro[n-1][1].angleTo(g[1])/dt>.45)return;            // only while the phone is fairly still
 if(lensQ.some(o=>o.angleTo(q)<.05)||L.length<4)return;lensQ.push(q.clone());lens.add(L,m3(q),w,h);if(lensQ.length<6)return;const b=lens.best();if(b.sure<12||cur||drag)return;lensOK=true;if(Math.abs(b.k/lensK-1)<.012)return;
 const old=lensK;lensK=b.k;try{localStorage.setItem('r3lens',lensK.toFixed(3))}catch(e){}fov();fol.f=Math.max(w,h)/2/Math.tan(33*Math.PI/180)*lensK;room9=new Room();if(fixed)fol.lens(fol.f);if(performance.now()-lastLens>9e3){lastLens=performance.now();tip('Camera lens measured'+(fixed&&Math.abs(lensK/old-1)>.03?'. Check that your units still sit right.':'.'))}}
let found=false,said1=-1,saidT=0;const aim=new T.GridHelper(1.8,6,'#ffffff','#ffffff');aim.material.vertexColors=false;aim.material.transparent=true;aim.material.opacity=.6;aim.rotation.x=Math.PI/2;aim.visible=false;ret.add(aim);const cor=new T.Group();{const m=new T.MeshBasicMaterial({color:'#58d68d',toneMapped:false,depthTest:false});for(const [x,y,z] of [[1.2,0,0],[0,-1.2,0],[0,0,1.6]]){const b=new T.Mesh(new T.BoxGeometry(Math.abs(x)||.014,Math.abs(y)||.014,Math.abs(z)||.014),m);b.position.set(x/2,y/2,z/2);b.renderOrder=8;cor.add(b)}cor.visible=false}ret.add(cor);ret.matrixAutoUpdate=false;
function turn(){const v=$('vid');
 if(fresh&&v.videoWidth){const t=fresh;fresh=0;const a=v.videoWidth,b=v.videoHeight,k=640/Math.max(a,b),w=Math.round(a*k),h=Math.round(b*k);
  if(!small||small.width!==w||small.height!==h){small=document.createElement('canvas');small.width=w;small.height=h;sctx=small.getContext('2d',{willReadFrequently:true});fol=new Follow(w,h,Math.max(w,h)/2/Math.tan(33*Math.PI/180)*lensK);if(fixed)startFollow();
   v.width=a;v.height=b;bgT=new T.Texture(v);bgT.colorSpace=T.SRGBColorSpace;bgT.generateMipmaps=false;bgT.minFilter=T.LinearFilter;scene.background=bgT;fov()}
  bgT.needsUpdate=true;const q=gyroAt(t);
  tick++;const see=!fixed?tick%5===0:tick%8===0;
  if(fixed||see){sctx.drawImage(v,0,0,w,h);const d=sctx.getImageData(0,0,w,h).data,g=new Uint8Array(w*h);for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)>>8;
   if(!fixed){camera.quaternion.copy(q);const L=Room.lines(fol.soft(g,w,h),w,h);room9.add(L,m3(q),w,h,fol.f);learnLens(L,q,w,h)}
   else{const o=fol.step(g,m3(q)),M=o.R;rm.set(M[0],M[1],M[2],0,M[3],M[4],M[5],0,M[6],M[7],M[8],0,0,0,0,1);camera.quaternion.setFromRotationMatrix(rm);if(fol.jumped){fol.jumped=false;glide.copy(shownP).sub(new T.Vector3(...o.p));if(glide.length()>1.5)glide.set(0,0,0)}else glide.multiplyScalar(.82);camera.position.set(o.p[0],o.p[1],o.p[2]).add(glide);shownP.copy(camera.position);
   if(fol.k%12===0)light(d,w,h);
   const poor=fol.lost>2,blind=fol.loose&&o.n<8;warned=blind?warned+1:0;if(warned===75)tip('Very few marks on this wall. Turning is fine, but walk slowly here.');
   if(see){const L=Room.lines(fol.prev[0].a,w,h);if(known){fol.yawFix(L);fol.edgeFix(L)}if(!poor){room9.add(L,fol.R,w,h,fol.f);if(tick%40===0)learnLens(L,q,w,h)}if((performance.now()-fixT<4000||!known&&step)&&!units.length&&!pend.length&&!cur&&!edge&&(walls.length<2||step))straighten(true)}}}
  else camera.quaternion.copy(q)}
 camera.updateMatrixWorld(true);if(step)pole();if(fixed)return;
 const d=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion),h=new T.Vector3(d.x,0,d.z);if(h.length()<.05)h.set(0,1,0).applyQuaternion(camera.quaternion).setY(0);h.normalize();const back=h.clone().negate(),q=square(back);found=!!q&&q.dot(back)>.7;const n=found?q:back;
 hitM=null;if(d.y<-.12){const p=camera.position.clone().addScaledVector(d,-camera.position.y/d.y),y=new T.Vector3(0,1,0);hitM=new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y,n),y,n).setPosition(p)}
 aim.visible=false;cor.visible=!!hitM;if(hitM)cor.scale.x=back.x*n.z-back.z*n.x<0?-1:1;const say=!hitM?0:!found?1:lensOK?3:2;if(say!==said1&&performance.now()-saidT>1200){said1=say;saidT=performance.now();tip(goal?say===1&&!known?goal.name+': look around slowly so I can see how the walls run.':GOALTIP():[LOOKTIP,'Put the ring in a corner where two walls meet the floor. Look around slowly so I can see how the walls run.','First look slowly left, right, up and down, so I can measure your camera. Then put the ring in a floor corner and tap Set corner.','Put the ring exactly in the floor corner. The green lines should run along both walls. Then tap Set corner.'][say])}
ret.visible=!!hitM;
 if(hitM){ret.matrix.copy(hitM).multiply(new T.Matrix4().makeRotationX(-Math.PI/2));ret.material.color.set(found?'#58d68d':'#ecb22e');aim.material.color.set(found?'#58d68d':'#ecb22e')}}
let probe=null,yaw=-.3,pit=.12,dist=4.3;
$('x').onclick=()=>session?session.end():location.reload();
$('demo').onclick=()=>{enter();const m=c=>new T.MeshStandardMaterial({color:c,roughness:.95});room=new T.Group();scene.background=new T.Color('#b9ab98');
 const b=(w,h,d,x,y,z,c)=>bx(room,w,h,d,x,y,z,m(c));b(5,3,.1,0,1.5,-.05,'#d9ccb8');b(.1,3,5,2.45,1.5,2.5,'#d3c5b0');b(5,.1,5,0,-.05,2.5,'#a89880');b(5,.1,5,0,3.05,2.5,'#e6ddcf').castShadow=false;
 for(let i=0;i<9;i++)b(.008,.004,5,-1.8+i*.6,.001,2.5,'#8d7d68');for(let i=0;i<8;i++)b(5,.004,.008,0,.001,.3+i*.6,'#8d7d68');b(4.9,.09,.02,0,.045,.01,'#a89a86');b(.02,.09,4.9,2.39,.045,2.5,'#a89a86');b(.72,2,.09,-.65,1,.045,'#8d8f92');b(.64,1.9,.01,-.65,1,.096,'#c3ccd0');
 wall.add(room);setRoom(new T.Vector3(0,0,0),new T.Vector3(0,0,1));known=true;for(const [x,z,nx,nz] of [[0,0,0,1],[2.4,1,-1,0]]){const n=new T.Vector3(nx,0,nz),y=new T.Vector3(0,1,0);newWall(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y,n),y,n).setPosition(x,0,z))}walls.forEach(w=>w.shade.visible=false);fix();mode='floor';panel();tip('Sample room. '+FLOORSAY)};
R.setAnimationLoop((t,f)=>{
 if(f&&refS){ if(!fixed&&hts){const h=f.getHitTestResults(hts);hit=h[0]||null;const p=hit&&hit.getPose(refS);hitM=p?new T.Matrix4().fromArray(p.transform.matrix):null;ret.visible=!!hitM;
   if(hitM){ret.matrix.copy(hitM).multiply(new T.Matrix4().makeRotationX(-Math.PI/2));const n=new T.Vector3().setFromMatrixColumn(hitM,1),good=n.y>.8;ret.material.color.set(good?'#58d68d':'#ecb22e')}}
  if(anchor&&fixed&&!drag&&!cur){const p=f.trackedAnchors&&f.trackedAnchors.has(anchor)?f.getPose(anchor.anchorSpace,refS):null;if(p){const a=new T.Matrix4().fromArray(p.transform.matrix);if(!anchorOff)anchorOff=a.clone().invert().multiply(wall.matrix);wall.matrix.multiplyMatrices(a,anchorOff);wall.updateMatrixWorld(true)}}
  if(probe&&f.getLightEstimate){const e=f.getLightEstimate(probe);if(e){const i=e.primaryLightIntensity,m=Math.max(i.x,i.y,i.z),c=e.sphericalHarmonicsCoefficients;const amb=Math.max(.15,(c[0]+c[1]+c[2])/3);hemi.intensity+=(Math.min(3,.7+amb*2)-hemi.intensity)*.05;if(m>0)sun.intensity+=(Math.min(3.2,.8+m)-sun.intensity)*.05}}}
 else if(look)turn();
 else if(!R.xr.isPresenting&&room){camera.position.set(.9+Math.sin(yaw)*dist,1.45+pit*1.5,Math.cos(yaw)*dist);camera.lookAt(1.15,1.25,0)}
 gap.visible=!opened;
 units.forEach(u=>u.doorsG&&u.doorsG.forEach(g=>{const v=g.userData.mv;if(v){const t=v.t=(v.t||0)+((opened?1:0)-(v.t||0))*.12;if(g.userData.hid)g.userData.hid.visible=t>.08;g.position.set(v.a[0]+(v.b[0]-v.a[0])*t,v.a[1]+(v.b[1]-v.a[1])*t,v.a[2]+(v.b[2]-v.a[2])*t);g.rotation.set(v.rx*t,v.ry*t,0);return}const a=opened?g.userData.s*1.75:0;if(g.userData.dr)g.position.z+=((opened?g.userData.dr+.3:g.userData.dr)-g.position.z)*.12;else g.rotation.y+=(a-g.rotation.y)*.12}));
 if(sel&&sel.mk){sel.mk.visible=more||!!drag||performance.now()-shown<3500;sel.tag.material.rotation=roll()}
 R.render(scene,camera)});
function roll(){if(!look)return 0;const u=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion.clone().invert());return Math.round(Math.atan2(-u.x,u.y)/(Math.PI/2))*Math.PI/2}
addEventListener('resize',()=>{if(R.xr.isPresenting)return;if(look){fov();R.setSize(innerWidth,innerHeight);return}camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();R.setSize(innerWidth,innerHeight)});
if(/^(localhost|127\.|x\.test)/.test(location.hostname))window.__r3={adopt,pull,toCutlist,get INCUT(){return INCUT},need,cidOf,suits,T,build,CAT,catalogue,chosen,get sel(){return sel},get step(){return step},get mode(){return mode},get rid(){return rid},get RM(){return RM},get roomH(){return roomH},get topH(){return topH},hear,get units(){return units},get pend(){return pend},get fixed(){return fixed},wall,walls,R,camera,learn:(L,q,w,h)=>learnLens(L,new T.Quaternion(...q),w,h),lens:()=>[lensK,lensOK,lens&&lens.best().sure,lensQ.length],pose:()=>fol&&[...fol.p.map(v=>+v.toFixed(3)),+(fol.yb||0).toFixed(4),plain().map(w=>[w.n,w.d])],fol:()=>fol&&[fol.k,fol.pts.length,fol.good],room:()=>room9.best()};
/* ---------- opened from EasyCutList ---------- */
$('back').onclick=()=>HOST?HOST.close():location.replace('/');
if(!matchMedia('(pointer:coarse)').matches){$('start').classList.add('hide');$('pc').classList.remove('hide');try{const q=qrcode(0,'M');q.addData('https://easycutlist.com/?app=1&tab=real3d');q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:8,scalable:true})}catch(e){}}
if(!HOST){$('start').classList.add('hide');$('demo').classList.add('hide');$('why').textContent='Open Real 3D from EasyCutList.'}
