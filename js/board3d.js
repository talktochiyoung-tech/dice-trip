// 주사위 세계여행 — 3D 쿼터뷰 보드 (Three.js). 모양은 전부 코드로 만든 로우폴리라 외부 그림 파일이 없어요.
// 화면(ui.js)이 부르는 것: init, update, setTok, step, highlight, setPick, roll, setCurrent
import * as THREE from '../vendor/three.module.min.js';

const E = window.Engine;
const NT = 40;
let renderer, scene, camera, host, onTileCb, rayc, ptr;
let tiles = [], toks = [], dice = [], tweens = [], tileMeshes = [];
let pickSet = new Set(), hlSet = new Set(), curTok = -1, G = null, fontReady = false;
// 카메라: 'overview'(판 전체) / 'follow'(움직이는 말을 따라 가까이) / 'tile'(한 칸 가까이)
const CAM_DIR = [20, 36, 20];
const cam = { mode: 'overview', k: -1, tile: -1, zoom: 1, tz: 1, t: null, want: null, last: 0 };


function supported(){
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch(e){ return false; }
}
function rc(i){
  if (i <= 10) return [10, 10 - i];
  if (i < 20) return [10 - (i - 10), 0];
  if (i <= 30) return [0, i - 20];
  return [i - 30, 10];
}
const TOP = 0.08;
function tileXZ(i){ const [r, c] = rc(i); return [c - 5, r - 5]; }

/* ---------- 캔버스 그림 ---------- */
const FONT = "'Jua','Gowun Dodum',sans-serif";
function canvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
function tex(c){ const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1; return t; }
// 보드 윗면은 화면에서 45° 돌아가 보이므로, 그림을 반대로 돌리고 위아래로 조금 늘려서 똑바로 보이게 그려요
function upright(ctx, s, fn){ ctx.save(); ctx.translate(s / 2, s / 2); ctx.rotate(-Math.PI / 4); ctx.scale(1, 1.2); fn(); ctx.restore(); }
function fitText(ctx, text, maxW, size, weight){
  let sz = size; do { ctx.font = `${weight || ''} ${sz}px ${FONT}`; sz -= 2; } while (ctx.measureText(text).width > maxW && sz > 10);
}
const fmt = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('ko-KR');
const BLD = ['🚩','🏠','🏢','🏨'];

function tileBg(i){
  const t = E.TILES[i];
  if ([0,10,20,30].includes(i)) return '#fff3c4';
  if (t.type === E.T.KEY) return '#ecfccb';
  if (t.type === E.T.TOUR) return '#e0f2fe';
  if (t.type === E.T.FUNDPAY) return '#fef9c3';
  return '#fffdf7';
}
function tileSig(g, i){
  const o = g.owner[i];
  return [o, g.level[i], o >= 0 ? E.toll(g, i) : E.landCost(g, i), g.trap[i], g.cfg.festival && E.TG[i] === g.fest && E.TG[i] >= 0, i === 20 ? g.fund : 0, fontReady].join('|');
}
function drawTile(tl, g){
  const i = tl.i, t = E.TILES[i], c = tl.canvas, s = c.width, ctx = c.getContext('2d');
  const o = g.owner[i];
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = tileBg(i); ctx.fillRect(0, 0, s, s);
  if (o >= 0) { ctx.strokeStyle = g.p[o].color; ctx.lineWidth = 26; ctx.strokeRect(13, 13, s - 26, s - 26); ctx.globalAlpha = .13; ctx.fillStyle = g.p[o].color; ctx.fillRect(0, 0, s, s); ctx.globalAlpha = 1; }
  else { ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, s - 6, s - 6); }
  const corner = [0,10,20,30].includes(i);
  upright(ctx, s, () => {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1f2937';
    ctx.font = `${corner ? 100 : 92}px ${FONT}`; ctx.fillText(t.icon, 0, -40);
    fitText(ctx, t.name, 220, corner ? 40 : 38); ctx.fillText(t.name, 0, 32);
    let pr = '', col = '#64748b';
    if (t.type === E.T.CITY || t.type === E.T.TOUR) {
      if (o >= 0) { pr = BLD[g.level[i]] + ' ' + fmt(E.toll(g, i)); col = g.p[o].color; } else pr = fmt(E.landCost(g, i));
    } else if (i === 20) pr = '🐷 ' + fmt(g.fund);
    else if (i === 36) pr = '-' + g.cfg.fundPay;
    else if (i === 0) pr = '월급 ' + g.cfg.salary;
    if (pr) { ctx.fillStyle = col; fitText(ctx, pr, 170, 32, 'bold'); ctx.fillText(pr, 0, 68); }
    if (g.cfg.festival && t.type === E.T.CITY && t.group === g.fest) { ctx.font = `34px ${FONT}`; ctx.fillText('🎉', 78, -70); }
    if (g.trap[i]) { ctx.font = `34px ${FONT}`; ctx.fillText('🪤', -78, -70); }
  });
  tl.tex.needsUpdate = true;
}
function frameTex(){
  const c = canvas(128), ctx = c.getContext('2d');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; ctx.strokeRect(7, 7, 114, 114);
  return tex(c);
}
function emojiTex(e, bg){
  const c = canvas(128), ctx = c.getContext('2d');
  if (bg) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(64, 64, 58, 0, 7); ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = bg; ctx.stroke(); }
  ctx.font = `76px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, 64, 70);
  return tex(c);
}
function oceanTex(){
  const s = 1024, c = canvas(s), ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(s / 2, s / 2, 80, s / 2, s / 2, s * .7);
  gr.addColorStop(0, '#7dd3fc'); gr.addColorStop(1, '#0ea5e9');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, s, s);
  // 섬 몇 개 (고정 모양)
  const isl = [[.2,.25,70],[.75,.2,55],[.8,.7,80],[.25,.78,60],[.5,.12,40],[.12,.55,45],[.88,.45,38]];
  for (const [x, y, r] of isl) {
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.ellipse(x * s, y * s, r * 1.15, r * .95, x * 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.ellipse(x * s, y * s, r * .9, r * .7, x * 3, 0, 7); ctx.fill();
  }
  ctx.setLineDash([18, 16]); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.beginPath(); ctx.arc(s / 2, s / 2, s * .36, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  upright(ctx, s, () => {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `120px ${FONT}`; ctx.fillText('✈️', -250, -40);
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.font = `92px ${FONT}`;
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(14,116,144,.55)';
    ctx.strokeText('주사위 세계여행', 0, 150); ctx.fillText('주사위 세계여행', 0, 150);
  });
  return tex(c);
}
function dieFaceTex(v){
  const c = canvas(128), ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 120, 120);
  const P = { 1:[[64,64]], 2:[[34,34],[94,94]], 3:[[30,30],[64,64],[98,98]], 4:[[34,34],[94,34],[34,94],[94,94]], 5:[[30,30],[98,30],[64,64],[30,98],[98,98]], 6:[[34,28],[94,28],[34,64],[94,64],[34,100],[94,100]] }[v];
  ctx.fillStyle = v === 1 ? '#dc2626' : '#1f2937';
  for (const [x, y] of P) { ctx.beginPath(); ctx.arc(x, y, v === 1 ? 17 : 12, 0, 7); ctx.fill(); }
  return tex(c);
}

/* ---------- 모양 ---------- */
const mat = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .75, metalness: 0 }, o || {}));
function shadow(m){ m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; }
function building(level, color){
  const g = new THREE.Group(), wall = mat('#f8fafc'), own = mat(color), win = mat('#bae6fd', { emissive:'#0c4a6e', emissiveIntensity:.15 });
  if (level === 0) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .42, 6), mat('#475569')); pole.position.y = .21; g.add(pole);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(.18, .11, .01), own); fl.position.set(.09, .36, 0); g.add(fl);
  } else if (level === 1) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(.26, .2, .26), wall); b.position.y = .1; g.add(b);
    const r = new THREE.Mesh(new THREE.ConeGeometry(.23, .17, 4), own); r.position.y = .285; r.rotation.y = Math.PI / 4; g.add(r);
    const d = new THREE.Mesh(new THREE.BoxGeometry(.07, .1, .01), mat('#92400e')); d.position.set(0, .05, .131); g.add(d);
  } else if (level === 2) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(.28, .5, .28), own); b.position.y = .25; g.add(b);
    for (let y = 0; y < 3; y++) for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(.07, .08, .01), win); w.position.set(s * .07, .12 + y * .13, .141); g.add(w);
      const w2 = w.clone(); w2.rotation.y = Math.PI / 2; w2.position.set(.141, .12 + y * .13, s * .07); g.add(w2);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(.3, .04, .3), wall); top.position.y = .52; g.add(top);
  } else {
    const b = new THREE.Mesh(new THREE.BoxGeometry(.34, .72, .34), own); b.position.y = .36; g.add(b);
    for (let y = 0; y < 5; y++) for (const s of [-1, 0, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(.06, .07, .01), win); w.position.set(s * .1, .1 + y * .12, .171); g.add(w);
      const w2 = w.clone(); w2.rotation.y = Math.PI / 2; w2.position.set(.171, .1 + y * .12, s * .1); g.add(w2);
    }
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(.1, .19, .14, 4), mat('#facc15', { metalness:.4, roughness:.4 })); crown.position.y = .79; crown.rotation.y = Math.PI / 4; g.add(crown);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(.06), mat('#fde047', { emissive:'#facc15', emissiveIntensity:.6 })); star.position.y = .92; g.add(star);
    g.userData.star = star;
  }
  return shadow(g);
}
function prop(i){
  const g = new THREE.Group();
  if (i === 0) { // 출발: 체크무늬 깃발 문
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .6, 8), mat('#334155')); p.position.set(s * .3, .3, 0); g.add(p); }
    const c = canvas(64, 32), x = c.getContext('2d'); for (let a = 0; a < 8; a++) for (let b = 0; b < 4; b++) { x.fillStyle = (a + b) % 2 ? '#111' : '#fff'; x.fillRect(a * 8, b * 8, 8, 8); }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(.66, .16, .02), new THREE.MeshStandardMaterial({ map: tex(c) })); ban.position.y = .55; g.add(ban);
    g.rotation.y = Math.PI / 4; g.position.set(-.18, 0, -.18);
  } else if (i === 10) { // 모래섬: 야자수
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, .55, 6), mat('#a16207')); trunk.position.y = .27; trunk.rotation.z = .15; g.add(trunk);
    for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.07, .4, 4), mat('#16a34a')); l.position.set(.04, .55, 0); l.rotation.set(0, k * 1.26, 1.9); l.translateY(.16); g.add(l); }
    g.position.set(-.2, 0, -.2);
  } else if (i === 20) { // 저금통
    const body = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), mat('#f9a8d4')); body.scale.set(1.2, 1, 1); body.position.y = .2; g.add(body);
    const sn = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .05, 12), mat('#f472b6')); sn.rotation.z = Math.PI / 2; sn.position.set(.25, .2, 0); g.add(sn);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(.05, .09, 6), mat('#f472b6')); ear.position.set(.1, .38, s * .09); g.add(ear); }
    const slot = new THREE.Mesh(new THREE.BoxGeometry(.12, .01, .02), mat('#831843')); slot.position.set(0, .4, 0); g.add(slot);
    g.rotation.y = Math.PI / 4 * 3; g.position.set(-.15, 0, -.15);
  } else if (i === 30) { // 열기구
    const bal = new THREE.Mesh(new THREE.SphereGeometry(.24, 16, 12), mat('#f97316')); bal.scale.y = 1.15; bal.position.y = .85; g.add(bal);
    const band = new THREE.Mesh(new THREE.TorusGeometry(.235, .025, 6, 24), mat('#fde047')); band.rotation.x = Math.PI / 2; band.position.y = .85; g.add(band);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(.12, .09, .12), mat('#92400e')); bk.position.y = .47; g.add(bk);
    g.userData.bob = true; g.position.set(-.15, 0, -.15);
  } else if (i === 36) { // 저금하기: 동전 탑
    for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .035, 16), mat('#facc15', { metalness:.5, roughness:.35 })); c.position.set(k % 2 * .01, .02 + k * .037, 0); g.add(c); }
    g.position.set(-.2, 0, -.2);
  } else return null;
  return shadow(g);
}
function pawn(p){
  const g = new THREE.Group(), m = mat(p.color, { roughness:.45 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, .06, 20), m); base.position.y = .03; g.add(base);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.05, .11, .26, 16), m); body.position.y = .19; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), m); head.position.y = .37; g.add(head);
  shadow(g);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(p.emoji, p.color), depthTest: true }));
  sp.scale.set(.42, .42, 1); sp.position.y = .72; g.add(sp);
  return g;
}

/* ---------- 만들기 ---------- */
function init(container, g, onTile){
  G = g; onTileCb = onTile; host = container;
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 200);
    camera.position.set(...CAM_DIR); camera.lookAt(0, 0, 0); cam.t = new THREE.Vector3(); cam.want = new THREE.Vector3();
    scene.add(new THREE.HemisphereLight('#ffffff', '#94a3b8', 1.5));
    const sun = new THREE.DirectionalLight('#fff7e6', 1.9); sun.position.set(-4, 12, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left:-8, right:8, top:8, bottom:-8, near:1, far:40 }); sun.shadow.bias = -0.0005;
    scene.add(sun);
    // 판
    const base = new THREE.Mesh(new THREE.BoxGeometry(11.6, .4, 11.6), mat('#8b5a2b')); base.position.y = -.28; base.receiveShadow = true; scene.add(base);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(11.9, .14, 11.9), mat('#5b3a1a')); rim.position.y = -.5; scene.add(rim);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(8.92, 8.92), new THREE.MeshStandardMaterial({ map: oceanTex(), roughness: .9 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -.07; sea.receiveShadow = true; scene.add(sea); scene.userData.sea = sea;
    // 칸
    const ft = frameTex();
    for (let i = 0; i < NT; i++) {
      const [x, z] = tileXZ(i), t = E.TILES[i];
      const side = t.type === E.T.CITY ? E.GROUP_COLORS[t.group] : [0,10,20,30].includes(i) ? '#f59e0b' : t.type === E.T.KEY ? '#84cc16' : t.type === E.T.TOUR ? '#0ea5e9' : '#eab308';
      const cv = canvas(256), tx = tex(cv);
      const topM = new THREE.MeshStandardMaterial({ map: tx, roughness: .85 });
      const sideM = mat(side);
      const m = new THREE.Mesh(new THREE.BoxGeometry(.95, .16, .95), [sideM, sideM, topM, sideM, sideM, sideM]);
      m.position.set(x, 0, z); m.receiveShadow = true; m.userData.i = i; scene.add(m); tileMeshes.push(m);
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95), new THREE.MeshBasicMaterial({ map: ft, transparent: true, color: '#f59e0b', depthWrite: false }));
      fr.rotation.x = -Math.PI / 2; fr.position.set(x, TOP + .004, z); fr.visible = false; scene.add(fr);
      const pr = prop(i); if (pr) { pr.position.x += x; pr.position.z += z; pr.position.y += TOP; scene.add(pr); }
      tiles.push({ i, mesh: m, canvas: cv, tex: tx, topM, sideM, frame: fr, sig: '', bld: null, bldSig: '', prop: pr });
    }
    // 주사위
    const faces = [3, 4, 1, 6, 2, 5].map(v => new THREE.MeshStandardMaterial({ map: dieFaceTex(v), roughness: .4 }));
    for (let k = 0; k < 2; k++) { const d = new THREE.Mesh(new THREE.BoxGeometry(.72, .72, .72), faces); d.castShadow = true; d.visible = false; scene.add(d); dice.push(d); }
    rayc = new THREE.Raycaster(); ptr = new THREE.Vector2();
    renderer.domElement.addEventListener('pointerdown', onPointer);
    new ResizeObserver(resize).observe(container);
    // 한글 글꼴(Jua)은 글자 묶음별로 늦게 받아지므로, 받을 때마다 칸 그림을 다시 그려요
    const redraw = () => { fontReady = (fontReady | 0) + 1; if (G) update(G); const sm = scene.userData.sea.material; sm.map.dispose(); sm.map = oceanTex(); sm.needsUpdate = true; };
    let rt = 0; const later = () => { clearTimeout(rt); rt = setTimeout(redraw, 150); };
    if (document.fonts) { document.fonts.addEventListener('loadingdone', later); document.fonts.load('40px Jua', '주사위세계여행하노이서울 0123456789').then(later).catch(() => {}); }
    renderer.setAnimationLoop(loop);
  } else if (renderer.domElement.parentNode !== container) container.appendChild(renderer.domElement);
  // 말 다시 만들기
  toks.forEach(t => scene.remove(t)); toks = [];
  g.p.forEach((p, k) => { const t = pawn(p); t.userData.k = k; scene.add(t); toks.push(t); });
  tiles.forEach(t => { t.sig = ''; t.bldSig = ''; });
  dice.forEach(d => d.visible = false);
  pickSet = new Set(); hlSet = new Set(); curTok = -1;
  resize(); update(g);
  g.p.forEach((p, k) => setTok(k, p.pos));
}
function resize(){
  if (!renderer || !host) return;
  const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  // 판 모서리 4개 + 높이를 화면에 맞추기
  camera.updateMatrixWorld();
  const inv = camera.matrixWorldInverse; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) for (const y of [-.6, 1.2]) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  const bw = (x1 - x0) * 1.01, bh = (y1 - y0) * 1.01, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let vw = bw, vh = bw * h / w; if (vh < bh) { vh = bh; vw = bh * w / h; }
  camera.left = cx - vw / 2; camera.right = cx + vw / 2; camera.top = cy + vh / 2; camera.bottom = cy - vh / 2;
  camera.updateProjectionMatrix();
}

/* ---------- 상태 그리기 ---------- */
function update(g){
  G = g; if (!renderer) return;
  for (const tl of tiles) {
    const sig = tileSig(g, tl.i);
    if (sig !== tl.sig) { tl.sig = sig; drawTile(tl, g); }
    const o = g.owner[tl.i], bs = o >= 0 ? o + ':' + g.level[tl.i] : '';
    if (bs !== tl.bldSig) {
      tl.bldSig = bs;
      if (tl.bld) { scene.remove(tl.bld); tl.bld = null; }
      if (o >= 0) {
        const b = building(g.level[tl.i], g.p[o].color); const [x, z] = tileXZ(tl.i);
        b.position.set(x - .2, TOP, z - .2); b.scale.setScalar(.2); scene.add(b); tl.bld = b;
        tween(350, p => b.scale.setScalar(.2 + .8 * easeBack(p)));
      }
    }
    const fest = g.cfg.festival && E.TT[tl.i] === E.T.CITY && E.TG[tl.i] === g.fest;
    tl.fest = fest; if (!fest) tl.topM.emissive.set('#000000');
  }
  g.p.forEach((p, k) => { if (toks[k]) toks[k].visible = p.alive; });
}
function tokOffset(k){ const n = G ? G.n : 4, s = [-.27, -.09, .09, .27][k] * (n > 1 ? 1 : 0); return [.12 + s, .12 - s]; }
function tokXYZ(k, pos){ const [x, z] = tileXZ(pos), [ox, oz] = tokOffset(k); return new THREE.Vector3(x + ox, TOP, z + oz); }
function setTok(k, pos){ const t = toks[k]; if (!t) return; t.position.copy(tokXYZ(k, pos)); t.userData.pos = pos; }
function step(k, pos, ms){
  const t = toks[k]; if (!t) return Promise.resolve();
  const a = t.position.clone(), b = tokXYZ(k, pos); t.userData.pos = pos;
  return tween(ms, p => { t.position.lerpVectors(a, b, p); t.position.y = TOP + Math.sin(p * Math.PI) * .35; });
}
function setCurrent(k){ curTok = k; }
const ZOOM_NEAR = 1.75;
function view(mode, arg){ cam.mode = mode; if (mode === 'follow') cam.k = arg; if (mode === 'tile') cam.tile = arg; }
function camTarget(){
  if (cam.mode === 'follow' && toks[cam.k]) return [toks[cam.k].position, ZOOM_NEAR];
  if (cam.mode === 'tile') { const [x, z] = tileXZ(cam.tile); return [new THREE.Vector3(x, 0, z), ZOOM_NEAR]; }
  return [new THREE.Vector3(), 1];
}
function updateCam(now){
  const dt = Math.min(.1, (now - (cam.last || now)) / 1000); cam.last = now;
  const [want, z] = camTarget(); const a = 1 - Math.exp(-dt * 5);
  cam.t.lerp(want, a); cam.zoom += (z - cam.zoom) * a;
  // 가까이 볼 때는 보는 점이 화면 위쪽(28%)에 오게 해서 가운데 안내 카드에 가리지 않게
  const near = (cam.zoom - 1) / (ZOOM_NEAR - 1), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const shift = near * .22 * (camera.top - camera.bottom) / cam.zoom;
  camera.position.set(cam.t.x + CAM_DIR[0], cam.t.y + CAM_DIR[1], cam.t.z + CAM_DIR[2]).addScaledVector(up, -shift);
  if (Math.abs(camera.zoom - cam.zoom) > 1e-4) { camera.zoom = cam.zoom; camera.updateProjectionMatrix(); }
}
function highlight(list){ hlSet = new Set(list || []); refreshFrames(); }
function setPick(list){ pickSet = new Set(list || []); refreshFrames(); }
function refreshFrames(){
  for (const tl of tiles) {
    const p = pickSet.has(tl.i), h = hlSet.has(tl.i);
    tl.frame.visible = p || h; tl.frame.material.color.set(p ? '#2563eb' : '#f59e0b');
  }
}
function onPointer(e){
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayc.setFromCamera(ptr, camera);
  const hit = rayc.intersectObjects(tileMeshes, false)[0];
  if (hit && onTileCb) onTileCb(hit.object.userData.i);
}

/* ---------- 주사위 ---------- */
// 각 면: +x=3, -x=4, +y=1, -y=6, +z=2, -z=5 → v가 위로 오게 하는 회전
const FACE_UP = { 1:[0,0,0], 6:[Math.PI,0,0], 2:[-Math.PI/2,0,0], 5:[Math.PI/2,0,0], 3:[0,0,Math.PI/2], 4:[0,0,-Math.PI/2] };
function roll(vals, ms){
  const D = new THREE.Vector3(-2.2, TOP + .36, -2.2), side = new THREE.Vector3(.62, 0, -.62);
  const jobs = vals.map((v, k) => {
    const d = dice[k]; d.visible = true;
    const rest = D.clone().addScaledVector(side, k ? 1 : -1);
    const start = rest.clone().add(new THREE.Vector3(2.6 + k * .3, 3.2, 2.6 - k * .3));
    const qf = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - .5) * 1.2)
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE_UP[v])));
    const axis = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
    const turns = (3 + Math.random() * 2) * Math.PI;
    const spin = new THREE.Quaternion();
    return tween(ms, p => {
      const e = 1 - Math.pow(1 - p, 3);
      d.position.lerpVectors(start, rest, e);
      d.position.y = rest.y + Math.abs(Math.cos(p * Math.PI * 2.5)) * Math.pow(1 - p, 2) * 3.2;
      spin.setFromAxisAngle(axis, (1 - e) * turns);
      d.quaternion.copy(qf).multiply(spin);
    });
  });
  for (let k = vals.length; k < dice.length; k++) dice[k].visible = false;
  return Promise.all(jobs);
}
function hideDice(){ dice.forEach(d => d.visible = false); }

/* ---------- 움직임 ---------- */
const easeBack = p => { const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
function tween(ms, fn){
  return new Promise(res => {
    if (ms <= 0) { fn(1); return res(); }
    tweens.push({ t0: performance.now(), ms, fn, res });
  });
}
function loop(){
  const now = performance.now(), t = now / 1000;
  for (let k = tweens.length - 1; k >= 0; k--) {
    const w = tweens[k], p = Math.min(1, (now - w.t0) / w.ms); w.fn(p);
    if (p >= 1) { tweens.splice(k, 1); w.res(); }
  }
  toks.forEach((tk, k) => { const s = k === curTok ? 1.15 + Math.sin(t * 5) * .05 : 1; tk.scale.setScalar(s); });
  const pulse = .55 + Math.sin(t * 6) * .35;
  for (const tl of tiles) {
    if (tl.frame.visible) tl.frame.material.opacity = pickSet.has(tl.i) ? pulse : .95;
    if (tl.fest) tl.topM.emissive.setRGB(.25 * (pulse + .2), .12 * (pulse + .2), 0);
    if (tl.prop && tl.prop.userData.bob) tl.prop.position.y = TOP + Math.sin(t * 1.6) * .06;
    if (tl.bld && tl.bld.userData.star) tl.bld.userData.star.rotation.y = t * 2;
  }
  updateCam(now);
  renderer.render(scene, camera);
}

window.Board3D = { view, debug: () => ({ camera, scene, renderer }), supported, init, update, setTok, step, setCurrent, highlight, setPick, roll, hideDice, resize };
export default window.Board3D;
