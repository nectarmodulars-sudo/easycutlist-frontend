/* r3-tracker.js — Real 3D: Follow (phone position), Room (straight lines and wall direction), Lens (camera angle) */
/* ---------- follows the phone's movement from the camera picture ----------
   Turning comes from the phone's gyro. Moving comes from small marks (corners, edges, prints) followed from frame to frame:
   each mark is first taken to lie near the wall, then its own distance is learnt. When marks spread apart we know how far the phone walked in. */
class Follow{
 constructor(w,h,f){this.w=w;this.h=h;this.f=f;this.pts=[];this.prev=null;this.R=null;this.p=[0,1.45,0];this.Rg=null;this.k=0;this.lost=0;this.kf=[]}
 start(walls,p){this.walls=walls;if(p)this.p=p.slice();this.pts=[];this.kf=[];this.need=true;this.zones=null;this.off=this.off||null;this.cells=new Map();this.lost=0;this.loose=false;this.yq=undefined}
 /* walls changed (one more added): work out again what lies on which wall */
 replan(walls){this.walls=walls;this.cells=new Map();const old=this.pts;this.pts=[];for(const q of old){if(q.re||q.s<.12*q.r&&q.s0>.2*q.r0){this.pts.push(q);continue}const z=this.fresh(q.u,q.v,this.R,this.p);if(z)this.pts.push(z)}for(const k of this.kf)k.W=k.uv.map(e=>this.onWall(e[0],e[1],k.R,k.p))}
 /* lens angle corrected: only the very first view is still trusted */
 lens(f){this.f=f;this.kf=this.kf.slice(0,1);if(this.R&&this.walls)this.replan(this.walls);this.loose=this.kf.length>0}
 onWall(u,v,R,p){const X=this.hit(u,v,R,p),k=X&&this.sure(X);return k&&X[1]>-2&&X[1]<6&&k.s<.1&&!this.masked(X)?{X,g:k.g}:null}
 where(X){let j=X.w;if(j===undefined){let b=9;this.walls.forEach((w,i)=>{const e=Math.abs(w.n[0]*X[0]+w.n[1]*X[1]+w.n[2]*X[2]-w.d);if(e<b){b=e;j=i}})}const w=this.walls[j];const a=X[0]-w.o[0],e=X[1]-w.o[1],c=X[2]-w.o[2];return[a*w.ax[0]+c*w.ax[2],w.floor?a*w.ay[0]+c*w.ay[2]:e,j]}
 gap(p){let b=9;for(const w of this.walls)b=Math.min(b,w.n[0]*p[0]+w.n[1]*p[1]+w.n[2]*p[2]-w.d);return b}
 /* boxes in wall metres [x0,x1,y0,y1] seen from wall point o: marks near them are surely on the wall. Others (mirror, bag, bed) get their distance learnt */
 focus(z){this.zones=z.length?z:null;for(const q of this.pts)if(q.o===q.o&&Math.hypot(q.o[0]-this.p[0],q.o[1]-this.p[1],q.o[2]-this.p[2])<.25){const X=this.hit(q.u,q.v,this.R,this.p);if(X){const k=this.flat(X);q.s0=q.r0*k;q.s=Math.max(q.r*.03,Math.min(q.s0,q.s));if(k>.2)q.s=q.s0}}}
 /* areas to ignore, such as a mirror */
 block(z){this.off=z;this.pts=this.pts.filter(q=>{const X=this.hit(q.u,q.v,this.R,this.p);return!X||!this.masked(X)});for(const k of this.kf)k.W=k.W.map(w=>w&&this.masked(w.X)?null:w);this.need2=true}
 masked(X){const [x,y,w]=this.where(X);return(this.off||[]).some(z=>z[4]===w&&x>z[0]-.03&&x<z[1]+.03&&y>z[2]-.03&&y<z[3]+.03)}
 sure(X){const [x,y,w]=this.where(X),L=(this.zones||[]).filter(z=>z[4]===w);if(!L.length)L.push(this.mid&&w===0?[this.mid[0]-.5,this.mid[0]+.5,this.mid[1]-.4,this.mid[1]+.4]:(this.walls[w].span||[-.2,.2,-.2,.4].map((v,i)=>v+(i<2?this.walls[w].c||0:0))));let b=9;for(const z of L)b=Math.min(b,Math.hypot(Math.max(z[0]-x,0,x-z[1]),Math.max(z[2]-y,0,y-z[3])));return {s:b<1.3?.05:.45,g:Math.exp(-b/.4)+.02,b:w+','+Math.round(x/.3)+','+Math.round(y/.3),c:w+','+Math.round(x/.12)+','+Math.round(y/.12)}}
 vote(X,n){const c=this.sure(X).c,v=(this.cells.get(c)||0)+n;this.cells.set(c,Math.max(-6,Math.min(6,v)))}
 flat(X){const k=this.sure(X);return(this.cells.get(k.c)||0)>=2?.45:k.s}                       // wall: n·X = d
 static mul(A,B){const C=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i*3+j]=A[i*3]*B[j]+A[i*3+1]*B[3+j]+A[i*3+2]*B[6+j];return C}
 static T(A){return[A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]]}
 static exp(w){const a=Math.hypot(w[0],w[1],w[2]);if(a<1e-9)return[1,0,0,0,1,0,0,0,1];const x=w[0]/a,y=w[1]/a,z=w[2]/a,c=Math.cos(a),s=Math.sin(a),t=1-c;return[t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*x*y+s*z,t*y*y+c,t*y*z-s*x,t*x*z-s*y,t*y*z+s*x,t*z*z+c]}
 /* a mark on a straight edge can slide along it: how sure it is in each direction, as a spread matrix */
 grip(u,v){const a=this.prev[0].a,w=this.w,x=Math.round(u),y=Math.round(v);if(x<6||y<6||x>w-7||y>this.h-7)return[1,0,1];let xx=0,xy=0,yy=0;for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){const k=(y+j)*w+x+i,gx=a[k+1]-a[k-1],gy=a[k+w]-a[k-w];xx+=gx*gx;xy+=gx*gy;yy+=gy*gy}
  const m=(xx+yy)/2,d=Math.sqrt((xx-yy)*(xx-yy)/4+xy*xy),f=l=>1+900/Math.max(4,l-250),hi=f(m+d),lo=f(m-d),t=Math.atan2(2*xy,xx-yy)/2,c=Math.cos(t),s=Math.sin(t);return[hi*c*c+lo*s*s,(hi-lo)*c*s,hi*s*s+lo*c*c]}
 inv(N,G){const a=N[0]+G[0]*G[0],b=N[1]+G[0]*G[1],c=N[2]+G[1]*G[1],d=a*c-b*b;return[c/d,-b/d,a/d]}
 mk(u,v,X,o,R,s,w){const d=this.dir(u,v,R),dd=d[0]*d[0]+d[1]*d[1]+d[2]*d[2],t=((X[0]-o[0])*d[0]+(X[1]-o[1])*d[1]+(X[2]-o[2])*d[2])/dd,r=1/t;return{u,v,X,o:o.slice(),d,r,s:s*r,r0:r,s0:s*r,bad:0,w,N:this.prev?this.grip(u,v):[1,0,1]}}
 at(q,r){return[q.o[0]+q.d[0]/r,q.o[1]+q.d[1]/r,q.o[2]+q.d[2]/r]}
 /* how far the mark could slide in the picture because its distance is not known exactly */
 slide(q,R,p,c,raw){if(!q.s)return[0,0];const b=this.proj(this.at(q,q.r+q.s),R,p);const k=raw||q.s<.2*q.r?1:40;return b?[(b[0]-c[0])*k,(b[1]-c[1])*k]:[0,0]}
 miss(q,R,p){const c=this.proj(q.X,R,p);if(!c)return 99;const I=this.inv(q.N,this.slide(q,R,p,c)),x=q.u-c[0],y=q.v-c[1];return Math.sqrt(I[0]*x*x+2*I[1]*x*y+I[2]*y*y)}
 learn(q,R,p){let r=q.r;const V=3.5,P=1/(q.s0*q.s0);let A=P;const I=this.inv(q.N,[0,0]);for(let i=0;i<3;i++){const c=this.proj(this.at(q,r),R,p),e=r*.02,b=c&&this.proj(this.at(q,r+e),R,p);if(!b)return;const gx=(b[0]-c[0])/e,gy=(b[1]-c[1])/e;const hx=I[0]*gx+I[1]*gy,hy=I[1]*gx+I[2]*gy;A=(gx*hx+gy*hy)/V+P;if(A<P*1.3)return;r=Math.max(.1,r+((hx*(q.u-c[0])+hy*(q.v-c[1]))/V+(q.r0-r)*P)/A)}
  q.r=r;q.s=Math.max(r*.03,1/Math.sqrt(A));q.X=this.at(q,r)}                                         // always from first sight + now, so it never gets falsely sure
 proj(X,R,p){const a=X[0]-p[0],b=X[1]-p[1],c=X[2]-p[2],x=R[0]*a+R[3]*b+R[6]*c,y=R[1]*a+R[4]*b+R[7]*c,z=-(R[2]*a+R[5]*b+R[8]*c);return z<.05?null:[this.w/2+this.f*x/z,this.h/2-this.f*y/z,x,y,z]}
 dir(u,v,R){const x=(u-this.w/2)/this.f,y=-(v-this.h/2)/this.f;return[R[0]*x+R[1]*y-R[2],R[3]*x+R[4]*y-R[5],R[6]*x+R[7]*y-R[8]]}
 hit(u,v,R,p){const d=this.dir(u,v,R);let b=9,w=-1;this.walls.forEach((q,i)=>{const e=q.n[0]*d[0]+q.n[1]*d[1]+q.n[2]*d[2];if(e>-.03)return;const k=(q.d-q.n[0]*p[0]-q.n[1]*p[1]-q.n[2]*p[2])/e;if(k>.15&&k<b){b=k;w=i}});if(w<0)return null;const X=[p[0]+d[0]*b,p[1]+d[1]*b,p[2]+d[2]*b];X.w=w;return X}
 fresh(u,v,R,p){let X=this.hit(u,v,R,p),s=.45;if(X&&this.off&&this.masked(X))return null;if(X&&X[1]>-2&&X[1]<6)s=this.flat(X);else{const d=this.dir(u,v,R);X=[p[0]+d[0]*2,p[1]+d[1]*2,p[2]+d[2]*2]}return this.mk(u,v,X,p,R,s,s<.1?.8:.4)}
 pyr(g){const out=[{w:this.w,h:this.h,a:this.soft(g,this.w,this.h)}];for(let l=1;l<4;l++){const q=out[l-1],w=q.w>>1,h=q.h>>1,a=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0,i=y*2*q.w;x<w;x++,i+=2)a[y*w+x]=(q.a[i]+q.a[i+1]+q.a[i+q.w]+q.a[i+q.w+1])/4;out.push({w,h,a})}return out}
 soft(g,w,h){const a=new Float32Array(w*h),b=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++)a[i]=(g[x?i-1:i]+2*g[i]+g[x<w-1?i+1:i])/4;for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++)b[i]=(a[y?i-w:i]+2*a[i]+a[y<h-1?i+w:i])/4;return b}
 lk(A,B,x0,y0,x1,y1){const r=5,N=121,t=Follow.t||(Follow.t=new Float32Array(N)),gx=Follow.gx||(Follow.gx=new Float32Array(N)),gy=Follow.gy||(Follow.gy=new Float32Array(N));let err=99;
  for(let l=3;l>=0;l--){const s=1<<l,a=A[l],b=B[l],ax=(x0+.5)/s-.5,ay=(y0+.5)/s-.5;let bx=(x1+.5)/s-.5,by=(y1+.5)/s-.5;if(ax<r+2||ay<r+2||ax>a.w-r-3||ay>a.h-r-3)continue;
   const sm=(q,x,y)=>{const i=x|0,j=y|0,u=x-i,v=y-j,k=j*q.w+i;return(q.a[k]*(1-u)+q.a[k+1]*u)*(1-v)+(q.a[k+q.w]*(1-u)+q.a[k+q.w+1]*u)*v};
   let xx=0,xy=0,yy=0,mt=0,k=0,mx=0,my=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++,k++){const x=ax+i,y=ay+j;t[k]=sm(a,x,y);mt+=t[k];gx[k]=(sm(a,x+1,y)-sm(a,x-1,y))/2;gy[k]=(sm(a,x,y+1)-sm(a,x,y-1))/2;mx+=gx[k];my+=gy[k]}
   mt/=N;mx/=N;my/=N;for(k=0;k<N;k++){gx[k]-=mx;gy[k]-=my;xx+=gx[k]*gx[k];xy+=gx[k]*gy[k];yy+=gy[k]*gy[k]}
   const det=xx*yy-xy*xy;if(det<1e-3)continue;
   for(let it=0;it<10;it++){if(bx<r+1||by<r+1||bx>b.w-r-2||by>b.h-r-2)return null;let ex=0,ey=0,m=0;k=0;const I=Follow.I||(Follow.I=new Float32Array(N));for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++,k++){I[k]=sm(b,bx+i,by+j);m+=I[k]}m/=N;err=0;
    for(k=0;k<N;k++){const d=(I[k]-m)-(t[k]-mt);ex+=d*gx[k];ey+=d*gy[k];err+=d<0?-d:d}err/=N;const dx=-(yy*ex-xy*ey)/det,dy=-(xx*ey-xy*ex)/det;bx+=dx;by+=dy;if(Math.abs(dx)+Math.abs(dy)<.015)break}
   x1=(bx+.5)*s-.5;y1=(by+.5)*s-.5}
  return[x1,y1,err]}
 seed(){const a=this.prev[0].a,w=this.w,h=this.h,C=18,m=9,cw=Math.floor((w-2*m)/C),ch=Math.floor((h-2*m)/C),used=new Uint8Array(cw*ch),cand=[];
  for(const q of this.pts){const i=Math.floor((q.u-m)/C),j=Math.floor((q.v-m)/C);if(i>=0&&j>=0&&i<cw&&j<ch)used[j*cw+i]=1}
  for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){if(used[j*cw+i])continue;let best=0,bu=0,bv=0;for(let y=m+j*C;y<m+(j+1)*C;y+=2)for(let x=m+i*C;x<m+(i+1)*C;x+=2){let xx=0,xy=0,yy=0;for(let q=-3;q<=3;q+=1)for(let r=-3;r<=3;r+=1){const k=(y+q)*w+x+r,gx=a[k+1]-a[k-1],gy=a[k+w]-a[k-w];xx+=gx*gx;xy+=gx*gy;yy+=gy*gy}const e=(xx+yy)/2-Math.sqrt((xx-yy)*(xx-yy)/4+xy*xy);if(e>best){best=e;bu=x;bv=y}}
   if(best>200)cand.push([best,bu,bv])}
  cand.sort((p,q)=>q[0]-p[0]);for(const c of cand){if(this.pts.length>=90)break;const q=this.fresh(c[1],c[2],this.R,this.p);if(q)this.pts.push(q)}}
 solve(R0,p0,pts,sr,sp){pts=pts||this.pts;let R=R0.slice(),p=p0.slice();const wr=1/((sr||.006)**2),wp=1/((sp||.05)**2);let dw=[0,0,0];let nw=0,no=0;for(const q of pts)if(q.s0===undefined||!q.re&&q.s0<.12*q.r0&&!q.bad)nw++;else no++;const vote=nw>=5?Math.min(1,.2*nw/Math.max(1,no)):1;      // the wall decides the distance, other things only help
  for(let it=0;it<8;it++){const H=Array.from({length:6},()=>new Float64Array(7)),cut=it<3?6:2.2;
   for(const q of pts){const c=this.proj(q.X,R,p);if(!c)continue;const ru=q.u-c[0],rv=q.v-c[1],G=it<1&&q.s<.2*q.r?[0,0]:this.slide(q,R,p,c),[a00,a01,a11]=this.inv(q.N||[1,0,1],G),e=Math.sqrt(Math.max(0,ru*(a00*ru+a01*rv)+rv*(a01*ru+a11*rv))),W=(q.s0===undefined||!q.re&&q.s0<.12*q.r0?1:vote)*(q.re?1:q.g?q.g*4:1)*q.w*(1/(1+(e/cut)*(e/cut)))**2,z=c[4],fz=this.f/z,x=c[2]/z,y=c[3]/z,a=[q.X[0]-p[0],q.X[1]-p[1],q.X[2]-p[2]];
    const J=[new Array(6),new Array(6)];for(let k=0;k<3;k++){const row=[-R[k*3],-R[k*3+1],-R[k*3+2]];J[0][3+k]=fz*(row[0]+x*row[2]);J[1][3+k]=-fz*(row[1]+y*row[2])}
    for(let k=0;k<3;k++){const e=k===0?[0,a[2],-a[1]]:k===1?[-a[2],0,a[0]]:[a[1],-a[0],0],r0=R[0]*e[0]+R[3]*e[1]+R[6]*e[2],r1=R[1]*e[0]+R[4]*e[1]+R[7]*e[2],r2=R[2]*e[0]+R[5]*e[1]+R[8]*e[2];J[0][k]=fz*(r0+x*r2);J[1][k]=-fz*(r1+y*r2)}
    const wu=W*(a00*ru+a01*rv),wv=W*(a01*ru+a11*rv);for(let i=0;i<6;i++){const ju=W*(a00*J[0][i]+a01*J[1][i]),jv=W*(a01*J[0][i]+a11*J[1][i]);for(let k=0;k<6;k++)H[i][k]+=ju*J[0][k]+jv*J[1][k];H[i][6]+=J[0][i]*wu+J[1][i]*wv}}
   const M=Follow.mul(R,Follow.T(this.Rn)),wa=1/(Follow.sa**2),ab=[(M[7]-M[5])/2,(M[2]-M[6])/2,(M[3]-M[1])/2];      // stay close to what the gyro says
   for(let i=0;i<3;i++){H[i][i]+=wr+wa;H[i][6]-=wr*dw[i]+wa*ab[i];H[3+i][3+i]+=wp;H[3+i][6]-=wp*(p[i]-p0[i])}
   for(let i=0;i<6;i++){let b=i;for(let k=i+1;k<6;k++)if(Math.abs(H[k][i])>Math.abs(H[b][i]))b=k;[H[i],H[b]]=[H[b],H[i]];const v=H[i][i];if(Math.abs(v)<1e-9)return null;for(let k=i;k<7;k++)H[i][k]/=v;for(let m=0;m<6;m++)if(m!==i){const g=H[m][i];for(let k=i;k<7;k++)H[m][k]-=g*H[i][k]}}
   const s=H.map(r=>r[6]);R=Follow.mul(Follow.exp(s),R);for(let i=0;i<3;i++){dw[i]+=s[i];p[i]+=s[3+i]}if(Math.hypot(...s)<1e-5)break}
  return{R,p}}
 /* remembered views: finds the true place again, whatever happened in between */
 view(R){const a=Math.acos(Math.max(-1,Math.min(1,this.R[2]*R[2]+this.R[5]*R[5]+this.R[8]*R[8])));return a}
 desc(A,u,v,k,c,s,out,at){let l=0,q=k*2;while(q>=1.42&&l<3){q/=2;l++}const a=A[l],m=1<<l,x0=(u+.5)/m-.5,y0=(v+.5)/m-.5;let sum=0,sq=0;for(let j=0;j<9;j++)for(let i=0;i<9;i++){const p=(i-4)*q,r=(j-4)*q,x=x0+c*p-s*r,y=y0+s*p+c*r,ix=x|0,iy=y|0;if(x<0||y<0||ix>a.w-2||iy>a.h-2)return false;const f=x-ix,g=y-iy,o=iy*a.w+ix,z=(a.a[o]*(1-f)+a.a[o+1]*f)*(1-g)+(a.a[o+a.w]*(1-f)+a.a[o+a.w+1]*f)*g;out[at+j*9+i]=z;sum+=z}
  sum/=81;for(let i=0;i<81;i++){const z=out[at+i]-=sum;sq+=z*z}if(sq<81*3)return false;sq=1/Math.sqrt(sq);for(let i=0;i<81;i++)out[at+i]*=sq;return true}
 corners(A,max){const w=this.w,h=this.h,a=A[0].a,C=12,m=12,o=[];for(let y0=m;y0+C<h-m;y0+=C)for(let x0=m;x0+C<w-m;x0+=C){let b=0,bu=0,bv=0;for(let y=y0;y<y0+C;y+=3)for(let x=x0;x<x0+C;x+=3){let xx=0,xy=0,yy=0;for(let q=-3;q<=3;q+=1.5)for(let r=-3;r<=3;r+=1.5){const k=(y+(q|0))*w+x+(r|0),gx=a[k+1]-a[k-1],gy=a[k+w]-a[k-w];xx+=gx*gx;xy+=gx*gy;yy+=gy*gy}const e=(xx+yy)/2-Math.sqrt((xx-yy)*(xx-yy)/4+xy*xy);if(e>b){b=e;bu=x;bv=y}}if(b>60)o.push([bu,bv,b])}
  o.sort((p,q)=>q[2]-p[2]);return o.slice(0,max)}
 remember(){const q=this.pts.filter(q=>!q.bad);if(q.length<10||this.kf.length&&(this.good||0)<14)return;
  for(const k of this.kf){const a=this.view(k.R),d=Math.hypot(this.p[0]-k.p[0],this.p[1]-k.p[1],this.p[2]-k.p[2]);if(a<.22&&d<.3)return}
  const D=new Float32Array(q.length*81),L=[];for(const z of q)if(this.desc(this.prev,z.u,z.v,1,1,0,D,L.length*81))L.push(z);this.kf.push({k:this.k,soft:!!this.loose,A:this.prev,R:this.R.slice(),p:this.p.slice(),D,L,uv:L.map(z=>[z.u,z.v]),W:L.map(z=>this.onWall(z.u,z.v,this.R,this.p))});if(this.kf.length>26)this.kf.splice(4+(Math.random()*14|0),1)}
 meet(L){let A=[0,0,0,0,0,0],b=[0,0,0];for(const m of L){const d=m.d,X=m.X,q=1/(1e-4+m.k*m.k),e=X[0]*d[0]+X[1]*d[1]+X[2]*d[2];A[0]+=q*(1-d[0]*d[0]);A[1]-=q*d[0]*d[1];A[2]-=q*d[0]*d[2];A[3]+=q*(1-d[1]*d[1]);A[4]-=q*d[1]*d[2];A[5]+=q*(1-d[2]*d[2]);for(let i=0;i<3;i++)b[i]+=q*(X[i]-d[i]*e)}
    const [a,g,h,i,j,l]=A,c0=i*l-j*j,c1=h*j-g*l,c2=g*j-h*i,D=a*c0+g*c1+h*c2;if(Math.abs(D)<1e-12)return null;const z=[(c0*b[0]+c1*b[1]+c2*b[2])/D,(c1*b[0]+(a*l-h*h)*b[1]+(g*h-a*j)*b[2])/D,(c2*b[0]+(g*h-a*j)*b[1]+(a*i-g*g)*b[2])/D];return z}
 /* which marks agree on one flat wall? Tried from pairs of marks; the phone's place that most near-wall marks agree on wins */
 agree(R){const M=[];let far=0;for(const q of this.pts){if(q.re||q.s0>.2*q.r0)continue;const d=this.dir(q.u,q.v,R),l=Math.hypot(...d),X=this.at(q,q.r0),k=this.sure(X);far=Math.max(far,Math.hypot(this.p[0]-q.o[0],this.p[1]-q.o[1],this.p[2]-q.o[2]));M.push({q,X,d:[d[0]/l,d[1]/l,d[2]/l],k:.02,b:k.b,g:k.g*((this.cells.get(k.c)||0)>=2?.2:1)})}
  {const n={};for(const m of M)n[m.b]=(n[m.b]||0)+1;for(const m of M){m.g/=n[m.b];m.q.g=Math.max(.03,m.g)}}      // one vote per area, so a busy mirror cannot shout down the wall
  if(M.length<8||far<.06)return null;const sc=(p,T)=>{let t=0;for(const m of M){const c=this.proj(m.X,R,p);if(c){const e=Math.hypot(c[0]-m.q.u,c[1]-m.q.v);if(e<T)t+=m.g*(1-e*e/(T*T))}}return t};
  let bp=this.p,bs=sc(this.p,4)*1.03,all=0;for(const m of M)all+=m.g;const cum=[];let tot=0;for(const m of M)cum.push(tot+=m.g);const pick=()=>{const x=Math.random()*tot;let lo=0,hi=cum.length-1;while(lo<hi){const c=lo+hi>>1;if(cum[c]<x)lo=c+1;else hi=c}return lo};
  for(let t=0;t<220;t++){const i=pick(),j=pick();if(i===j||Math.abs(M[i].q.u-M[j].q.u)+Math.abs(M[i].q.v-M[j].q.v)<60)continue;const p=this.meet([M[i],M[j]]);if(!p||Math.hypot(p[0]-this.p[0],p[1]-this.p[1],p[2]-this.p[2])>.6)continue;const v=sc(p,4);if(v>bs){bs=v;bp=p}}
  for(let i=0;i<2;i++){const I=M.filter(m=>{const c=this.proj(m.X,R,bp);return c&&Math.hypot(c[0]-m.q.u,c[1]-m.q.v)<4});if(I.length<5)return null;const p=this.meet(I);if(p&&sc(p,4)>=bs*.98)bp=p}
  if(bs<all*.25)return null;for(const m of M){const c=this.proj(m.X,R,bp);if(!c||Math.hypot(c[0]-m.q.u,c[1]-m.q.v)>5){m.q.bad=Math.max(m.q.bad,4)}}return bp}
 recall(lost){const cand=this.kf.map((k,i)=>[this.view(k.R)+(lost?0:Math.hypot(this.p[0]-k.p[0],this.p[1]-k.p[1],this.p[2]-k.p[2])*.3)+(i?0:-.12),k,i]).filter(a=>a[0]<.8).sort((a,b)=>a[0]-b[0]);if(!cand.length)return false;
  this.turn=(this.turn||0)+1;const [,k,ki]=cand[this.turn%Math.min(lost?4:2,cand.length)],R=this.R,roll=Follow.mul(Follow.T(R),k.R),an=-Math.atan2(roll[3],roll[0]),c=Math.cos(an),s=Math.sin(an);
  const cs=this.corners(this.prev,240),S=lost?[.35,.44,.55,.7,.87,1.1,1.4,1.75,2.2,2.75]:[.7,.87,1.1,1.4],E=new Float32Array(81),n=k.L.length,best=new Float32Array(n).fill(-1),sec=new Float32Array(n).fill(-1),who=new Int32Array(n);
  for(let i=0;i<cs.length;i++){const loc=new Float32Array(n).fill(-1);for(const z of S){if(!this.desc(this.prev,cs[i][0],cs[i][1],z,c,s,E,0))continue;for(let j=0;j<n;j++){let d=0;const o=j*81;for(let t=0;t<81;t++)d+=E[t]*k.D[o+t];if(d>loc[j])loc[j]=d}}
   for(let j=0;j<n;j++)if(loc[j]>best[j]){if(Math.abs(cs[who[j]][0]-cs[i][0])+Math.abs(cs[who[j]][1]-cs[i][1])>14)sec[j]=best[j];best[j]=loc[j];who[j]=i}else if(loc[j]>sec[j]&&Math.abs(cs[who[j]][0]-cs[i][0])+Math.abs(cs[who[j]][1]-cs[i][1])>14)sec[j]=loc[j]}
  const M=[],nb={};for(let j=0;j<n;j++)if(best[j]>.72&&1-best[j]<(1-sec[j])*.85){const q=k.L[j],e=cs[who[j]],d=this.dir(e[0],e[1],R),l=Math.hypot(...d);const W=k.W[j];if(!W)continue;M.push({u:e[0],v:e[1],X:W.X,g:W.g*((this.cells.get(this.sure(W.X).c)||0)>=2?.3:1),k:.03,d:[d[0]/l,d[1]/l,d[2]/l],w:1,s:0})}
  if(M.length<7)return false;
  for(const m of M){m.b=this.sure(m.X).b;nb[m.b]=(nb[m.b]||0)+1}for(const m of M)m.g/=nb[m.b];
  let bp=null,bn=0;const at=L=>this.meet(L);
  const ok=(p,T)=>{const o=[];for(const m of M){const c=this.proj(m.X,R,p);if(c&&Math.hypot(c[0]-m.u,c[1]-m.v)<T)o.push(m)}return o};
  let all=0;for(const m of M)all+=m.g;for(let t=0;t<300;t++){const i=Math.random()*M.length|0,j=Math.random()*M.length|0;if(i===j||Math.abs(M[i].u-M[j].u)+Math.abs(M[i].v-M[j].v)<40||M[i].k+M[j].k>.35)continue;const p=at([M[i],M[j]]);if(!p)continue;const D=this.gap(p);if(D<.2||D>9||p[1]<-.6||p[1]>4)continue;const g=ok(p,7);let sc=0;for(const m of g)sc+=m.g;if(sc>bn){bn=sc;bp=p}}
  if(!bp)return false;let I=ok(bp,7);if(I.length<6||bn<all*.3)return false;const pr=at(I);if(pr)bp=pr;I=ok(bp,7);if(I.length<6)return false;
  /* exact fit: follow each remembered patch at its right size */
  const sv=this.solve(R,bp,I,.02,.5);if(!sv)return false;const F=I.filter(m=>{const c=this.proj(m.X,sv.R,sv.p);return c&&Math.hypot(c[0]-m.u,c[1]-m.v)<3.5});if(F.length<6)return false;const near=Math.hypot(sv.p[0]-k.p[0],sv.p[1]-k.p[1],sv.p[2]-k.p[2]);if(near>.2){const S=new Set(F);for(const m of M){const c=this.proj(m.X,sv.R,sv.p);this.vote(m.X,S.has(m)?-1:c&&Math.hypot(c[0]-m.u,c[1]-m.v)>7?1:0)}}
  const jump=Math.hypot(sv.p[0]-this.p[0],sv.p[1]-this.p[1],sv.p[2]-this.p[2]);{const us=F.map(m=>m.u).sort((a,b)=>a-b),vs=F.map(m=>m.v).sort((a,b)=>a-b),n=F.length,sp=(us[n*.9|0]-us[n*.1|0])+(vs[n*.9|0]-vs[n*.1|0]);if(sp<90)return false;                    // one small thing seen twice in a room (two switchboards) proves nothing
   if(jump>.35+Math.min(1,(this.k-(this.kn||0))*.02)&&(n<14||sp<220))return false}
  this.kn=this.k;if(jump<.04)this.tp=null;if(!lost&&jump<.03+.02*Math.abs(this.gap(sv.p))*1.5)return true;if(lost&&jump<.05){if(!k.soft){this.loose=false;for(const x of this.kf)x.soft=false}return true}
  /* a weak match, or one against a calm track, must be confirmed by a second view that gives the same place */
  const strong=F.length>=11&&F.length>=M.length*.5&&Math.abs(sv.p[1]-this.p[1])<.25;
  if(!(lost&&strong)){const t=this.tp;this.tp={d:sv.p.map((v,i)=>v-this.p[i]),k:this.k};if(!t||this.k-t.k>25||Math.hypot(...t.d.map((v,i)=>v-this.tp.d[i]))>.1)return false}this.tp=null;
  const old=this.pts;this.R=sv.R;this.p=sv.p;this.pts=F.map(m=>this.mk(m.u,m.v,m.X,sv.p,sv.R,Math.max(.02,m.k),1));for(const q of old){if(this.pts.length>=90)break;if(jump>.05&&q.re)continue;if(!this.pts.some(t=>Math.abs(t.u-q.u)+Math.abs(t.v-q.v)<10)){const z=this.fresh(q.u,q.v,sv.R,sv.p);if(z)this.pts.push(z)}}
  if(!k.soft){if(jump>.12){const at=this.softFrom||0;this.kf=this.kf.filter((x,i)=>i<=ki||!x.soft||x.k<at)}else for(const x of this.kf)x.soft=false;this.loose=false}this.lost=0;this.jumped=true;return true}
 /* the phone's sense of direction creeps while you turn. Level lines in the room run along the walls, so they show the true direction: turn back to it */
 yawFix(L){const a0=this.walls[0].ax,w=this.w,h=this.h,f=this.f,rob=e=>e*e/(e*e+1.4),R=this.R,use=[];for(const l of L){if(rob(Lens.off(l,R,[0,1,0],w,h,f))<.8&&Lens.off(l,R,[0,1,0],w,h,f)<4)continue;const len=Math.hypot(l[2]-l[0],l[3]-l[1]);if(len>38)use.push([l,Math.min(len,220)/100])}
  if(!use.length)return 0;const cost=d=>{const c=Math.cos(d),s=Math.sin(d),Q=Follow.mul([c,0,s,0,1,0,-s,0,c],R);let t=0;for(const [l,W] of use)t+=W*Math.min(rob(Lens.off(l,Q,a0,w,h,f)),rob(Lens.off(l,Q,[-a0[2],0,a0[0]],w,h,f)));return t};
  let b=1e9,bd=0,all=0;const cs=[];for(let i=-32;i<=32;i++){const d=i*.0075,c=cost(d);cs.push(c);all=Math.max(all,c);if(c<b-1e-9||c<b+1e-9&&Math.abs(d)<Math.abs(bd)){b=c;bd=d}}if(Math.abs(bd)>.22)return 0;for(let st=.003;st>.0004;st/=2)for(const e of[-st,st]){const c=cost(bd+e);if(c<b){b=c;bd+=e}}
  /* clear answer only: moving 2.5 degrees either way must fit much worse */
  const clear=Math.min(cost(bd-.045),cost(bd+.045))-b;if(clear<.7)return 0;const big=Math.abs(bd)>.05;if(big){this.yq=this.yq!==undefined&&Math.abs(this.yq-bd)<.03?this.yq:undefined;if(this.yq===undefined){this.yq=bd;return 0}}this.yq=undefined;
  const d=bd*(big?1:.6),c=Math.cos(d),q=Math.sin(d),Y=[c,0,q,0,1,0,-q,0,c];this.yb=(this.yb||0)+d;this.R=Follow.mul(Y,this.R);this.Rg=Follow.mul(Y,this.Rg);return d}
 /* corners of the known room (wall to wall, wall to floor) seen as lines pull the position right, even on plain walls */
 edgeFix(L){const w=this.w,h=this.h,E=[],W=this.walls.filter(q=>!q.floor),fl=this.walls.find(q=>q.floor);
  for(let i=0;i<W.length;i++){for(let j=i+1;j<W.length;j++){const a=W[i].n,b=W[j].n,D=a[0]*b[2]-a[2]*b[0];if(Math.abs(D)<.5)continue;const x=(W[i].d*b[2]-W[j].d*a[2])/D,z=(a[0]*W[j].d-b[0]*W[i].d)/D;E.push({X:[x,1,z],D:[0,1,0]})}if(fl){const o=W[i].o,a=W[i].n;for(const hgt of [0,.1])E.push({X:[o[0],fl.o[1]+hgt,o[2]],D:W[i].ax,sk:hgt,wl:i})}}
  let p=this.p.slice(),used=0;const R=this.R;for(let it=0;it<4;it++){const A=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];used=0;
   for(const l of L){const len=Math.hypot(l[2]-l[0],l[3]-l[1]);if(len<45)continue;const u=(l[0]+l[2])/2,v=(l[1]+l[3])/2,d=this.dir(u,v,R);let be=null,bq=it?9:16;
     for(const e of E){if(Lens.off(l,R,e.D,w,h,this.f)>Math.max(1.5,len*.02))continue;
      /* line through e.X along e.D: how far beside our ray, in pixels */
      const D=e.D,o=[e.X[0]-p[0],e.X[1]-p[1],e.X[2]-p[2]],n=[d[1]*D[2]-d[2]*D[1],d[2]*D[0]-d[0]*D[2],d[0]*D[1]-d[1]*D[0]],nl=Math.hypot(...n);if(nl<.05)continue;const N=n.map(q=>q/nl),miss=o[0]*N[0]+o[1]*N[1]+o[2]*N[2];
      const m=[D[1]*N[2]-D[2]*N[1],D[2]*N[0]-D[0]*N[2],D[0]*N[1]-D[1]*N[0]],dm=d[0]*m[0]+d[1]*m[1]+d[2]*m[2],t=(o[0]*m[0]+o[1]*m[1]+o[2]*m[2])/dm;if(!(t>.3&&t<9))continue;const px=Math.abs(miss)/t*this.f/Math.hypot(...d);if(px<bq){bq=px;be={N,miss,t}}}
     if(!be)continue;used+=len;const k=this.f/be.t,W0=Math.min(200,len)/100/(1+(bq/3)*(bq/3));for(let i=0;i<3;i++){for(let j=0;j<3;j++)A[i][j]+=W0*k*k*be.N[i]*be.N[j];A[i][3]+=W0*k*k*be.N[i]*be.miss}}
   if(!used)return 0;const pr=this.loose?30:400;for(let i=0;i<3;i++){A[i][i]+=pr*30;A[i][3]+=pr*30*(this.p[i]-p[i])}
   for(let i=0;i<3;i++){const v=A[i][i];for(let k=i;k<4;k++)A[i][k]/=v;for(let m=0;m<3;m++)if(m!==i){const g=A[m][i];for(let k=i;k<4;k++)A[m][k]-=g*A[i][k]}}
   for(let i=0;i<3;i++)p[i]+=A[i][3]}
  const mv=Math.hypot(p[0]-this.p[0],p[1]-this.p[1],p[2]-this.p[2]);if(mv>.3||this.gap(p)<.15)return 0;this.p=p;return mv}
 /* no marks: a person turning on the spot swings the phone about 30 cm in front of them */
 swing(Rp){const p=this.p,a=[-this.R[2],-this.R[8]],b=[-Rp[2],-Rp[8]],l=Math.hypot(...a)||1,m=Math.hypot(...b)||1;return[p[0]+.3*(b[0]/m-a[0]/l),p[1],p[2]+.3*(b[1]/m-a[1]/l)]}
 step(g,Rg){if(this.yb){const c=Math.cos(this.yb),q=Math.sin(this.yb);Rg=Follow.mul([c,0,q,0,1,0,-q,0,c],Rg)}this.Rn=Rg;const cur=this.pyr(g);this.k++;                                                                 // g: grey picture, Rg: turning from the gyro
  let Rp=this.R&&this.Rg?Follow.mul(Follow.mul(Rg,Follow.T(this.Rg)),this.R):Rg.slice();
  if(this.prev&&this.pts.length){const keep=[];for(const q of this.pts){const a=this.proj(q.X,this.R,this.p),b=this.proj(q.X,Rp,this.p);if(!a||!b)continue;const s=this.lk(this.prev,cur,q.u,q.v,q.u+b[0]-a[0],q.v+b[1]-a[1]);if(!s||s[2]>14)continue;
     if((this.k+keep.length)%3===0){const z=this.lk(cur,this.prev,s[0],s[1],q.u,q.v);if(!z||Math.hypot(z[0]-q.u,z[1]-q.v)>.8)continue}q.u=s[0];q.v=s[1];keep.push(q)}
   this.pts=keep;let p=this.p,R=Rp,good=0;
   if(keep.length>=5){const w0=this.agree(Rp),s=this.solve(Rp,w0||this.p);if(s){for(const q of keep){q.e=this.miss(q,s.R,s.p);if(q.e<2.5)good++}
      if(good>=5&&good>=keep.length*.35&&Math.hypot(s.p[0]-p[0],s.p[1]-p[1],s.p[2]-p[2])<.35&&this.gap(s.p)>.1&&this.gap(s.p)<9){R=s.R;p=s.p}else good=0}}
   if(!good)p=this.swing(Rp);
   this.lost=good?0:this.lost+1;this.R=R;this.p=p;this.good=good;
   if(good)this.pts=keep.filter(q=>{if(q.e<2){q.bad=0;q.w=Math.min(1,q.w+.03);if(this.k%2===0)this.learn(q,R,p);return true}
     q.bad++;q.w=Math.max(.05,q.w*.8);if(q.bad===5&&!q.re){q.re=1;{const X=this.hit(q.u,q.v,R,p);if(X)this.vote(X,1)}q.s0=q.r0*.8;q.s=q.s0;this.learn(q,R,p);q.w=.2}                 // not on the wall (bag, mirror): learn its own distance
     return q.bad<25&&q.e<40})}
  else{if(this.R)this.p=this.swing(Rp);this.R=Rp;this.good=0;this.lost++}
  this.prev=cur;this.Rg=Rg.slice();
  if(!this.mid){const X=this.hit(this.w/2,this.h/2,this.R,this.p);if(X)this.mid=this.where(X)}
  if(this.need2){this.need2=false;this.seed()}
  if(this.need){this.need=false;this.pts=[];this.seed();this.remember();this.lost=0}
  else{
   /* marks gone (quick turn, plain wall): stay where we were, let the gyro do the turning, and pick up new marks at once.
      'loose' = this place is not checked against a remembered view yet */
   if(this.lost>1){if(!this.loose)this.softFrom=this.k;this.loose=true;this.pts=[];this.seed();if(this.pts.length>4)this.lost=0}
   if(this.kf.length&&(this.tp?this.k%2===0:this.loose?this.k%5===0:this.k%8===0))this.recall(!!this.loose);
   if(!this.lost){if(this.pts.length<50&&this.k%3===0||this.k%15===0)this.seed();if(this.k%5===0)this.remember()}}
  return{R:this.R,p:this.p,n:this.pts.length,good:this.good||0}}
}
Follow.sa=.008;
/* ---------- the phone's lens ----------
   Upright and level lines in the room must agree with the gyro's tilt and turn at every view. Only the right lens angle makes them agree. */
class Lens{
 constructor(f){this.f0=f;this.k=Array.from({length:25},(_,i)=>.76+i*.02);this.th=90;this.c=this.k.map(()=>new Float64Array(this.th));this.v=new Float64Array(this.k.length);this.n=0;this.turned=0}
 /* how many pixels a line misses direction D by, at lens f */
 static off(l,R,D,w,h,f){const x=((l[0]+l[2])/2-w/2)/f,y=-((l[1]+l[3])/2-h/2)/f,a=R[0]*D[0]+R[3]*D[1]+R[6]*D[2],b=R[1]*D[0]+R[4]*D[1]+R[7]*D[2],c=R[2]*D[0]+R[5]*D[1]+R[8]*D[2],u=a+x*c,v=b+y*c,p=l[2]-l[0],q=-(l[3]-l[1]),L=Math.hypot(p,q),m=Math.hypot(u,v);if(m<.05)return 9;return Math.abs(p*v-q*u)/m/2}
 add(L,R,w,h){const S=1.1,rob=e=>e*e/(e*e+S*S);
  for(let i=0;i<this.k.length;i++){const f=this.f0*this.k[i],row=this.c[i];for(const l of L){const W=Math.min(200,Math.hypot(l[2]-l[0],l[3]-l[1]))/100,up=rob(Lens.off(l,R,[0,1,0],w,h,f));if(up<.75){this.v[i]+=W*up;continue}
    for(let t=0;t<this.th;t++){const a=t*Math.PI/180,s=Math.sin(a),c=Math.cos(a);row[t]+=W*Math.min(1,rob(Lens.off(l,R,[s,0,c],w,h,f)),rob(Lens.off(l,R,[c,0,-s],w,h,f)))}}}this.n+=L.length}
 cost(i){let b=1e9;for(const x of this.c[i])if(x<b)b=x;return b+this.v[i]}
 best(){const c=this.k.map((_,i)=>this.cost(i));let b=0;for(let i=1;i<c.length;i++)if(c[i]<c[b])b=i;if(b===0||b===c.length-1)return{k:this.k[b],sure:0,c};const d=c[b-1]-2*c[b]+c[b+1],o=d>0?(c[b-1]-c[b+1])/(2*d):0,far=Math.min(c[Math.max(0,b-4)],c[Math.min(c.length-1,b+4)]);return{k:this.k[b]+o*.02,sure:far-c[b],c}}
}
/* ---------- which way do the walls face? ----------
   Long level lines in a room (window, beam, skirting, headboard) run along the walls. With the phone's tilt known, each one tells the wall direction. */
class Room{
 constructor(){this.h=new Float32Array(90);this.n=0}
 static lines(a,w,h){                                                                             // straight pieces in a smoothed grey picture: [u1,v1,u2,v2]
  const N=w*h,ang=new Float32Array(N),mag=new Float32Array(N),used=new Uint8Array(N),seeds=[];
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const k=y*w+x,gx=a[k+1]-a[k-1],gy=a[k+w]-a[k-w],m=Math.hypot(gx,gy);if(m>5){mag[k]=m;ang[k]=Math.atan2(gy,gx);if(m>9)seeds.push(k)}}
  seeds.sort((p,q)=>mag[q]-mag[p]);const out=[],st=new Int32Array(N);
  for(const s of seeds){if(used[s])continue;let n=0,top=1,cx=Math.cos(ang[s]),cy=Math.sin(ang[s]),sw=0,sx=0,sy=0,xx=0,xy=0,yy=0;st[0]=s;used[s]=1;let i=0;
   while(i<top){const k=st[i++],m=mag[k],x=k%w,y=k/w|0;n++;sw+=m;sx+=m*x;sy+=m*y;xx+=m*x*x;xy+=m*x*y;yy+=m*y*y;const l=Math.hypot(cx,cy);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=k+dy*w+dx;if(used[j]||!mag[j])continue;const c=Math.cos(ang[j]),q=Math.sin(ang[j]);if((c*cx+q*cy)/l>.94){used[j]=1;st[top++]=j;cx+=c;cy+=q}}}
   if(n<40)continue;const mx=sx/sw,my=sy/sw,A=xx/sw-mx*mx,B=xy/sw-mx*my,C=yy/sw-my*my,t=Math.atan2(2*B,A-C)/2,c=Math.cos(t),q=Math.sin(t),thin=A*q*q-2*B*c*q+C*c*c;if(thin>1.7)continue;
   let lo=1e9,hi=-1e9;for(let j=0;j<top;j++){const e=(st[j]%w-mx)*c+((st[j]/w|0)-my)*q;if(e<lo)lo=e;if(e>hi)hi=e}if(hi-lo<32)continue;out.push([mx+lo*c,my+lo*q,mx+hi*c,my+hi*q])}
  return out}
 /* R: camera to world, y up */
 add(L,R,w,h,f){for(let i=0;i<90;i++)this.h[i]*=.97;const dir=(u,v)=>{const x=(u-w/2)/f,y=-(v-h/2)/f;return[R[0]*x+R[1]*y-R[2],R[3]*x+R[4]*y-R[5],R[6]*x+R[7]*y-R[8]]};this.dbg=[];
  for(const l of L){const a=dir(l[0],l[1]),b=dir(l[2],l[3]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],m=Math.hypot(...n),ny=Math.abs(n[1])/m,H=Math.hypot(n[0],n[2])/m;if(ny<.25||H<.1)continue;      // upright lines, and lines at eye height, say nothing
   const len=Math.hypot(l[2]-l[0],l[3]-l[1]),deg=((Math.atan2(n[2],-n[0])*180/Math.PI)%90+90)%90,sg=Math.max(1,(40/len)/H),W=Math.min(len,200)/200/sg;this.dbg.push([deg,W,l]);
   for(let i=-6;i<=6;i++){const b=Math.floor(deg)+i,e=(b+.5-deg)/sg;this.h[(b+180)%90]+=W*Math.exp(-e*e/2)}}this.n++}
 /* best direction in degrees (0-90, repeats every 90) and how clear it is (0-1) */
 best(){let b=0,bi=0,t=0;const s=i=>this.h[(i+90)%90];for(let i=0;i<90;i++){t+=s(i);const v=s(i-1)+s(i)+s(i+1);if(v>b){b=v;bi=i}}if(!b)return null;let w=0,x=0;for(let i=-3;i<=3;i++){w+=s(bi+i);x+=s(bi+i)*(bi+i+.5)}let near=0;for(let i=-4;i<=4;i++)near+=s(bi+i);return{deg:((x/w)%90+90)%90,sure:near/t,mass:near}}
}


