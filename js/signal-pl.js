// GEARSHED — Signal 프리로더.
// 어두운 화면에서 케이블 한 가닥이 출렁이며 내려와, 받는 만큼 잦아들어 무대 케이블 자리에 안착한다.
// 다 받으면(또는 2초) 첫 기타(ES-335) 녹음의 실제 파형으로 잠깐 출렁인 뒤 평평해지고, 바탕이 걷히며 무대 케이블로 이어진다. 전체 3초 안쪽.
// 소리는 받아서 풀기만 하고 재생하지 않는다(클릭 전에는 재생할 수 없다). 움직임 줄이기 설정이면 건너뛴다.

import { GUITARS, PEDALS, AMPS } from './signal-audio.js';

// 프리로더 전체는 브라우저 탭마다 처음 한 번만 — 이번 방문에서 이미 봤으면 짧은 축약판(저장소를 못 쓰면 매번 전체)
const plSeen = (k) => { try { if (sessionStorage.getItem(k)) return true; sessionStorage.setItem(k, '1'); } catch {} return false; };
const pl = document.querySelector('.pl');
if (pl) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) pl.remove();
  else run(plSeen('gs-pl-signal'));
}

function run(quick) {   // quick: 다시 온 방문 — 케이블이 출렁이다 안착하는 것까지만, 녹음 파형으로 떠는 단계는 빼고 바탕이 걷힌다(약 1.4초)
  const $ = (s) => document.querySelector(s);
  const cv = pl.querySelector('canvas'), g2 = cv.getContext('2d');
  const [MIN, CAP, WAVE, OUT] = quick ? [750, 900, 0, 650] : [1400, 2000, 650, 1100];   // ms
  const t0 = performance.now();
  document.body.classList.add('pl-on');

  // 받기: 장비 사진 전부 + 첫 기타 녹음. 선이 잦아드는 정도가 곧 받은 양이다
  const all = [...new Set([...GUITARS, ...PEDALS, ...AMPS].map((x) => x.img))];
  let done = 0, wave = null;
  const total = all.length + 1;
  all.forEach((src) => { const im = new Image(); im.onload = im.onerror = () => { done++; }; im.src = src; });
  const g = GUITARS.find((x) => x.id === 'es-335');
  fetch(new URL(`../assets/signal/di/${g.di}.wav`, import.meta.url))
    .then((r) => r.arrayBuffer())
    .then((b) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b))
    .then((buf) => { wave = buf.getChannelData(0); })
    .catch(() => {})
    .finally(() => { done++; });

  // 케이블 높이와 끊기는 자리(기타·앰프): 무대 코드(js/signal.js layout)와 같은 식
  let geo = null;
  function measure() {
    const stage = $('.stage'), gi = $('.slot-guitar img'), ai = $('.slot-amp img');
    if (!stage || !gi || !ai) return;
    const sr = stage.getBoundingClientRect(), gr = gi.getBoundingClientRect(), ar = ai.getBoundingClientRect();
    const svh = sr.height / 100 || innerHeight / 100;
    const cy = sr.top + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--floor')) - 8) * svh;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 좁은 화면의 무대 케이블은 세로라 이어 붙이지 않는다 — 가로 케이블 그대로 바탕과 함께 걷힌다(css)
    const vert = matchMedia('(max-width: 900px)').matches;
    geo = { cy, svh, stageSegs: vert ? [[0, innerWidth]] : [[gr.right - gr.width * 0.12, ar.left + 2], [ar.right - 2, innerWidth]] };
  }
  addEventListener('resize', measure);

  let prog = 0, phase = 'load', tw = 0;
  const ink = [21, 19, 15], cream = [236, 233, 225];
  const mix = (u) => `rgb(${cream.map((c, i) => Math.round(c + (ink[i] - c) * u)).join(',')})`;

  function frame(now) {
    const t = now - t0;
    if (!geo) measure();
    if (!geo) { requestAnimationFrame(frame); return; }
    prog += (done / total - prog) * 0.08;
    if (phase === 'load' && ((done >= total && t > MIN) || t > CAP)) { phase = 'wave'; tw = now; }
    if (phase === 'wave' && now - tw > WAVE) { phase = 'out'; tw = now; measure(); pl.classList.add('is-out'); }
    if (phase === 'out' && now - tw > OUT) { finish(); return; }

    const { cy, svh } = geo, W = innerWidth;
    g2.clearRect(0, 0, W, innerHeight);
    g2.lineWidth = 1.6; g2.lineJoin = 'round'; g2.lineCap = 'round';
    g2.strokeStyle = phase === 'out' ? mix(Math.min(1, (now - tw) / OUT)) : mix(0);

    if (phase === 'load') {
      // 늘어진 케이블: 위에서 내려오며 처진 곡선 + 흐르는 물결. 받을수록(그리고 시간이 갈수록) 잦아들어 곧은 선이 된다
      const settle = Math.min(1, Math.max(Math.min(prog, t / MIN), t / CAP));   // 빨리 받아도 MIN 동안은 출렁인다
      const left = 1 - settle, sag = 22 * svh * left * left, A = 7 * svh * left, s = t / 1000;
      g2.beginPath();
      for (let x = 0; x <= W; x += 3) {
        const u = x / W, ends = Math.sin(Math.PI * u);
        const y = cy - 30 * svh * left ** 3 + sag * ends
          + A * ends * (Math.sin(u * 9 - s * 5.2) * 0.65 + Math.sin(u * 17 + s * 3.1) * 0.35);
        if (x) g2.lineTo(x, y); else g2.moveTo(x, y);
      }
      g2.stroke();
    } else {
      // 녹음을 실제 속도로 흘려 보내는 파형(무대와 같은 크기 9svh). 끝에서 납작해지고, 걷힐 때는 무대처럼 기타·앰프 자리에서 끊긴다
      const p = phase === 'wave' ? (now - tw) / WAVE : 1;
      const amp = wave && p < 1 ? Math.min(9 * svh, 78) * Math.sin(p * Math.PI) : 0;
      const N = 2200, start = wave ? Math.floor(((now - tw) / 1000) * 44100) % Math.max(1, wave.length - N) : 0;
      let pk = 0.02;
      if (amp) for (let k = start; k < start + N; k += 4) pk = Math.max(pk, Math.abs(wave[k] || 0));
      const segs = phase === 'out' ? geo.stageSegs : [[0, W]];
      segs.forEach(([a, b]) => {
        if (b - a < 2) return;
        g2.beginPath(); g2.moveTo(a, cy);
        if (amp) for (let x = a; x <= b; x += 1.5) {
          const u = x / W, v = wave[start + Math.floor(u * (N - 1))] || 0, taper = 1 - (2 * u - 1) ** 10;
          g2.lineTo(x, cy - (v / pk) * amp * taper);
        }
        g2.lineTo(b, cy); g2.stroke();
      });
    }
    requestAnimationFrame(frame);
  }
  // 숨은 탭에서는 rAF가 멈추므로, 한계 시간에 한 번 더 확인해 반드시 끝나게 한다
  setTimeout(() => { if (pl.isConnected) finish(); }, CAP + WAVE + OUT + 1500);
  function finish() {
    removeEventListener('resize', measure);
    document.body.classList.remove('pl-on');
    pl.remove();
  }
  requestAnimationFrame(frame);
}
