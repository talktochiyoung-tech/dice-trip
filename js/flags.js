// 나라 국기를 캔버스에 직접 그려요. 윈도우에서는 국기 이모지가 "KR" 같은 글자로 나와서요.
// 단순하게 줄인 모양이에요 (아이 게임용).
(function(root){
'use strict';
// 국기 이모지(지역 문자 2개) → 'KR' 같은 코드
function code(icon){
  const cps = [...String(icon || '')].map(c => c.codePointAt(0));
  if (cps.length === 2 && cps.every(c => c >= 0x1F1E6 && c <= 0x1F1FF)) return cps.map(c => String.fromCharCode(c - 0x1F1E6 + 65)).join('');
  return null;
}
function star(ctx, x, y, r, rot, col){
  ctx.fillStyle = col; ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = (rot || 0) - Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .4 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
const hs = (ctx, w, h, cols, ratio) => { const tot = (ratio || cols.map(() => 1)).reduce((a, b) => a + b, 0); let y = 0; cols.forEach((c, k) => { const hh = h * (ratio ? ratio[k] : 1) / tot; ctx.fillStyle = c; ctx.fillRect(0, y, w, hh + .5); y += hh; }); };
const vs = (ctx, w, h, cols, ratio) => { const tot = (ratio || cols.map(() => 1)).reduce((a, b) => a + b, 0); let x = 0; cols.forEach((c, k) => { const ww = w * (ratio ? ratio[k] : 1) / tot; ctx.fillStyle = c; ctx.fillRect(x, 0, ww + .5, h); x += ww; }); };
function crescent(ctx, x, y, r, off, bg, fg){ ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x + off, y, r * .8, 0, 7); ctx.fill(); }
function unionJack(ctx, w, h){
  ctx.fillStyle = '#012169'; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = h * .2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
  ctx.strokeStyle = '#C8102E'; ctx.lineWidth = h * .07; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(w / 2 - h * .17, 0, h * .34, h); ctx.fillRect(0, h * .33, w, h * .34);
  ctx.fillStyle = '#C8102E'; ctx.fillRect(w / 2 - h * .1, 0, h * .2, h); ctx.fillRect(0, h * .4, w, h * .2);
  ctx.restore();
}
function maple(ctx, x, y, s, col){
  const P = [[0,-1],[.12,-.72],[.32,-.8],[.26,-.44],[.56,-.62],[.5,-.48],[.78,-.5],[.66,-.32],[.82,-.22],[.4,.04],[.46,.2],[.06,.14],[.06,.5],[-.06,.5],[-.06,.14],[-.46,.2],[-.4,.04],[-.82,-.22],[-.66,-.32],[-.78,-.5],[-.5,-.48],[-.56,-.62],[-.26,-.44],[-.32,-.8],[-.12,-.72]];
  ctx.fillStyle = col; ctx.beginPath(); P.forEach(([a, b]) => ctx.lineTo(x + a * s, y + b * s)); ctx.closePath(); ctx.fill();
}
const D = {
  VN: (c, w, h) => { c.fillStyle = '#DA251D'; c.fillRect(0, 0, w, h); star(c, w / 2, h / 2, h * .32, 0, '#FFFF00'); },
  TH: (c, w, h) => hs(c, w, h, ['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'], [1, 1, 2, 1, 1]),
  SG: (c, w, h) => { hs(c, w, h, ['#EF3340', '#fff']); crescent(c, w * .2, h * .25, h * .17, h * .07, '#EF3340', '#fff'); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; star(c, w * .34 + Math.cos(a) * h * .09, h * .25 + Math.sin(a) * h * .09, h * .035, 0, '#fff'); } },
  EG: (c, w, h) => { hs(c, w, h, ['#CE1126', '#fff', '#000']); c.fillStyle = '#C09300'; c.beginPath(); c.ellipse(w / 2, h / 2, h * .1, h * .13, 0, 0, 7); c.fill(); },
  AE: (c, w, h) => { hs(c, w, h, ['#00732F', '#fff', '#000']); c.fillStyle = '#FF0000'; c.fillRect(0, 0, w * .25, h); },
  TR: (c, w, h) => { c.fillStyle = '#E30A17'; c.fillRect(0, 0, w, h); crescent(c, w * .38, h / 2, h * .25, h * .07, '#E30A17', '#fff'); star(c, w * .56, h / 2, h * .1, -Math.PI / 10 + Math.PI / 2, '#fff'); },
  BR: (c, w, h) => { c.fillStyle = '#009C3B'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFDF00'; c.beginPath(); c.moveTo(w / 2, h * .1); c.lineTo(w * .92, h / 2); c.lineTo(w / 2, h * .9); c.lineTo(w * .08, h / 2); c.closePath(); c.fill(); c.fillStyle = '#002776'; c.beginPath(); c.arc(w / 2, h / 2, h * .22, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = h * .04; c.beginPath(); c.arc(w / 2, h * .9, h * .45, -2.1, -1.05); c.stroke(); },
  AR: (c, w, h) => { hs(c, w, h, ['#74ACDF', '#fff', '#74ACDF']); c.fillStyle = '#F6B40E'; c.beginPath(); c.arc(w / 2, h / 2, h * .1, 0, 7); c.fill(); },
  AU: (c, w, h) => { c.fillStyle = '#012169'; c.fillRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(0, 0, w / 2, h / 2); c.clip(); unionJack(c, w / 2, h / 2); c.restore(); star(c, w * .25, h * .75, h * .12, 0, '#fff'); [[.75, .25], [.62, .5], [.88, .45], [.75, .82], [.8, .6]].forEach(([x, y], k) => star(c, w * x, h * y, h * (k === 4 ? .04 : .07), 0, '#fff')); },
  NZ: (c, w, h) => { c.fillStyle = '#012169'; c.fillRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(0, 0, w / 2, h / 2); c.clip(); unionJack(c, w / 2, h / 2); c.restore(); [[.75, .22], [.64, .48], [.86, .42], [.75, .8]].forEach(([x, y]) => { star(c, w * x, h * y, h * .085, 0, '#fff'); star(c, w * x, h * y, h * .06, 0, '#C8102E'); }); },
  GR: (c, w, h) => { for (let k = 0; k < 9; k++) { c.fillStyle = k % 2 ? '#fff' : '#0D5EAF'; c.fillRect(0, h * k / 9, w, h / 9 + .5); } const s = h * 5 / 9; c.fillStyle = '#0D5EAF'; c.fillRect(0, 0, s, s); c.fillStyle = '#fff'; c.fillRect(s * .4, 0, s * .2, s); c.fillRect(0, s * .4, s, s * .2); },
  IT: (c, w, h) => vs(c, w, h, ['#009246', '#fff', '#CE2B37']),
  ES: (c, w, h) => hs(c, w, h, ['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1]),
  DE: (c, w, h) => hs(c, w, h, ['#000', '#DD0000', '#FFCE00']),
  GB: (c, w, h) => unionJack(c, w, h),
  FR: (c, w, h) => vs(c, w, h, ['#0055A4', '#fff', '#EF4135']),
  CA: (c, w, h) => { vs(c, w, h, ['#D80621', '#fff', '#D80621'], [1, 2, 1]); maple(c, w / 2, h * .52, h * .36, '#D80621'); },
  US: (c, w, h) => { for (let k = 0; k < 13; k++) { c.fillStyle = k % 2 ? '#fff' : '#B22234'; c.fillRect(0, h * k / 13, w, h / 13 + .5); } c.fillStyle = '#3C3B6E'; c.fillRect(0, 0, w * .42, h * 7 / 13); c.fillStyle = '#fff'; for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { c.beginPath(); c.arc(w * (.05 + x * .08), h * (.07 + y * .12), h * .022, 0, 7); c.fill(); } },
  CN: (c, w, h) => { c.fillStyle = '#EE1C25'; c.fillRect(0, 0, w, h); star(c, w * .17, h * .27, h * .17, 0, '#FFFF00'); [[.33, .1], [.4, .2], [.4, .35], [.33, .45]].forEach(([x, y]) => star(c, w * x, h * y, h * .055, .5, '#FFFF00')); },
  JP: (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#BC002D'; c.beginPath(); c.arc(w / 2, h / 2, h * .3, 0, 7); c.fill(); },
  KR: (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const x = w / 2, y = h / 2, r = h * .25, a = Math.atan2(2, 3);
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = '#CD2E3A'; c.beginPath(); c.arc(0, 0, r, Math.PI, 0); c.fill();
    c.fillStyle = '#0047A0'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.fill();
    c.fillStyle = '#CD2E3A'; c.beginPath(); c.arc(-r / 2, 0, r / 2, 0, Math.PI); c.fill();
    c.fillStyle = '#0047A0'; c.beginPath(); c.arc(r / 2, 0, r / 2, Math.PI, 0); c.fill();
    c.restore();
    // 네 귀퉁이 괘 (막대 3줄)
    const bars = (cx, cy, ang, pat) => { c.save(); c.translate(cx, cy); c.rotate(ang); c.fillStyle = '#000'; const bw = h * .2, bh = h * .035, gap = h * .055;
      pat.forEach((broken, k) => { const yy = (k - 1) * gap; if (broken) { c.fillRect(-bw / 2, yy - bh / 2, bw * .45, bh); c.fillRect(bw * .05, yy - bh / 2, bw * .45, bh); } else c.fillRect(-bw / 2, yy - bh / 2, bw, bh); }); c.restore(); };
    const d = h * .4;
    bars(x - Math.cos(a) * d, y - Math.sin(a) * d, a + Math.PI / 2, [0, 0, 0]);
    bars(x + Math.cos(a) * d, y + Math.sin(a) * d, a + Math.PI / 2, [1, 1, 1]);
    bars(x + Math.cos(a) * d, y - Math.sin(a) * d, -a + Math.PI / 2, [1, 0, 1]);
    bars(x - Math.cos(a) * d, y + Math.sin(a) * d, -a + Math.PI / 2, [0, 1, 0]);
  }
};
// (x, y)에 폭 w로 그려요 (높이는 2:3). 테두리와 그림자 포함
function draw(ctx, cd, x, y, w){
  const f = D[cd]; if (!f) return false;
  const h = w * 2 / 3;
  ctx.save(); ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = w * .06; ctx.shadowOffsetY = w * .03;
  ctx.fillStyle = '#fff'; ctx.fillRect(-w * .03, -w * .03, w * 1.06, h + w * .06);
  ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); f(ctx, w, h);
  ctx.restore(); return true;
}
const URLS = {};
function url(cd){
  if (URLS[cd] != null) return URLS[cd];
  if (!D[cd]) return URLS[cd] = '';
  const c = document.createElement('canvas'); c.width = 120; c.height = 88; const ctx = c.getContext('2d');
  draw(ctx, cd, 6, 4, 108); return URLS[cd] = c.toDataURL();
}
// 화면 글자 안에 넣을 아이콘: 국기면 그림, 아니면 이모지 그대로
function html(icon, cls){ const cd = code(icon); const u = cd && url(cd); return u ? `<img class="flag ${cls || ''}" src="${u}" alt="${cd}">` : icon; }
root.Flags = { code, draw, url, html };
})(typeof window !== 'undefined' ? window : globalThis);
