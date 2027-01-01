/* LayoutKaro · 3D viewer
   Renderer, camera, lights, environment and look switching. Used by the house view and the item editor.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function makeView(el, bg){
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio||1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputEncoding = THREE.sRGBEncoding;
  el.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg||'#202024');
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 6000);
  const controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping = false; /* no inertia */ controls.maxPolarAngle = Math.PI*0.49;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8170, .62); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, .75); sun.position.set(320,420,340); sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-300,right:300,top:300,bottom:-300,near:10,far:1600}); sun.shadow.bias = -0.0006; sun.target.position.set(133,0,145); scene.add(sun, sun.target);
  const v = {el, renderer, scene, camera, controls, tick:null, hemi, sun};
  applyLook(v);
  v.size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w,h); camera.aspect = w/h; camera.updateProjectionMatrix(); };
  window.addEventListener('resize', v.size);
  const loop = (ts) => { requestAnimationFrame(loop); if (!el.offsetParent) return; if (v.tick) v.tick(ts); else controls.update(); renderer.render(scene, camera); };
  v.size(); requestAnimationFrame(loop); return v;
}
let R1 = null, R2 = null, wallsLow = false, wallsHide = false, doll = true, hl = null;
// soft studio environment for reflections and bounce light, built in code (no HDRI download)
function makeEnv(renderer){
  const es = new THREE.Scene(), room = new THREE.Mesh(new THREE.BoxGeometry(100,60,100), new THREE.MeshBasicMaterial({color:'#6E6A63', side:THREE.BackSide})); es.add(room);
  [[0,29,0,60,60,'#FFFFFF'],[-49,10,0,30,40,'#FFF4DE'],[49,14,10,24,30,'#DCE8FF']].forEach(([x,y,z,w,h,c],i) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({color:c, side:THREE.DoubleSide}));
    p.position.set(x,y,z); if (i===0) p.rotation.x = Math.PI/2; else p.rotation.y = Math.PI/2; es.add(p);
  });
  const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(es, 0.04).texture; pm.dispose(); return t;
}
function applyLook(v){
  if (!v) return;
  const R = v.renderer;
  if (real){
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .82;
    if (!v.env) v.env = makeEnv(R); v.scene.environment = v.env;
    v.hemi.intensity = .22; v.sun.intensity = 1.25; v.sun.color.set('#FFF1DC');
  } else {
    R.toneMapping = THREE.NoToneMapping; v.scene.environment = null; v.hemi.intensity = .62; v.sun.intensity = .75; v.sun.color.set('#FFFFFF');
  }
}

// a hidden view for pictures and exports (PDF shots, SketchUp export); never shown, renders only when asked
function offscreenView(w, h, bg){
  const el = document.createElement('div'); el.style.cssText = `position:absolute;left:-10000px;top:0;width:${w}px;height:${h}px`;
  document.body.appendChild(el); const v = makeView(el, bg); v.size(); el.style.display = 'none'; return v;
}
