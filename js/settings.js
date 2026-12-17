// 주사위 세계여행 — 모든 숫자는 여기 설정 하나에 모여 있어요.
// 프리셋은 기본값 위에 바뀐 값만 덮어써요. '내 프리셋'은 localStorage에 저장돼요.
(function(root){
'use strict';
const DEFAULTS = {
  startCash: 2000,        // 시작 자금
  seatBonus: 150,         // 뒤 순서 보너스 (1명당)
  salary: 200,            // 월급
  turnLimit: 20,          // 0 = 끔
  maxRounds: 300,         // 턴 제한이 꺼져 있을 때 안전장치
  firstLapLimit: true,    // 첫 바퀴엔 땅+집까지만 (lapGate가 꺼져 있을 때)
  lapGate: true,          // 바퀴마다 한 단계: 1바퀴째 집 · 2바퀴째 빌딩 · 3바퀴째부터 호텔
  landmark: true,         // 🏛️ 호텔 위에 랜드마크 (인수 안 됨)
  takeover: true,         // 🤝 통행료를 낸 뒤 남의 땅을 사 오기 (랜드마크 빼고)
  takeBase: 2.0,          // 인수 값 = 그 땅에 들인 돈 × 이 배율 ('싸게 인수' 능력은 takeoverMult)
  abilities: true,
  abilityEvery: 1,        // 몇 바퀴마다 능력
  attack: true,           // ⚔️ 상대 대상 능력
  holdMax: 2,
  islandTurns: 3,
  islandPay: 100,         // 0 = 돈 내고 탈출 끔
  finalStretch: true, finalMult: 1.5,
  monoOn: true, monoMult: 1.5,
  elimOn: true, elimAccel: 0.5,
  inflation: 0.2,         // 턴 제한이 꺼져 있을 때 10라운드마다
  tollMult: 1.0, tollCap: 1500,
  cheapTollMult: 1.0,     // 1~3그룹 통행료 배율 (미확정 항목)
  groupPrices: [40, 60, 80, 100, 120, 150, 180, 220],
  buildMult: [0.5, 1.0, 1.5, 2.5],        // 집, 빌딩, 호텔, 랜드마크 건설비 (땅값 배율)
  tollTable: [0.3, 1.0, 2.0, 3.5, 5.5],   // 땅, 집, 빌딩, 호텔, 랜드마크 통행료
  tourPrice: 150, tourToll: 80,
  fundPay: 150,
  takeoverMult: 1.5,
  leadTax: 100,           // 1등 월급 기부 %
  lastBonus: 100,         // 꼴찌 월급 보너스
  lastPick4: true,        // 꼴찌는 4장 중 고르기
  festival: true, festMult: 2.0, festRounds: 5, festStart: 6,
  debtMode: false,        // 빚 허용 (탈락 없음)
  aiReserve: 200,         // 컴퓨터가 남겨 두는 돈
  abilityOff: [],         // 끈 능력 id
  cards: { lotto: 200, scholar: 100, repair: 100, bday: 50, treat: 50, bldg: 30, fund: 150 },
  deck: ['lotto','lotto','scholar','repair','bday','treat','bldg','fund','gostart','goisland','gospace','back3','esc','esc','freet','freet','ability','ability'],
  ab: { space: 300, free: 400, cash: 300, landBonus: 50, salMult: 3, trapMult: 3, saleMinPrice: 150 },
  voice: false,
  speed: 1
};
const PRESETS = {
  official: { label: '정식', icon: '🏆', desc: '20라운드 · 시뮬레이션으로 맞춘 기본 규칙', set: {} },
  quick:    { label: '빠른 게임', icon: '⚡', desc: '15라운드 · 시작 1,500 · 통행료 ×1.5', set: { startCash: 1500, turnLimit: 15, tollMult: 1.5 } },
  kid6:     { label: '6살 모드', icon: '🧸', desc: '15라운드 · 빚 허용(탈락 없음) · ⚔️ 능력·인수 끔 · 음성', set: { turnLimit: 15, attack: false, debtMode: true, elimOn: false, voice: true, takeover: false } },
  mine:     { label: '내 프리셋', icon: '⭐', desc: '내가 저장한 설정', set: null }
};
const KEY = 'dicetrip.mypreset';
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function merge(base, over){
  const r = clone(base);
  for (const k in (over || {})) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && r[k] && typeof r[k] === 'object') r[k] = merge(r[k], over[k]);
    else r[k] = clone(over[k]);
  }
  return r;
}
function loadMine(){ try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e){ return null; } }
function saveMine(s){ try { localStorage.setItem(KEY, JSON.stringify(s)); } catch(e){} }
function preset(id){
  if (id === 'mine') { const m = loadMine(); return m ? merge(DEFAULTS, m) : clone(DEFAULTS); }
  return merge(DEFAULTS, (PRESETS[id] && PRESETS[id].set) || {});
}
root.Settings = { DEFAULTS, PRESETS, preset, merge, clone, loadMine, saveMine };
})(typeof window !== 'undefined' ? window : globalThis);
