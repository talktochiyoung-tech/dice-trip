// 도시마다 진짜 랜드마크를 단순한 로우폴리로 만들어요. (실제 건축물 모양을 본뜬 것, 게임 그림이 아님)
// makeLandmark(pos, ownColor) → THREE.Group (바닥 y=0, 칸 위 0.8 × 0.6 안쪽, 높이 2 이하)
import * as THREE from '../vendor/three.module.min.js';

const M = {};
const mt = (c, o) => { const k = c + JSON.stringify(o || {}); return M[k] || (M[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6 }, o || {}))); };
const fl = c => mt(c, { flatShading: true });
const GOLD = () => mt('#fcd34d', { metalness: .55, roughness: .3, emissive: '#b45309', emissiveIntensity: .15 });
const STONE = '#efe6d2', WHITE = '#f8fafc';

function add(g, geo, m, x, y, z){ const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; }
const box = (g, w, h, d, m, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), m, x, (y || 0) + h / 2, z);
const cyl = (g, rt, rb, h, m, x, y, z, seg) => add(g, new THREE.CylinderGeometry(rt, rb, h, seg || 16), m, x, (y || 0) + h / 2, z);
const cone = (g, r, h, m, x, y, z, seg) => add(g, new THREE.ConeGeometry(r, h, seg || 16), m, x, (y || 0) + h / 2, z);
const sph = (g, r, m, x, y, z) => add(g, new THREE.SphereGeometry(r, 16, 12), m, x, y, z);
const dome = (g, r, m, x, y, z) => add(g, new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, x, y, z);
// 두 점을 잇는 기둥
function beam(g, a, b, r, m, seg){
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg || 6), m);
  o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(o); return o;
}
function hill(g, r, h, col){ const o = add(g, new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), fl(col || '#5fbf57')); o.scale.y = h / r; return o; }
function clockTex(){ const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#fff8e0'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); x.strokeStyle = '#3b2f1e'; x.lineWidth = 4; x.stroke();
  x.lineWidth = 4; x.beginPath(); x.moveTo(32, 32); x.lineTo(32, 12); x.moveTo(32, 32); x.lineTo(46, 36); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let CLOCK = null;
function clock(g, r, x, y, z, ry){ CLOCK = CLOCK || new THREE.MeshStandardMaterial({ map: clockTex(), roughness: .5 }); const o = add(g, new THREE.CircleGeometry(r, 20), CLOCK, x, y, z); o.rotation.y = ry || 0; return o; }
function archTex(){ const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#d9b98a'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#6b4a2a';
  for (let r = 0; r < 3; r++) for (let k = 0; k < 16; k++) { const ax = k * 16 + 4, ay = r * 21 + 4; x.beginPath(); x.moveTo(ax, ay + 16); x.lineTo(ax, ay + 6); x.arc(ax + 4, ay + 6, 4, Math.PI, 0); x.lineTo(ax + 8, ay + 16); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; return t; }

// 칸 번호 → [이름, 만들기]
const LM = {
  1: ['한기둥 사원', g => { // 하노이: 연못 위 한 기둥에 선 작은 사당
    add(g, new THREE.CylinderGeometry(.36, .36, .03, 24), mt('#3fa7d6'), 0, .015, 0);
    cyl(g, .05, .06, .35, fl('#b8a58a'), 0, .03, 0, 8);
    box(g, .3, .04, .3, fl('#8b5a2b'), 0, .38);
    box(g, .22, .16, .22, fl('#c0392b'), 0, .42);
    const r = cone(g, .26, .16, fl('#5b3a1a'), 0, .58, 0, 4); r.rotation.y = Math.PI / 4;
    sph(g, .03, GOLD(), 0, .76, 0);
    for (const s of [-1, 1]) box(g, .02, .03, .32, fl('#ffffff'), s * .3, .015);
  }],
  3: ['왓 아룬', g => { // 방콕: 높은 첨탑(쁘랑)
    const prang = (x, z, s) => { box(g, .28 * s, .08 * s, .28 * s, fl(WHITE), x, 0, z); for (let k = 0; k < 4; k++) cyl(g, (.12 - k * .022) * s, (.14 - k * .022) * s, .16 * s, fl(k % 2 ? '#f4a259' : '#f6efe2'), x, (.08 + k * .16) * s, z, 8); cone(g, .04 * s, .3 * s, fl('#e9c46a'), x, .72 * s, z, 8); };
    prang(0, 0, 1.7); for (const [x, z] of [[-.3, -.2], [.3, -.2], [-.3, .2], [.3, .2]]) prang(x, z, .6);
  }],
  4: ['마리나 베이 샌즈', g => { // 싱가포르: 빌딩 3개 위에 배 모양 지붕
    for (let k = -1; k <= 1; k++) { const b = box(g, .14, 1.0, .22, mt('#cfe6f2', { metalness: .3, roughness: .25 }), k * .24, 0, 0); b.rotation.y = .1; }
    box(g, .86, .05, .2, fl('#e5e7eb'), .04, 1.0, 0);
    box(g, .3, .02, .1, mt('#38bdf8'), .1, 1.05, 0);
    for (let k = 0; k < 3; k++) { const t = add(g, new THREE.SphereGeometry(.05, 8, 6), fl('#4ade80'), -.3 + k * .3, 1.08, .05); t.scale.y = .6; }
  }],
  6: ['피라미드', g => { // 카이로
    const sand = fl('#e8c27a');
    const p = cone(g, .42, .7, sand, -.05, 0, -.05, 4); p.rotation.y = Math.PI / 4;
    const p2 = cone(g, .2, .34, sand, .3, 0, .15, 4); p2.rotation.y = Math.PI / 4;
    const p3 = cone(g, .14, .24, sand, -.34, 0, .22, 4); p3.rotation.y = Math.PI / 4;
    box(g, .18, .08, .07, fl('#d4a95c'), .12, 0, .3); box(g, .07, .1, .07, fl('#d4a95c'), .2, .04, .3);
  }],
  8: ['부르즈 할리파', g => { // 두바이: 아주 높은 은색 탑
    const m = mt('#c7d2de', { metalness: .6, roughness: .25 });
    const segs = [[.16, .4], [.13, .35], [.1, .3], [.075, .28], [.055, .22], [.035, .18]]; let y = 0;
    segs.forEach(([r, h], k) => { cyl(g, r * .85, r, h, m, k * .01, y, 0, 6); y += h; });
    cone(g, .02, .3, m, .05, y, 0, 6);
    for (const s of [-1, 1]) cyl(g, .07, .08, .5 - (s + 1) * .1, m, s * .15, 0, .06, 6);
  }],
  9: ['블루 모스크', g => { // 이스탄불: 큰 둥근 지붕과 뾰족 탑
    const st = fl('#e5e1d8'), bl = fl('#7c93b5');
    box(g, .56, .26, .42, st, 0, 0, 0);
    cyl(g, .19, .2, .1, st, 0, .26, 0, 16); dome(g, .19, bl, 0, .36, 0); cone(g, .015, .1, GOLD(), 0, .54, 0, 6);
    for (const [x, z] of [[-.22, 0], [.22, 0], [0, .18]]) dome(g, .09, bl, x, .26, z);
    for (const [x, z] of [[-.36, -.26], [.36, -.26], [-.36, .26], [.36, .26]]) { cyl(g, .025, .03, .72, st, x, 0, z, 8); cone(g, .035, .14, bl, x, .72, z, 8); }
  }],
  11: ['상파울루 미술관', g => { // 빨간 기둥에 매달린 유리 상자
    const red = fl('#d62828');
    for (const x of [-.34, .34]) { box(g, .06, .5, .08, red, x, 0, -.14); box(g, .06, .5, .08, red, x, 0, .14); box(g, .06, .06, .36, red, x, .5, 0); }
    box(g, .74, .06, .06, red, 0, .5, -.14); box(g, .74, .06, .06, red, 0, .5, .14);
    box(g, .64, .22, .26, mt('#94b8c8', { metalness: .3, roughness: .2 }), 0, .24, 0);
  }],
  13: ['오벨리스크', g => { // 부에노스아이레스
    add(g, new THREE.CylinderGeometry(.36, .36, .03, 24), fl('#9ca3af'), 0, .015, 0);
    const o = cyl(g, .05, .09, 1.25, fl(WHITE), 0, .03, 0, 4); o.rotation.y = Math.PI / 4;
    const t = cone(g, .05, .1, fl(WHITE), 0, 1.28, 0, 4); t.rotation.y = Math.PI / 4;
    box(g, .03, .1, .01, fl('#334155'), 0, .1, .07);
  }],
  14: ['예수상', g => { // 리우: 산 위에서 팔을 벌린 상
    hill(g, .4, .45, '#4caf50');
    const s = fl('#ece7dc');
    box(g, .1, .08, .1, s, 0, .44);
    cyl(g, .045, .07, .36, s, 0, .52, 0, 8); box(g, .5, .05, .05, s, 0, .8); sph(g, .045, s, 0, .9, 0);
  }],
  16: ['오페라 하우스', g => { // 시드니: 하얀 조개껍데기 지붕
    box(g, .8, .1, .44, fl('#b98a5a'), 0, 0, 0);
    const shell = mt('#ffffff', { roughness: .35 }), shade2 = mt('#e2e8f0', { roughness: .4 });
    // 뾰족한 반쪽 원뿔(조개 껍데기)을 앞뒤로 기울여 겹쳐요
    [[-.26, .3, .5], [-.08, .36, .62], [.12, .3, .52], [.28, .22, .38]].forEach(([x, r, h], k) => {
      for (const dir of [1, -1]) {
        const o = add(g, new THREE.ConeGeometry(r * .55, h, 16, 1, false, 0, Math.PI), dir > 0 ? shell : shade2, x, .1 + h / 2 - .04, 0);
        o.rotation.set(0, Math.PI / 2 * dir, dir * -.35); o.scale.set(1, 1, .9);
      }
    });
  }],
  17: ['스카이 타워', g => { // 오클랜드: 가는 기둥과 전망대
    const c = fl('#d1d5db');
    cyl(g, .05, .09, 1.2, c, 0, 0, 0, 10);
    cyl(g, .17, .12, .12, mt('#93c5fd', { metalness: .3 }), 0, .95, 0, 16); cyl(g, .14, .17, .05, c, 0, 1.07, 0, 16);
    cyl(g, .015, .03, .45, c, 0, 1.12, 0, 6); sph(g, .02, mt('#ef4444', { emissive: '#ef4444', emissiveIntensity: .8 }), 0, 1.58, 0);
  }],
  19: ['알로하 타워', g => { // 호놀룰루: 시계탑과 야자수
    const w = fl('#f5f0e1');
    box(g, .22, .8, .22, w, 0, 0, 0); box(g, .26, .06, .26, fl('#94a3b8'), 0, .8);
    const r = cone(g, .2, .22, fl('#64748b'), 0, .86, 0, 4); r.rotation.y = Math.PI / 4;
    clock(g, .07, 0, .66, .111, 0); clock(g, .07, .111, .66, 0, Math.PI / 2);
    for (const [x, z] of [[-.3, .15], [.32, .1]]) { cyl(g, .02, .03, .45, fl('#a16207'), x, 0, z, 6); for (let k = 0; k < 5; k++) { const l = add(g, new THREE.ConeGeometry(.04, .25, 4), fl('#22c55e'), x, .45, z); l.rotation.set(0, k * 1.26, 1.9); l.translateY(.1); } }
  }],
  21: ['파르테논 신전', g => { // 아테네
    const m = fl('#efe9dc');
    box(g, .78, .05, .5, m, 0, 0); box(g, .72, .04, .44, m, 0, .05);
    for (let k = 0; k < 6; k++) { cyl(g, .028, .032, .36, m, -.3 + k * .12, .09, .18, 10); cyl(g, .028, .032, .36, m, -.3 + k * .12, .09, -.18, 10); }
    for (const z of [-.06, .06]) { cyl(g, .028, .032, .36, m, -.3, .09, z, 10); cyl(g, .028, .032, .36, m, .3, .09, z, 10); }
    box(g, .74, .06, .46, m, 0, .45);
    const s = new THREE.Shape(); s.moveTo(-.23, 0); s.lineTo(.23, 0); s.lineTo(0, .1); s.closePath();
    const pd = add(g, new THREE.ExtrudeGeometry(s, { depth: .74, bevelEnabled: false }), m, -.37, .51, 0); pd.rotation.y = Math.PI / 2;
  }],
  23: ['콜로세움', g => { // 로마: 아치가 많은 둥근 경기장 (한쪽이 낮아요)
    const at = archTex();
    const outer = add(g, new THREE.CylinderGeometry(.4, .4, .42, 32, 1, true), new THREE.MeshStandardMaterial({ map: at, side: THREE.DoubleSide, roughness: .8 }), 0, .21, 0); outer.scale.z = .78;
    const inner = add(g, new THREE.CylinderGeometry(.27, .27, .3, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#b08d5e', side: THREE.DoubleSide }), 0, .15, 0); inner.scale.z = .74;
    const floor = add(g, new THREE.CircleGeometry(.27, 24), fl('#c9a46c'), 0, .03, 0); floor.rotation.x = -Math.PI / 2; floor.scale.y = .74;
    box(g, .3, .2, .1, fl('#5fbf57'), .3, 0, .3).visible = false;
  }],
  24: ['알칼라 문', g => { // 마드리드: 아치 다섯 개의 돌 문
    const m = fl('#e8dcc4'), dk = fl('#4b3a2a');
    box(g, .8, .42, .16, m, 0, 0, 0);
    for (let k = -2; k <= 2; k++) { box(g, .1, k ? .2 : .26, .01, dk, k * .15, 0, .081); cyl(g, .02, .02, .36, m, k * .15 + .07, 0, .1, 8); }
    box(g, .84, .05, .2, m, 0, .42); box(g, .3, .14, .14, m, 0, .47); add(g, new THREE.SphereGeometry(.05, 10, 8), GOLD(), 0, .66, 0);
  }],
  26: ['브란덴부르크 문', g => { // 베를린
    const m = fl('#e6dcc6');
    box(g, .8, .05, .26, m, 0, 0);
    for (let k = 0; k < 6; k++) cyl(g, .03, .034, .44, m, -.35 + k * .14, .05, .08, 10), cyl(g, .03, .034, .44, m, -.35 + k * .14, .05, -.08, 10);
    box(g, .82, .12, .26, m, 0, .49); box(g, .3, .07, .18, m, 0, .61);
    box(g, .16, .1, .08, fl('#3f8f7a'), 0, .68); box(g, .03, .06, .01, fl('#3f8f7a'), 0, .78, 0);
  }],
  28: ['빅벤', g => { // 런던: 시계탑과 국회의사당
    const m = fl('#d9b97a');
    box(g, .7, .3, .2, m, -.08, 0, -.12);
    for (let k = 0; k < 5; k++) cone(g, .025, .08, fl('#8a7650'), -.38 + k * .15, .3, -.12, 4);
    box(g, .2, .9, .2, m, .24, 0, .1); box(g, .24, .2, .24, fl('#c9a465'), .24, .9, .1);
    clock(g, .075, .24, 1.0, .221, 0); clock(g, .361, 1.0, .1, Math.PI / 2);
    const r = cone(g, .17, .3, fl('#3d4f5c'), .24, 1.1, .1, 4); r.rotation.y = Math.PI / 4;
    cone(g, .015, .12, GOLD(), .24, 1.38, .1, 6);
  }],
  29: ['에펠탑', g => { // 파리: 네 다리로 선 철탑
    const m = fl('#8a5a32');
    const base = .3, top1 = .1, h1 = .4;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { beam(g, [sx * base, 0, sz * base], [sx * top1, h1, sz * top1], .028, m, 4); }
    box(g, .3, .04, .3, m, 0, h1 - .02);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam(g, [sx * .12, h1, sz * .12], [sx * .05, .9, sz * .05], .02, m, 4);
    for (const s of [[-1, 1], [1, 1]]) { const a = add(g, new THREE.TorusGeometry(.13, .015, 6, 16, Math.PI), m, 0, .12, s[0] * .27); a.rotation.y = s[0] > 0 ? 0 : 0; }
    box(g, .14, .03, .14, m, 0, .9);
    cyl(g, .012, .045, .5, m, 0, .93, 0, 4); cyl(g, .006, .006, .12, m, 0, 1.43, 0, 4);
  }],
  31: ['캐나다 플레이스', g => { // 밴쿠버: 하얀 돛 지붕
    box(g, .8, .14, .36, fl('#cbd5e1'), 0, 0, 0);
    for (let k = 0; k < 5; k++) { const c = cone(g, .1, .32, fl('#ffffff'), -.32 + k * .16, .14, 0, 3); c.rotation.y = k * .4; }
    box(g, .22, .5, .2, mt('#9ec9e2', { metalness: .3, roughness: .25 }), .28, 0, -.15);
  }],
  32: ['그리피스 천문대', g => { // 로스앤젤레스: 언덕 위 하얀 천문대
    hill(g, .42, .22, '#b7a36b');
    const w = fl('#f3f1ea'), cu = mt('#4b8f7d', { metalness: .3, roughness: .4 });
    box(g, .56, .16, .18, w, 0, .2, 0);
    cyl(g, .12, .12, .1, w, 0, .26, 0, 16); dome(g, .12, cu, 0, .36, 0);
    for (const s of [-1, 1]) { cyl(g, .05, .05, .06, w, s * .26, .36, 0, 12); dome(g, .05, cu, s * .26, .42, 0); }
  }],
  34: ['자유의 여신상', g => { // 뉴욕
    const st = fl('#c9b48a'), gr = fl('#6fbfa8');
    box(g, .36, .18, .36, st, 0, 0); box(g, .26, .28, .26, st, 0, .18);
    cone(g, .12, .55, gr, 0, .46, 0, 10);
    sph(g, .06, gr, 0, 1.03, 0);
    for (let k = 0; k < 5; k++) { const sp = cone(g, .015, .07, gr, Math.cos(k * 1.2 - 2) * .05, 1.06, Math.sin(k * 1.2 - 2) * .05, 4); sp.rotation.z = Math.cos(k * 1.2 - 2) * .6; sp.rotation.x = -Math.sin(k * 1.2 - 2) * .6; }
    beam(g, [.06, .88, 0], [.12, 1.18, 0], .022, gr);
    cyl(g, .03, .02, .06, gr, .12, 1.17, 0, 8); const f = cone(g, .03, .08, mt('#ffb703', { emissive: '#ff8c00', emissiveIntensity: .9 }), .12, 1.23, 0, 8); g.userData.flame = f;
    box(g, .07, .1, .02, gr, -.07, .78, .07);
  }],
  37: ['천단', g => { // 베이징: 둥근 3층 파란 지붕
    const w = fl('#f4f1ea');
    for (let k = 0; k < 3; k++) cyl(g, .38 - k * .07, .4 - k * .07, .05, w, 0, k * .05, 0, 24);
    const red = fl('#b91c1c'), blue = fl('#1e5aa8');
    cyl(g, .16, .16, .14, red, 0, .15, 0, 16); cone(g, .26, .12, blue, 0, .29, 0, 20);
    cyl(g, .12, .12, .1, red, 0, .41, 0, 16); cone(g, .2, .1, blue, 0, .51, 0, 20);
    cyl(g, .08, .08, .08, red, 0, .61, 0, 16); cone(g, .14, .12, blue, 0, .69, 0, 20);
    sph(g, .035, GOLD(), 0, .84, 0);
  }],
  38: ['도쿄 타워', g => { // 도쿄: 빨강·하양 철탑
    const red = fl('#f04a23'), wh = fl('#f8fafc');
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam(g, [sx * .3, 0, sz * .3], [sx * .1, .42, sz * .1], .03, red, 4);
    box(g, .28, .1, .28, wh, 0, .42);
    const segs = [[.09, .07, .22, red], [.07, .05, .18, wh], [.05, .04, .1, red]]; let y = .52;
    segs.forEach(([rb, rt, h, m]) => { const o = cyl(g, rt, rb, h, m, 0, y, 0, 4); o.rotation.y = Math.PI / 4; y += h; });
    box(g, .14, .06, .14, wh, 0, y); y += .06;
    const sp = cyl(g, .01, .035, .4, red, 0, y, 0, 4); sp.rotation.y = Math.PI / 4;
  }],
  39: ['N서울타워', g => { // 서울: 남산 위 타워
    hill(g, .42, .32, '#3f9b4f');
    for (let k = 0; k < 4; k++) { const t = add(g, new THREE.ConeGeometry(.06, .14, 6), fl('#2f7d3c'), Math.cos(k * 1.6) * .26, .13, Math.sin(k * 1.6) * .24); }
    const w = fl('#f1f5f9');
    cyl(g, .045, .07, .7, w, 0, .3, 0, 12);
    cyl(g, .15, .1, .1, mt('#7dd3fc', { metalness: .3 }), 0, .9, 0, 16); cyl(g, .12, .15, .05, w, 0, 1.0, 0, 16);
    for (let k = 0; k < 3; k++) cyl(g, .018, .018, .1, fl(k % 2 ? '#ef4444' : '#ffffff'), 0, 1.05 + k * .1, 0, 6);
  }]
};

export function landmarkName(pos){ return LM[pos] ? LM[pos][0] : ''; }
export function makeLandmark(pos, own, model){
  const g = new THREE.Group();
  const lm = LM[pos];
  // 주인 색 받침 + 작은 깃발로 누구 것인지 보여줘요
  const base = new THREE.Mesh(new THREE.BoxGeometry(.86, .05, .62), mt(own)); base.position.y = .025; g.add(base);
  const inner = new THREE.Group(); inner.position.y = .05; g.add(inner);
  if (model) inner.add(model); else if (lm) lm[1](inner); else { cyl(inner, .1, .14, .9, fl(STONE), 0, 0, 0, 8); dome(inner, .12, GOLD(), 0, .9, 0); }
  cyl(g, .01, .01, .42, mt('#64748b'), -.39, .05, .27, 6);
  box(g, .16, .1, .01, mt(own), -.31, .36, .27);
  g.userData.flame = inner.userData.flame;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
export const LANDMARK_NAMES = Object.fromEntries(Object.entries(LM).map(([k, v]) => [k, v[0]]));
