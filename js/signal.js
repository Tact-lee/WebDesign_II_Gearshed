// GEARSHED — Signal Chain page.
// Guitar → pedals on the cable → amp. The cable between two boxes is drawn as the waveform leaving the left one.
// Click gear on the shelf to put it on or take it off; drag pedals along the cable to reorder, off it to remove. No knobs.
// Guitar and amp are optional too: with no amp the pedals (or the bare guitar) go straight out; with no guitar it is silent.

import { GUITARS, PEDALS, AMPS, buildChain, buildMaster, loadDI } from './signal-audio.js';
import { applyStatic, t as tx } from './i18n.js?v=202612020350';

applyStatic('signal');
const ui = (s, vars) => tx('signal', s, s, vars);

const $ = (s, r = document) => r.querySelector(s);
const SHORT = { 'maestro-fz1': 'FZ-1', 'fuzz-face': 'Fuzz Face', 'vox-v846': 'V846', 'roland-re-201': 'RE-201', 'boss-ds-1': 'DS-1', 'proco-rat': 'RAT', 'ibanez-ts808': 'TS808', 'klon-centaur': 'Centaur' };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { guitar: 'es-335', chain: [], amp: 'vox-ac30', playing: false, vol: 0.5 };
const byId = (list, id) => list.find((x) => x.id === id);
const name = (x) => `${x.brand} ${x.model}`;
const say = (t) => { $('#say').textContent = t; };

/* ---------- audio ---------- */
let ac = null, master = null, src = null, cur = null, buildNo = 0;
const volGain = (v) => (v <= 0 ? 0 : 10 ** ((-36 + 36 * v) / 20));    // starts low: the slider's middle is −18 dB

async function rebuild(newSource) {
  if (!ac) return;
  const no = ++buildNo, g = byId(GUITARS, state.guitar);
  master.wet.gain.setTargetAtTime(state.amp ? 0.1 : 0, ac.currentTime, 0.03);   // a bare guitar stays fully dry
  if (!g) { retire(cur, src, src); cur = null; src = null; return; }
  let di;
  try { di = await loadDI(ac, g); } catch { say(ui('The recording for the {model} could not be loaded. Try another guitar.', { model: g.model })); return; }
  if (no !== buildNo) return;                                           // a newer change has already started
  const ch = buildChain(ac, state.chain, state.amp, { bpm: g.bpm, inGain: di.inGain });
  const out = ac.createGain(); out.gain.value = 0;
  ch.out.connect(out).connect(master.in);
  let s = src;
  if (newSource || !src) { s = ac.createBufferSource(); s.buffer = di.buf; s.loop = true; s.start(); }
  s.connect(ch.in);
  out.gain.setTargetAtTime(1, ac.currentTime, 0.02);                    // short crossfade between the old and new chain
  retire(cur, s !== src ? src : null, src);
  src = s; cur = { ch, out };
}
// fade a chain out, then disconnect it (and stop its source when that source is not reused)
function retire(old, oldSrc, feed) {
  if (!old) return;
  old.out.gain.setTargetAtTime(0, ac.currentTime, 0.02);
  setTimeout(() => {
    try { feed?.disconnect(old.ch.in); } catch {}
    old.out.disconnect(); old.ch.stop();
    try { oldSrc?.stop(); } catch {}
  }, 300);
}

async function setPlaying(on) {
  const btn = $('.play');
  if (on && !state.guitar && !ac) { say(ui('Put a guitar on first.')); return; }
  if (on && !ac) {
    btn.setAttribute('aria-busy', 'true');
    ac = new AudioContext({ latencyHint: 'playback' });
    master = buildMaster(ac);
    await rebuild(true);
    btn.removeAttribute('aria-busy');
    if (!cur) { ac.close(); ac = null; return; }
  }
  if (!ac) return;
  state.playing = on;
  btn.setAttribute('aria-pressed', String(on));
  $('.play-txt').textContent = ui(on ? 'Stop' : 'Play');
  const t = ac.currentTime;
  if (on) { await ac.resume(); master.vol.gain.setTargetAtTime(volGain(state.vol), ac.currentTime, 0.03); loop(); }
  else { master.vol.gain.setTargetAtTime(0, t, 0.03); setTimeout(() => { if (!state.playing) ac.suspend(); }, 160); }
  say(ui(on ? 'Playing.' : 'Stopped.'));
}

/* ---------- stage ---------- */
const stage = $('.stage'), board = $('.board'), wire = $('.wire'), g2 = wire.getContext('2d');
let geo = null;            // measured layout: cable y, segment ends, pedal centres
let baseCx = [];          // pedal centres without an open place — drop positions are read against these so the place does not jump
let preview = null;        // gear being dragged from the shelf: { kind, x, at (pedal index) } — the stage shows where it will land
const slot = document.createElement('div');
slot.className = 'drop-slot'; slot.hidden = true; slot.setAttribute('aria-hidden', 'true'); stage.append(slot);

function renderStage() {
  const g = byId(GUITARS, state.guitar), a = byId(AMPS, state.amp);
  for (const [sel, x] of [['.slot-guitar', g], ['.slot-amp', a]]) {
    const fig = $(sel), img = $('img', fig);
    fig.classList.toggle('is-empty', !x);
    fig.tabIndex = x ? 0 : -1;
    if (!x) { fig.removeAttribute('aria-label'); continue; }
    if (!img.src.endsWith(x.img)) img.src = x.img;
    img.alt = `${x.brand} ${x.model}`;
    fig.setAttribute('aria-label', `${x.brand} ${x.model}. Click or press Delete to take it off.`);
    $('figcaption', fig).textContent = `${x.brand} ${x.model}`;
  }
  if (a) $('.slot-amp').style.setProperty('--ah', a.ar > 2 ? '14svh' : '32svh');
  if (g) $('.slot-guitar').style.setProperty('--k', g.k.toFixed(3));   // 기타끼리 실제 길이 비율   // heads are short and wide, combos tall

  const keep = new Map([...board.children].map((li) => [li.dataset.id, li]));
  const frag = document.createDocumentFragment();
  state.chain.forEach((id, i) => {
    const p = byId(PEDALS, id);
    let li = keep.get(id);
    if (!li) {
      li = document.createElement('li');
      li.className = 'pedal'; li.dataset.id = id; li.tabIndex = 0;
      li.style.setProperty('--h', p.h);
      li.innerHTML = `<img src="${p.img}" alt="" draggable="false" /><span class="name">${SHORT[id]}</span>`;
      bindPedal(li);
    }
    li.setAttribute('aria-label', `${p.brand} ${p.model}, ${i + 1} of ${state.chain.length}. Arrow keys move it along the cable; Delete takes it off.`);
    frag.append(li);
  });
  board.replaceChildren(frag);
  layout();
}

/* 좁은 화면(≤900px) — 데스크톱의 가로 구성을 90° 돌린 세로 체인: 기타는 위에 눕고(넥이 오른쪽), 케이블은 아래로 곧게, 페달은 케이블 위에
   위아래로 줄 서고, 앰프는 맨 아래. 케이블은 화면 폭 40% 자리 — 오른쪽은 페달 이름 자리. 크기는 화면 높이(svh) 기준 */
const VERT = matchMedia('(max-width: 900px)');
const PH_V = 8;   // 세로 체인에서 페달 기본 높이(svh)
function layoutV() {
  const sr = stage.getBoundingClientRect(), W = sr.width, H = sr.height, svh = innerHeight / 100;
  const cx = Math.round(W * 0.4), gF = $('.slot-guitar'), aF = $('.slot-amp');
  const g = byId(GUITARS, state.guitar), a = byId(AMPS, state.amp);
  let y0 = 0, y1 = H;
  if (g) {
    const L = Math.min(0.92 * W, (W - 12 - cx) / 0.75) * g.k, T = L * g.ar;   // 눕힌 길이·두께 — 헤드까지 화면 안에, 기타끼리 실제 길이 비율(k)
    Object.assign(gF.style, { left: `${Math.round(cx - 0.25 * L)}px`, top: '8px', width: `${Math.round(L)}px`, height: `${Math.round(T)}px` });
    gF.style.setProperty('--L', `${Math.round(L)}px`); gF.style.setProperty('--T', `${Math.round(T)}px`);
    y0 = 8 + T * 0.86;                                                   // 몸통 아래 가장자리에서 케이블이 나온다
  }
  if (a) {
    let ah = (a.ar > 2 ? 7 : 13) * svh;
    ah = Math.min(ah, (W * 0.62) / a.ar);
    const aw = ah * a.ar, top = H - 28 - ah;                            // 28: 아래 이름 자리
    Object.assign(aF.style, { left: `${Math.round(Math.max(8, cx - aw / 2))}px`, top: `${Math.round(top)}px`, width: `${Math.round(aw)}px`, height: `${Math.round(ah)}px` });
    y1 = top + 2;
  }
  const items = [...board.children].map((li) => { const p = byId(PEDALS, li.dataset.id); return { li, w: PH_V * svh * p.h }; });
  const pv = preview?.kind === 'pedal' ? byId(PEDALS, preview.id) : null;
  if (pv) items.splice(preview.at, 0, { li: null, w: PH_V * svh * pv.h });
  const sum = items.reduce((s, it) => s + it.w, 0), span = y1 - y0, minGap = 20;
  const s = items.length ? Math.min(1, (span - minGap * (items.length + 1)) / sum) : 1;
  const gap = (span - sum * s) / (items.length + 1);
  let y = y0 + gap, from = y0;
  const segs = [];
  items.forEach((it) => {
    const w = it.w * s;
    if (!it.li) { y += w + gap; return; }
    it.li.style.setProperty('--s', s.toFixed(3));
    it.li.style.setProperty('--x', `${cx}px`);
    if (!it.li.classList.contains('is-dragging')) it.li.style.setProperty('--y', `${y + w / 2}px`);
    if (!it.li.dataset.placed) { it.li.dataset.placed = '1'; it.li.classList.add('is-new'); requestAnimationFrame(() => requestAnimationFrame(() => it.li.classList.remove('is-new'))); }
    segs.push([from, y]); from = y + w; it.cx = y + w / 2; y += w + gap;
  });
  segs.push([from, y1]);
  slot.hidden = true;
  if (!preview) baseCx = items.map((it) => it.cx);
  geo = { vert: true, cx, cy: 0, segs: pv ? [] : segs, items: items.filter((it) => it.li), x0: y0, x1: y1, svh };
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (wire.width !== Math.round(W * dpr) || wire.height !== Math.round(H * dpr)) { wire.width = Math.round(W * dpr); wire.height = Math.round(H * dpr); }
  g2.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function layout() {
  if (VERT.matches) { layoutV(); return; }
  for (const f of document.querySelectorAll('.slot')) f.removeAttribute('style');   // 세로 체인에서 준 자리를 지운다
  if (state.guitar) $('.slot-guitar').style.setProperty('--k', byId(GUITARS, state.guitar).k.toFixed(3));
  if (state.amp) $('.slot-amp').style.setProperty('--ah', byId(AMPS, state.amp).ar > 2 ? '14svh' : '32svh');
  const sr = stage.getBoundingClientRect();
  const gr = $('.slot-guitar img').getBoundingClientRect(), ar = $('.slot-amp img').getBoundingClientRect();
  const probe = getComputedStyle(document.documentElement);
  const svh = sr.height / 100 || innerHeight / 100;
  const cy = (parseFloat(probe.getPropertyValue('--floor')) - 8) * svh;
  // with no guitar the cable starts at the left edge; with no amp it runs off the right edge
  const x0 = state.guitar ? gr.right - sr.left - gr.width * 0.12 : 0, x1 = state.amp ? ar.left - sr.left + 2 : sr.width;
  const items = [...board.children].map((li) => { const p = byId(PEDALS, li.dataset.id); return { li, w: 14 * svh * p.h * p.ar }; });
  const pv = preview?.kind === 'pedal' ? byId(PEDALS, preview.id) : null;
  if (pv) items.splice(preview.at, 0, { li: null, w: 14 * svh * pv.h * pv.ar });   // an empty place on the cable, the others move apart
  const sumW = items.reduce((s, it) => s + it.w, 0), span = x1 - x0, minGap = 34;
  const s = items.length ? Math.min(1, (span - minGap * (items.length + 1)) / sumW) : 1;
  const gap = (span - sumW * s) / (items.length + 1);
  let x = x0 + gap;
  const segs = [];
  let from = x0;
  items.forEach((it) => {
    const w = it.w * s;
    if (!it.li) { const h = w / pv.ar; place(x, cy - h / 2, w, h); x += w + gap; return; }
    it.li.style.setProperty('--s', s.toFixed(3));
    if (!it.li.classList.contains('is-dragging')) it.li.style.setProperty('--x', `${x + w / 2}px`);
    if (!it.li.dataset.placed) {                                       // a new pedal appears in its place instead of sliding in from the left edge
      it.li.dataset.placed = '1'; it.li.classList.add('is-new');
      requestAnimationFrame(() => requestAnimationFrame(() => it.li.classList.remove('is-new')));
    }
    segs.push([from, x]); from = x + w; it.cx = x + w / 2; x += w + gap;
  });
  segs.push([from, x1]);
  if (state.amp) segs.push([ar.right - sr.left - 2, sr.width]);        // after the amp, out to the room
  if (preview && preview.kind !== 'pedal') {                          // a guitar or amp: its outline where it will stand
    const x = byId(preview.kind === 'guitar' ? GUITARS : AMPS, preview.id), floor = cy + 8 * svh;
    const h = preview.kind === 'guitar' ? parseFloat(probe.getPropertyValue('--gh')) * svh * x.k : (x.ar > 2 ? 14 : 32) * svh, w = h * x.ar;
    const f = $(preview.kind === 'guitar' ? '.slot-guitar' : '.slot-amp').getBoundingClientRect();
    place(preview.kind === 'guitar' ? f.left - sr.left : f.right - sr.left - w, floor - h, w, h);
  }
  if (!preview || (preview.kind === 'pedal' && !pv)) slot.hidden = true;
  if (!preview) baseCx = items.map((it) => it.cx);
  geo = { cy, segs: pv ? [] : segs, items: items.filter((it) => it.li), x0, x1, svh };
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (wire.width !== Math.round(sr.width * dpr)) { wire.width = Math.round(sr.width * dpr); wire.height = Math.round(sr.height * dpr); }
  g2.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function place(x, y, w, h) { slot.hidden = false; Object.assign(slot.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }); }

/* ---------- the wire: each segment shows the signal leaving the box on its left ---------- */
const scale = [], bufs = [];
const N = 1100;                                                        // samples shown per segment (~25 ms)
function draw() {
  if (!geo) return;
  const { cy, svh } = geo, H = geo.vert ? Math.min(5 * svh, 40) : Math.min(9 * svh, 78);   // 세로 체인은 옆 이름 자리를 남긴다
  const segs = geo.segs.length ? geo.segs : [[geo.x0, geo.x1]];
  g2.clearRect(0, 0, wire.width, wire.height);
  g2.lineWidth = 1.6; g2.lineJoin = 'round'; g2.lineCap = 'round'; g2.strokeStyle = '#15130f';
  const taps = state.playing && cur && geo.segs.length ? cur.ch.taps : null;
  // 가로 체인은 (진행, 흔들림) → (x, y), 세로 체인은 → (cx + 흔들림, y)
  const P = geo.vert ? (t, v) => [geo.cx + v, t] : (t, v) => [t, cy - v];
  const lineTo = (t, v) => g2.lineTo(...P(t, v));
  segs.forEach(([a, b], i) => {
    if (b - a < 2) return;
    g2.beginPath(); g2.moveTo(...P(a, 0));
    const an = taps && taps[i];
    if (an) {
      const d = bufs[i] && bufs[i].length === an.fftSize ? bufs[i] : (bufs[i] = new Float32Array(an.fftSize));
      an.getFloatTimeDomainData(d);
      let t0 = 1; for (let k = 1; k < d.length - N; k++) if (d[k - 1] < 0 && d[k] >= 0) { t0 = k; break; }   // trigger on a rising zero crossing
      let pk = 0; for (let k = t0; k < t0 + N; k++) pk = Math.max(pk, Math.abs(d[k]));
      scale[i] = (scale[i] ?? H / 0.3) * 0.82 + (H / Math.max(pk, 0.02)) * 0.18;
      const w = b - a;
      for (let k = 0; k <= w; k += 1.5) {
        const u = k / w, v = d[t0 + Math.floor(u * (N - 1))] || 0, taper = 1 - (2 * u - 1) ** 10;
        lineTo(a + k, v * scale[i] * taper);
      }
    }
    lineTo(b, 0); g2.stroke();
  });
}
let raf = 0, last = 0;
function loop(t = 0) {
  cancelAnimationFrame(raf);
  if (!state.playing) { draw(); return; }
  if (!REDUCED || t - last > 200) { draw(); last = t; }
  raf = requestAnimationFrame(loop);
}

/* ---------- shelf ---------- */
function renderShelf() {
  const gEl = $('.g-guitars .items'), pEl = $('.g-pedals .items'), aEl = $('.g-amps .items');
  gEl.replaceChildren(...GUITARS.map((g) => pick(g, 'guitar', () => setGuitar(g.id))));
  pEl.replaceChildren(...PEDALS.map((p) => pick(p, 'pedal', () => togglePedal(p.id))));
  aEl.replaceChildren(...AMPS.map((a) => pick(a, 'amp', () => setAmp(a.id))));
  syncShelf();
}
function pick(x, kind, on) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pick'; b.dataset.id = x.id;
  if (x.h) b.style.setProperty('--h', x.h);
  if (x.k) b.style.setProperty('--k', x.k.toFixed(3));
  if (x.ar > 2) b.style.setProperty('--th', '3.4svh');
  b.setAttribute('aria-label', name(x));
  b.title = name(x);
  b.innerHTML = `<img src="${x.img}" alt="" draggable="false" />`;
  b.addEventListener('click', () => { if (b.dataset.dragged) delete b.dataset.dragged; else on(); });
  bindShelfDrag(b, x, kind);
  return b;
}
// 선반 — 무대에 있는 장비는 빠진다. 들고 있는 동안에도 실시간으로: 선반에서 들어 올린 장비는 그 자리가 곧바로 닫히고,
// 무대에서 들어 선반 위로 가져오면 돌아갈 자리가 미리 열린다(점선). 나머지는 새 자리로 미끄러진다(FLIP)
let held = null;           // { kind, id, from: 'shelf' | 'stage', over } — 지금 들고 있는 장비
const onStage = (kind, id) => (kind === 'guitar' ? state.guitar === id : kind === 'amp' ? state.amp === id : state.chain.includes(id));
function syncShelf() {
  for (const [kind, sel] of [['guitar', '.g-guitars'], ['pedal', '.g-pedals'], ['amp', '.g-amps']]) {
    const picks = [...document.querySelectorAll(`${sel} .pick`)];
    const before = new Map(picks.map((b) => [b, b.hidden ? null : b.getBoundingClientRect().left]));
    for (const b of picks) {
      const id = b.dataset.id, mine = held && held.kind === kind && held.id === id;
      const incoming = mine && held.from === 'stage' && held.over;
      b.hidden = incoming ? false : (mine && held.from === 'shelf') || onStage(kind, id);
      b.classList.toggle('is-incoming', !!incoming);
    }
    if (REDUCED) continue;
    for (const b of picks) {
      if (b.hidden) continue;
      const old = before.get(b), now = b.getBoundingClientRect().left;
      if (old === null) b.animate([{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
      else if (Math.abs(old - now) > 0.5) b.animate([{ translate: `${old - now}px 0` }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }
}
const overShelf = (e) => e.clientY >= $('.shelf').getBoundingClientRect().top - 24;

/* ---------- changes ---------- */
function changed(newSource, msg) { syncShelf(); renderStage(); rebuild(newSource); if (msg) say(msg); }
// clicking the chosen guitar or amp again takes it off
// keep: a drag onto the stage only ever puts gear on, never takes the same piece off
function setGuitar(id, keep) { if (keep && id === state.guitar) return; const off = id === state.guitar; state.guitar = off ? null : id; changed(true, off ? ui('Guitar off. No sound.') : `${name(byId(GUITARS, id))}.`); }
function setAmp(id, keep) { if (keep && id === state.amp) return; const off = id === state.amp; state.amp = off ? null : id; changed(false, off ? ui('Amp off. The signal goes straight out.') : `Amp: ${name(byId(AMPS, id))}.`); }
function togglePedal(id) {
  const p = byId(PEDALS, id), i = state.chain.indexOf(id);
  if (i < 0) state.chain.push(id); else state.chain.splice(i, 1);
  changed(false, `${p.model} ${i < 0 ? 'on the cable' : 'taken off'}.`);
}
function move(id, to) {
  const from = state.chain.indexOf(id);
  to = Math.max(0, Math.min(state.chain.length - 1, to));
  if (from === to) return false;
  state.chain.splice(to, 0, state.chain.splice(from, 1)[0]);
  changed(false, `${byId(PEDALS, id).model} is now ${to + 1} of ${state.chain.length}.`);
  return true;
}

/* ---------- drag from the shelf: a guitar or amp dropped anywhere on the stage goes on; a pedal dropped near the cable goes in at that spot ---------- */
function bindShelfDrag(b, x, kind) {
  let d = null;
  // move/up are heard on the window, so a lost pointer capture can never leave the photo stuck on screen
  const stop = () => {
    d?.ghost?.remove(); stage.classList.remove('is-dropping'); document.body.classList.remove('is-holding'); d = null;
    if (preview) { preview = null; layout(); }
    removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', cancel);
  };
  const cancel = () => { stop(); if (held) { held = null; syncShelf(); } };
  b.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    stop();
    d = { x: e.clientX, y: e.clientY, ghost: null };
    addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', cancel);
  });
  function onMove(e) {
    if (!d) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      const r = $('img', b).getBoundingClientRect();
      d.ghost = document.createElement('img');
      d.ghost.className = 'ghost'; d.ghost.src = x.img; d.ghost.alt = '';
      d.ghost.style.height = `${r.height * 1.5}px`;
      document.body.append(d.ghost);
      stage.classList.add('is-dropping'); document.body.classList.add('is-holding');
      held = { kind, id: x.id, from: 'shelf' }; syncShelf();
    }
    d.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    const next = target(e), key = next && `${next.kind}:${next.at ?? ''}`;
    if (key !== (preview && `${preview.kind}:${preview.at ?? ''}`)) { preview = next; layout(); }
  }
  // where a drop at this pointer would land: null when it would change nothing
  function target(e) {
    const sr = stage.getBoundingClientRect(), y = e.clientY - sr.top, px = e.clientX - sr.left;
    if (e.clientY >= $('.shelf').getBoundingClientRect().top) return null;
    if (kind !== 'pedal') return { kind, id: x.id };
    if (geo.vert) return Math.abs(px - geo.cx) >= 120 ? null : { kind, id: x.id, at: baseCx.filter((c) => c < y).length };
    if (Math.abs(y - geo.cy) >= geo.svh * 16) return null;
    return { kind, id: x.id, at: baseCx.filter((c) => c < px).length };
  }
  function onUp(e) {
    if (!d) return;
    const dragged = !!d.ghost;
    const t = dragged ? target(e) : null;
    held = null;
    stop();
    if (!dragged) return;
    b.dataset.dragged = '1';                                          // the click that follows a drag is not a toggle
    setTimeout(() => delete b.dataset.dragged, 0);                    // …and when the drop lands elsewhere no click comes at all
    if (!t) { syncShelf(); return; }                                 // 선반으로 돌아왔거나 케이블에서 멀다: 원래 자리로
    if (kind === 'guitar') setGuitar(x.id, true);
    else if (kind === 'amp') setAmp(x.id, true);
    else { state.chain.splice(t.at, 0, x.id); changed(false, `${x.model} on the cable, ${t.at + 1} of ${state.chain.length}.`); }
  }
}

/* ---------- pedals on the cable: drag along to reorder, off to remove, click to remove ---------- */
function bindPedal(li) {
  let drag = null;
  li.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, moved: false };
    li.setPointerCapture(e.pointerId);
  });
  li.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true; drag.last = e; li.classList.add('is-dragging');
    const sr = stage.getBoundingClientRect();
    // 케이블을 따라 끌면 순서가, 케이블에서 멀리 끌어내면 빠진다(세로 체인은 위아래가 케이블 방향)
    if (geo.vert) { li.style.setProperty('--y', `${e.clientY - sr.top}px`); li.style.translate = `${dx}px 0`; }
    else { li.style.setProperty('--x', `${e.clientX - sr.left}px`); li.style.translate = `0 ${dy}px`; }
    const out = geo.vert ? Math.abs(dx) > 90 : Math.abs(dy) > geo.svh * 12;
    if (out !== li.classList.contains('is-out')) { li.classList.toggle('is-out', out); held = out ? { kind: 'pedal', id: li.dataset.id, from: 'stage', over: true } : null; syncShelf(); }
    document.body.classList.add('is-holding');
  });
  const end = (e) => {
    if (!drag) return;
    const id = li.dataset.id, moved = drag.moved, out = li.classList.contains('is-out');
    drag = null; li.classList.remove('is-dragging', 'is-out'); li.style.translate = ''; held = null; document.body.classList.remove('is-holding');
    if (!moved || out) { togglePedal(id); return; }
    const r = stage.getBoundingClientRect(), x = geo.vert ? e.clientY - r.top : e.clientX - r.left;
    const others = geo.items.filter((it) => it.li !== li);
    const to = others.filter((it) => it.cx < x).length;
    if (!move(id, to)) layout();
  };
  li.addEventListener('pointerup', end);
  // 포인터 캡처를 놓치면(창 밖에서 놓기, 브라우저가 캡처를 푼 경우) pointerup이 오지 않아 페달이 반투명하게 남고 케이블이 끊겼다 —
  // 그때는 마지막으로 본 자리에서 놓은 것으로 끝낸다
  li.addEventListener('lostpointercapture', () => { if (drag) end(drag.last || { clientX: drag.x, clientY: drag.y }); });
  li.addEventListener('pointercancel', () => { drag = null; li.classList.remove('is-dragging', 'is-out'); li.style.translate = ''; held = null; document.body.classList.remove('is-holding'); syncShelf(); layout(); });
  li.addEventListener('keydown', (e) => {
    const id = li.dataset.id, i = state.chain.indexOf(id);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); if (move(id, i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1))) board.querySelector(`[data-id="${id}"]`).focus(); }
    if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'Enter') { e.preventDefault(); togglePedal(id); $(`.g-pedals .pick[data-id="${id}"]`).focus(); }
  });
}

/* ---------- 무대의 기타·앰프: 들어서 선반 위에 놓으면 빠진다(돌아갈 자리가 미리 열린다). 다른 곳에 놓으면 제자리로 ---------- */
function bindSlotDrag(fig, kind, off) {
  let d = null;
  const quit = () => { removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onCancel); };
  const finish = () => { d?.ghost?.remove(); fig.classList.remove('is-lifted'); document.body.classList.remove('is-holding'); d = null; quit(); };
  fig.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || fig.classList.contains('is-empty')) return;
    d = { x: e.clientX, y: e.clientY, ghost: null };
    addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onCancel);
  });
  function onMove(e) {
    if (!d) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      const img = $('img', fig), r = img.getBoundingClientRect();
      d.ghost = document.createElement('img');
      d.ghost.className = 'ghost'; d.ghost.src = img.src; d.ghost.alt = '';
      d.ghost.style.height = `${r.height * 0.6}px`;                     // 무대 크기 그대로면 화면을 가린다
      document.body.append(d.ghost);
      fig.classList.add('is-lifted'); document.body.classList.add('is-holding');
      held = { kind, id: kind === 'guitar' ? state.guitar : state.amp, from: 'stage', over: false };
    }
    d.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    const over = overShelf(e);
    if (over !== held.over) { held.over = over; syncShelf(); }
  }
  function onUp(e) {
    if (!d) return;
    const moved = !!d.ghost, over = moved && overShelf(e);
    held = null; finish();
    if (!moved) return;
    fig.dataset.dragged = '1'; setTimeout(() => delete fig.dataset.dragged, 0);
    if (over) off(); else syncShelf();
  }
  function onCancel() { held = null; finish(); syncShelf(); }
}

/* ---------- controls ---------- */
for (const [sel, off] of [['.slot-guitar', () => setGuitar(state.guitar)], ['.slot-amp', () => setAmp(state.amp)]]) {
  const fig = $(sel);
  fig.addEventListener('click', () => { if (fig.dataset.dragged) { delete fig.dataset.dragged; return; } if (!fig.classList.contains('is-empty')) off(); });
  bindSlotDrag(fig, sel === '.slot-guitar' ? 'guitar' : 'amp', off);
  fig.addEventListener('keydown', (e) => { if (['Enter', 'Delete', 'Backspace'].includes(e.key) && !fig.classList.contains('is-empty')) { e.preventDefault(); off(); } });
}
$('.play').addEventListener('click', () => setPlaying(!state.playing));
$('.vol input').addEventListener('input', (e) => {
  state.vol = +e.target.value;
  if (ac && state.playing) master.vol.gain.setTargetAtTime(volGain(state.vol), ac.currentTime, 0.03);
});
addEventListener('keydown', (e) => {
  if (e.key !== ' ' || e.target.closest('button, input, a, li')) return;
  e.preventDefault(); setPlaying(!state.playing);
});
addEventListener('resize', () => layout());
VERT.addEventListener('change', () => layout());
for (const img of document.querySelectorAll('.slot img')) img.addEventListener('load', () => layout());

renderShelf();
renderStage();
