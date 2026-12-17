// 주사위 세계여행 — 화면. 엔진이 내보낸 이벤트를 보여주고, 사람 차례의 결정을 버튼으로 받아요.
(function(){
'use strict';
const E = Engine, TILES = E.TILES, AB = E.ABILITIES;
const $ = id => document.getElementById(id);
const fmt = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('ko-KR');
const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'];
const EMOJIS = ['🦁','🐰','🐯','🐣','🐶','🐱','🐼','🦊','🐸','🐵','🦄','🐻','🐧','🦖','🐙','🤖'];
const BLD = ['🚩','🏠','🏢','🏨','🏛️'];
const BLD_NAME = ['땅','집','빌딩','호텔','랜드마크'];
const LMN = pos => (window.Board3D && Board3D.landmarkName && Board3D.landmarkName(pos)) || '랜드마크';
// 능력 버튼: 아이콘 칸 + 이름 + 짧은 설명
const abHTML = (a, extra) => `<i class="abi">${AB[a].icon}</i><span class="abt"><b>${AB[a].name}</b><small>${AB[a].desc}${extra || ''}</small></span>`;
const IC = t => window.Flags ? Flags.html(t.icon) : t.icon;
const SAVE_KEY = 'dicetrip.save', SEAT_KEY = 'dicetrip.seats', PRESET_KEY = 'dicetrip.preset', PREF_KEY = 'dicetrip.prefs';

const S = {
  presetId: localStorage.getItem(PRESET_KEY) || 'official',
  cfg: null, seats: null, g: null, it: null, answers: [], replaying: false, replayIdx: 0, gameId: 0,
  pending: null, speed: 1, voice: false, players: null
};
const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch(e){ return {}; } })();
function savePrefs(){ try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch(e){} }
S.speed = prefs.speed || 1;
const snd = (n, a) => { if (window.Sound && !S.replaying) Sound.play(n, a); };
if (window.Sound) { Sound.setSfx(prefs.sfx !== false); }

// 게임을 시작하다 앱이 꺼지면(태블릿 메모리 부족 등) 다음에 켤 때 더 가벼운 모드로 바꿔요.
// 0 보통 → 1 가볍게(3D, 모델·음악 없음, 해상도 낮춤) → 2 2D 보드
const BOOT_KEY = 'dicetrip.boot';
let crashNote = '';
(() => {
  let b = null; try { b = JSON.parse(localStorage.getItem(BOOT_KEY) || 'null'); } catch(e){}
  if (b && b.stage && b.stage !== 'ok') {
    prefs.safe = Math.min(2, (prefs.safe || 0) + 1); if (prefs.safe >= 2) prefs.flat = true; savePrefs();
    crashNote = `지난번 게임이 '${b.stage}' 하다가 꺼졌어요. ${prefs.safe >= 2 ? '2D 보드' : '가벼운 3D'}로 바꿨어요.`;
  }
  try { localStorage.removeItem(BOOT_KEY); } catch(e){}
})();
// 우리집 앱(태블릿) 안에서는 처음부터 가벼운 3D로 (원래대로 누르면 safe=0으로 보통 3D)
window.DT_LITE = (prefs.safe || 0) >= 1 || (/UrijipApp/.test(navigator.userAgent) && prefs.safe == null);
function bootStage(st){ try { localStorage.setItem(BOOT_KEY, JSON.stringify({ stage: st, t: Date.now() })); } catch(e){} }
// 직접 닫거나 다른 앱으로 가면 꺼진 게 아니에요 (꺼질 때는 이 이벤트가 안 와요)
addEventListener('pagehide', () => bootStage('ok'));
document.addEventListener('visibilitychange', () => { if (document.hidden) bootStage('ok'); });

/* ================= 시작 화면 ================= */
function loadSeats(){
  try { const s = JSON.parse(localStorage.getItem(SEAT_KEY)); if (Array.isArray(s) && s.length === 4) return s; } catch(e){}
  return [
    { name:'아빠', emoji:'🦁', type:'human' }, { name:'엄마', emoji:'🐰', type:'human' },
    { name:'첫째', emoji:'🐯', type:'human' }, { name:'둘째', emoji:'🐣', type:'human' }
  ];
}
function saveSeats(){ try { localStorage.setItem(SEAT_KEY, JSON.stringify(S.seats)); } catch(e){} }
S.seats = loadSeats();
S.cfg = Settings.preset(S.presetId);

function renderPresets(){
  const box = $('presets'); box.innerHTML = '';
  for (const id in Settings.PRESETS) {
    const pr = Settings.PRESETS[id];
    if (id === 'mine' && !Settings.loadMine()) continue;
    const b = document.createElement('button');
    b.className = 'preset' + (S.presetId === id ? ' on' : '');
    b.innerHTML = `<div class="ic">${pr.icon}</div><b>${pr.label}</b><span>${pr.desc}</span>`;
    b.onclick = () => { S.presetId = id; S.cfg = Settings.preset(id); localStorage.setItem(PRESET_KEY, id); renderPresets(); renderSeats(); };
    box.appendChild(b);
  }
}
function renderSeats(){
  const box = $('seats'); box.innerHTML = '';
  let order = 0;
  S.seats.forEach((s, k) => {
    const el = document.createElement('div');
    el.className = 'seat' + (s.type === 'off' ? ' off' : '');
    el.style.setProperty('--c', COLORS[k]);
    const bonus = '';
    el.innerHTML = `<div class="num">${k + 1}번</div><button class="emo">${s.emoji}</button>
      <input maxlength="6" value="${s.name.replace(/"/g, '')}">
      <button class="type">${s.type === 'human' ? '👤 사람' : s.type === 'ai' ? '🤖 컴퓨터' : '✖ 빈자리'}</button>
      <div class="bonus">${bonus}</div>`;
    el.querySelector('.emo').onclick = () => { s.emoji = EMOJIS[(EMOJIS.indexOf(s.emoji) + 1) % EMOJIS.length]; saveSeats(); renderSeats(); };
    el.querySelector('input').oninput = e => { s.name = e.target.value.trim() || (k + 1) + '번'; saveSeats(); };
    el.querySelector('.type').onclick = () => { s.type = { human:'ai', ai:'off', off:'human' }[s.type]; saveSeats(); renderSeats(); };
    box.appendChild(el);
  });
}
function showSetup(){
  if (window.Sound) Sound.setMusic(false);
  $('setup').classList.remove('hidden'); $('game').classList.add('hidden'); closeModal();
  $('resumeBox').classList.toggle('hidden', !localStorage.getItem(SAVE_KEY));
  if (crashNote || prefs.safe) {
    let n = $('safeNote'); if (!n) { n = document.createElement('div'); n.id = 'safeNote'; n.className = 'safe-note'; ($('setup').querySelector('.setup-wrap') || $('setup')).prepend(n); }
    n.innerHTML = `⚠️ ${crashNote || '가벼운 모드로 하고 있어요.'} <button class="sbtn" id="btnSafeOff">원래대로</button>`;
    $('btnSafeOff').onclick = () => { prefs.safe = 0; prefs.flat = false; savePrefs(); window.DT_LITE = false; crashNote = ''; n.remove(); };
  }
  renderPresets(); renderSeats();
}
$('btnShuffle').onclick = () => {
  for (let k = S.seats.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [S.seats[k], S.seats[j]] = [S.seats[j], S.seats[k]]; }
  saveSeats(); renderSeats();
};
$('btnStart').onclick = () => {
  const act = S.seats.map((s, k) => ({ s, k })).filter(x => x.s.type !== 'off');
  if (act.length < 2) return toastModal('2명 이상 있어야 해요', '빈자리를 사람이나 컴퓨터로 바꿔 주세요.');
  const players = act.map(({ s, k }) => ({ name: s.name, emoji: s.emoji, color: COLORS[k], ai: s.type === 'ai' }));
  rollOrder(players).then(ps => { if (ps) newGame(Settings.clone(S.cfg), ps, (Math.random() * 2 ** 31) >>> 0, []); });
};
// 순서 정하기: 모두 주사위 1개씩, 큰 수부터. 같으면 그 사람들끼리 다시
const DIE = ['⚀','⚁','⚂','⚃','⚄','⚅'];
function rollOrder(players){
  return new Promise(res => {
    const rows = players.map((p, i) => ({ p, i, v: 0, tie: 0 }));
    const draw = (done) => {
      const sorted = done ? rows.slice().sort((a, b) => b.v - a.v || b.tie - a.tie) : rows;
      $('ordList').innerHTML = sorted.map((r, n) => `<div class="ord-row${done ? ' done' : ''}" style="--pc:${r.p.color}">
        ${done ? `<span class="ord-n">${n + 1}번</span>` : ''}<span class="ord-e">${r.p.emoji}</span><b>${esc(r.p.name)}</b>
        <span class="ord-d" data-i="${r.i}">${r.v || '?'}</span>${done && n === 0 ? '<span class="ord-first">먼저!</span>' : ''}</div>`).join('');
    };
    openModal(`<h2>🎲 누가 먼저 할까요?</h2><p>모두 주사위를 굴려서 큰 수부터 해요. 뒤 순서일수록 시작 돈을 더 받아요.</p>
      <div id="ordList" class="ord-list"></div><p id="ordMsg" class="ord-msg"></p>
      <div class="mrow"><button class="big go" id="ordGo">🎲 굴리기!</button><button class="sbtn" id="ordSkip">적힌 순서대로</button></div>`);
    draw(false);
    $('ordSkip').onclick = () => { closeModal(); res(players); };
    let busy = false;
    $('ordGo').onclick = async () => {
      if (busy) return; busy = true; $('ordGo').disabled = true;
      let group = rows.slice(), tieRound = 0;
      while (true) {
        snd('dice', 900);
        const t0 = performance.now();
        while (performance.now() - t0 < 900) { group.forEach(r => { const el = document.querySelector(`.ord-d[data-i="${r.i}"]`); if (el) el.textContent = 1 + Math.floor(Math.random() * 6); }); await sleep(70); }
        group.forEach(r => { const v = 1 + Math.floor(Math.random() * 6); if (tieRound) r.tie = r.tie * 7 + v; else r.v = v; });
        draw(false);
        // 같은 값끼리 묶어서 아직 순서가 안 갈린 사람들만 다시
        const key = r => r.v * 1e6 + r.tie, cnt = {};
        rows.forEach(r => cnt[key(r)] = (cnt[key(r)] || 0) + 1);
        group = rows.filter(r => cnt[key(r)] > 1);
        if (!group.length) break;
        tieRound++; $('ordMsg').textContent = `같은 수! ${group.map(r => r.p.emoji + ' ' + r.p.name).join(', ')} 다시 굴려요`;
        await sleep(900);
      }
      draw(true); snd('ok'); $('ordMsg').textContent = '';
      const order = rows.slice().sort((a, b) => b.v - a.v || b.tie - a.tie).map(r => r.p);
      $('ordGo').disabled = false; $('ordGo').textContent = '▶ 시작!'; $('ordSkip').remove();
      speak(`${order[0].name} 먼저`);
      $('ordGo').onclick = () => { closeModal(); res(order); };
    };
  });
}
$('btnResume').onclick = () => {
  try { const sv = JSON.parse(localStorage.getItem(SAVE_KEY)); newGame(sv.cfg, sv.players, sv.seed, sv.answers || []); }
  catch(e){ localStorage.removeItem(SAVE_KEY); showSetup(); }
};
$('btnDrop').onclick = () => { localStorage.removeItem(SAVE_KEY); showSetup(); };
$('btnFull').onclick = () => { const d = document.documentElement; if (d.requestFullscreen) d.requestFullscreen().catch(() => {}); };
$('btnSettings').onclick = openSettings;

/* ================= 설정 ================= */
function openSettings(){
  const c = S.cfg;
  const num = (k, label, step) => `<label>${label}<input type="number" data-k="${k}" step="${step || 1}" value="${c[k]}"></label>`;
  const chk = (k, label) => `<label>${label}<input type="checkbox" data-k="${k}" ${c[k] ? 'checked' : ''}></label>`;
  openModal(`<h2>⚙️ 설정</h2><p>지금 고른 프리셋: ${Settings.PRESETS[S.presetId].label}. 바꾼 뒤 '내 프리셋으로 저장'을 누르면 다음에도 쓸 수 있어요.</p>
    <div class="settings">
      <label>턴 제한<select data-k="turnLimit">${[0,10,15,20,25,30].map(v => `<option value="${v}" ${c.turnLimit === v ? 'selected' : ''}>${v ? v + '라운드' : '끔'}</option>`).join('')}</select></label>
      ${num('startCash','시작 자금',100)}${num('seatBonus','뒤 순서 보너스',50)}${num('salary','월급',50)}
      ${num('tollMult','통행료 배율',0.1)}${num('tollCap','통행료 상한',100)}
      ${chk('abilities','능력 시스템')}${chk('attack','⚔️ 상대 대상 능력')}
      ${chk('festival','🎉 깜짝 축제')}${chk('debtMode','빚 허용 (탈락 없음)')}
      ${chk('lapGate','바퀴마다 한 단계 (집→빌딩→호텔)')}${chk('landmark','🏛️ 랜드마크')}${chk('takeover','🤝 남의 땅 인수')}${num('takeBase','인수 값 배율',0.1)}${chk('monoOn','독점 통행료 ×1.5')}
      ${chk('voice','🔊 음성 안내')}${num('lastBonus','꼴찌 월급 보너스',50)}
    </div>
    <details style="text-align:left;margin-top:12px"><summary style="font-weight:700;cursor:pointer">🔧 고급: 전체 숫자 (JSON)</summary>
      <textarea id="json">${JSON.stringify(c, null, 1)}</textarea></details>
    <div class="mrow"><button class="big go" id="sOk">확인</button><button class="big" id="sMine">⭐ 내 프리셋으로 저장</button><button class="big" id="sCancel">닫기</button></div>
    <div class="mrow"><button class="sbtn" id="sPin">🔐 부모님 비밀번호 바꾸기 (처음 0000)</button></div>`);
  $('sPin').onclick = changePin;
  const read = () => {
    let base = S.cfg;
    try { base = JSON.parse($('json').value); } catch(e){ toastModal('JSON이 잘못됐어요', e.message); return null; }
    const out = Settings.merge(Settings.DEFAULTS, base);
    document.querySelectorAll('.settings [data-k]').forEach(el => {
      const k = el.dataset.k;
      out[k] = el.type === 'checkbox' ? el.checked : +el.value;
    });
    if (out.debtMode) out.elimOn = false;
    if (out.debtMode && !out.turnLimit) out.turnLimit = 15;
    return out;
  };
  $('sOk').onclick = () => { const o = read(); if (o) { S.cfg = o; closeModal(); renderSeats(); } };
  $('sMine').onclick = () => { const o = read(); if (o) { S.cfg = o; Settings.saveMine(o); S.presetId = 'mine'; localStorage.setItem(PRESET_KEY, 'mine'); closeModal(); renderPresets(); renderSeats(); } };
  $('sCancel').onclick = closeModal;
}

/* ================= 비밀번호 (부모님) ================= */
// 들어올 때마다 4자리 비밀번호를 물어요. 처음에는 0000, 설정에서 바꿔요.
// 아이 잠금용일 뿐이에요: 공개 웹페이지라 진짜 보안은 아니에요.
const PIN_KEY = 'dicetrip.pin';
const getPin = () => localStorage.getItem(PIN_KEY) || '0000';
function pinPad(box, title, sub, onFull, onCancel){
  let v = '';
  box.innerHTML = `<h2>${title}</h2><p>${sub || ''}</p><div class="pin-dots"></div>
    <div class="pad">${[1,2,3,4,5,6,7,8,9].map(n => `<button data-k="${n}">${n}</button>`).join('')}
    ${onCancel ? '<button data-k="x" class="sm">취소</button>' : '<span></span>'}<button data-k="0">0</button><button data-k="del" class="sm">⌫</button></div>`;
  const dots = () => box.querySelector('.pin-dots').innerHTML = [0,1,2,3].map(i => `<i class="${i < v.length ? 'on' : ''}"></i>`).join('');
  dots();
  box.querySelectorAll('.pad button').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === 'x') return onCancel();
    if (k === 'del') v = v.slice(0, -1); else if (v.length < 4) v += k;
    dots();
    if (v.length === 4) { const got = v; setTimeout(() => { if (onFull(got) === false) { v = ''; dots(); box.querySelector('.pin-dots').classList.add('shake'); setTimeout(() => box.querySelector('.pin-dots') && box.querySelector('.pin-dots').classList.remove('shake'), 400); } }, 120); }
  });
}
function showLock(){
  const lock = $('lock'); lock.classList.remove('hidden');
  pinPad($('lockBox'), '🔐 부모님 비밀번호', '게임을 하려면 부모님이 비밀번호 4자리를 눌러 주세요', got => {
    if (got !== getPin()) return false;
    lock.classList.add('hidden'); $('lockBox').innerHTML = '';
  });
}
function changePin(){
  pinPad($('modalBox'), '🔐 새 비밀번호', '새 비밀번호 4자리를 눌러요', first => {
    pinPad($('modalBox'), '🔐 한 번 더', '같은 숫자를 한 번 더 눌러요', second => {
      if (second !== first) { toastModal('두 번이 달라요', '비밀번호를 바꾸지 않았어요. 다시 해 주세요.'); return; }
      try { localStorage.setItem(PIN_KEY, first); } catch(e){}
      toastModal('비밀번호를 바꿨어요', '다음부터 새 비밀번호로 들어와요.');
    }, closeModal);
  }, closeModal);
}

/* ================= 팝업 ================= */
let modalResolve = null;
function openModal(html){ $('modalBox').innerHTML = html; $('modal').classList.remove('hidden'); }
function closeModal(){ $('modal').classList.add('hidden'); $('modalBox').innerHTML = ''; if (modalResolve) { const r = modalResolve; modalResolve = null; r(); } }
function toastModal(title, text){ openModal(`<h2>${title}</h2><p>${text}</p><div class="mrow"><button class="big go" id="mOk">알겠어요</button></div>`); $('mOk').onclick = closeModal; }

/* ================= 음성 ================= */
function speak(text){
  if (!S.voice || !window.speechSynthesis) return;
  const t = String(text).replace(/[\u{1F1E6}-\u{1F1FF}]|\p{Extended_Pictographic}|️|‍/gu, '').replace(/\s+/g, ' ').trim();
  if (!t) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 1.05; speechSynthesis.speak(u); } catch(e){}
}

/* ================= 게임 시작 / 저장 ================= */
function newGame(cfg, players, seed, answers){
  S.gameId++;
  S.cfg = cfg; S.players = players;
  S.g = E.newGame(cfg, players, seed);
  S.it = E.play(S.g);
  S.answers = answers.slice(); S.replayIdx = 0; S.replaying = answers.length > 0; S.pending = null;
  S.voice = prefs.voice != null ? prefs.voice : !!cfg.voice;
  $('setup').classList.add('hidden'); $('game').classList.remove('hidden'); closeModal();
  bootStage('보드 그리기'); buildBoard();
  bootStage('화면 채우기'); updateSideButtons(); render();
  bootStage('음악 켜기'); if (window.Sound) Sound.setMusic(!!prefs.music && !window.DT_LITE);
  bootStage('첫 차례'); const gid = S.gameId; setTimeout(() => { if (gid === S.gameId) bootStage('ok'); }, 12000);
  drive(S.gameId);
}
function save(){
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ cfg: S.cfg, players: S.players, seed: S.g.seed, answers: S.answers, t: Date.now() })); } catch(e){}
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const wait = ms => S.replaying ? Promise.resolve() : sleep(ms * S.speed);

async function drive(id){
  let ans;
  for (;;) {
    let r;
    try { r = S.it.next(ans); } catch(e){ console.error(e); toastModal('앗, 오류가 났어요', String(e && e.message || e)); return; }
    ans = undefined;
    if (id !== S.gameId) return;
    if (r.done) { localStorage.removeItem(SAVE_KEY); render(); await wait(600); if (id === S.gameId) showEnd(); return; }
    const q = r.value;
    if (q.type === 'event') { if (!S.replaying) { await showEvent(q.ev); if (id !== S.gameId) return; } continue; }
    if (S.replaying) {
      if (S.replayIdx < S.answers.length) { ans = S.answers[S.replayIdx++]; continue; }
      S.replaying = false; render();
    }
    const pl = S.g.p[q.p];
    if (pl.ai) { await aiPause(q); if (id !== S.gameId) return; ans = AI.answer(S.g, q); }
    else { render(); ans = await ask(q); if (id !== S.gameId) return; clearActions(); }
    S.answers.push(ans === undefined ? null : ans);
    save();
  }
}
async function aiPause(q){
  if (q.type === 'pre' || q.type === 'island' || q.type === 'spaceDest') { setActions(`<div class="opt"><span>🤖 생각 중…</span></div>`); await wait(450); clearActions(); }
}

/* ================= 보드 ================= */
function rc(i){
  if (i <= 10) return [10, 10 - i];
  if (i < 20) return [10 - (i - 10), 0];
  if (i <= 30) return [0, i - 20];
  return [i - 30, 10];
}
// 3D 보드를 쓸 수 있으면 3D (설정에서 끌 수 있어요)
const use3d = () => !!(window.Board3D && window.Board3D.supported() && !prefs.flat);
function buildBoard(){
  S.v3 = use3d();
  $('game').classList.toggle('g3d', S.v3);
  if (S.v3) {
    $('boardWrap').appendChild($('center')); $('center').prepend($('banner'));
    window.Board3D.init($('board3d'), S.g, tileClick);
    return;
  }
  $('board').prepend($('center')); $('center').prepend($('banner'));
  const b = $('board');
  b.querySelectorAll('.tile').forEach(t => t.remove());
  for (let i = 0; i < E.NT; i++) {
    const el = document.createElement('div');
    const [r, c] = rc(i);
    el.className = 'tile' + ([0,10,20,30].includes(i) ? ' corner' : '') + (E.TT[i] === E.T.KEY ? ' key' : '');
    el.style.gridRow = r + 1; el.style.gridColumn = c + 1; el.dataset.i = i;
    el.onclick = () => tileClick(i);
    b.appendChild(el);
  }
  const tk = $('tokens'); tk.innerHTML = '';
  S.g.p.forEach((p, k) => {
    const t = document.createElement('div');
    t.className = 'tok'; t.id = 'tok' + k; t.style.setProperty('--pc', p.color); t.textContent = p.emoji;
    tk.appendChild(t);
  });
}
function tileHTML(i){
  const g = S.g, t = TILES[i], o = g.owner[i];
  let h = '';
  if (o >= 0) h += `<div class="own"></div>`;
  if (t.type === E.T.CITY) h += `<div class="band" style="background:${E.GROUP_COLORS[t.group]}"></div>`;
  h += `<div class="ic">${IC(t)}</div><div class="nm">${t.name}</div>`;
  if (t.type === E.T.CITY || t.type === E.T.TOUR) {
    h += o >= 0 ? `<div class="pr">${BLD[g.level[i]]}${fmt(E.toll(g, i))}</div>` : `<div class="pr">${fmt(E.landCost(g, i))}</div>`;
  } else if (t.type === E.T.FUNDGET) h += `<div class="pr">${fmt(g.fund)}</div>`;
  else if (t.type === E.T.FUNDPAY) h += `<div class="pr">-${g.cfg.fundPay}</div>`;
  else if (i === 0) h += `<div class="pr">월급 ${g.cfg.salary}</div>`;
  if (g.cfg.festival && t.type === E.T.CITY && t.group === g.fest) h += `<div class="badge">🎉</div>`;
  if (g.trap[i]) h += `<div class="badge2">🪤</div>`;
  return h;
}
function render(){
  const g = S.g; if (!g) return;
  if (S.v3) { window.Board3D.update(g); g.p.forEach((p, k) => window.Board3D.setTok(k, p.pos)); window.Board3D.setCurrent(g.cur); renderSide(); return; }
  document.querySelectorAll('#board .tile').forEach(el => {
    const i = +el.dataset.i, o = g.owner[i];
    el.innerHTML = tileHTML(i);
    el.classList.toggle('owned', o >= 0);
    if (o >= 0) el.style.setProperty('--oc', g.p[o].color);
    el.classList.toggle('fest', !!(g.cfg.festival && TILES[i].type === E.T.CITY && TILES[i].group === g.fest));
  });
  g.p.forEach((p, k) => placeTok(k, p.pos));
  renderSide();
}
function placeTok(k, pos){
  if (S.v3) { window.Board3D.setTok(k, pos); window.Board3D.setCurrent(S.g.cur); return; }
  const t = $('tok' + k); if (!t) return;
  const [r, c] = rc(pos), n = S.g.n;
  const off = n <= 1 ? [0, 0] : [[-1,-1],[1,-1],[-1,1],[1,1]][k];
  t.style.left = `calc(${(c + 0.5) / 11 * 100}% + ${off[0] * 1.3}% - var(--bs) * .021)`;
  t.style.top = `calc(${(r + 0.5) / 11 * 100}% + ${off[1] * 1.3}% - var(--bs) * .021)`;
  t.classList.toggle('cur', S.g.cur === k);
  t.classList.toggle('dead', !S.g.p[k].alive);
}
function renderSide(){
  const g = S.g, c = g.cfg;
  let rb = `${Math.max(g.round, 1)}${c.turnLimit ? ' / ' + c.turnLimit : ''} 라운드`;
  const notes = [];
  if (E.isFinal(g)) notes.push(`🏁 결승 구간: 통행료 ×${c.finalMult}`);
  if (c.festival && g.fest >= 0) notes.push(`🎉 축제: ${groupNames(g.fest)} 통행료 ×${c.festMult}`);
  const pm = E.pmult(g); if (pm > 1) notes.push(`📈 땅값·통행료 ×${pm.toFixed(1)}`);
  $('roundBox').innerHTML = rb + notes.map(n => `<small>${n}</small>`).join('');
  const rank = E.rank(g);
  const CORN = { 2:['bl','tr'], 3:['bl','tl','tr'] }[g.p.length] || ['bl','tl','tr','br'];
  $('players').innerHTML = g.p.map((p, k) => {
    const hand = p.hand.map(a => `<span title="${AB[a].desc}">${AB[a].icon} ${AB[a].name}</span>`).join('')
      + (p.esc ? `<span class="tk">🛶×${p.esc}</span>` : '') + (p.freet ? `<span class="tk">🎫×${p.freet}</span>` : '');
    const st = [];
    if (!p.alive) st.push('😭 파산'); if (p.island) st.push(`🏝️ 섬 (${p.island}번 남음)`); if (p.space) st.push('🎈 열기구 대기');
    if (p.sal3) st.push('💰 다음 월급 3배'); { const ml = E.maxLevel(g, k); if (ml < 3) st.push(`${p.laps + 1}바퀴째: ${BLD_NAME[ml]}까지`); }
    return `<div class="pc c-${CORN[k]} ${g.cur === k ? 'cur' : ''} ${p.alive ? '' : 'dead'}" id="pc${k}" style="--pc:${p.color}">
      <div class="top"><span class="em">${p.emoji}</span><span class="nm">${esc(p.name)}</span>${p.ai ? '🤖' : ''}<span class="rk r${rank.indexOf(k) + 1}">${rank.indexOf(k) + 1}등</span></div>
      <div class="money">${fmt(p.cash)}<small>총 ${fmt(E.assets(g, k))}</small></div>
      <div class="hand">${hand}</div>${st.length ? `<div class="state">${st.join(' · ')}</div>` : ''}</div>`;
  }).join('');
  $('fundBox').textContent = S.v3 ? `🐷 ${fmt(g.fund)}` : `🐷 가족 저금통: ${fmt(g.fund)}`;
}
function groupNames(gr){ return TILES.filter(t => t.type === E.T.CITY && t.group === gr).map(t => t.name).join('·'); }
// 받침 따라 을/를, 으로/로
const jong = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; };
const eul = w => w + (jong(w) ? '을' : '를');
const ro = w => { const j = jong(w); return w + (j && j !== 8 ? '으로' : '로'); };
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[ch]);
function hl(list){
  if (S.v3) window.Board3D.highlight(list);
  document.querySelectorAll('#board .tile.hl').forEach(t => t.classList.remove('hl'));
  (list || []).forEach(i => { const t = document.querySelector(`#board .tile[data-i="${i}"]`); if (t) t.classList.add('hl'); });
}

/* ================= 중앙 패널 ================= */
function setBanner(k){
  const p = S.g.p[k]; const b = $('banner');
  b.style.setProperty('--pc', p.color);
  b.innerHTML = `<span>${p.emoji}</span><span>${esc(p.name)} 차례</span>${p.ai ? '<span>🤖</span>' : ''}`;
}
function say(text, ms, voice){ $('msg').innerHTML = text; if (voice) speak(voice === true ? text.replace(/<[^>]+>/g, '') : voice); return wait(ms || 0); }
function setActions(html){ $('actions').innerHTML = html; }
function clearActions(){ $('actions').innerHTML = ''; hl([]); clearPick(); }
function dieHTML(v, cls){
  const P = { 1:[4], 2:[0,8], 3:[0,4,8], 4:[0,2,6,8], 5:[0,2,4,6,8], 6:[0,2,3,5,6,8] }[v] || [];
  let h = `<div class="die ${cls || ''}">`; for (let k = 0; k < 9; k++) h += `<i style="visibility:${P.includes(k) ? 'visible' : 'hidden'}"></i>`; return h + '</div>';
}
function showDice(arr, cls){ $('diceRow').innerHTML = arr.map((v, k) => dieHTML(v, (cls && cls[k]) || '')).join(''); }

// 버튼 여러 개 중 하나 고르기. opts: [{html, val, cls, dis, hl}]
function choose(opts, extraHTML){
  return new Promise(res => {
    const box = $('actions'); box.innerHTML = extraHTML || '';
    const mk = o => {
      const b = document.createElement('button');
      b.className = 'opt ' + (o.cls || ''); b.innerHTML = o.html; b.disabled = !!o.dis;
      b.onclick = () => { snd('tap'); clearActions(); res(o.val); };
      if (o.hl != null) { b.onpointerenter = () => hl([o.hl]); }
      return b;
    };
    const main = opts.filter(o => !o.row), rows = {};
    opts.filter(o => o.row).forEach(o => (rows[o.row] = rows[o.row] || []).push(o));
    main.forEach(o => box.appendChild(mk(o)));
    for (const r in rows) {
      const d = document.createElement('div'); d.className = 'abrow';
      d.innerHTML = `<div class="lbl">${r}</div>`; rows[r].forEach(o => d.appendChild(mk(o))); box.appendChild(d);
    }
    const first = opts.find(o => o.hl != null && !o.dis); if (first) hl([first.hl]);
  });
}
let pickRes = null, pickSet = new Set();
function clearPick(){ document.querySelectorAll('#board .tile.pick').forEach(t => t.classList.remove('pick')); pickRes = null; pickSet = new Set(); if (S.v3) window.Board3D.setPick([]); }
function tileClick(i){
  if (pickRes) { if (pickSet.has(i)) { snd('ok'); const r = pickRes; clearPick(); r(i); } return; }
  if (S.g && $('modal').classList.contains('hidden')) tileInfo(i);
}
// 칸을 누르면 자세히 보여줘요 (작은 글씨를 못 읽어도 괜찮게)
function tileInfo(i){
  const g = S.g, t = TILES[i], o = g.owner[i], c = g.cfg;
  let body = '';
  if (t.type === E.T.CITY) {
    const p = c.groupPrices[t.group];
    const rows = (c.landmark ? [0,1,2,3,4] : [0,1,2,3]).map(l => `<div><span>${BLD[l]} ${BLD_NAME[l]}</span><b>${l ? '짓기 ' + fmt(E.buildCost(g, i, l)) + ' · ' : '사기 ' + fmt(E.landCost(g, i)) + ' · '}통행료 ${fmt(E.r10(p * c.tollTable[l]))}</b></div>`).join('');
    body = `<p>같은 색 3칸: ${groupNames(t.group)} (다 가지면 통행료 ×${c.monoMult})</p><div class="rank">${rows}</div><p>${c.lapGate ? '1바퀴째 집 · 2바퀴째 빌딩 · 3바퀴째부터 호텔까지 지어요. ' : ''}${c.landmark ? '🏛️ 랜드마크는 호텔이 있는 내 땅에 다시 오면 지어요. 랜드마크는 인수할 수 없어요.' : ''}${c.takeover ? ` 🤝 남의 땅에서 통행료를 내면 들인 돈의 ${c.takeBase}배로 사 올 수 있어요.` : ''}</p>`;
  } else if (t.type === E.T.TOUR) body = `<p>관광지 · 사기 ${fmt(E.landCost(g, i))} · 통행료는 주인이 가진 관광지 수 × ${c.tourToll}</p>`;
  else body = `<p>${({ [E.T.START]:`지나거나 서면 월급 +${c.salary}`, [E.T.KEY]:'행운 카드를 1장 뽑아요', [E.T.ISLAND]:`${c.islandTurns}번 쉬어요. 더블이 나오면 탈출`, [E.T.FUNDGET]:`저금통 돈을 다 가져가요 (지금 ${fmt(g.fund)})`, [E.T.SPACE]:'다음 차례에 가고 싶은 칸으로 날아가요', [E.T.FUNDPAY]:`저금통에 ${c.fundPay}을 넣어요` })[t.type]}</p>`;
  const own = o >= 0 ? `<p style="color:${g.p[o].color};font-weight:700">${g.p[o].emoji} ${esc(g.p[o].name)}의 땅 · 지금 통행료 ${fmt(E.toll(g, i))}${g.trap[i] ? ' · 🪤 함정!' : ''}</p>` : '';
  openModal(`<h2>${IC(t)} ${t.name}</h2>${own}${body}<div class="mrow"><button class="big go" id="tOk">닫기</button></div>`);
  $('tOk').onclick = closeModal; $('modal').onclick = e => { if (e.target === $('modal')) { $('modal').onclick = null; closeModal(); } };
}
function pickTile(list, prompt, cancelable){
  return new Promise(res => {
    say(prompt, 0, true);
    pickSet = new Set(list);
    if (S.v3) window.Board3D.view('overview');
    if (S.v3) window.Board3D.setPick(list);
    else list.forEach(i => document.querySelector(`#board .tile[data-i="${i}"]`).classList.add('pick'));
    pickRes = v => { $('actions').innerHTML = ''; res(v); };
    $('actions').innerHTML = '';
    if (cancelable) { const b = document.createElement('button'); b.className = 'opt warn'; b.textContent = '↩ 취소'; b.onclick = () => { clearPick(); $('actions').innerHTML = ''; res(null); }; $('actions').appendChild(b); }
  });
}
function destText(k, pos, passStart){
  const d = E.describeLanding(S.g, k, pos);
  return `${IC(TILES[pos])} ${TILES[pos].name}<small>${d.icon} ${d.text}${passStart ? ' · 🏁월급' : ''}</small>`;
}
const destCls = (k, pos) => { const d = E.describeLanding(S.g, k, pos); return d.bad ? 'bad' : d.good ? 'good' : ''; };

/* ================= 결정 받기 (사람) ================= */
async function ask(q){
  const g = S.g, k = q.p, p = g.p[k], c = g.cfg;
  setBanner(k);
  switch (q.type) {
    case 'gain': return askGain(q);
    case 'anytime': {
      for (;;) {
        const onHold = p.island > 0 || p.space;
        const opts = [];
        if (!onHold) opts.push({ html:'🎲 굴리기', val:{ roll:null }, cls:'main' });
        else opts.push({ html:'다음 ▶', val:{ roll:null }, cls:'main' });
        q.options.forEach(a => opts.push({ html:abHTML(a), val:{ ab:a }, cls:'ab', row:'✨ 능력 쓰기 (한 차례에 1장)' }));
        if (!onHold) preOptions(k).forEach(a => opts.push({ html:abHTML(a), val:{ roll:a }, cls:'ab', row:'✨ 능력 쓰기 (한 차례에 1장)' }));
        speak(`${p.name} 차례`);
        await say(onHold ? (p.island ? '🏝️ 모래섬에 있어요' : '🎈 열기구를 탔어요') : '주사위를 굴려요!', 0);
        const v = await choose(opts);
        if ('roll' in v) { S.pending = { p:k, v:v.roll }; return null; }
        const a = await anytimeTarget(k, v.ab);
        if (a) return a;
      }
    }
    case 'pre': {
      if (S.pending && S.pending.p === k) { const v = S.pending.v; S.pending = null; return q.options.includes(v) ? v : null; }
      S.pending = null;
      const opts = [{ html: q.dcount ? '🎲 한 번 더 굴리기' : '🎲 굴리기', val:null, cls:'main' }];
      q.options.forEach(a => opts.push({ html:abHTML(a, a === 'space' ? ' (' + c.ab.space + ')' : ''), val:a, cls:'ab', row:'✨ 능력 쓰기' }));
      if (opts.length === 1 && q.dcount) { await say('더블! 한 번 더 굴려요 🎲', 0, true); }
      return choose(opts);
    }
    case 'island': {
      await say(`🏝️ 모래섬! 더블이 나오면 탈출해요 (${q.left}번 남음)`, 0, true);
      const opts = [{ html:'🎲 굴려 보기<small>더블이면 탈출</small>', val:'roll', cls:'main' }];
      if (q.canTicket) opts.push({ html:'🛶 탈출권 쓰기', val:'ticket', cls:'ab' });
      if (c.islandPay > 0) opts.push({ html:`💰 ${c.islandPay} 내고 탈출`, val:'pay', dis:!q.canPay });
      return choose(opts);
    }
    case 'spaceDest': {
      const all = []; for (let i = 0; i < E.NT; i++) if (i !== E.SPACE) all.push(i);
      for (;;) {
        const d = await pickTile(all, '🎈 어디로 날아갈까요? 칸을 눌러요');
        hl([d]);
        const ok = await choose([{ html:'여기로! ' + destText(k, d, d <= p.pos), val:true, cls:'main' }, { html:'다시 고르기', val:false }]);
        if (ok) return d;
      }
    }
    case 'fixValue': {
      showDice([q.a], ['pickd']);
      await say('🎯 두 번째 주사위 숫자를 골라요', 0, true);
      const opts = [];
      for (let v = 1; v <= 6; v++) { const to = (p.pos + q.a + v) % E.NT; opts.push({ html:`${v} → ${destText(k, to, p.pos + q.a + v >= E.NT)}${q.a === v ? '<small>더블!</small>' : ''}`, val:v, cls:destCls(k, to), hl:to }); }
      return choose(opts);
    }
    case 'threePick': {
      showDice(q.dice);
      await say('🎲 주사위 2개를 골라요', 0, true);
      const pairs = [[0,1],[0,2],[1,2]], opts = [];
      for (const [x, y] of pairs) { const s = q.dice[x] + q.dice[y], to = (p.pos + s) % E.NT; opts.push({ html:`${q.dice[x]} + ${q.dice[y]} = ${s}${q.dice[x] === q.dice[y] ? ' 더블!' : ''} → ${destText(k, to, p.pos + s >= E.NT)}`, val:[x, y], cls:destCls(k, to), hl:to }); }
      return choose(opts);
    }
    case 'post': {
      const { a, b } = q, s = a + b, to = (p.pos + s) % E.NT;
      await say(`${a} + ${b} = ${s}${a === b ? ' 더블!' : ''} — 능력을 쓸까요?`, 0, true);
      const opts = [{ html:`그대로 가기 → ${destText(k, to, p.pos + s >= E.NT)}`, val:null, cls:'main', hl:to }];
      if (q.options.includes('adj')) { const t2 = (p.pos + s + 1) % E.NT; opts.push({ html:`➕ 한 칸 더 → ${destText(k, t2, p.pos + s + 1 >= E.NT)}`, val:{ ab:'adj' }, cls:'ab', hl:t2, row:'✨ 능력' }); }
      if (q.options.includes('rev')) { const t2 = (p.pos - Math.min(a, b) + E.NT) % E.NT; opts.push({ html:`⏪ 거꾸로 ${Math.min(a, b)}칸 → ${destText(k, t2, false)}`, val:{ ab:'rev' }, cls:'ab', hl:t2, row:'✨ 능력' }); }
      if (q.options.includes('rr1')) {
        opts.push({ html:`🔂 왼쪽(${a}) 다시 굴리기<small>오른쪽 ${b}은 그대로</small>`, val:{ ab:'rr1', keep:1 }, cls:'ab', row:'✨ 능력' });
        opts.push({ html:`🔂 오른쪽(${b}) 다시 굴리기<small>왼쪽 ${a}은 그대로</small>`, val:{ ab:'rr1', keep:0 }, cls:'ab', row:'✨ 능력' });
      }
      if (q.options.includes('rr2')) opts.push({ html:'🔁 둘 다 다시 굴리기', val:{ ab:'rr2' }, cls:'ab', row:'✨ 능력' });
      return choose(opts);
    }
    case 'again': {
      await say('🔄 "한 번 더" 능력으로 또 굴릴까요?', 0, true);
      return choose([{ html:'🔄 한 번 더!', val:true, cls:'main' }, { html:'아니요, 끝', val:false }]);
    }
    case 'buy': return askBuy(q);
    case 'toll': {
      const t = q.toll, fc = c.ab.free;
      await say(`💸 통행료 ${fmt(t)}! 능력을 쓸까요?`, 0, true);
      const opts = [{ html:`그냥 내기<small>-${fmt(t)}</small>`, val:null }];
      if (q.canFree) opts.push({ html:`🛡️ 통행료 감면<small>-${fmt(Math.max(0, t - fc))}</small>`, val:'free', cls:'ab good' });
      if (q.canHalf) opts.push({ html:`✂️ 반값 통행료<small>-${fmt(E.r10(t * 0.5))}</small>`, val:'half', cls:'ab good' });
      return choose(opts);
    }
    case 'takeover': return askTakeover(q);
    case 'ticket': {
      await say(`🎫 통행료 면제권이 있어요! 통행료 ${fmt(q.toll)}`, 0, true);
      return choose([{ html:`🎫 면제권 쓰기<small>통행료 ${fmt(q.toll)} → 0</small>`, val:true, cls:'main' }, { html:`그냥 내기<small>-${fmt(q.toll)} · 면제권은 남겨요</small>`, val:false }]);
    }
    case 'sell': {
      await say(`😥 돈이 ${fmt(q.need)} 모자라요! 팔 땅을 골라요 (반값에 팔려요)`, 0, true);
      const opts = q.options.slice().sort((x, y) => g.invested[x] - g.invested[y]).map(i => ({ html:`${BLD[g.level[i]]} ${IC(TILES[i])} ${TILES[i].name}<small>+${fmt(Math.floor(g.invested[i] / 2))}</small>`, val:i, hl:i, cls: i === q.cheap ? 'good' : '' }));
      return choose(opts);
    }
  }
  return null;
}
function preOptions(k){
  const g = S.g, p = g.p[k];
  if (!g.cfg.abilities || p.usedturn) return [];
  return ['fix','three','space'].filter(a => E.has(p, a) && (a !== 'space' || p.cash >= g.cfg.ab.space));
}
async function anytimeTarget(k, ab){
  const g = S.g, p = g.p[k];
  const mine = f => { const r = []; for (let i = 0; i < E.NT; i++) if (g.owner[i] === k && f(i)) r.push(i); return r; };
  switch (ab) {
    case 'cash': case 'sal3': return { ab };
    case 'landbonus': {
      const n = E.ownedCount(g, k);
      if (!n) { await say('아직 내 땅이 없어요. 땅을 산 다음에 쓰면 좋아요!', 1500, true); return null; }
      return { ab };
    }
    case 'trap': {
      const l = mine(i => !g.trap[i]); if (!l.length) { await say('함정을 놓을 내 땅이 없어요', 1500, true); return null; }
      const t = await pickTile(l, '🪤 함정을 놓을 내 땅을 눌러요', true); return t == null ? null : { ab, t };
    }
    case 'upg': {
      const ml = E.maxLevel(g, k);
      const l = mine(i => E.TT[i] === E.T.CITY && g.level[i] < ml); if (!l.length) { await say('올릴 수 있는 건물이 없어요', 1500, true); return null; }
      const t = await pickTile(l, '🏗️ 한 단계 올릴 내 땅을 눌러요', true); return t == null ? null : { ab, t };
    }
    case 'swappos': {
      if (p.island) { await say('섬에서는 못 써요', 1200); return null; }
      const others = g.p.map((q, j) => j).filter(j => j !== k && g.p[j].alive && !g.p[j].island);
      if (!others.length) { await say('바꿀 사람이 없어요', 1200); return null; }
      await say('🔀 누구랑 자리를 바꿀까요?', 0, true);
      const j = await choose(others.map(j => ({ html:`${g.p[j].emoji} ${esc(g.p[j].name)}<small>${IC(TILES[g.p[j].pos])} ${TILES[g.p[j].pos].name}</small>`, val:j, hl:g.p[j].pos })).concat([{ html:'↩ 취소', val:null, cls:'warn' }]));
      return j == null ? null : { ab, j };
    }
    case 'swapland': {
      const theirs = []; for (let i = 0; i < E.NT; i++) { const o = g.owner[i]; if (o >= 0 && o !== k && E.TT[i] === E.T.CITY && g.level[i] < 3) theirs.push(i); }
      const myc = mine(i => E.TT[i] === E.T.CITY);
      if (!theirs.length || !myc.length) { await say('바꿀 수 있는 땅이 없어요', 1500, true); return null; }
      const t = await pickTile(theirs, '🏳️ 갖고 싶은 상대 땅을 눌러요 (호텔 빼고)', true); if (t == null) return null;
      hl([t]);
      const ok = myc.filter(m => p.cash >= Math.max(0, g.invested[t] - g.invested[m]));
      if (!ok.length) { await say('차액을 낼 돈이 모자라요', 1500, true); return null; }
      const m = await pickTile(ok, '이제 줄 내 땅을 눌러요 (상대 땅이 더 비싸면 차액을 내요)', true); if (m == null) return null;
      return { ab, t, m };
    }
  }
  return null;
}
// 사기 창: 땅 → 집 → 빌딩 → 호텔 카드를 눌러 고르고, 통행료와 낼 돈을 미리 보여줘요
function askBuy(q){
  const g = S.g, k = q.p, p = g.p[k], pos = q.pos, t = TILES[pos];
  const cur = q.isnew ? -1 : g.level[pos];
  const isTour = E.TT[pos] === E.T.TOUR, maxAll = isTour ? 0 : E.TOPLV(g);
  const top = Math.min(maxAll, q.canTurbo ? 3 : q.maxl);
  const stepCost = l => l === 0 ? E.landCost(g, pos) : E.buildCost(g, pos, l);
  const cum = l => { let v = 0; for (let x = cur + 1; x <= l; x++) v += stepCost(x); return v; };
  const sale = q.canSale && q.maxl >= 3;
  if (top <= cur && !sale) return Promise.resolve({ target:-1 });
  const head = `${IC(t)} ${t.name}`;
  if (p.cash < cum(cur + 1) && !sale) return say(`${head}: 돈이 모자라서 못 사요 😢`, 1400, true).then(() => ({ target:-1 }));
  const tollAt = l => { const so = g.owner[pos], sl = g.level[pos]; g.owner[pos] = k; g.level[pos] = l; try { return E.toll(g, pos); } finally { g.owner[pos] = so; g.level[pos] = sl; } };
  // 처음엔 한 단계만 골라 두고, 더 지을지는 직접 눌러서 정해요
  let sel = p.cash >= cum(cur + 1) && cur + 1 <= top ? cur + 1 : cur;
  hl([pos]);
  speak(q.isnew ? `${eul(t.name)} 살까요?` : `${t.name}에 더 지을까요?`);
  say(q.isnew ? `🛒 ${IC(t)} ${eul(t.name)} 살까요?` : `🏗️ ${head}에 더 지을까요?`, 0);
  return new Promise(res => {
    const gc = isTour ? '#0ea5e9' : E.GROUP_COLORS[t.group];
    const pic = l => { const u = S.v3 && window.Board3D.thumb ? window.Board3D.thumb(l, p.color, pos) : ''; return u ? `<img src="${u}" alt="">` : `<div class="em2">${BLD[l]}</div>`; };
    const draw = () => {
      const cards = [];
      for (let l = 0; l <= maxAll; l++) {
        const have = l <= cur, lock = l > top, turbo = !lock && l > q.maxl, poor = !have && p.cash < cum(l);
        const cls = ['lv', have ? 'have' : '', l <= sel && !have ? 'on' : '', lock ? 'lock' : '', poor ? 'poor' : ''].join(' ');
        const why = l === 4 ? '호텔 다음에' : g.cfg.lapGate ? `${l}바퀴째부터` : '2바퀴째부터';
        const tag = lock ? `<div class="tag">🔒 ${why}</div>` : turbo ? `<div class="tag turbo">🚀 초고속 건설</div>` : '';
        cards.push(`<button class="${cls}" data-l="${l}"><i class="chk"></i><b>${isTour ? '관광지' : l === 4 ? LMN(pos) : BLD_NAME[l]}</b>${pic(l)}${tag}<div class="cost">${have ? '가지고 있어요' : '🪙 ' + fmt(stepCost(l))}</div></button>`);
      }
      const pay = sel > cur ? cum(sel) : 0;
      openModal(`<div class="buy"><div class="buy-head" style="--gc:${gc}"><span class="fl">${IC(t)}</span>${esc(t.name)}</div>
        <div class="lvls">${cards.join('')}</div>
        <div class="buy-sum"><span>통행료</span><b class="tl">${sel >= 0 ? fmt(tollAt(sel)) : '-'}</b><span>낼 돈</span><b class="pay">${fmt(pay)}</b><span>남는 돈</span><b class="left">${fmt(p.cash - pay)}</b></div>
        ${q.maxl < 3 && !q.canTurbo && !isTour ? `<p>${p.laps + 1}바퀴째라 ${BLD_NAME[q.maxl]}까지 지을 수 있어요. 바퀴를 돌수록 더 높이 지어요!</p>` : ''}${q.maxl === 4 ? `<p>🏛️ ${t.name}의 랜드마크 '${LMN(pos)}'를 세우면 아무도 인수할 수 없어요!</p>` : ''}
        <div class="mrow"><button class="gbtn yes" id="bYes" ${sel > cur ? '' : 'disabled'}>${q.isnew ? '🛒 사기' : '🏗️ 짓기'}</button><button class="gbtn no" id="bNo">안 살래요</button></div>
        ${sale ? '<div class="mrow"><button class="gbtn sale" id="bSale">🎁 공짜 건설 능력으로 호텔까지 공짜!</button></div>' : ''}</div>`);
      $('modalBox').querySelectorAll('.lv').forEach(el => el.onclick = () => {
        const l = +el.dataset.l;
        if (l <= cur || l > top || p.cash < cum(l)) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); snd('wrong'); return; }
        snd('tap'); sel = sel === l ? l - 1 : l; draw();
      });
      const done = v => { snd(v.target >= 0 ? 'ok' : 'tap'); closeModal(); hl([]); res(v); };
      $('bYes').onclick = () => done({ target:sel, turbo: sel > q.maxl });
      $('bNo').onclick = () => done({ target:-1 });
      if (sale) $('bSale').onclick = () => done({ target:3, sale:true });
    };
    draw();
  });
}
function askTakeover(q){
  const g = S.g, k = q.p, p = g.p[k], t = TILES[q.pos], o = g.p[q.owner];
  hl([q.pos]); speak(`${t.name}, 인수할까요?`);
  say(`🤝 ${IC(t)} ${eul(t.name)} 사 올까요?`, 0);
  return new Promise(res => {
    const gc = E.GROUP_COLORS[t.group], lv = g.level[q.pos];
    const u = S.v3 && window.Board3D.thumb ? window.Board3D.thumb(lv, p.color, q.pos) : '';
    openModal(`<div class="buy"><div class="buy-head" style="--gc:${gc}"><span class="fl">${IC(t)}</span>${esc(t.name)} 인수</div>
      <p>${o.emoji} ${esc(o.name)}의 ${BLD_NAME[lv]}${lv ? '' : '만 있는 땅'}이에요. 사 오면 내 땅이 되고, 바로 더 지을 수도 있어요.</p>
      <div class="lvls"><div class="lv on"><i class="chk"></i><b>${BLD_NAME[lv]}</b>${u ? `<img src="${u}" alt="">` : `<div class="em2">${BLD[lv]}</div>`}<div class="cost">🪙 ${fmt(q.cost)}</div></div></div>
      <div class="buy-sum"><span>인수 값</span><b class="pay">${fmt(q.cost)}</b><span>${q.ability ? '🤝 싸게 인수 능력' : '들인 돈의'}</span><b class="tl">×${q.ability ? g.cfg.takeoverMult : g.cfg.takeBase}</b><span>남는 돈</span><b class="left">${fmt(p.cash - q.cost)}</b></div>
      <div class="mrow"><button class="gbtn yes" id="bYes">🤝 사 오기</button><button class="gbtn no" id="bNo">안 할래요</button></div></div>`);
    const done = v => { snd(v ? 'ok' : 'tap'); closeModal(); hl([]); res(v); };
    $('bYes').onclick = () => done(true); $('bNo').onclick = () => done(false);
  });
}
// 큰 알림 카드 (능력·면제권·인수처럼 놓치기 쉬운 일). 누르면 바로 넘어가요
function bigToast(icon, title, sub, ms){
  if (S.replaying) return Promise.resolve();
  const el = document.createElement('div'); el.className = 'btoast';
  el.innerHTML = `<div class="ic">${icon}</div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
  document.body.appendChild(el);
  return Promise.race([wait(ms), new Promise(r => el.onclick = r)]).then(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); });
}
function askGain(q){
  const g = S.g, p = g.p[q.p];
  return new Promise(res => {
    const card = (a, cls) => `<button class="acard ${cls || ''}" data-a="${a}"><div class="ic">${AB[a].icon}</div><b>${AB[a].name}</b><span>${AB[a].desc}</span><em>${whenLabel(AB[a].when)}</em></button>`;
    openModal(`<h2>${p.emoji} ${esc(p.name)}: 능력 카드 고르기</h2><p>마음에 드는 카드 1장을 골라요. 한 번 쓰면 사라져요.</p>
      <div class="cards">${q.offer.map(a => card(a)).join('')}</div>`);
    speak(`${p.name}, 능력 카드를 골라요`);
    document.querySelectorAll('#modalBox .acard').forEach(b => b.onclick = () => {
      const pick = b.dataset.a;
      if (q.hand.length < q.max) { closeModal(); return res({ pick }); }
      openModal(`<h2>카드는 ${q.max}장까지!</h2><p>버릴 카드를 골라요. 새 카드를 안 받아도 돼요.</p>
        <div class="cards">${q.hand.map(a => card(a, 'old')).join('')}</div>
        <div class="mrow"><button class="big" id="noNew">새 카드(${AB[pick].icon} ${AB[pick].name}) 안 받기</button></div>`);
      document.querySelectorAll('#modalBox .acard').forEach(o => o.onclick = () => { closeModal(); res({ pick, discard:o.dataset.a }); });
      $('noNew').onclick = () => { closeModal(); res({ pick:null }); };
    });
  });
}
const whenLabel = w => ({ any:'⏰ 내 차례 처음에', pre:'🎲 굴리기 전에', post:'🎲 굴린 다음에', land:'📍 도착했을 때', after:'🔄 움직인 다음에' })[w];

/* ================= 이벤트 보여주기 ================= */
function floatAt(k, amt){
  const el = $('pc' + k); if (!el || !amt) return;
  const r = el.getBoundingClientRect(); const f = document.createElement('div');
  f.className = 'float ' + (amt > 0 ? 'plus' : 'minus'); f.textContent = (amt > 0 ? '+' : '') + fmt(amt);
  f.style.left = (r.left + r.width / 2 - 30) + 'px'; f.style.top = (r.top + 10) + 'px';
  $('fx').appendChild(f); setTimeout(() => f.remove(), 1500);
  const sp = S.v3 && window.Board3D.screenPos(k);
  if (sp) { const t = f.cloneNode(true); t.classList.add('tok'); t.style.left = (sp.x - 40) + 'px'; t.style.top = (sp.y - 20) + 'px'; $('fx').appendChild(t); setTimeout(() => t.remove(), 1500); }
}
const coins = (a, b, n) => { if (S.v3 && !S.replaying) window.Board3D.coins(a, b, n); };
const who = k => `${S.g.p[k].emoji} ${esc(S.g.p[k].name)}`;
async function animateMove(k, from, to, steps){
  const n = Math.abs(steps), dir = steps < 0 ? -1 : 1; let pos = from;
  S.g.cur = k;
  if (S.v3) { window.Board3D.setCurrent(k); window.Board3D.view('follow', k); if (!$('actions').children.length) $('msg').textContent = ''; }
  for (let s = 0; s < n; s++) {
    pos = (pos + dir + E.NT) % E.NT;
    snd('step');
    if (S.v3) await window.Board3D.step(k, pos, (n > 12 ? 110 : 190) * S.speed);
    else { placeTok(k, pos); await wait(n > 12 ? 70 : 140); }
  }
  placeTok(k, to);
}
async function showEvent(ev){
  const g = S.g, k = ev.p;
  switch (ev.t) {
    case 'round':
      renderSide();
      if (g.cfg.turnLimit && g.cfg.finalStretch && ev.r === g.cfg.turnLimit - 4) { await say(`🏁 결승 구간! 마지막 5라운드는 통행료 ×${g.cfg.finalMult}`, 1600, true); render(); }
      if (g.cfg.turnLimit && ev.r === g.cfg.turnLimit) await say('⏰ 마지막 라운드예요!', 1200, true);
      break;
    case 'fest': snd('fest'); if (S.v3) window.Board3D.view('overview'); render(); await say(`🎉 깜짝 축제! ${groupNames(ev.grp)} 통행료 ×${g.cfg.festMult}`, 1800, true); break;
    case 'turn': if (S.v3) window.Board3D.view('overview'); if (!g.p[k].ai) snd('turn'); g.cur = k; S.pending = null; render(); setBanner(k); showDice([]); $('msg').textContent = ''; if (g.p[k].ai) await wait(450); break;
    case 'dice': {
      snd('dice', (S.v3 ? 950 : 520) * S.speed);
      if (S.v3) { showDice([]); window.Board3D.view('overview'); await window.Board3D.roll([ev.a, ev.b], 950 * S.speed); }
      else if (!ev.re) { const t0 = Date.now(); while (Date.now() - t0 < 520 * S.speed) { showDice([1 + Math.random() * 6 | 0, 1 + Math.random() * 6 | 0], ['roll', 'roll']); await sleep(70); } }
      if (!S.v3) showDice([ev.a, ev.b]);
      if (ev.a === ev.b) snd('double');
      await say(`${ev.a} + ${ev.b} = ${ev.a + ev.b}${ev.a === ev.b ? ' 더블!' : ''}`, 500, `${ev.a + ev.b}${ev.a === ev.b ? ', 더블' : ''}`);
      break;
    }
    case 'move': await animateMove(k, ev.from, ev.to, ev.steps); break;
    case 'jump': if (S.v3) window.Board3D.view('follow', k); placeTok(k, ev.to); await wait(400); break;
    case 'land': snd('land'); hl([ev.pos]); render(); await wait(250); break;
    case 'salary': {
      const extra = []; if (ev.parts.includes('last')) extra.push(`꼴찌 보너스 +${g.cfg.lastBonus}`); if (ev.parts.includes('lead')) extra.push('1등이라 월급은 저금통에 기부'); if (ev.parts.includes('triple')) extra.push('월급 3배!');
      render(); floatAt(k, ev.amt); snd('salary'); coins(null, k, 7);
      await say(`🏁 출발! 월급 +${fmt(ev.amt)}${extra.length ? '<br><small>' + extra.join(' · ') + '</small>' : ''}`, 1100, `월급 ${ev.amt}`);
      break;
    }
    case 'gain': render(); if (g.p[k].ai) await say(`${who(k)}: 능력 카드 ${AB[ev.ab].icon} ${AB[ev.ab].name}`, 900); break;
    case 'buy': snd('buy'); render(); await say(`🚩 ${who(k)}: ${TILES[ev.pos].name} 샀어요 (-${fmt(ev.amt)})`, 700); break;
    case 'build': snd('build'); render(); if (ev.level === 4) { speak(LMN(ev.pos)); await bigToast('🏛️', `${who(k)}: ${LMN(ev.pos)} 완성!`, `${IC(TILES[ev.pos])} ${TILES[ev.pos].name}의 랜드마크 · 아무도 못 가져가요`, 2200); break; } await say(`${BLD[ev.level]} ${who(k)}: ${TILES[ev.pos].name}에 ${BLD_NAME[ev.level]}${ev.amt ? ' (-' + fmt(ev.amt) + ')' : ' (공짜)'}`, 650); break;
    case 'pay': {
      render(); floatAt(k, -ev.amt); if (ev.to >= 0) floatAt(ev.to, ev.amt);
      snd(ev.why === 'toll' || ev.why === 'trap' ? 'toll' : 'coinOut'); coins(k, ev.to >= 0 ? ev.to : null, ev.why === 'toll' || ev.why === 'trap' ? 9 : 5);
      const why = { toll:'통행료', trap:'🪤 함정 통행료!', fund:'🐷 저금통에 저금', card:'', bday:'🎂 생일 선물', treat:'🍕 한턱' }[ev.why] || '';
      const to = ev.to >= 0 ? ` → ${who(ev.to)}` : ev.to === -2 ? ' → 🐷' : '';
      await say(`💸 ${who(k)}${to} ${fmt(ev.amt)} <small>${why}</small>`, ev.why === 'toll' || ev.why === 'trap' ? 1100 : 700, ev.why === 'toll' || ev.why === 'trap' ? `통행료 ${ev.amt}` : false);
      break;
    }
    case 'sell': snd('coinOut'); render(); await bigToast('🏦', `${who(k)}: ${TILES[ev.pos].name} 팔았어요`, `돈이 모자라서 반값 +${fmt(ev.amt)}`, 1600); break;
    case 'bankrupt': snd('bankrupt'); render(); await say(`😭 ${who(k)} 파산!`, 2000, true); break;
    case 'ticket': snd('ability'); render(); speak('통행료 면제권 사용'); await bigToast('🎫', `${who(k)}: 통행료 면제권!`, `${ev.pos != null ? IC(TILES[ev.pos]) + ' ' + TILES[ev.pos].name + ' · ' : ''}통행료 ${fmt(ev.amt)} → 0`, 2200); break;
    case 'ability': snd('ability'); render(); speak(AB[ev.ab].name); await bigToast(AB[ev.ab].icon, `${who(k)}: ${AB[ev.ab].name}!`, AB[ev.ab].desc, 1700); break;
    case 'gainCash': render(); floatAt(k, ev.amt); snd('coinIn'); coins(null, k, 4); break;
    case 'card': {
      const cd = E.CARDS[ev.card];
      snd('card');
      openModal(`<h2>🍀 행운 카드</h2><div class="lcard"><div class="ic">${cd.icon}</div><b>${cd.name}</b><span>${cardDesc(ev.card)}</span></div><p>${who(k)}</p>`);
      speak(cd.name);
      await Promise.race([new Promise(r => { modalResolve = r; $('modal').onclick = closeModal; }), wait(1900)]);
      $('modal').onclick = null; modalResolve = null; closeModal(); render();
      break;
    }
    case 'trap': snd('trap'); render(); await say(`🪤 ${TILES[ev.pos].name}에 함정을 놓았어요`, 900); break;
    case 'swappos': if (S.v3) window.Board3D.view('overview'); render(); await say(`🔀 ${who(k)} ↔ ${who(ev.j)} 자리 바꾸기!`, 1100); break;
    case 'swapland': render(); await say(`🏳️ ${who(k)}: ${TILES[ev.t2].name} ↔ ${TILES[ev.t1].name} 땅 교환!`, 1300); break;
    case 'takeover': snd('buy'); render(); coins(k, ev.from, 8); speak(`${TILES[ev.pos].name} 인수`); await bigToast('🤝', `${who(k)}: ${IC(TILES[ev.pos])} ${TILES[ev.pos].name} 인수!`, `${who(ev.from)}에게 ${fmt(ev.amt)}을 주고 사 왔어요`, 2000); break;
    case 'island': snd('island'); render(); await say(`🏝️ 모래섬! ${g.cfg.islandTurns}번 쉬어요`, 1100, true); break;
    case 'escape': render(); await say({ ticket:'🛶 탈출권으로 탈출!', pay:`💰 ${ev.amt} 내고 탈출!`, double:'🎉 더블! 섬 탈출!' }[ev.how], 900, true); break;
    case 'stay': render(); await say(`🏝️ 아직 섬이에요 (${ev.left}번 남음)`, 900); break;
    case 'triple': snd('island'); await say('😵 더블 3번! 모래섬으로 가요', 1300, true); break;
    case 'doubleAgain': if (g.p[k].ai) await say('더블! 한 번 더 🎲', 600); break;
    case 'fly': snd('fly'); await say(`🎈 ${ro(TILES[ev.to].name)} 날아가요!`, 700, true); break;
    case 'fundGet': render(); floatAt(k, ev.amt); snd('fund'); coins(null, k, 12); await say(`🐷 저금통 깨기! +${fmt(ev.amt)}`, 1200, true); break;
    case 'gainSkip': break;
    case 'end': break;
  }
}
function cardDesc(id){
  const c = S.g.cfg.cards;
  return ({ lotto:`+${c.lotto}`, scholar:`+${c.scholar}`, repair:`-${c.repair}`, bday:`모두에게 ${c.bday}씩 받아요`, treat:`모두에게 ${c.treat}씩 줘요`,
    bldg:`내 건물 1단계마다 -${c.bldg}`, fund:`저금통에 ${c.fund}`, gostart:'출발 칸으로! 월급도 받아요', goisland:'모래섬으로 바로 가요',
    gospace:'열기구 칸으로 가요', back3:'뒤로 3칸', esc:'갖고 있다가 섬에서 바로 탈출', freet:'갖고 있다가 통행료 1번 공짜', ability:'능력 카드 1장 고르기' })[id];
}

/* ================= 끝 ================= */
function showEnd(){
  const g = S.g, rk = E.rank(g), w = g.p[rk[0]];
  speak(`${w.name} 우승!`); snd('win');
  openModal(`<h2>🏆 ${w.emoji} ${esc(w.name)} 우승!</h2>
    <p>${g.endReason === 'last' ? '마지막까지 남았어요' : '총자산(돈 + 땅·건물 값)이 가장 많아요'}</p>
    <div class="rank">${rk.map((k, n) => `<div><span>${['🥇','🥈','🥉','4️⃣'][n]}</span><span>${g.p[k].emoji} ${esc(g.p[k].name)}</span><b>${g.p[k].alive ? fmt(E.assets(g, k)) : '파산'}</b></div>`).join('')}</div>
    <div class="mrow"><button class="big go" id="eAgain">🎲 한 판 더</button><button class="big" id="eHome">처음 화면</button><button class="sbtn" id="eLog">📜 기록 저장</button></div>`);
  $('eAgain').onclick = () => newGame(S.cfg, S.players, (Math.random() * 2 ** 31) >>> 0, []);
  $('eHome').onclick = () => { S.gameId++; showSetup(); };
  $('eLog').onclick = downloadLog;
}
function downloadLog(){
  const g = S.g;
  const data = { game:'주사위 세계여행', seed:g.seed, cfg:S.cfg, players:S.players, answers:S.answers, winner:g.winner, endReason:g.endReason, events:g.log };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type:'application/json' }));
  a.download = `dicetrip-${new Date().toISOString().slice(0, 10)}-${g.seed}.json`;
  a.click();
}

/* ================= 옆 버튼 ================= */
function updateSideButtons(){
  const lbl = (id, ic, tx, off) => { const b = $(id); b.innerHTML = `<i>${ic}</i><span>${tx}</span>`; b.title = tx; b.classList.toggle('off', !!off); };
  const sfx = prefs.sfx !== false, mus = !!prefs.music;
  lbl('btnSfx', sfx ? '🔔' : '🔕', sfx ? '효과음 켬' : '효과음 끔', !sfx);
  lbl('btnMusic', '🎵', mus ? '음악 켬' : '음악 끔', !mus);
  lbl('btnVoice', S.voice ? '🗣️' : '🤐', S.voice ? '음성 켬' : '음성 끔', !S.voice);
  lbl('btnSpeed', S.speed < 1 ? '🐇' : '🐢', S.speed < 1 ? '빠르게' : '보통');
  lbl('btnView', prefs.flat ? '🧊' : '🗺️', prefs.flat ? '3D로' : '2D로');
  $('btnView').classList.toggle('hidden', !(window.Board3D && window.Board3D.supported()));
}
$('btnVoice').onclick = () => { S.voice = !S.voice; prefs.voice = S.voice; savePrefs(); updateSideButtons(); if (S.voice) speak('음성 안내를 켰어요'); else try { speechSynthesis.cancel(); } catch(e){} };
$('btnSfx').onclick = () => { prefs.sfx = prefs.sfx === false; savePrefs(); if (window.Sound) Sound.setSfx(prefs.sfx); updateSideButtons(); snd('ok'); };
$('btnMusic').onclick = () => { prefs.music = !prefs.music; savePrefs(); if (window.Sound) Sound.setMusic(prefs.music); updateSideButtons(); };
$('btnSpeed').onclick = () => { S.speed = S.speed < 1 ? 1 : 0.4; prefs.speed = S.speed; savePrefs(); updateSideButtons(); };
$('btnMenu').onclick = () => {
  openModal(`<h2>그만할까요?</h2><p>지금까지 한 것은 저장돼요. 처음 화면에서 '이어하기'로 계속할 수 있어요.</p>
    <div class="mrow"><button class="big go" id="mGo">계속하기</button><button class="big" id="mStop">처음 화면으로</button><button class="sbtn" id="mLog">📜 기록 저장</button></div>`);
  $('mGo').onclick = closeModal;
  $('mStop').onclick = () => { S.gameId++; clearActions(); showSetup(); };
  $('mLog').onclick = downloadLog;
};
$('btnView').onclick = () => { prefs.flat = !prefs.flat; savePrefs(); updateSideButtons(); clearActions(); buildBoard(); render(); };
$('btnHelp').onclick = () => {
  openModal(`<h2>❓ 어떻게 해요?</h2><div class="help"><ul>
    <li>🎲 주사위를 굴려서 앞으로 가요. <b>더블</b>이면 한 번 더! (3번 연속이면 🏝️ 모래섬)</li>
    <li>🛒 주인 없는 땅에 서면 살 수 있어요. 내 땅에 다시 오면 🏠집 → 🏢빌딩 → 🏨호텔을 지어요. (1바퀴째 집 · 2바퀴째 빌딩 · 3바퀴째부터 호텔)</li>
    <li>🏛️ 호텔이 있는 내 땅에 또 오면 랜드마크! 통행료가 아주 비싸고, 아무도 인수할 수 없어요.</li>
    <li>🤝 남의 땅에서 통행료를 내면, 그 땅에 들인 돈의 2배를 주고 사 올 수 있어요.</li>
    <li>😥 돈이 모자라면 팔 땅을 직접 골라요 (반값에 팔려요).</li>
    <li style="font-size:13px;opacity:.75">🧸 3D 동물·랜드마크 모델: poly.pizza 무료 모델 — jeremy, Poly by Google, Scott Marshall, Daqian Dong, Anna M, Alexandre Thomas (Ashtom), Roy Koo (IGNITE VR Arcade), J-Toastie, Jake Blakeley (CC BY 3.0) · CreativeTrio, Quaternius (CC0)</li>
    <li>💸 남의 땅에 서면 통행료를 내요. 같은 색 3칸을 다 가지면 통행료 ×1.5!</li>
    <li>🏁 출발을 지나면 월급 +${S.g ? S.g.cfg.salary : 200}. 꼴찌는 보너스, 1등은 월급을 🐷 저금통에 기부해요.</li>
    <li>🐷 저금통 깨기 칸에 서면 저금통 돈을 다 가져가요.</li>
    <li>✨ 능력 카드는 출발을 지날 때마다 1장 골라요. 2장까지 들고 있고, 한 차례에 1장만 써요.</li>
    <li>🍀 행운 카드 칸에서는 카드를 뽑아요. 🎈 열기구 칸에 서면 다음 차례에 가고 싶은 칸으로 날아가요.</li>
    <li>🏆 ${S.g && S.g.cfg.turnLimit ? S.g.cfg.turnLimit + '라운드가 끝나면' : '마지막까지 남으면'} 돈 + 땅 값이 가장 많은 사람이 이겨요.</li>
    </ul></div><div class="mrow"><button class="big go" id="hOk">알겠어요</button></div>`);
  $('hOk').onclick = closeModal;
};

window.addEventListener('beforeunload', () => { if (S.g && !S.g.over) save(); });
// 3D에서는 가운데 카드에 보일 게 없으면 숨겨서 보드가 다 보이게
const centerObs = () => $('center').classList.toggle('empty', !$('msg').textContent.trim() && !$('actions').children.length && !$('diceRow').children.length);
new MutationObserver(centerObs).observe($('center'), { childList: true, subtree: true, characterData: true });
window.__S = S;
showSetup();
showLock();
})();
