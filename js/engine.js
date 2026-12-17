// 주사위 세계여행 — 규칙 엔진 (화면 없음)
// docs/sim.c를 옮긴 것. 상태와 결과만 계산하고, 결정이 필요하면 yield로 요청을 내보내요.
// 드라이버(컴퓨터 시뮬레이션 / 화면)가 요청에 답을 넣어 next(answer)로 돌려줘요.
//   - {type:'event', ev}      : 화면이 보여줄 일 (quiet 모드에선 안 나옴). 답은 없음.
//   - 그 밖의 type            : 플레이어의 결정. 답은 아래 각 요청 주석 참고.
(function(root){
'use strict';
const NT = 40;
const T = { START:0, CITY:1, KEY:2, TOUR:3, ISLAND:4, FUNDGET:5, SPACE:6, FUNDPAY:7 };
const LAYOUT = 'S C0 K C0 C0 T C1 K C1 C1 I C2 K C2 C2 T C3 C3 T C3 F C4 K C4 C4 T C5 K C5 C5 X C6 C6 K C6 T P C7 C7 C7'.split(' ');
const TT = [], TG = [];
LAYOUT.forEach((s, i) => {
  TG[i] = -1;
  const m = { S:T.START, C:T.CITY, K:T.KEY, T:T.TOUR, I:T.ISLAND, F:T.FUNDGET, X:T.SPACE, P:T.FUNDPAY };
  TT[i] = m[s[0]]; if (s[0] === 'C') TG[i] = +s[1];
});
const ISLAND = 10, SPACE = 30;

const TILES = [
  ['출발','🏁'],['하노이','🇻🇳'],['행운 카드','🍀'],['방콕','🇹🇭'],['싱가포르','🇸🇬'],['제주도','🍊'],
  ['카이로','🇪🇬'],['행운 카드','🍀'],['두바이','🇦🇪'],['이스탄불','🇹🇷'],['모래섬','🏝️'],
  ['상파울루','🇧🇷'],['행운 카드','🍀'],['부에노스아이레스','🇦🇷'],['리우','🇧🇷'],['부산','🌊'],
  ['시드니','🇦🇺'],['오클랜드','🇳🇿'],['경주','🏯'],['호놀룰루','🌺'],['저금통 깨기','🐷'],
  ['아테네','🇬🇷'],['행운 카드','🍀'],['로마','🇮🇹'],['마드리드','🇪🇸'],['강릉','☕'],
  ['베를린','🇩🇪'],['행운 카드','🍀'],['런던','🇬🇧'],['파리','🇫🇷'],['열기구 여행','🎈'],
  ['밴쿠버','🇨🇦'],['로스앤젤레스','🇺🇸'],['행운 카드','🍀'],['뉴욕','🗽'],['여수','🌉'],
  ['저금하기','🪙'],['베이징','🇨🇳'],['도쿄','🇯🇵'],['서울','🇰🇷']
].map(([name, icon], i) => ({ i, name, icon, type: TT[i], group: TG[i] }));
const GROUP_COLORS = ['#a3e635','#38bdf8','#f472b6','#fb923c','#a78bfa','#facc15','#34d399','#f87171'];

// 능력 20종. when: any(언제나), pre(굴리기 전), post(굴린 후), land(도착 시)
const ABILITIES = {
  fix:       { name:'주사위 고정', icon:'🎯', when:'pre',  desc:'주사위 1개 숫자를 내가 정해요', val:4.0 },
  three:     { name:'3개 굴리기', icon:'🎲', when:'pre',  desc:'주사위 3개 중 2개를 골라요', val:3.1 },
  space:     { name:'열기구 타기', icon:'🎈', when:'pre',  desc:'300 내고 열기구 칸으로', val:5.8 },
  rr1:       { name:'하나 다시', icon:'🔂', when:'post', desc:'주사위 1개를 다시 굴려요', val:6.5 },
  rr2:       { name:'둘 다 다시', icon:'🔁', when:'post', desc:'주사위 2개를 다시 굴려요', val:6.5 },
  adj:       { name:'한 칸 더', icon:'➕', when:'post', desc:'나온 숫자에 +1', val:8.4 },
  rev:       { name:'거꾸로', icon:'⏪', when:'post', desc:'작은 주사위만큼 뒤로 가요', val:7.3 },
  free:      { name:'통행료 감면', icon:'🛡️', when:'land', desc:'이번 통행료를 400까지 깎아요', val:6.7 },
  half:      { name:'반값 통행료', icon:'✂️', when:'land', desc:'이번 통행료 절반', val:3.8 },
  sale:      { name:'공짜 건설', icon:'🎁', when:'land', desc:'2바퀴째부터, 땅값 150 이상 도시를 공짜로', val:2.4 },
  turbo:     { name:'초고속 건설', icon:'🚀', when:'land', desc:'바퀴 제한 없이 호텔까지 지어요', val:4.5 },
  take:      { name:'싸게 인수', icon:'🤝', when:'land', desc:'남의 땅을 1.5배 값에 가져와요', val:3.8 },
  landbonus: { name:'땅 부자 보너스', icon:'🗺️', when:'any', desc:'내 땅 1곳당 +50', val:4.7 },
  trap:      { name:'함정', icon:'🪤', when:'any', desc:'내 땅 1곳 다음 통행료 ×3', val:4.1 },
  upg:       { name:'무료 증축', icon:'🏗️', when:'any', desc:'내 건물 1단계 공짜로 올리기', val:4.8 },
  sal3:      { name:'월급 3배', icon:'💰', when:'any', desc:'다음 출발 때 월급 3배', val:4.5 },
  cash:      { name:'긴급 자금', icon:'🆘', when:'any', desc:'바로 +300', val:4.6 },
  again:     { name:'한 번 더', icon:'🔄', when:'after', desc:'이번 차례에 한 번 더 굴려요', val:5.3 },
  swappos:   { name:'자리 바꾸기', icon:'🔀', when:'any', desc:'상대와 자리를 바꿔요', val:3.5, attack:true },
  swapland:  { name:'땅 교환', icon:'🔄', when:'any', desc:'내 땅과 상대 땅을 바꿔요', val:3.8, attack:true }
};
ABILITIES.swapland.icon = '🏳️';
const AB_IDS = Object.keys(ABILITIES);
const ANYTIME = ['cash','swapland','swappos','upg','trap','landbonus','sal3'];

const CARDS = {
  lotto:   { name:'복권 당첨', icon:'🎟️' },
  scholar: { name:'장학금', icon:'🎓' },
  repair:  { name:'자전거 수리비', icon:'🔧' },
  bday:    { name:'생일 축하!', icon:'🎂' },
  treat:   { name:'한턱 쏘기', icon:'🍕' },
  bldg:    { name:'건물 수리비', icon:'🧰' },
  fund:    { name:'저금통에 저금', icon:'🪙' },
  gostart: { name:'출발로 이동', icon:'🏁' },
  goisland:{ name:'모래섬으로', icon:'🏝️' },
  gospace: { name:'열기구 여행', icon:'🎈' },
  back3:   { name:'뒤로 3칸', icon:'↩️' },
  esc:     { name:'섬 탈출권', icon:'🛶' },
  freet:   { name:'통행료 면제권', icon:'🎫' },
  ability: { name:'능력 카드', icon:'✨' }
};

// ---- 시드 고정 랜덤 (sfc32) ----
function seedState(seed){
  let h = (seed >>> 0) ^ 0x9E3779B9;
  const st = [0x243F6A88 ^ h, 0x85A308D3 + h, 0x13198A2E ^ (h * 7), 0x03707344 + h * 13].map(x => x >>> 0);
  const g = { rs: st }; for (let k = 0; k < 20; k++) u32(g);
  return g.rs;
}
function u32(g){
  const s = g.rs; let a = s[0], b = s[1], c = s[2], d = s[3];
  const t = (a + b | 0) + d | 0; d = d + 1 | 0;
  a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0;
  s[0] = a; s[1] = b; s[2] = c; s[3] = d; return t >>> 0;
}
function rnd(g, n){ return Math.floor(u32(g) / 4294967296 * n); }
function d6(g){ return rnd(g, 6) + 1; }
const r10 = x => Math.floor(x / 10 + 0.5) * 10;

// ---- 새 게임 ----
// players: [{name, emoji, color, ai:true/false, smart?:bool, handicap?:number}]
function newGame(cfg, players, seed){
  const g = {
    cfg, seed: seed >>> 0, rs: seedState(seed >>> 0), n: players.length,
    p: players.map((pl, i) => ({
      name: pl.name || ('플레이어' + (i + 1)), emoji: pl.emoji || '🙂', color: pl.color || '#888',
      ai: !!pl.ai, smart: pl.smart != null ? !!pl.smart : !!pl.ai,
      cash: cfg.startCash + i * cfg.seatBonus + (pl.handicap || 0),
      pos: 0, alive: true, island: 0, space: false, laps: 0, esc: 0, freet: 0, hand: [], sal3: false,
      usedturn: false, turns: 0, used: {}, monoEver: {}
    })),
    owner: Array(NT).fill(-1), level: Array(NT).fill(-1), invested: Array(NT).fill(0), trap: Array(NT).fill(0),
    fund: 0, round: 0, elim: 0, deck: [], deckpos: Infinity, fest: -1, cur: -1, over: false, winner: -1, endReason: '',
    quiet: false, log: [], stats: { maxToll: 0, leadChanges: 0, late: 0, leader: -1 }
  };
  return g;
}

// ---- 계산 ----
const alivePlayers = g => g.p.filter(p => p.alive);
function infl(g){ return g.cfg.turnLimit ? 0 : g.cfg.inflation * Math.floor(g.round / 10); }
function pmult(g){ return 1 + (g.cfg.elimOn ? g.elim * g.cfg.elimAccel : 0) + infl(g); }
function isFinal(g){ return !!(g.cfg.turnLimit && g.cfg.finalStretch && g.round > g.cfg.turnLimit - 5); }
function tmult(g){ return g.cfg.tollMult * pmult(g) * (isFinal(g) ? g.cfg.finalMult : 1); }
function basePrice(g, pos){ return TT[pos] === T.CITY ? g.cfg.groupPrices[TG[pos]] : g.cfg.tourPrice; }
function landCost(g, pos){ return r10(basePrice(g, pos) * pmult(g)); }
function buildCost(g, pos, nl){ return r10(basePrice(g, pos) * g.cfg.buildMult[nl - 1] * pmult(g)); }
function ownsMono(g, o, grp){ for (let k = 0; k < NT; k++) if (TT[k] === T.CITY && TG[k] === grp && g.owner[k] !== o) return false; return true; }
function toll(g, pos){
  const o = g.owner[pos]; if (o < 0) return 0; const c = g.cfg; let v;
  if (TT[pos] === T.CITY) {
    v = r10(c.groupPrices[TG[pos]] * c.tollTable[g.level[pos]] * (TG[pos] < 3 ? c.cheapTollMult : 1));
    if (c.monoOn && ownsMono(g, o, TG[pos])) v *= c.monoMult;
  } else { let cnt = 0; for (let k = 0; k < NT; k++) if (TT[k] === T.TOUR && g.owner[k] === o) cnt++; v = c.tourToll * cnt; }
  if (c.festival && TT[pos] === T.CITY && TG[pos] === g.fest) v *= c.festMult;
  v *= tmult(g); if (g.trap[pos]) v *= c.ab.trapMult;
  if (c.tollCap > 0 && v > c.tollCap) v = c.tollCap;
  return r10(v);
}
function assets(g, i){ let a = g.p[i].cash; for (let k = 0; k < NT; k++) if (g.owner[k] === i) a += g.invested[k]; return a; }
function isLast(g, i){ const a = assets(g, i); for (let j = 0; j < g.n; j++) if (j !== i && g.p[j].alive && assets(g, j) < a) return false; return true; }
function isFirst(g, i){ const a = assets(g, i); for (let j = 0; j < g.n; j++) if (j !== i && g.p[j].alive && assets(g, j) > a) return false; return true; }
// 지을 수 있는 가장 높은 단계 (랜드마크 빼고). 바퀴 제한: 1바퀴째 집 · 2바퀴째 빌딩 · 3바퀴째부터 호텔
function maxLevel(g, i){
  const c = g.cfg, laps = g.p[i].laps;
  if (c.lapGate) return Math.min(3, laps + 1);
  return (c.firstLapLimit && laps === 0) ? 1 : 3;
}
const TOPLV = g => g.cfg.landmark ? 4 : 3;  // 랜드마크가 켜져 있으면 4단계
// 인수할 수 있나: 도시이고, 랜드마크가 아니고, 규칙이나 능력이 있을 때
function takeInfo(g, i, pos){
  const c = g.cfg, o = g.owner[pos];
  if (TT[pos] !== T.CITY || o < 0 || o === i || g.level[pos] >= 4) return null;
  const ab = canuse(g, i, 'take');
  if (!ab && !c.takeover) return null;
  return { ab, cost: r10(g.invested[pos] * (ab ? c.takeoverMult : c.takeBase)) };
}
function has(p, a){ return p.hand.indexOf(a) >= 0; }
function canuse(g, i, a){ const p = g.p[i]; return g.cfg.abilities && !p.usedturn && has(p, a); }
function reserve(g, i){ return g.p[i].smart ? g.cfg.aiReserve : 0; }
function ownedCount(g, i){ let n = 0; for (let k = 0; k < NT; k++) if (g.owner[k] === i) n++; return n; }

// 도착 칸 점수(컴퓨터 판단 + 화면 미리보기용)
function lscore(g, i, pos){
  const p = g.p[i];
  switch (TT[pos]) {
    case T.CITY: case T.TOUR: {
      const o = g.owner[pos];
      if (o < 0) return (p.cash - landCost(g, pos) >= reserve(g, i)) ? 0.6 * basePrice(g, pos) : 0;
      if (o === i) return (TT[pos] === T.CITY && g.level[pos] < TOPLV(g)) ? 0.4 * basePrice(g, pos) : 0;
      return -toll(g, pos);
    }
    case T.KEY: return 20; case T.FUNDGET: return g.fund; case T.FUNDPAY: return -g.cfg.fundPay;
    case T.ISLAND: return -120; case T.SPACE: return 80; default: return 0;
  }
}
function stable(g, i, from, dcount){
  const ls = []; for (let t = 2; t <= 12; t++) ls[t] = lscore(g, i, (from + t) % NT);
  const s = []; for (let a = 1; a <= 6; a++) { s[a] = []; for (let b = 1; b <= 6; b++) { let v = ls[a + b]; if (a === b) v = (dcount === 2) ? -150 : v + 40; s[a][b] = v; } }
  return s;
}
function ev36(s){ let t = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) t += s[a][b]; return t / 36; }

// 화면용: 이 칸에 도착하면 무슨 일이 생기나
function describeLanding(g, i, pos){
  const o = g.owner[pos], ty = TT[pos];
  if (ty === T.CITY || ty === T.TOUR) {
    if (o < 0) return { icon:'🛒', text:'살 수 있어요 ' + landCost(g, pos), good: true };
    if (o === i) return { icon:'🏠', text:'내 땅', good: true };
    return { icon:'💸', text:'통행료 ' + toll(g, pos), bad: true };
  }
  return ({
    [T.START]: { icon:'🏁', text:'출발' }, [T.KEY]: { icon:'🍀', text:'행운 카드' },
    [T.ISLAND]: { icon:'🏝️', text:'모래섬 (쉬어요)', bad: true }, [T.FUNDGET]: { icon:'🐷', text:'저금통 +' + g.fund, good: g.fund > 0 },
    [T.SPACE]: { icon:'🎈', text:'열기구 여행', good: true }, [T.FUNDPAY]: { icon:'🪙', text:'저금 -' + g.cfg.fundPay, bad: true }
  })[ty];
}

// ---- 이벤트 ----
function* emit(g, ev){
  if (g.quiet) return;
  g.log.push(ev);
  yield { type:'event', ev };
}
function use(g, i, a){
  const p = g.p[i]; const k = p.hand.indexOf(a); if (k >= 0) p.hand.splice(k, 1);
  p.used[a] = (p.used[a] || 0) + 1; p.usedturn = true;
}
function* useEv(g, i, a){ use(g, i, a); yield* emit(g, { t:'ability', p:i, ab:a }); }
function credit(g, to, amt){ if (to >= 0) g.p[to].cash += amt; else if (to === -2) g.fund += amt; }
function release(g, pos){ g.owner[pos] = -1; g.level[pos] = -1; g.invested[pos] = 0; g.trap[pos] = 0; }

// 돈 내기. 모자라면 긴급 자금 → 싼 땅부터 반값에 팔기 → 파산. 파산하면 false.
function* pay(g, i, amt, to, why){
  const p = g.p[i];
  if (g.cfg.debtMode) { p.cash -= amt; credit(g, to, amt); yield* emit(g, { t:'pay', p:i, to, amt, why }); return true; }
  if (p.cash < amt && g.cfg.abilities && has(p, 'cash')) { use(g, i, 'cash'); p.cash += g.cfg.ab.cash; yield* emit(g, { t:'ability', p:i, ab:'cash' }); }
  // 다 팔아도 모자라면 그냥 다 팔고(파산), 아니면 팔 땅을 고르게 해요
  let worth = p.cash; for (let k = 0; k < NT; k++) if (g.owner[k] === i) worth += Math.floor(g.invested[k] / 2);
  while (p.cash < amt) {
    let best = -1; for (let k = 0; k < NT; k++) if (g.owner[k] === i && (best < 0 || g.invested[k] < g.invested[best])) best = k;
    if (best < 0) break;
    if (worth >= amt) {
      // 요청 {type:'sell', p, need, options:[칸], cheap} → 팔 칸 번호
      const options = []; for (let k = 0; k < NT; k++) if (g.owner[k] === i) options.push(k);
      const a = yield { type:'sell', p:i, need: amt - p.cash, amt, options, cheap: best, why };
      if (options.includes(a)) best = a;
    }
    const got = Math.floor(g.invested[best] / 2); p.cash += got; release(g, best);
    yield* emit(g, { t:'sell', p:i, pos:best, amt:got });
  }
  if (p.cash >= amt) { p.cash -= amt; credit(g, to, amt); yield* emit(g, { t:'pay', p:i, to, amt, why }); return true; }
  credit(g, to, p.cash); p.cash = 0; p.alive = false; p.island = 0; p.space = false; g.elim++;
  for (let k = 0; k < NT; k++) if (g.owner[k] === i) release(g, k);
  yield* emit(g, { t:'bankrupt', p:i, to });
  return false;
}
function updateMono(g, i){ for (let gr = 0; gr < 8; gr++) if (ownsMono(g, i, gr)) g.p[i].monoEver[gr] = 1; }

// ---- 능력 얻기 ----
// 요청 {type:'gain', p, offer:[id], hand:[id], max} → 답 {pick:id|null, discard:id|null}
function* gain(g, i){
  const c = g.cfg; if (!c.abilities) return;
  const pool = AB_IDS.filter(a => !(c.abilityOff || []).includes(a) && (c.attack || !ABILITIES[a].attack));
  const n = pool.length; if (n === 0) return;
  const nd = Math.min(n, (c.lastPick4 && g.round > 0 && isLast(g, i)) ? 4 : 3);
  for (let k = 0; k < nd; k++) { const j = k + rnd(g, n - k); const t = pool[k]; pool[k] = pool[j]; pool[j] = t; }
  const offer = pool.slice(0, nd);
  const rpick = offer[rnd(g, nd)];  // 아무렇게나 고르는 컴퓨터용
  const p = g.p[i];
  const ans = (yield { type:'gain', p:i, offer, hand: p.hand.slice(), max: c.holdMax, rpick }) || {};
  const pick = offer.includes(ans.pick) ? ans.pick : null;
  if (!pick) { yield* emit(g, { t:'gainSkip', p:i }); return; }
  if (p.hand.length >= c.holdMax) {
    const d = p.hand.includes(ans.discard) ? ans.discard : p.hand[0];
    p.hand.splice(p.hand.indexOf(d), 1);
  }
  p.hand.push(pick);
  yield* emit(g, { t:'gain', p:i, ab:pick });
}

function* passStart(g, i){
  const p = g.p[i], c = g.cfg; let s = c.salary; const parts = [];
  if (c.lastBonus && isLast(g, i)) { s += c.lastBonus; parts.push('last'); }
  if (c.leadTax && isFirst(g, i)) { const t = Math.trunc(s * c.leadTax / 100); s -= t; g.fund += t; if (t) parts.push('lead'); }
  if (p.sal3) { s *= c.ab.salMult; p.sal3 = false; parts.push('triple'); }
  p.cash += s; p.laps++;
  yield* emit(g, { t:'salary', p:i, amt:s, parts });
  if (p.laps % c.abilityEvery === 0) yield* gain(g, i);
}
function* fwd(g, i, steps){
  const p = g.p[i], from = p.pos; p.pos += steps; let passed = false;
  if (p.pos >= NT) { p.pos -= NT; passed = true; }
  yield* emit(g, { t:'move', p:i, from, to:p.pos, steps });
  if (passed) yield* passStart(g, i);
}
function* fwdTo(g, i, dest){ yield* fwd(g, i, (dest - g.p[i].pos + NT) % NT); }
function* jump(g, i, dest, kind){ const from = g.p[i].pos; g.p[i].pos = dest; yield* emit(g, { t:'jump', p:i, from, to:dest, kind }); }

// ---- 사기·짓기 ----
// 요청 {type:'buy', p, pos, isnew, maxl, canTurbo, canSale} → 답 {target:-1..3, turbo, sale, reserve}
function* buyBuild(g, i, pos, isnew){
  const p = g.p[i], c = g.cfg;
  if (TT[pos] === T.TOUR && !isnew) return;
  if (TT[pos] === T.CITY && !isnew && g.level[pos] >= TOPLV(g)) return;
  let maxl = TT[pos] === T.TOUR ? 0 : maxLevel(g, i);
  // 랜드마크: 이미 호텔이 있는 내 땅에 다시 오면 지을 수 있어요
  if (TT[pos] === T.CITY && c.landmark && !isnew && g.level[pos] === 3) maxl = 4;
  const canTurbo = TT[pos] === T.CITY && maxl < 3 && canuse(g, i, 'turbo');
  const canSale = TT[pos] === T.CITY && canuse(g, i, 'sale') && c.groupPrices[TG[pos]] >= c.ab.saleMinPrice && (isnew || g.level[pos] < 3);
  const ans = (yield { type:'buy', p:i, pos, isnew, maxl, canTurbo, canSale }) || {};
  const res = ans.reserve || 0;
  if (ans.turbo && canTurbo) { yield* useEv(g, i, 'turbo'); maxl = 3; }
  let disc = 1;
  if (ans.sale && canSale && maxl >= 3 && (isnew || g.level[pos] < 3)) { yield* useEv(g, i, 'sale'); disc = 0; }
  const tgt = Math.min(ans.target == null ? -1 : ans.target, disc ? maxl : 3);
  if (isnew) {
    if (tgt < 0) return;
    const cost = r10(landCost(g, pos) * disc); if (p.cash - cost < res) return;
    p.cash -= cost; g.owner[pos] = i; g.level[pos] = 0; g.invested[pos] = cost;
    yield* emit(g, { t:'buy', p:i, pos, level:0, amt:cost });
  }
  while (g.level[pos] < tgt) {
    const cost = r10(buildCost(g, pos, g.level[pos] + 1) * disc); if (p.cash - cost < res) break;
    p.cash -= cost; g.level[pos]++; g.invested[pos] += cost;
    yield* emit(g, { t:'build', p:i, pos, level:g.level[pos], amt:cost });
  }
  updateMono(g, i);
}

// ---- 행운 카드 ----
function nextCard(g){
  if (g.deckpos >= g.deck.length) {
    g.deck = g.cfg.deck.slice();
    for (let k = g.deck.length - 1; k > 0; k--) { const j = rnd(g, k + 1); const t = g.deck[k]; g.deck[k] = g.deck[j]; g.deck[j] = t; }
    g.deckpos = 0;
  }
  return g.deck[g.deckpos++];
}
function* applyCard(g, i, depth, card){
  const p = g.p[i], cc = g.cfg.cards;
  yield* emit(g, { t:'card', p:i, card });
  switch (card) {
    case 'lotto': p.cash += cc.lotto; yield* emit(g, { t:'gainCash', p:i, amt:cc.lotto }); break;
    case 'scholar': p.cash += cc.scholar; yield* emit(g, { t:'gainCash', p:i, amt:cc.scholar }); break;
    case 'repair': yield* pay(g, i, cc.repair, -1, 'card'); break;
    case 'bday': for (let j = 0; j < g.n; j++) if (j !== i && g.p[j].alive) yield* pay(g, j, cc.bday, i, 'bday'); break;
    case 'treat': for (let j = 0; j < g.n; j++) if (j !== i && g.p[j].alive && p.alive) yield* pay(g, i, cc.treat, j, 'treat'); break;
    case 'bldg': { let lv = 0; for (let k = 0; k < NT; k++) if (g.owner[k] === i && TT[k] === T.CITY) lv += g.level[k]; if (lv) yield* pay(g, i, cc.bldg * lv, -1, 'card'); } break;
    case 'fund': yield* pay(g, i, cc.fund, -2, 'fund'); break;
    case 'gostart': yield* fwdTo(g, i, 0); break;
    case 'goisland': yield* jump(g, i, ISLAND, 'island'); p.island = g.cfg.islandTurns; break;
    case 'gospace': yield* fwdTo(g, i, SPACE); p.space = true; break;
    case 'back3': { const from = p.pos; p.pos = (p.pos + NT - 3) % NT; yield* emit(g, { t:'move', p:i, from, to:p.pos, steps:-3 }); if (depth < 3) yield* resolve(g, i, depth + 1); } break;
    case 'esc': p.esc++; break;
    case 'freet': p.freet++; break;
    case 'ability': yield* gain(g, i); break;
  }
}

// ---- 칸 효과 ----
// 통행료 요청 {type:'toll', p, pos, toll, canFree, canHalf} → 답 'free'|'half'|null
// 인수 요청 {type:'takeover', p, pos, cost} → 답 true/false
function* resolve(g, i, depth){
  const p = g.p[i], pos = p.pos;
  yield* emit(g, { t:'land', p:i, pos });
  switch (TT[pos]) {
    case T.CITY: case T.TOUR: {
      const o = g.owner[pos];
      if (o < 0) yield* buyBuild(g, i, pos, true);
      else if (o === i) yield* buyBuild(g, i, pos, false);
      else {
        let tl = toll(g, pos);
        if (tl > g.stats.maxToll) g.stats.maxToll = tl;
        // 요청 {type:'ticket', p, pos, toll} → true면 통행료 면제권 사용
        let usedTicket = false;
        if (p.freet > 0 && tl >= 100 && (yield { type:'ticket', p:i, pos, toll:tl }) !== false) { p.freet--; usedTicket = true; yield* emit(g, { t:'ticket', p:i, amt:tl, pos }); tl = 0; }
        if (!usedTicket) {
          const canFree = canuse(g, i, 'free'), canHalf = canuse(g, i, 'half');
          if (canFree || canHalf) {
            const a = yield { type:'toll', p:i, pos, toll:tl, canFree, canHalf };
            if (a === 'free' && canFree) { yield* useEv(g, i, 'free'); const fc = g.cfg.ab.free; tl = tl > fc ? tl - fc : 0; }
            else if (a === 'half' && canHalf) { yield* useEv(g, i, 'half'); tl = r10(tl * 0.5); }
          }
        }
        const trapped = g.trap[pos]; g.trap[pos] = 0;
        if (tl > 0 && !(yield* pay(g, i, tl, o, trapped ? 'trap' : 'toll'))) return;
        const ti = g.owner[pos] === o && p.alive ? takeInfo(g, i, pos) : null;
        if (ti) {
          const cost = ti.cost;
          if (p.cash >= cost && (yield { type:'takeover', p:i, pos, cost, owner:o, ability: ti.ab })) {
            if (p.cash - cost >= 0) {
              if (ti.ab) yield* useEv(g, i, 'take');
              p.cash -= cost; g.p[o].cash += cost; g.owner[pos] = i; g.invested[pos] = cost; g.trap[pos] = 0;
              yield* emit(g, { t:'takeover', p:i, from:o, pos, amt:cost });
              updateMono(g, i);
              yield* buyBuild(g, i, pos, false);
            }
          }
        }
      }
    } break;
    case T.KEY: yield* applyCard(g, i, depth, nextCard(g)); break;
    case T.FUNDPAY: yield* pay(g, i, g.cfg.fundPay, -2, 'fund'); break;
    case T.FUNDGET: { const f = g.fund; p.cash += f; g.fund = 0; yield* emit(g, { t:'fundGet', p:i, amt:f }); } break;
    case T.ISLAND: p.island = g.cfg.islandTurns; yield* emit(g, { t:'island', p:i }); break;
    case T.SPACE: p.space = true; break;
  }
}

// ---- 언제나 쓰는 능력 ----
function anytimeOptions(g, i){
  const p = g.p[i]; if (!g.cfg.abilities || p.usedturn) return [];
  return ANYTIME.filter(a => has(p, a));
}
// 요청 {type:'anytime', p, options} → 답 {ab, t, m, j} (null = 안 씀)
function* applyAnytime(g, i, ans){
  const p = g.p[i]; if (!ans || !ans.ab || !canuse(g, i, ans.ab)) return false;
  const c = g.cfg;
  switch (ans.ab) {
    case 'cash': yield* useEv(g, i, 'cash'); p.cash += c.ab.cash; yield* emit(g, { t:'gainCash', p:i, amt:c.ab.cash }); return true;
    case 'sal3': yield* useEv(g, i, 'sal3'); p.sal3 = true; return true;
    case 'landbonus': { const n = ownedCount(g, i); yield* useEv(g, i, 'landbonus'); p.cash += c.ab.landBonus * n; yield* emit(g, { t:'gainCash', p:i, amt:c.ab.landBonus * n }); return true; }
    case 'trap': { const t = ans.t; if (g.owner[t] !== i || g.trap[t]) return false; yield* useEv(g, i, 'trap'); g.trap[t] = 1; yield* emit(g, { t:'trap', p:i, pos:t }); return true; }
    case 'upg': { const t = ans.t; if (g.owner[t] !== i || TT[t] !== T.CITY || g.level[t] >= maxLevel(g, i)) return false;
      yield* useEv(g, i, 'upg'); g.level[t]++; g.invested[t] += buildCost(g, t, g.level[t]); updateMono(g, i);
      yield* emit(g, { t:'build', p:i, pos:t, level:g.level[t], amt:0 }); return true; }
    case 'swappos': { const j = ans.j; if (j == null || j === i || !g.p[j] || !g.p[j].alive || g.p[j].island || p.island) return false;
      yield* useEv(g, i, 'swappos'); const t = p.pos; p.pos = g.p[j].pos; g.p[j].pos = t; yield* emit(g, { t:'swappos', p:i, j }); return true; }
    case 'swapland': { const t = ans.t, m = ans.m, o = g.owner[t];
      if (o < 0 || o === i || TT[t] !== T.CITY || g.level[t] >= 3 || g.owner[m] !== i || TT[m] !== T.CITY) return false;
      const diff = Math.max(0, g.invested[t] - g.invested[m]); if (p.cash < diff) return false;
      yield* useEv(g, i, 'swapland'); p.cash -= diff; g.p[o].cash += diff; g.owner[t] = i; g.owner[m] = o; g.trap[t] = g.trap[m] = 0;
      updateMono(g, i); updateMono(g, o); yield* emit(g, { t:'swapland', p:i, j:o, t1:t, t2:m, amt:diff }); return true; }
  }
  return false;
}

// ---- 한 차례 ----
// 요청:
//  {type:'island', p, canTicket, canPay}        → 'ticket'|'pay'|'roll'
//  {type:'spaceDest', p}                        → 칸 번호 (30 제외)
//  {type:'pre', p, options, dcount}             → 'fix'|'three'|'space'|null   (굴리기 버튼)
//  {type:'fixValue', p, a, dcount}              → 1~6
//  {type:'threePick', p, dice:[a,b,c], dcount}  → [x,y] (dice 안의 두 인덱스)
//  {type:'post', p, a, b, options, dcount}      → {ab:'rr1'|'rr2'|'adj'|'rev', keep:0|1}|null
//  {type:'again', p}                            → true/false
function* takeTurn(g, i){
  const p = g.p[i], c = g.cfg; p.usedturn = false; p.turns++; g.cur = i;
  yield* emit(g, { t:'turn', p:i });
  const opts = anytimeOptions(g, i);
  if (opts.length) {
    const a = yield { type:'anytime', p:i, options:opts };
    yield* applyAnytime(g, i, a);
  }
  if (!p.alive) return;
  if (p.island > 0) {
    const canPay = c.islandPay > 0 && p.cash >= c.islandPay;
    const a = yield { type:'island', p:i, canTicket: p.esc > 0, canPay, left: p.island };
    if (a === 'ticket' && p.esc > 0) { p.esc--; p.island = 0; yield* emit(g, { t:'escape', p:i, how:'ticket' }); }
    else if (a === 'pay' && canPay) { p.cash -= c.islandPay; p.island = 0; yield* emit(g, { t:'escape', p:i, how:'pay', amt:c.islandPay }); }
    else {
      const x = d6(g), y = d6(g);
      yield* emit(g, { t:'dice', p:i, a:x, b:y, island:true });
      if (x === y) { p.island = 0; yield* emit(g, { t:'escape', p:i, how:'double' }); yield* fwd(g, i, x + y); yield* resolve(g, i, 0); }
      else { p.island--; yield* emit(g, { t:'stay', p:i, left:p.island }); }
      return;
    }
  }
  if (p.space) {
    let d = yield { type:'spaceDest', p:i };
    if (!(d >= 0 && d < NT) || d === SPACE) d = 0;
    p.space = false; yield* emit(g, { t:'fly', p:i, to:d });
    yield* fwdTo(g, i, d); yield* resolve(g, i, 0); return;
  }
  let dcount = 0;
  for (;;) {
    const preOpts = (c.abilities && !p.usedturn) ? ['fix','three','space'].filter(a => has(p, a) && (a !== 'space' || p.cash >= c.ab.space)) : [];
    const pre = yield { type:'pre', p:i, options:preOpts, dcount };
    if (pre === 'space' && preOpts.includes('space')) {
      yield* useEv(g, i, 'space'); p.cash -= c.ab.space; yield* fwdTo(g, i, SPACE); p.space = true; return;
    }
    let a = d6(g), b = d6(g);
    if (pre === 'fix' && preOpts.includes('fix')) {
      yield* useEv(g, i, 'fix');
      const v = yield { type:'fixValue', p:i, a, dcount };
      b = (v >= 1 && v <= 6) ? v | 0 : b;
    } else if (pre === 'three' && preOpts.includes('three')) {
      yield* useEv(g, i, 'three');
      const d3 = [a, b, d6(g)];
      const pk = (yield { type:'threePick', p:i, dice:d3, dcount }) || [0, 1];
      a = d3[pk[0]]; b = d3[pk[1]];
    }
    yield* emit(g, { t:'dice', p:i, a, b });
    let steps = a + b, back = false, dbl = a === b;
    const postOpts = (c.abilities && !p.usedturn) ? ['rr1','rr2','adj','rev'].filter(x => has(p, x)) : [];
    if (postOpts.length) {
      const ans = yield { type:'post', p:i, a, b, options:postOpts, dcount };
      if (ans && postOpts.includes(ans.ab)) {
        yield* useEv(g, i, ans.ab);
        if (ans.ab === 'rr1') { if (ans.keep === 0) b = d6(g); else a = d6(g); steps = a + b; dbl = a === b; yield* emit(g, { t:'dice', p:i, a, b, re:true }); }
        else if (ans.ab === 'rr2') { a = d6(g); b = d6(g); steps = a + b; dbl = a === b; yield* emit(g, { t:'dice', p:i, a, b, re:true }); }
        else if (ans.ab === 'adj') steps += 1;
        else if (ans.ab === 'rev') back = true;
      }
    }
    if (dbl) { dcount++; if (dcount === 3) { yield* emit(g, { t:'triple', p:i }); yield* jump(g, i, ISLAND, 'island'); p.island = c.islandTurns; return; } }
    if (back) { const from = p.pos; const n = Math.min(a, b); p.pos = (p.pos - n + NT) % NT; yield* emit(g, { t:'move', p:i, from, to:p.pos, steps:-n }); }
    else yield* fwd(g, i, steps);
    yield* resolve(g, i, 0);
    if (!p.alive || p.island || p.space) break;
    if (dbl) { yield* emit(g, { t:'doubleAgain', p:i }); continue; }
    if (canuse(g, i, 'again')) {
      if (yield { type:'again', p:i }) { yield* useEv(g, i, 'again'); dcount = 0; continue; }
    }
    break;
  }
}

// ---- 게임 전체 ----
function* play(g){
  const c = g.cfg;
  for (let i = 0; i < g.n; i++) yield* gain(g, i);
  let alive = g.n;
  for (g.round = 1; g.round <= c.maxRounds; g.round++) {
    if (c.festival && g.round >= c.festStart && (g.round - c.festStart) % c.festRounds === 0) {
      g.fest = rnd(g, 8); yield* emit(g, { t:'fest', grp:g.fest });
    }
    yield* emit(g, { t:'round', r:g.round });
    for (let i = 0; i < g.n; i++) {
      if (g.p[i].alive) yield* takeTurn(g, i);
      alive = alivePlayers(g).length; if (alive <= 1) break;
    }
    let bl = -1, ba = -Infinity;
    for (let j = 0; j < g.n; j++) if (g.p[j].alive) { const a = assets(g, j); if (a > ba) { ba = a; bl = j; } }
    const st = g.stats;
    if (st.leader >= 0 && bl !== st.leader) { st.leadChanges++; if (c.turnLimit && g.round > c.turnLimit - 5) st.late++; }
    st.leader = bl;
    if (alive <= 1) { g.endReason = 'last'; break; }
    if (c.turnLimit && g.round >= c.turnLimit) { g.endReason = 'limit'; break; }
  }
  if (!g.endReason) g.endReason = 'cap';
  g.ranking = rank(g); g.winner = g.ranking[0]; g.over = true; g.cur = -1;
  yield* emit(g, { t:'end', winner:g.winner });
}
function rank(g){
  return g.p.map((p, i) => i).sort((x, y) => {
    const px = g.p[x], py = g.p[y];
    if (px.alive !== py.alive) return px.alive ? -1 : 1;
    const ax = assets(g, x), ay = assets(g, y);
    if (ax !== ay) return ay - ax;
    if (px.cash !== py.cash) return py.cash - px.cash;
    return x - y;
  });
}

root.Engine = {
  NT, T, TT, TG, TILES, GROUP_COLORS, ABILITIES, AB_IDS, ANYTIME, CARDS, ISLAND, SPACE,
  newGame, play, rnd, d6, r10,
  toll, landCost, buildCost, assets, takeInfo, TOPLV, isLast, isFirst, maxLevel, canuse, has, reserve, ownsMono, ownedCount,
  lscore, stable, ev36, describeLanding, anytimeOptions, isFinal, pmult, tmult, rank
};
})(typeof window !== 'undefined' ? window : globalThis);
