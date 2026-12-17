// 주사위 세계여행 — 3D 쿼터뷰 보드 (Three.js). 바다·섬·칸·건물·말·주사위를 전부 코드로 만들어요 (외부 그림 파일 없음).
// 화면(ui.js)이 부르는 것: init, update, setTok, step, highlight, setPick, roll, setCurrent, view, coins, screenPos, thumb
import * as THREE from '../vendor/three.module.min.js';
import { makeLandmark, landmarkName as lmCodeName } from './landmarks3d.js';
import { CHAR, LMF, load, ready, fit } from './models3d.js';
const landmarkName = pos => LMF[pos] ? LMF[pos][1] : lmCodeName(pos);

const E = window.Engine;
const NT = 40;
let renderer, scene, camera, host, onTileCb, rayc, ptr;
let tiles = [], toks = [], dice = [], tweens = [], tileMeshes = [], waters = [], bobbers = [];
let pickSet = new Set(), hlSet = new Set(), curTok = -1, G = null, fontReady = 0;
const CAM_DIR = [20, 23, 20];
const SIN_E = CAM_DIR[1] / Math.hypot(...CAM_DIR);
const cam = { mode: 'overview', k: -1, tile: -1, zoom: 1, t: null, last: 0 };

function supported(){
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch(e){ return false; }
}

/* ---------- 판 모양: 모서리 1.5칸, 옆 칸은 폭 1 × 깊이 1.5 ---------- */
const HB = 6, CORNER = 1.5, PX = 200, BEV = .035, TH = .15;
const TOP = TH + BEV * 2; // 칸 윗면 높이
function tileRect(i){
  const C = HB - CORNER / 2;
  if (i % 10 === 0) { const s = { 0:[C, C], 10:[-C, C], 20:[-C, -C], 30:[C, -C] }[i]; return { x:s[0], z:s[1], w:CORNER, d:CORNER, row:'x', corner:true }; }
  const j = i % 10, side = Math.floor(i / 10), off = 5 - j;
  if (side === 0) return { x:off, z:C, w:1, d:CORNER, row:'x' };
  if (side === 1) return { x:-C, z:off, w:CORNER, d:1, row:'z' };
  if (side === 2) return { x:-off, z:-C, w:1, d:CORNER, row:'x' };
  return { x:C, z:-off, w:CORNER, d:1, row:'z' };
}
function tileXZ(i){ const r = tileRect(i); return [r.x, r.z]; }
// 칸 안의 한 점: along = 줄 방향(읽는 방향), near = 화면 아래쪽(카메라 쪽) 깊이 방향
function tilePoint(i, along, near){
  const r = tileRect(i);
  if (r.row === 'x') return [r.x + along, r.z + near];
  return [r.x + near, r.z - along];
}

/* ---------- 캔버스 그림 ---------- */
const FONT = "'Jua','Gowun Dodum',sans-serif";
const SHORT = { '부에노스아이레스':'부에노스', '로스앤젤레스':'LA', '저금통 깨기':'저금통', '열기구 여행':'열기구' };
function canvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
function tex(c){ const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1; return t; }
function fitText(ctx, text, maxW, size, weight){
  let sz = size; do { ctx.font = `${weight || ''} ${sz}px ${FONT}`; sz -= 2; } while (ctx.measureText(text).width > maxW && sz > 10);
}
function outlined(ctx, text, x, y, fill, stroke, lw){
  ctx.lineJoin = 'round'; ctx.lineWidth = lw || 8; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
function rrect(ctx, x, y, w, h, r){ ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const fmt = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('ko-KR');
function shade(hex, f){ const c = new THREE.Color(hex); if (f < 0) c.lerp(new THREE.Color('#000'), -f); else c.lerp(new THREE.Color('#fff'), f); return '#' + c.getHexString(); }
// 화면에서 똑바로 보이게: 45° 돌리고 위아래로 늘리기
function upright(ctx, cx, cy, fn){ ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 4); ctx.scale(1, 1 / SIN_E); fn(); ctx.restore(); }
// 칸 안에서 줄 방향 = 가로, 카메라 쪽 = 아래가 되게
function local(ctx, rect, cw, ch, fn){ ctx.save(); if (rect.row === 'z') { ctx.translate(0, ch); ctx.rotate(-Math.PI / 2); fn(ch, cw); } else fn(cw, ch); ctx.restore(); }

function tileSig(g, i){
  const o = g.owner[i];
  return [o, g.level[i], o >= 0 ? E.toll(g, i) : E.landCost(g, i), g.trap[i], g.cfg.festival && E.TG[i] === g.fest && E.TG[i] >= 0, i === 20 ? g.fund : 0, fontReady].join('|');
}
const CORNER_STYLE = {
  0:  { bg:['#fff7d6', '#ffd97a'], label:'출발', icon:'🏁' },
  10: { bg:['#fff4dc', '#f8d9a0'], label:'모래섬', icon:'🏝️' },
  20: { bg:['#ffe4f1', '#f9a8d4'], label:'저금통 깨기', icon:'🐷' },
  30: { bg:['#e0f6ff', '#93d8fb'], label:'열기구 여행', icon:'🎈' }
};
function drawTile(tl, g){
  const i = tl.i, t = E.TILES[i], rect = tl.rect, c = tl.canvas, cw = c.width, ch = c.height, ctx = c.getContext('2d');
  const o = g.owner[i];
  ctx.clearRect(0, 0, cw, ch);
  if (rect.corner) {
    const st = CORNER_STYLE[i], gr = ctx.createLinearGradient(0, 0, cw, ch);
    gr.addColorStop(0, st.bg[0]); gr.addColorStop(1, st.bg[1]); ctx.fillStyle = gr; ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 10; rrect(ctx, 12, 12, cw - 24, ch - 24, 26); ctx.stroke();
    upright(ctx, cw / 2, ch / 2, () => {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      fitText(ctx, st.label, 250, 58); outlined(ctx, st.label, 0, 34, '#1e3a5f', '#fff', 12);
      let sub = '';
      if (i === 0) sub = '월급 +' + g.cfg.salary; else if (i === 20) sub = '🪙 ' + fmt(g.fund); else if (i === 10) sub = g.cfg.islandTurns + '번 쉬기'; else sub = '가고 싶은 곳으로';
      fitText(ctx, sub, 240, 34); outlined(ctx, sub, 0, 82, '#7c2d12', '#fff', 8);
    });
    if (i === 0) { // 출발 화살표
      ctx.save(); ctx.translate(cw * .3, ch * .78); ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(120, 0); ctx.lineTo(-30, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5, -24); ctx.lineTo(-40, 0); ctx.lineTo(-5, 24); ctx.stroke(); ctx.restore();
    }
    tl.tex.needsUpdate = true; return;
  }
  local(ctx, rect, cw, ch, (L, D) => {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ty = t.type;
    let bg = ['#ffffff', '#eef3f8'];
    if (ty === E.T.KEY) bg = ['#c4f5d8', '#4fd18b'];
    else if (ty === E.T.FUNDPAY) bg = ['#fff1b8', '#f5c542'];
    else if (ty === E.T.TOUR) bg = ['#f2fbff', '#d6f0fb'];
    const gr = ctx.createLinearGradient(0, 0, 0, D); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, L, D);
    if (ty === E.T.CITY || ty === E.T.TOUR) {
      const band = D * .25, col = ty === E.T.CITY ? E.GROUP_COLORS[t.group] : '#0ea5e9';
      if (o >= 0) { ctx.fillStyle = g.p[o].color; ctx.globalAlpha = .2; ctx.fillRect(0, 0, L, D - band); ctx.globalAlpha = 1; }
      const bgr = ctx.createLinearGradient(0, D - band, 0, D); bgr.addColorStop(0, shade(col, .1)); bgr.addColorStop(1, shade(col, -.25));
      ctx.fillStyle = bgr; ctx.fillRect(0, D - band, L, band);
      const pr = o >= 0 ? fmt(E.toll(g, i)) : fmt(E.landCost(g, i));
      fitText(ctx, pr, L - 24, 50); outlined(ctx, pr, L / 2, D - band / 2 + 2, '#fff', 'rgba(0,0,0,.45)', 8);
      const nm = SHORT[t.name] || t.name;
      fitText(ctx, nm, L - 18, 54); outlined(ctx, nm, L / 2, D - band - 44, '#1e293b', '#fff', 10);
      if (o < 0) { const cd = window.Flags && Flags.code(t.icon); if (!(cd && Flags.draw(ctx, cd, L / 2 - 60, D * .3 - 40, 120))) { ctx.font = `80px ${FONT}`; ctx.fillText(t.icon, L / 2, D * .3); } }
      if (o >= 0) { ctx.strokeStyle = g.p[o].color; ctx.lineWidth = 14; ctx.strokeRect(7, 7, L - 14, D - band - 7); }
    } else if (ty === E.T.KEY) {
      ctx.font = `110px ${FONT}`; ctx.fillText('🍀', L / 2, D * .38);
      fitText(ctx, '행운 카드', L - 20, 44); outlined(ctx, '행운 카드', L / 2, D * .8, '#fff', '#15803d', 10);
    } else if (ty === E.T.FUNDPAY) {
      ctx.font = `96px ${FONT}`; ctx.fillText('🪙', L / 2, D * .34);
      fitText(ctx, '저금하기', L - 20, 44); outlined(ctx, '저금하기', L / 2, D * .68, '#7c2d12', '#fff', 10);
      fitText(ctx, '-' + g.cfg.fundPay, L - 20, 40); outlined(ctx, '-' + g.cfg.fundPay, L / 2, D * .86, '#b91c1c', '#fff', 8);
    }
    if (g.cfg.festival && ty === E.T.CITY && t.group === g.fest) { ctx.font = `52px ${FONT}`; ctx.fillText('🎉', L - 34, 36); }
    if (g.trap[i]) { ctx.font = `52px ${FONT}`; ctx.fillText('🪤', 34, 36); }
  });
  tl.tex.needsUpdate = true;
}
function frameTex(){
  const c = canvas(256), ctx = c.getContext('2d');
  ctx.shadowColor = '#fff'; ctx.shadowBlur = 18; ctx.strokeStyle = '#fff'; ctx.lineWidth = 20; rrect(ctx, 14, 14, 228, 228, 30); ctx.stroke();
  return tex(c);
}
function waterTex(){
  const s = 512, c = canvas(s), ctx = c.getContext('2d');
  const gr = ctx.createLinearGradient(0, 0, s, s); gr.addColorStop(0, '#22c3d6'); gr.addColorStop(.5, '#2fd0d8'); gr.addColorStop(1, '#1fb6cf');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, s, s);
  // 물결 무늬 (가장자리가 이어지게 9번 그려요)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lines = [];
  for (let k = 0; k < 70; k++) { const x = rnd() * s, y = rnd() * s, a = rnd() * 6.28, l = 30 + rnd() * 60; lines.push([x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + .8) * l * 1.6, y + Math.sin(a + .8) * l * 1.6, 2 + rnd() * 4]); }
  ctx.filter = 'blur(1.5px)'; ctx.lineCap = 'round';
  for (const [x, y, cx, cy, ex, ey, w] of lines) for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
    ctx.strokeStyle = 'rgba(220,255,255,.32)'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(cx + ox, cy + oy, ex + ox, ey + oy); ctx.stroke();
  }
  ctx.filter = 'none';
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function centerTex(){
  const s = 1024, c = canvas(s), ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s * .5);
  gr.addColorStop(0, 'rgba(10,90,160,.55)'); gr.addColorStop(.75, 'rgba(10,110,170,.25)'); gr.addColorStop(1, 'rgba(10,110,170,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, s, s);
  // 산호와 물풀
  const cor = [[.22, .3, '#ff8fab'], [.78, .26, '#ffb347'], [.3, .8, '#c084fc'], [.82, .72, '#ff8fab'], [.5, .14, '#7ee8c6']];
  for (const [x, y, col] of cor) { ctx.strokeStyle = col; ctx.globalAlpha = .55; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (let b = 0; b < 5; b++) { ctx.beginPath(); ctx.moveTo(x * s, y * s); ctx.quadraticCurveTo(x * s + (b - 2) * 18, y * s - 40, x * s + (b - 2) * 30, y * s - 70 - b % 2 * 20); ctx.stroke(); } }
  ctx.globalAlpha = 1;
  upright(ctx, s / 2, s / 2, () => {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `128px ${FONT}`; ctx.shadowColor = 'rgba(0,40,80,.5)'; ctx.shadowBlur = 24;
    outlined(ctx, '주사위', 0, -60, '#ffffff', '#0e7490', 22);
    outlined(ctx, '세계여행', 0, 85, '#fff59d', '#0e7490', 22);
  });
  return tex(c);
}
function dieFaceTex(v){
  const s = 256, c = canvas(s), ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(s * .4, s * .35, 20, s / 2, s / 2, s * .75); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e7ebf2');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, s, s);
  const P = { 1:[[.5,.5]], 2:[[.27,.27],[.73,.73]], 3:[[.25,.25],[.5,.5],[.75,.75]], 4:[[.27,.27],[.73,.27],[.27,.73],[.73,.73]], 5:[[.25,.25],[.75,.25],[.5,.5],[.25,.75],[.75,.75]], 6:[[.28,.23],[.72,.23],[.28,.5],[.72,.5],[.28,.77],[.72,.77]] }[v];
  const r = v === 1 ? 36 : 24, col = v === 1 ? ['#ff5a5a', '#b91c1c'] : ['#4b5563', '#0f172a'];
  for (const [x, y] of P) { const pg = ctx.createRadialGradient(x * s - r * .3, y * s - r * .3, 2, x * s, y * s, r); pg.addColorStop(0, col[0]); pg.addColorStop(1, col[1]); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x * s, y * s, r, 0, 7); ctx.fill(); }
  return tex(c);
}
function windowTex(cols, rows, wall, glass){
  const w = 64 * cols, h = 64 * rows, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const gx = x * 64 + 12, gy = y * 64 + 12; const gr = ctx.createLinearGradient(gx, gy, gx + 40, gy + 40);
    gr.addColorStop(0, glass || '#9be7ff'); gr.addColorStop(1, '#3aa0d8'); ctx.fillStyle = gr; rrect(ctx, gx, gy, 40, 40, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(gx + 5, gy + 5, 10, 18);
  }
  return tex(c);
}

/* ---------- 모양 ---------- */
const mat = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .7, metalness: 0 }, o || {}));
const flat = (color, o) => mat(color, Object.assign({ flatShading: true }, o || {}));
function shadow(m){ m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; }
function rrShape(w, d, r, hw, hd, hr){
  const s = new THREE.Shape(); rrPath(s, -w / 2, -d / 2, w, d, r);
  if (hw) { const h = new THREE.Path(); rrPath(h, -hw / 2, -hd / 2, hw, hd, hr); s.holes.push(h); }
  return s;
}
function rrPath(p, x, y, w, h, r){ p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); }
// 둥근 판: 위 면 UV를 0~1로 다시 맞춰서 캔버스 그림이 칸에 꼭 맞게
function slab(w, d, h, r, bev, hole){
  const sw = w - bev * 2, sd = d - bev * 2;
  const g = new THREE.ExtrudeGeometry(hole ? rrShape(sw, sd, r, hole[0], hole[1], hole[2]) : rrShape(sw, sd, r), { depth: h, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 6 });
  const uv = g.attributes.uv, pos = g.attributes.position;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (pos.getX(k) + sw / 2) / sw, (pos.getY(k) + sd / 2) / sd);
  g.rotateX(-Math.PI / 2); g.translate(0, bev, 0);
  return g;
}
function roundedBox(s, r, seg){
  const g = new THREE.BoxGeometry(s, s, s, seg, seg, seg), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), h = s / 2 - r;
  const cl = x => Math.max(-h, Math.min(h, x));
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); c.set(cl(v.x), cl(v.y), cl(v.z)); v.sub(c).normalize().multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
function prism(w, h, d, m){ // 박공지붕
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  return new THREE.Mesh(g, m);
}
function box(w, h, d, m, x, y, z){ const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x || 0, (y || 0) + h / 2, z || 0); return b; }
const WIN = {};
function wallMat(cols, rows, wall){ const k = cols + ':' + rows + wall; if (!WIN[k]) WIN[k] = mat('#fff', { map: windowTex(cols, rows, wall), roughness: .5 }); return WIN[k]; }
function walls(w, h, d, cols, rows, wall, roof){ const sm = wallMat(cols, rows, wall), tm = mat(roof || wall); return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sm, sm, tm, tm, sm, sm]); }
// 건물: 0 땅(깃발) · 1 집 · 2 빌딩 · 3 호텔. 주인 색으로 칠해요
function building(level, color, pos){
  if (level === 4 && pos != null) { // 도시마다 진짜 랜드마크 + 빛 고리 (받아 둔 3D 모델이 있으면 그걸로)
    const f = window.DT_LITE ? null : LMF[pos], model = f && ready(f[0]) ? fit(f[0], .95, .72, 1.75) : null;
    const g = makeLandmark(pos, color, model);
    if (f && !model) { g.userData.pending = true; load(f[0]).then(o => { if (!o) return; for (const tl of tiles) if (tl.bld === g) {
      const nb = building(4, color, pos); nb.position.copy(g.position); nb.rotation.copy(g.rotation); scene.remove(g); scene.add(nb); tl.bld = nb; } }); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .018, 8, 40), mat('#fde047', { emissive: '#facc15', emissiveIntensity: .9, transparent: true, opacity: .8 })); ring.rotation.x = Math.PI / 2; g.add(ring); g.userData.halo = ring;
    return g;
  }
  const g = new THREE.Group(), own = mat(color, { roughness: .5 }), dark = mat(shade(color, -.3)), white = mat('#f8fafc'), gold = mat('#fcd34d', { metalness: .5, roughness: .3, emissive: '#b45309', emissiveIntensity: .15 });
  const plot = new THREE.Mesh(slab(.86, .62, .03, .08, .015), mat(shade(color, .55))); g.add(plot);
  const Y = .06;
  if (level === 0) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .62, 8), mat('#64748b', { metalness: .4 })); pole.position.set(-.1, Y + .31, 0); g.add(pole);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), gold); ball.position.set(-.1, Y + .63, 0); g.add(ball);
    const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.bezierCurveTo(.1, .04, .16, -.04, .28, 0); fs.lineTo(.28, -.17); fs.bezierCurveTo(.16, -.21, .1, -.13, 0, -.17); fs.closePath();
    const fl = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: .012, bevelEnabled: false }), own); fl.position.set(-.09, Y + .6, 0); g.add(fl); g.userData.flag = fl;
    for (let k = 0; k < 6; k++) { const p = box(.03, .09, .03, white, -.36 + k * .144, Y, .24); g.add(p); }
  } else if (level === 1) {
    const b = walls(.46, .3, .36, 2, 1, '#fff8ec'); b.position.y = Y + .15; g.add(b);
    const r = prism(.56, .24, .44, own); r.position.y = Y + .3; g.add(r);
    g.add(box(.07, .14, .07, dark, .12, Y + .38, -.05));
    g.add(box(.1, .16, .01, mat('#92400e'), 0, Y, .185));
    const tree = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), flat('#22c55e')); tree.position.set(.32, Y + .2, .12); g.add(tree);
    g.add(box(.025, .12, .025, mat('#92400e'), .32, Y, .12));
  } else if (level === 2) {
    const a = walls(.36, .78, .34, 3, 6, '#f1f5f9', color); a.position.set(-.12, Y + .39, 0); g.add(a);
    const b = walls(.3, .48, .3, 2, 4, shade(color, .75), color); b.position.set(.2, Y + .24, .03); g.add(b);
    g.add(box(.4, .05, .38, own, -.12, Y + .78));
    g.add(box(.34, .04, .34, own, .2, Y + .48, .03));
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .22, 6), mat('#94a3b8')); ant.position.set(-.12, Y + .94, 0); g.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.025, 8, 6), mat('#ef4444', { emissive: '#ef4444', emissiveIntensity: .6 })); tip.position.set(-.12, Y + 1.05, 0); g.add(tip);
    g.add(box(.12, .14, .01, mat('#334155'), -.12, Y, .171));
  } else if (level === 4) { // 랜드마크: 계단 받침 위 큰 탑과 금빛 돔
    const marble = mat('#fbf7ef', { roughness: .35 });
    for (let k = 0; k < 3; k++) g.add(box(.8 - k * .12, .06, .56 - k * .08, k === 1 ? own : marble, 0, Y + k * .06));
    const body = walls(.36, .9, .3, 2, 6, '#fff7e6', color); body.position.y = Y + .18 + .45; g.add(body);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .9, 10), marble); col.position.set(sx * .2, Y + .63, sz * .17); g.add(col); }
    g.add(box(.48, .06, .42, own, 0, Y + 1.08));
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .18, 16), marble); drum.position.y = Y + 1.23; g.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold); dome.position.y = Y + 1.32; g.add(dome);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(.035, .32, 10), gold); sp.position.y = Y + 1.62; g.add(sp);
    for (const sx of [-1, 1]) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, .5, 10), marble); tw.position.set(sx * .33, Y + .43, .12); g.add(tw);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(.08, .16, 10), own); cap.position.set(sx * .33, Y + .76, .12); g.add(cap); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(.09), mat('#fde047', { emissive: '#facc15', emissiveIntensity: 1 })); star.position.y = Y + 1.86; g.add(star); g.userData.star = star;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .018, 8, 40), mat('#fde047', { emissive: '#facc15', emissiveIntensity: .9, transparent: true, opacity: .8 })); ring.rotation.x = Math.PI / 2; ring.position.y = Y + .3; g.add(ring); g.userData.halo = ring;
  } else {
    const t = walls(.4, 1.1, .4, 3, 9, '#fffaf0', color); t.position.y = Y + .55; g.add(t);
    for (const s of [-1, 1]) { const w = walls(.26, .5, .32, 2, 4, '#fffaf0', color); w.position.set(s * .32, Y + .25, .02); g.add(w); g.add(box(.3, .04, .36, own, s * .32, Y + .5, .02)); }
    for (const s of [-1, 1]) g.add(box(.035, 1.1, .41, own, s * .2, Y));
    g.add(box(.46, .06, .46, own, 0, Y + 1.1));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), own); dome.position.y = Y + 1.16; g.add(dome);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(.04, .2, 10), gold); sp.position.y = Y + 1.45; g.add(sp);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(.07), mat('#fde047', { emissive: '#facc15', emissiveIntensity: .8 })); star.position.y = Y + 1.62; g.add(star); g.userData.star = star;
    g.add(box(.22, .16, .02, gold, 0, Y, .205));
  }
  return shadow(g);
}
function palm(h, lean){
  const g = new THREE.Group(), tm = flat('#b7793f'), lm = flat('#2fbf4a'), lm2 = flat('#1f9e3a');
  let x = 0, y = 0; const n = 6;
  for (let k = 0; k < n; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(.05 - k * .004, .06 - k * .004, h / n + .02, 7), tm); x += lean * k * .012; seg.position.set(x, y + h / n / 2, 0); seg.rotation.z = -lean * .12; g.add(seg); y += h / n; }
  for (let k = 0; k < 7; k++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(.11, .75, 4, 1), k % 2 ? lm : lm2); leaf.scale.set(1, 1, .25);
    const piv = new THREE.Group(); piv.position.set(x, y, 0); piv.rotation.y = k / 7 * Math.PI * 2; leaf.position.set(.3, -.06, 0); leaf.rotation.z = -Math.PI / 2 - .5; piv.add(leaf); g.add(piv);
  }
  for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), flat('#7c4a1e')); c.position.set(x + Math.cos(k * 2.1) * .06, y - .05, Math.sin(k * 2.1) * .06); g.add(c); }
  return shadow(g);
}
function rock(s, col){ const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), flat(col || '#9aa7b8')); m.scale.y = .75; m.rotation.set(Math.random(), Math.random() * 6, 0); return shadow(m); }
function island(x, z, r, palms){
  const g = new THREE.Group();
  const sg = new THREE.CylinderGeometry(r * .92, r * 1.08, .5, 18, 1); const p = sg.attributes.position;
  for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), f = 1 + Math.sin(a * 3 + r) * .08 + Math.cos(a * 5) * .05; p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); }
  sg.computeVertexNormals();
  const sand = new THREE.Mesh(sg, flat('#f6d38f')); sand.position.y = -.33; g.add(sand);
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .7, .14, 14), flat('#7fd858')); grass.position.y = -.03; grass.scale.z = .85; g.add(grass);
  const foam = new THREE.Mesh(new THREE.RingGeometry(r * 1.05, r * 1.3, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = -.33; g.add(foam);
  for (let k = 0; k < palms; k++) { const pm = palm(1.1 + k * .25, k % 2 ? -1 : 1); const a = k * 2.3 + r; pm.position.set(Math.cos(a) * r * .3, .02, Math.sin(a) * r * .3); g.add(pm); }
  for (let k = 0; k < 3; k++) { const rk = rock(.12 + k * .06); const a = k * 1.9 + 1; rk.position.set(Math.cos(a) * r * .85, -.05, Math.sin(a) * r * .85); g.add(rk); }
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), flat(['#f472b6', '#fbbf24', '#f87171', '#fff'][k])); const a = k * 1.4; b.position.set(Math.cos(a) * r * .5, .07, Math.sin(a) * r * .55); g.add(b); }
  g.position.set(x, 0, z); shadow(g); sand.castShadow = false;
  return g;
}
function boat(){
  const g = new THREE.Group();
  const hs = new THREE.Shape(); hs.moveTo(-.4, 0); hs.lineTo(.4, 0); hs.lineTo(.55, .18); hs.lineTo(-.5, .18); hs.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: .3, bevelEnabled: false }), flat('#ef4444')); hull.position.z = -.15; g.add(hull);
  g.add(box(.9, .04, .3, flat('#fff7ed'), .02, .18));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .8, 6), mat('#78350f')); mast.position.y = .58; g.add(mast);
  const ss = new THREE.Shape(); ss.moveTo(0, 0); ss.lineTo(.42, 0); ss.lineTo(0, .65); ss.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(ss), new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide })); sail.position.set(.02, .26, 0); g.add(sail);
  return shadow(g);
}
function prop(i){
  const g = new THREE.Group();
  if (i === 0) { // 출발 문
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, .9, 10), mat('#1d4ed8')); p.position.set(s * .5, .45, 0); g.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), mat('#fcd34d', { metalness: .4 })); b.position.set(s * .5, .92, 0); g.add(b); }
    const c = canvas(256, 64), x = c.getContext('2d'); for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) { x.fillStyle = (a + b) % 2 ? '#111' : '#fff'; x.fillRect(a * 16, b * 16, 16, 16); }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(1.06, .2, .03), new THREE.MeshStandardMaterial({ map: tex(c) })); ban.position.y = .8; g.add(ban);
    g.rotation.y = Math.PI / 4; g.position.set(-.25, 0, -.25);
  } else if (i === 10) {
    const pm = palm(1.2, 1); pm.position.set(-.35, 0, -.3); g.add(pm);
    const pm2 = palm(.9, -1); pm2.position.set(-.05, 0, -.45); g.add(pm2);
    const r = rock(.12); r.position.set(.25, .05, -.35); g.add(r);
  } else if (i === 20) {
    const pink = mat('#f9a8d4', { roughness: .35 }), dk = mat('#ec4899');
    const body = new THREE.Mesh(new THREE.SphereGeometry(.34, 24, 18), pink); body.scale.set(1.25, 1, 1); body.position.y = .38; g.add(body);
    const sn = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .08, 16), dk); sn.rotation.z = Math.PI / 2; sn.position.set(.43, .38, 0); g.add(sn);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(.08, .14, 8), dk); ear.position.set(.2, .7, s * .14); g.add(ear); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .14, 8), dk); leg.position.set(s * .2, .07, .15); g.add(leg); const leg2 = leg.clone(); leg2.position.z = -.15; g.add(leg2);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), mat('#111')); eye.position.set(.36, .5, s * .1); g.add(eye); }
    g.add(box(.18, .015, .04, mat('#831843'), 0, .71));
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .025, 18), mat('#fcd34d', { metalness: .6, roughness: .3 })); coin.rotation.x = Math.PI / 2; coin.position.y = .86; g.add(coin); g.userData.spin = coin;
    g.rotation.y = Math.PI * .75; g.position.set(-.2, 0, -.2);
  } else if (i === 30) {
    const bal = new THREE.Mesh(new THREE.SphereGeometry(.38, 20, 16), mat('#f97316', { roughness: .45 })); bal.scale.y = 1.15; bal.position.y = 1.25; g.add(bal);
    for (let k = 0; k < 3; k++) { const band = new THREE.Mesh(new THREE.TorusGeometry(.38, .025, 6, 28), mat(['#fde047', '#ef4444', '#fde047'][k])); band.rotation.x = Math.PI / 2; band.position.y = 1.1 + k * .15; band.scale.setScalar(1 - Math.abs(k - 1) * .08); g.add(band); }
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .45, 4), mat('#78350f')); r.position.set(a * .1, .78, b * .1); g.add(r); }
    g.add(box(.22, .16, .22, flat('#a16207'), 0, .45));
    g.userData.bob = true; g.position.set(-.2, 0, -.2);
  } else if (i === 36) {
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .045, 20), mat('#fcd34d', { metalness: .55, roughness: .3 })); c.position.set((k % 2) * .015, .03 + k * .047, 0); g.add(c); }
    g.position.set(-.3, 0, -.05);
  } else return null;
  return shadow(g);
}
function standeeTex(e, color){
  const s = 256, c = canvas(s), ctx = c.getContext('2d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `176px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(s / 2, s / 2 + 6, 112, 0, 7); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s / 2, s / 2 + 6, 100, 0, 7); ctx.fill();
  ctx.fillText(e, s / 2, s / 2 + 14);
  return tex(c);
}
function pawn(p){
  const g = new THREE.Group(), m = mat(p.color, { roughness: .35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .08, 24), m); base.position.y = .04; g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.2, .025, 8, 24), mat('#ffffff')); rim.rotation.x = Math.PI / 2; rim.position.y = .085; g.add(rim);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, .35, 10), m); post.position.y = .25; g.add(post);
  shadow(g);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: standeeTex(p.emoji, p.color) }));
  sp.center.set(.5, 0); sp.scale.set(.78, .78, 1); sp.position.y = .3; g.add(sp); g.userData.sprite = sp; g.userData.bs = .78; g.userData.by = .3;
  // 동물 3D 모델이 있으면 받아서 종이 인형 대신 세워요
  const cf = window.DT_LITE ? null : CHAR[p.emoji];
  if (cf) load(cf).then(o => { if (!o) return; const body = fit(cf, .66, .66, .82); if (!body) return;
    g.remove(sp); body.position.y = .09; body.rotation.y = Math.PI / 4; g.add(body); g.userData.sprite = body; g.userData.bs = 1; g.userData.by = .09; g.userData.model = true; post.visible = false; });
  const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .4, 32), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: .8, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .01; ring.visible = false; g.add(ring); g.userData.ring = ring;
  return g;
}

/* ---------- 만들기 ---------- */
function init(container, g, onTile){
  G = g; onTileCb = onTile; host = container;
  if (!renderer) {
    // 태블릿·앱(WebView)은 메모리가 적어서 가볍게. 한 번 꺼진 적이 있으면(DT_LITE) 더 가볍게
    const touch = (navigator.maxTouchPoints || 0) > 0, wv = /; wv\)/.test(navigator.userAgent), lite = !!window.DT_LITE;
    renderer = new THREE.WebGLRenderer({ antialias: !touch && !lite, alpha: false, powerPreference: touch ? 'low-power' : 'default' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : wv ? 1.25 : touch ? 1.5 : 2));
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); console.warn('3D 화면이 멈췄어요 (메모리 부족)'); });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    renderer.setClearColor('#25c1d3');
    container.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 200);
    camera.position.set(...CAM_DIR); camera.lookAt(0, 0, 0); cam.t = new THREE.Vector3();
    scene.add(new THREE.HemisphereLight('#e8fbff', '#8a7a5a', 1.6));
    const sun = new THREE.DirectionalLight('#fff4dc', 2.2); sun.position.set(-7, 16, 9); sun.castShadow = true;
    sun.shadow.mapSize.set(lite ? 512 : touch ? 1024 : 2048, lite ? 512 : touch ? 1024 : 2048); renderer.shadowMap.enabled = !lite; Object.assign(sun.shadow.camera, { left:-11, right:11, top:11, bottom:-11, near:1, far:50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = .02;
    scene.add(sun);
    // 바다 (두 겹이 서로 다르게 흘러서 반짝여요)
    const wt = waterTex();
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: wt, roughness: .35, metalness: .05 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -.36; sea.receiveShadow = true; scene.add(sea);
    wt.repeat.set(14, 14); waters.push({ t: wt, vx: .004, vy: .002 });
    const wt2 = wt.clone(); wt2.needsUpdate = true; wt2.repeat.set(9, 9);
    const sea2 = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ map: wt2, transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending }));
    sea2.rotation.x = -Math.PI / 2; sea2.position.y = -.34; scene.add(sea2); waters.push({ t: wt2, vx: -.003, vy: .004 });
    const mid = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), new THREE.MeshBasicMaterial({ map: centerTex(), transparent: true, depthWrite: false }));
    mid.rotation.x = -Math.PI / 2; mid.position.y = -.33; scene.add(mid); scene.userData.mid = mid;
    // 판 받침 (두 층 + 물거품)
    const p1 = new THREE.Mesh(slab(12.7, 12.7, .3, .55, .05, [8.7, 8.7, .4]), flat('#f4e4c1')); p1.position.y = -.4; p1.receiveShadow = true; p1.castShadow = true; scene.add(p1);
    const p2 = new THREE.Mesh(slab(13.1, 13.1, .2, .65, .04, [8.3, 8.3, .4]), flat('#d9bf8c')); p2.position.y = -.62; p2.receiveShadow = true; scene.add(p2);
    for (const [o, h, op] of [[14, 13.1, .55], [8.3, 7.4, .4]]) {
      const f = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(o, o, .9, h, h, .7)), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: op, depthWrite: false }));
      f.rotation.x = -Math.PI / 2; f.position.y = -.335; scene.add(f); bobbers.push({ m: f, foam: true, base: op });
    }
    // 칸
    const ft = frameTex();
    for (let i = 0; i < NT; i++) {
      const rect = tileRect(i), t = E.TILES[i];
      const cv = canvas(Math.round(rect.w * PX), Math.round(rect.d * PX)), tx = tex(cv);
      const topM = new THREE.MeshStandardMaterial({ map: tx, roughness: .55 });
      const sc = t.type === E.T.KEY ? '#2fa86a' : t.type === E.T.FUNDPAY ? '#d9a514' : rect.corner ? '#e9b949' : '#d7e3ee';
      const sideM = mat(sc, { roughness: .5 });
      const m = new THREE.Mesh(slab(rect.w - .06, rect.d - .06, TH, .09, BEV), [topM, sideM]);
      m.position.set(rect.x, 0, rect.z); m.receiveShadow = true; m.castShadow = true; m.userData.i = i; scene.add(m); tileMeshes.push(m);
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(rect.w - .02, rect.d - .02), new THREE.MeshBasicMaterial({ map: ft, transparent: true, color: '#f59e0b', depthWrite: false }));
      fr.rotation.x = -Math.PI / 2; fr.position.set(rect.x, TOP + .006, rect.z); fr.visible = false; scene.add(fr);
      const pr = prop(i); if (pr) { pr.position.x += rect.x; pr.position.z += rect.z; pr.position.y += TOP; scene.add(pr); }
      tiles.push({ i, rect, mesh: m, canvas: cv, tex: tx, topM, sideM, frame: fr, sig: '', bld: null, bldSig: '', prop: pr, lift: 0 });
    }
    // 바다 꾸미기: 섬 · 바위 · 배
    for (const [x, z, r, n] of [[-11.5, -.5, 2.2, 3], [.5, -11.6, 2, 2], [11.3, .8, 1.9, 2], [-.6, 11.4, 1.8, 2], [-8.6, -8.4, 1.1, 1], [8.8, 8.5, 1, 1]]) scene.add(island(x, z, r, n));
    for (const [x, z, s] of [[-7.8, 3.6, .3], [-7.4, 4.1, .18], [3.9, -7.8, .26], [7.9, -3.2, .22], [4.2, 7.9, .28], [-3.5, -7.7, .2], [1.8, 2.6, .16], [-2.4, -1.6, .13]]) { const r = rock(s); r.position.set(x, -.3, z); scene.add(r); }
    const bt = boat(); bt.position.set(-8.2, -.3, 6.8); bt.rotation.y = .6; scene.add(bt); bobbers.push({ m: bt, y: -.3, ph: 0 });
    const bt2 = boat(); bt2.scale.setScalar(.8); bt2.position.set(7.6, -.3, -7.2); bt2.rotation.y = 2.4; scene.add(bt2); bobbers.push({ m: bt2, y: -.3, ph: 2 });
    // 주사위
    const faces = [3, 4, 1, 6, 2, 5].map(v => new THREE.MeshStandardMaterial({ map: dieFaceTex(v), roughness: .25 }));
    const dg = roundedBox(.82, .13, 6);
    for (let k = 0; k < 2; k++) { const d = new THREE.Mesh(dg, faces); d.castShadow = true; d.visible = false; scene.add(d); dice.push(d); }
    rayc = new THREE.Raycaster(); ptr = new THREE.Vector2();
    renderer.domElement.addEventListener('pointerdown', onPointer);
    new ResizeObserver(resize).observe(container);
    // 한글 글꼴(Jua)이 늦게 받아지면 다시 그려요
    const redraw = () => { fontReady++; if (G) update(G); const mm = scene.userData.mid.material; mm.map.dispose(); mm.map = centerTex(); mm.needsUpdate = true; };
    let rt = 0; const later = () => { clearTimeout(rt); rt = setTimeout(redraw, 150); };
    if (document.fonts) { document.fonts.addEventListener('loadingdone', later); document.fonts.load('40px Jua', '주사위세계여행하노이서울출발 0123456789').then(later).catch(() => {}); }
    renderer.setAnimationLoop(loop);
  } else if (renderer.domElement.parentNode !== container) container.appendChild(renderer.domElement);
  toks.forEach(t => scene.remove(t)); toks = [];
  g.p.forEach((p, k) => { const t = pawn(p); t.userData.k = k; scene.add(t); toks.push(t); });
  tiles.forEach(t => { if (t.bld) scene.remove(t.bld); t.bld = null; t.sig = ''; t.bldSig = ''; });
  dice.forEach(d => d.visible = false);
  pickSet = new Set(); hlSet = new Set(); curTok = -1; refreshFrames();
  cam.mode = 'overview';
  resize(); update(g);
  g.p.forEach((p, k) => setTok(k, p.pos));
}
// 판이 화면에 꽉 차게. 위쪽은 라운드 표시 자리를 조금 비워요
function resize(){
  if (!renderer || !host) return;
  const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  const save = camera.position.clone(), z = camera.zoom;
  camera.position.set(...CAM_DIR); camera.zoom = 1; camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const inv = camera.matrixWorldInverse; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, zz] of [[-6.6, -6.6], [6.6, -6.6], [-6.6, 6.6], [6.6, 6.6]]) for (const y of [-.6, .9]) {
    const v = new THREE.Vector3(x, y, zz).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  const PT = .075, PB = .015, PS = .01;
  const bw = x1 - x0, bh = y1 - y0, cx = (x0 + x1) / 2;
  let vh = Math.max(bh / (1 - PT - PB), bw / (1 - 2 * PS) * h / w), vw = vh * w / h;
  const bottom = y0 - (vh - bh) * (PB / (PT + PB));
  camera.left = cx - vw / 2; camera.right = cx + vw / 2; camera.bottom = bottom; camera.top = bottom + vh;
  camera.position.copy(save); camera.zoom = z; camera.updateProjectionMatrix();
}

/* ---------- 상태 그리기 ---------- */
function bldPos(i){ const r = tileRect(i); return tilePoint(i, 0, -(r.row === 'x' ? r.d : r.w) / 2 + .42); }
function update(g){
  G = g; if (!renderer) return;
  for (const tl of tiles) {
    const sig = tileSig(g, tl.i);
    if (sig !== tl.sig) { tl.sig = sig; drawTile(tl, g); }
    const o = g.owner[tl.i], bs = o >= 0 ? o + ':' + g.level[tl.i] : '';
    if (bs !== tl.bldSig) {
      const grew = tl.bldSig && bs && bs.split(':')[0] === tl.bldSig.split(':')[0];
      tl.bldSig = bs;
      if (tl.bld) { scene.remove(tl.bld); tl.bld = null; }
      if (o >= 0) {
        if (g.level[tl.i] >= 3 && LMF[tl.i]) load(LMF[tl.i][0]); // 랜드마크 모델 미리 받기
        const b = building(g.level[tl.i], g.p[o].color, tl.i), [x, z] = bldPos(tl.i);
        b.position.set(x, TOP, z); if (tl.rect.row === 'z') b.rotation.y = -Math.PI / 2;
        b.scale.setScalar(.1); scene.add(b); tl.bld = b;
        tween(grew ? 500 : 420, p => { b.scale.set(1, .1 + .9 * easeBack(p), 1).multiplyScalar(Math.min(1, .3 + p * 1.4)); });
        puff(x, z, g.p[o].color);
      }
    }
    const fest = g.cfg.festival && E.TT[tl.i] === E.T.CITY && E.TG[tl.i] === g.fest;
    tl.fest = fest; if (!fest) tl.topM.emissive.set('#000000');
  }
  g.p.forEach((p, k) => { if (toks[k]) toks[k].visible = p.alive; });
}
function tokXYZ(k, pos){
  const n = G ? G.n : 4, r = tileRect(pos), slots = r.corner ? [-.42, -.14, .14, .42] : [-.27, -.09, .09, .27];
  const along = n > 1 ? slots[k] : 0, near = r.corner ? .3 + (k % 2) * .12 : (r.row === 'x' ? r.d : r.w) / 2 - .5 + (k % 2) * .1;
  const [x, z] = tilePoint(pos, along, near);
  return new THREE.Vector3(x, TOP, z);
}
function setTok(k, pos){ const t = toks[k]; if (!t) return; t.position.copy(tokXYZ(k, pos)); t.userData.pos = pos; }
function step(k, pos, ms){
  const t = toks[k]; if (!t) return Promise.resolve();
  const a = t.position.clone(), b = tokXYZ(k, pos); t.userData.pos = pos;
  const sp = t.userData.sprite, bs = t.userData.bs, md = t.userData.model;
  if (md && (b.x !== a.x || b.z !== a.z)) sp.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); // 가는 쪽을 봐요
  return tween(ms, p => {
    t.position.lerpVectors(a, b, p); t.position.y = TOP + Math.sin(p * Math.PI) * .45;
    const sq = p > .85 ? 1 - Math.sin((p - .85) / .15 * Math.PI) * .15 : 1; sp.scale.set(bs * (2 - sq), bs * sq, md ? bs * (2 - sq) : 1);
  });
}
function setCurrent(k){ curTok = k; toks.forEach((t, j) => { t.userData.ring.visible = j === k; }); }
const ZOOM_NEAR = 1.8;
function view(mode, arg){ cam.mode = mode; if (mode === 'follow') cam.k = arg; if (mode === 'tile') cam.tile = arg; }
function camTarget(){
  if (cam.mode === 'follow' && toks[cam.k]) return [toks[cam.k].position, ZOOM_NEAR];
  if (cam.mode === 'tile') { const [x, z] = tileXZ(cam.tile); return [new THREE.Vector3(x, 0, z), ZOOM_NEAR]; }
  return [new THREE.Vector3(), 1];
}
function updateCam(now){
  const dt = Math.min(.1, (now - (cam.last || now)) / 1000); cam.last = now;
  const [want, z] = camTarget(); const a = 1 - Math.exp(-dt * 4.5);
  const tw = want.clone(); tw.y = 0; cam.t.lerp(tw, a); cam.zoom += (z - cam.zoom) * a;
  // 가까이 볼 때 보는 점이 화면 위쪽에 오게 (가운데 안내에 가리지 않게)
  const near = Math.max(0, (cam.zoom - 1) / (ZOOM_NEAR - 1)), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const shift = near * .2 * (camera.top - camera.bottom) / cam.zoom;
  camera.position.set(cam.t.x + CAM_DIR[0], cam.t.y + CAM_DIR[1], cam.t.z + CAM_DIR[2]).addScaledVector(up, -shift);
  if (Math.abs(camera.zoom - cam.zoom) > 1e-4) { camera.zoom = cam.zoom; camera.updateProjectionMatrix(); }
}
function highlight(list){ hlSet = new Set(list || []); refreshFrames(); }
function setPick(list){ pickSet = new Set(list || []); refreshFrames(); }
function refreshFrames(){
  for (const tl of tiles) {
    const p = pickSet.has(tl.i), h = hlSet.has(tl.i);
    tl.frame.visible = p || h; tl.frame.material.color.set(p ? '#3b82f6' : '#ffb020');
  }
}
function onPointer(e){
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayc.setFromCamera(ptr, camera);
  const hit = rayc.intersectObjects(tileMeshes, false)[0];
  if (hit && onTileCb) onTileCb(hit.object.userData.i);
}
function screenPos(k, i){
  if (!renderer) return null;
  let v;
  if (k != null && toks[k]) v = toks[k].position.clone().add(new THREE.Vector3(0, 1.1, 0));
  else if (i != null) { const [x, z] = tileXZ(i); v = new THREE.Vector3(x, TOP + .6, z); }
  else return null;
  v.project(camera); const r = renderer.domElement.getBoundingClientRect();
  return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
}

/* ---------- 주사위 ---------- */
const FACE_UP = { 1:[0,0,0], 6:[Math.PI,0,0], 2:[-Math.PI/2,0,0], 5:[Math.PI/2,0,0], 3:[0,0,Math.PI/2], 4:[0,0,-Math.PI/2] };
function roll(vals, ms){
  const D = new THREE.Vector3(-1.7, TOP - .05 + .41, -1.7), side = new THREE.Vector3(.7, 0, -.7);
  const jobs = vals.map((v, k) => {
    const d = dice[k]; d.visible = true;
    const rest = D.clone().addScaledVector(side, k ? 1 : -1);
    const start = rest.clone().add(new THREE.Vector3(3.4 + k * .4, 3.6, 3.4 - k * .4));
    const qf = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - .5) * 1.2)
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE_UP[v])));
    const axis = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
    const turns = (4 + Math.random() * 2) * Math.PI, spin = new THREE.Quaternion();
    return tween(ms, p => {
      const e = 1 - Math.pow(1 - p, 3);
      d.position.lerpVectors(start, rest, e);
      d.position.y = rest.y + Math.abs(Math.cos(p * Math.PI * 2.5)) * Math.pow(1 - p, 2) * 3.6;
      spin.setFromAxisAngle(axis, (1 - e) * turns); d.quaternion.copy(qf).multiply(spin);
    });
  });
  for (let k = vals.length; k < dice.length; k++) dice[k].visible = false;
  return Promise.all(jobs);
}
function hideDice(){ dice.forEach(d => d.visible = false); }

/* ---------- 효과: 동전 · 먼지 ---------- */
let coinGeo = null, coinMat = null;
// from/to: 말 번호. to가 없으면 위로 솟았다 사라지고, from이 없으면 위에서 떨어져 들어와요
function coins(from, to, n){
  if (!renderer) return Promise.resolve();
  coinGeo = coinGeo || new THREE.CylinderGeometry(.11, .11, .03, 18);
  coinMat = coinMat || mat('#fcd34d', { metalness: .6, roughness: .25, emissive: '#b45309', emissiveIntensity: .2 });
  const P = k => toks[k] ? toks[k].position.clone().add(new THREE.Vector3(0, .9, 0)) : new THREE.Vector3();
  const jobs = [];
  for (let c = 0; c < (n || 6); c++) {
    const m = new THREE.Mesh(coinGeo, coinMat); m.castShadow = true; scene.add(m);
    const a = from != null ? P(from) : P(to).add(new THREE.Vector3(0, 2.2, 0));
    const b = to != null ? P(to) : P(from).add(new THREE.Vector3((Math.random() - .5) * 1.4, 1.6, (Math.random() - .5) * 1.4));
    const jit = new THREE.Vector3((Math.random() - .5) * .4, 0, (Math.random() - .5) * .4), h = 1.2 + Math.random() * .6;
    jobs.push(sleep(c * 70).then(() => tween(620, p => {
      m.position.lerpVectors(a, b, p).add(jit.clone().multiplyScalar(Math.sin(p * Math.PI))); m.position.y += Math.sin(p * Math.PI) * h;
      m.rotation.x = p * 9; m.rotation.z = p * 5; m.scale.setScalar(to == null && p > .7 ? (1 - p) / .3 : 1);
    })).then(() => scene.remove(m)));
  }
  return Promise.all(jobs);
}
function puff(x, z, color){
  for (let c = 0; c < 10; c++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.07 + Math.random() * .05, 8, 6), new THREE.MeshBasicMaterial({ color: c % 3 ? '#ffffff' : color, transparent: true }));
    const a = c / 10 * Math.PI * 2, r = .45 + Math.random() * .2; m.position.set(x, TOP + .1, z); scene.add(m);
    tween(520, p => { m.position.set(x + Math.cos(a) * r * p, TOP + .1 + Math.sin(p * Math.PI) * .35, z + Math.sin(a) * r * p); m.material.opacity = 1 - p; }).then(() => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
  }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 사기 창에 넣을 건물 그림 ---------- */
let thumbR = null, thumbS = null, thumbC = null; const THUMBS = {};
function thumb(level, color, pos){
  const lmf = level === 4 && LMF[pos]; if (lmf && !ready(lmf[0])) load(lmf[0]);
  const key = level + color + (level === 4 ? ':' + pos + (lmf && ready(lmf[0]) ? 'm' : '') : ''); if (THUMBS[key]) return THUMBS[key];
  try {
    if (!thumbR) {
      thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); thumbR.setSize(220, 220, false);
      thumbR.outputColorSpace = THREE.SRGBColorSpace; thumbR.toneMapping = THREE.ACESFilmicToneMapping; thumbR.toneMappingExposure = 1.15;
      thumbS = new THREE.Scene(); thumbS.add(new THREE.HemisphereLight('#ffffff', '#8a7a5a', 1.8));
      const l = new THREE.DirectionalLight('#fff4dc', 2.2); l.position.set(-3, 8, 6); thumbS.add(l);
      thumbC = new THREE.OrthographicCamera(-.75, .75, .75, -.75, .1, 50); thumbC.position.set(...CAM_DIR).normalize().multiplyScalar(10);
    }
    const b = building(level, color, pos); thumbS.add(b);
    const hgt = [.75, .7, 1.1, 1.7, 1.7][level]; thumbC.position.set(...CAM_DIR).normalize().multiplyScalar(10).add(new THREE.Vector3(0, hgt * .42, 0));
    thumbC.lookAt(0, hgt * .42, 0); const s = .25 + hgt * .45; Object.assign(thumbC, { left:-s, right:s, top:s, bottom:-s }); thumbC.updateProjectionMatrix();
    thumbR.render(thumbS, thumbC); const url = thumbR.domElement.toDataURL('image/png'); thumbS.remove(b);
    return THUMBS[key] = url;
  } catch(e){ return ''; }
}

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
  for (const w of waters) w.t.offset.set(t * w.vx, t * w.vy);
  for (const b of bobbers) {
    if (b.foam) b.m.material.opacity = b.base * (.75 + Math.sin(t * 1.3) * .25);
    else { b.m.position.y = b.y + Math.sin(t * 1.5 + b.ph) * .05; b.m.rotation.z = Math.sin(t * 1.2 + b.ph) * .06; }
  }
  toks.forEach((tk, k) => {
    const cur = k === curTok, sp = tk.userData.sprite;
    const by = tk.userData.by;
    if (cur && !tweens.length) { sp.position.y = by + Math.abs(Math.sin(t * 4)) * .12; if (tk.userData.model) sp.rotation.y += (Math.PI / 4 - sp.rotation.y) * .1; } else sp.position.y = by;
    const rg = tk.userData.ring; if (rg.visible) { rg.scale.setScalar(1 + Math.sin(t * 5) * .08); rg.material.opacity = .55 + Math.sin(t * 5) * .25; }
  });
  const pulse = .55 + Math.sin(t * 6) * .35;
  for (const tl of tiles) {
    const pk = pickSet.has(tl.i);
    if (tl.frame.visible) tl.frame.material.opacity = pk ? pulse : .95;
    const lift = pk ? .06 + Math.sin(t * 6) * .04 : 0; tl.lift += (lift - tl.lift) * .2;
    tl.mesh.position.y = tl.lift; tl.frame.position.y = TOP + .006 + tl.lift;
    if (tl.fest) tl.topM.emissive.setRGB(.25 * (pulse + .2), .12 * (pulse + .2), 0);
    if (tl.prop) { if (tl.prop.userData.bob) tl.prop.position.y = TOP + Math.sin(t * 1.6) * .08; if (tl.prop.userData.spin) tl.prop.userData.spin.rotation.z = t * 3; }
    if (tl.bld) { if (tl.bld.userData.star) tl.bld.userData.star.rotation.y = t * 2; if (tl.bld.userData.halo) { const h = tl.bld.userData.halo; h.position.y = .2 + (t * .5 % 1) * 1.4; h.material.opacity = .8 * (1 - (t * .5 % 1)); } if (tl.bld.userData.flag) tl.bld.userData.flag.rotation.y = Math.sin(t * 3 + tl.i) * .25; }
  }
  updateCam(now);
  renderer.render(scene, camera);
}

window.Board3D = { view, debug: () => ({ camera, scene, renderer }), supported, init, update, setTok, step, setCurrent, highlight, setPick, roll, hideDice, resize, coins, screenPos, thumb, landmarkName };
export default window.Board3D;
