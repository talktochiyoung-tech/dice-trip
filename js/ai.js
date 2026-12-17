// 컴퓨터 플레이어 — docs/sim.c의 판단 로직을 그대로 옮김 (smart = 계산해서 쓰는 컴퓨터).
(function(root){
'use strict';
const E = root.Engine;
const TH = 60;
const thr = (g, i) => g.p[i].smart ? TH : -1e9;

function answer(g, req){
  const i = req.p, p = g.p[i], c = g.cfg;
  switch (req.type) {
    case 'gain': {
      let pick = req.rpick;
      if (p.smart) { pick = req.offer[0]; for (const a of req.offer) if (E.ABILITIES[a].val > E.ABILITIES[pick].val) pick = a; }
      return { pick, discard: req.hand[0] };
    }
    case 'anytime': return anytime(g, i);
    case 'island':
      if (req.canTicket) return 'ticket';
      if (req.canPay && p.cash >= c.islandPay + 800) return 'pay';
      return 'roll';
    case 'spaceDest': {
      let best = 0, bs = -1e9;
      for (let d = 0; d < E.NT; d++) { if (d === E.SPACE) continue; let v = E.lscore(g, i, d); if (d <= p.pos) v += c.salary; if (v > bs) { bs = v; best = d; } }
      return best;
    }
    case 'pre': {
      if (!req.options.length) return null;
      const s = E.stable(g, i, p.pos, req.dcount); const ev = E.ev36(s); let bg = thr(g, i), pre = null;
      if (req.options.includes('fix')) { let t = 0; for (let a = 1; a <= 6; a++) { let m = -1e9; for (let b = 1; b <= 6; b++) if (s[a][b] > m) m = s[a][b]; t += m; } t /= 6; if (t - ev > bg) { bg = t - ev; pre = 'fix'; } }
      if (req.options.includes('three')) { let t = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let d = 1; d <= 6; d++) { let m = s[a][b]; if (s[a][d] > m) m = s[a][d]; if (s[b][d] > m) m = s[b][d]; t += m; } t /= 216; if (t - ev > bg) { bg = t - ev; pre = 'three'; } }
      if (!pre && req.options.includes('space') && ev < -100 && p.cash - c.ab.space >= E.reserve(g, i)) pre = 'space';
      return pre;
    }
    case 'fixValue': {
      const s = E.stable(g, i, p.pos, req.dcount); let bb = 1;
      for (let x = 1; x <= 6; x++) if (s[req.a][x] > s[req.a][bb]) bb = x; return bb;
    }
    case 'threePick': {
      const s = E.stable(g, i, p.pos, req.dcount); const [a, b, d] = req.dice;
      let m = s[a][b], r = [0, 1];
      if (s[a][d] > m) { m = s[a][d]; r = [0, 2]; }
      if (s[b][d] > m) { m = s[b][d]; r = [1, 2]; }
      return r;
    }
    case 'post': {
      const s = E.stable(g, i, p.pos, req.dcount); const { a, b } = req; const steps = a + b, dbl = a === b;
      const sn = s[a][b]; let bg = thr(g, i), opt = null, keep = 0;
      if (req.options.includes('rr1')) { let ka = 0, kb = 0; for (let x = 1; x <= 6; x++) { ka += s[a][x]; kb += s[x][b]; } ka /= 6; kb /= 6; const m = Math.max(ka, kb); if (m - sn > bg) { bg = m - sn; opt = 'rr1'; keep = ka >= kb ? 0 : 1; } }
      if (req.options.includes('rr2')) { const e = E.ev36(s); if (e - sn > bg) { bg = e - sn; opt = 'rr2'; } }
      if (req.options.includes('adj')) { let m = E.lscore(g, i, (p.pos + steps + 1) % E.NT); if (dbl) m += (req.dcount === 2) ? 0 : 40; if (dbl && req.dcount === 2) m = -150; if (m - sn > bg) { bg = m - sn; opt = 'adj'; } }
      if (req.options.includes('rev')) { let m = E.lscore(g, i, (p.pos - Math.min(a, b) + E.NT) % E.NT); if (dbl) m = (req.dcount === 2) ? -150 : m + 40; if (m - sn > bg) { bg = m - sn; opt = 'rev'; } }
      return opt ? { ab: opt, keep } : null;
    }
    case 'again': return E.ev36(E.stable(g, i, p.pos, 0)) > 0;
    case 'buy': {
      const res = E.reserve(g, i), pos = req.pos;
      let maxl = req.maxl, turbo = false, sale = false;
      if (req.canTurbo) {
        let tot = req.isnew ? E.landCost(g, pos) : 0; const lv = req.isnew ? 0 : g.level[pos];
        for (let l = lv + 1; l <= 3; l++) tot += E.buildCost(g, pos, l);
        if (lv < 3 && p.cash - tot >= res) { turbo = true; maxl = 3; }
      }
      if (!turbo && req.canSale && maxl === 3 && (req.isnew || g.level[pos] < maxl)) sale = true;
      return { target: maxl, turbo, sale, reserve: res };
    }
    case 'toll': {
      const lim = p.smart ? 150 : 1;
      if (req.canFree && (req.toll >= lim || req.toll > p.cash)) return 'free';
      if (req.canHalf && req.toll >= lim) return 'half';
      return null;
    }
    case 'takeover': {
      // 능력으로 싸게 살 때는 예전처럼. 기본 인수(2배)는 같은 색을 다 모으게 되거나 통행료가 클 때만
      if (req.ability) return g.invested[req.pos] >= (p.smart ? 100 : 0) && p.cash - req.cost >= E.reserve(g, i);
      if (!p.smart) return p.cash - req.cost >= 0 && (g.round + req.pos) % 4 === 0;
      if (p.cash - req.cost < E.reserve(g, i) * 2) return false;
      const gr = E.TG[req.pos]; let mine = 0, all = 0;
      for (let k = 0; k < E.NT; k++) if (E.TT[k] === E.T.CITY && E.TG[k] === gr) { all++; if (g.owner[k] === i) mine++; }
      return mine === all - 1 || g.level[req.pos] >= 2;
    }
    case 'ticket': return true;
    case 'sell': return req.cheap;
  }
  return null;
}

function anytime(g, i){
  const p = g.p[i], c = g.cfg, has = a => E.canuse(g, i, a);
  if (has('cash') && p.cash < 200) return { ab:'cash' };
  if (p.smart && p.hand.length < c.holdMax) return null;
  const RES = E.reserve(g, i);
  if (has('swapland')) {
    for (let t = 0; t < E.NT; t++) {
      const o = g.owner[t]; if (o < 0 || o === i || E.TT[t] !== E.T.CITY || g.level[t] >= 3) continue;
      const gr = E.TG[t]; let mine = 0; for (let k = 0; k < E.NT; k++) if (E.TT[k] === E.T.CITY && E.TG[k] === gr && g.owner[k] === i) mine++;
      if (mine !== 2) continue;
      let m = -1; for (let k = 0; k < E.NT; k++) if (g.owner[k] === i && E.TT[k] === E.T.CITY && E.TG[k] !== gr && !E.ownsMono(g, i, E.TG[k]) && (m < 0 || g.invested[k] < g.invested[m])) m = k;
      if (m < 0) continue; const diff = Math.max(0, g.invested[t] - g.invested[m]);
      if (p.cash - diff < RES) continue;
      return { ab:'swapland', t, m };
    }
  }
  if (has('swappos') && !p.island) {
    const mine = E.ev36(E.stable(g, i, p.pos, 0)); let bj = -1, bg = thr(g, i);
    for (let j = 0; j < g.n; j++) if (j !== i && g.p[j].alive && !g.p[j].island) { const e = E.ev36(E.stable(g, i, g.p[j].pos, 0)) - mine; if (e > bg) { bg = e; bj = j; } }
    if (bj >= 0) return { ab:'swappos', j: bj };
  }
  if (has('upg')) {
    let best = -1; const ml = E.maxLevel(g, i);
    for (let k = 0; k < E.NT; k++) if (g.owner[k] === i && E.TT[k] === E.T.CITY && g.level[k] < ml && (best < 0 || c.groupPrices[E.TG[k]] > c.groupPrices[E.TG[best]])) best = k;
    if (best >= 0) return { ab:'upg', t: best };
  }
  if (has('trap')) {
    let best = -1, bt = 0; for (let k = 0; k < E.NT; k++) if (g.owner[k] === i && !g.trap[k]) { const t = E.toll(g, k); if (t > bt) { bt = t; best = k; } }
    if (best >= 0 && bt >= 100) return { ab:'trap', t: best };
  }
  if (has('landbonus') && E.ownedCount(g, i) >= 4) return { ab:'landbonus' };
  if (has('sal3')) return { ab:'sal3' };
  if (has('cash')) return { ab:'cash' };
  return null;
}

// 화면 없이 한 판 끝까지 (테스트용)
function runQuiet(g){
  g.quiet = true;
  const it = E.play(g); let r = it.next();
  while (!r.done) r = it.next(answer(g, r.value));
  return g;
}
root.AI = { answer, runQuiet };
})(typeof window !== 'undefined' ? window : globalThis);
