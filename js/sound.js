// 주사위 세계여행 — 소리. 녹음 파일 없이 Web Audio로 그 자리에서 만들어요 (전부 직접 만든 소리).
(function(){
'use strict';
let ac = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
const st = { sfx: true, music: false, timer: 0, nextT: 0, step: 0 };

function ctx(){
  if (ac) return ac;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  ac = new C();
  master = ac.createGain(); master.gain.value = .9;
  const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
  musicBus = ac.createGain(); musicBus.gain.value = .22; musicBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
// 태블릿은 손가락으로 누른 뒤에만 소리를 낼 수 있어요
function unlock(){ const a = ctx(); if (a && a.state === 'suspended') a.resume(); }
['pointerdown', 'touchstart', 'keydown'].forEach(e => window.addEventListener(e, unlock, { capture: true, passive: true }));

function tone(f, dur, o){
  o = o || {}; const a = ctx(); if (!a) return;
  const t = a.currentTime + (o.at || 0);
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  if (o.vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = o.vib; lg.gain.value = f * .02; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + .05); }
  const v = o.vol == null ? .3 : o.vol, atk = o.atk || .005;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  let out = osc;
  if (o.lp) { const f2 = a.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; osc.connect(f2); out = f2; }
  out.connect(g); g.connect(o.bus || sfxBus);
  osc.start(t); osc.stop(t + dur + .05);
}
function noise(dur, o){
  o = o || {}; const a = ctx(); if (!a) return;
  const t = a.currentTime + (o.at || 0);
  const src = a.createBufferSource(); src.buffer = noiseBuf;
  const f = a.createBiquadFilter(); f.type = o.ftype || 'bandpass'; f.frequency.setValueAtTime(o.f || 2000, t); f.Q.value = o.q || 1.5;
  if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + dur);
  const g = a.createGain(), v = o.vol == null ? .3 : o.vol;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.atk || .003)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
  src.start(t, Math.random() * .5); src.stop(t + dur + .05);
}
const bell = (f, at, vol, dur) => { tone(f, dur || .35, { at, vol: vol || .18 }); tone(f * 2, (dur || .35) * .6, { at, vol: (vol || .18) * .35 }); };

const SFX = {
  tap(){ tone(1200, .04, { vol: .06 }); },
  turn(){ bell(784, 0, .14); bell(1046, .1, .14); },
  dice(ms){ // 주사위 굴러가는 소리: 처음엔 빠르게, 점점 느리게 딸깍
    const total = Math.max(.3, (ms || 900) / 1000); let t = 0, gap = .025;
    while (t < total * .85) { noise(.04, { at: t, f: 2500 + Math.random() * 2500, q: 4, vol: .22 * (1 - t / total) + .05 }); t += gap; gap *= 1.16; }
    noise(.07, { at: total * .9, f: 1500, q: 2, vol: .35 }); noise(.06, { at: total * .97, f: 1800, q: 2, vol: .28 });
  },
  step(){ tone(560 + Math.random() * 60, .07, { type: 'triangle', to: 380, vol: .18 }); noise(.03, { f: 3000, q: 3, vol: .05 }); },
  land(){ tone(300, .12, { type: 'triangle', to: 180, vol: .2 }); },
  coinIn(){ [1046, 1318, 1568].forEach((f, k) => bell(f, k * .06, .13, .25)); },
  salary(){ [784, 988, 1175, 1568].forEach((f, k) => bell(f, k * .07, .14, .3)); noise(.25, { at: .25, f: 8000, q: .7, vol: .04 }); },
  coinOut(){ tone(700, .18, { type: 'triangle', to: 350, vol: .18 }); noise(.12, { at: .05, f: 4000, q: 1, vol: .05 }); },
  toll(){ tone(392, .16, { type: 'square', vol: .08, lp: 1400 }); tone(311, .3, { at: .14, type: 'square', vol: .08, lp: 1200 }); noise(.15, { at: .1, f: 5000, q: 1, vol: .06 }); },
  buy(){ tone(420, .14, { to: 900, vol: .2 }); bell(1318, .12, .14); },
  build(){ noise(.05, { f: 900, q: 3, vol: .35 }); noise(.05, { at: .12, f: 1000, q: 3, vol: .35 }); bell(1046, .24, .14); bell(1568, .3, .12); },
  card(){ noise(.35, { f: 600, fto: 5000, q: 1.2, vol: .12 }); [1568, 2093, 2637].forEach((f, k) => tone(f, .18, { at: .25 + k * .05, vol: .07 })); },
  ability(){ for (let k = 0; k < 6; k++) tone(1400 + Math.random() * 1400, .12, { at: k * .045, vol: .07 }); tone(523, .4, { at: .05, type: 'triangle', to: 1046, vol: .12 }); },
  double(){ [523, 659, 784, 1046].forEach((f, k) => tone(f, .14, { at: k * .07, type: 'square', vol: .07, lp: 2500 })); },
  island(){ tone(1000, .7, { type: 'sine', to: 260, vol: .16, vib: 6 }); noise(.6, { at: .1, ftype: 'lowpass', f: 600, q: .5, vol: .08 }); },
  fly(){ noise(.6, { f: 300, fto: 3000, q: .8, vol: .12 }); tone(400, .6, { to: 1200, vol: .08 }); },
  fund(){ [659, 784, 988, 1318, 1568, 1976].forEach((f, k) => bell(f, k * .06, .12, .3)); },
  trap(){ tone(110, .35, { type: 'sawtooth', vol: .1, lp: 600 }); tone(98, .35, { at: .15, type: 'sawtooth', vol: .1, lp: 500 }); },
  fest(){ [523, 659, 784, 1046, 784, 1046].forEach((f, k) => tone(f, .12, { at: k * .08, type: 'triangle', vol: .14 })); for (let k = 0; k < 10; k++) noise(.06, { at: .1 + k * .05, f: 4000 + Math.random() * 4000, q: 4, vol: .06 }); },
  bankrupt(){ [392, 370, 349].forEach((f, k) => tone(f, .32, { at: k * .3, type: 'sawtooth', vol: .1, lp: 900 })); tone(330, 1.1, { at: .9, type: 'sawtooth', vol: .1, lp: 800, vib: 5 }); },
  win(){
    const m = [[523, 0], [659, .15], [784, .3], [1046, .45], [784, .75], [1046, .9]];
    m.forEach(([f, t]) => { tone(f, .3, { at: t, type: 'square', vol: .07, lp: 3000 }); tone(f / 2, .3, { at: t, type: 'triangle', vol: .1 }); });
    [523, 659, 784, 1046].forEach(f => tone(f, 1.2, { at: 1.1, type: 'triangle', vol: .08 }));
  },
  wrong(){ tone(180, .15, { type: 'square', vol: .08, lp: 800 }); tone(150, .2, { at: .12, type: 'square', vol: .08, lp: 700 }); },
  ok(){ bell(880, 0, .12); bell(1318, .08, .12); }
};

/* ---------- 배경 음악: 직접 만든 짧은 반복곡 (8마디) ---------- */
const BPM = 104, SPB = 60 / BPM / 2; // 8분음표 길이
const N = { C4:262, D4:294, E4:330, G4:392, A4:440, C5:523, D5:587, E5:659, G5:784, A5:880, C3:131, F3:175, G3:196, A3:220 };
const MEL = ['E5','','G5','E5','D5','','C5','','D5','E5','','G5','A5','','G5','',
             'E5','','D5','C5','A4','','C5','','D5','','E5','D5','C5','','','',
             'G4','','A4','C5','D5','','E5','','G5','','E5','D5','C5','','D5','',
             'E5','G5','A5','G5','E5','','D5','','C5','','D5','','C5','','',''];
const BASS = ['C3','F3','G3','C3','A3','F3','G3','G3'];
function schedule(){
  const a = ctx(); if (!a || !st.music) return;
  while (st.nextT < a.currentTime + .3) {
    const s = st.step % MEL.length, at = st.nextT - a.currentTime;
    const n = MEL[s]; if (n) tone(N[n], SPB * 1.6, { at: Math.max(0, at), type: 'triangle', vol: .16, bus: musicBus });
    if (s % 8 === 0) { const b = N[BASS[(s / 8) % BASS.length]]; tone(b, SPB * 7, { at: Math.max(0, at), type: 'sine', vol: .22, bus: musicBus }); tone(b * 1.5, SPB * 3, { at: Math.max(0, at) + SPB * 4, type: 'sine', vol: .1, bus: musicBus }); }
    if (s % 4 === 2) noise(.05, { at: Math.max(0, at), f: 7000, q: 1, vol: .03, bus: musicBus });
    st.nextT += SPB; st.step++;
  }
}

window.Sound = {
  play(name, arg){ if (!st.sfx) return; const a = ctx(); if (!a) return; if (a.state === 'suspended') a.resume(); try { SFX[name] && SFX[name](arg); } catch(e){} },
  setSfx(on){ st.sfx = !!on; },
  setMusic(on){
    st.music = !!on; clearInterval(st.timer);
    const a = ctx(); if (!a) return;
    if (on) { if (a.state === 'suspended') a.resume(); st.nextT = a.currentTime + .1; st.timer = setInterval(schedule, 100); schedule(); }
  },
  get sfx(){ return st.sfx; }, get music(){ return st.music; },
  names: Object.keys(SFX)
};
// 화면이 꺼지거나 다른 앱으로 가면 음악을 멈췄다가 돌아오면 다시
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
})();
