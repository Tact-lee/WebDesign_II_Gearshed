import { lang, applyStatic } from './i18n.js?v=202612021227';

applyStatic('home');
if (lang !== 'en') {   // 제목의 읽기용 이름도 번역한 두 줄로
  const h = document.getElementById('h-title');
  h.setAttribute('aria-label', [...h.querySelectorAll('.hl')].map((e) => e.textContent).join(' '));
  // 한·일 제목은 Pretendard 가변 한 가족(굵기 45–920)으로 — 호버 때 굵기가 끊기지 않고 이어진다 (css/home.css)
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = `https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable${lang === 'ja' ? '-jp' : ''}-dynamic-subset.min.css`;
  document.head.appendChild(l);
}
/* =========================================================
   GEARSHED — 첫 화면(랜딩)
   1) 프리로더 = 밀착 인화지: 들어올 때마다. 가운데 바둑판 칸에 모든 자료가 챕터 순서대로 한 장씩 맺히고,
      다 차면 각 사진이 그 칸에서 첫 화면의 제자리로 퍼져 나간다. 칸의 사진과 첫 화면의 사진은 같은 요소다.
      스크롤·클릭·키를 누르면 기다리지 않고 바로 퍼진다.
   2) 흩어진 자료(Floema 방식): 여러 깊이에 떠 있는 자료가 스크롤과 무관하게 천천히 다가와 지나간다.
   3) 세 섹션: 전체 화면 사진이 한 장씩 겹쳐 올라온다.
   움직임 무게: 완성도·절제 위주(들어올 때 투명도+살짝 위치+흐림, 퍼질 때 튀지 않는 곡선). 움직임 줄이기에서는 바로 첫 화면.
   ========================================================= */

const $ = (s, el = document) => el.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (m) => m * m * (3 - 2 * m);
const outExpo = (m) => (m >= 1 ? 1 : 1 - Math.pow(2, -10 * m));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NARROW = () => innerWidth <= 760;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- 자료 — 파일, 종류(cut 누끼 · ph 사진 · doc 광고·특허), 챕터 ---------- */
const ITEMS = [
  ['frying-pan.webp', 'cut', 'frying-pan'], ['f-ad-1930s.webp', 'doc', 'frying-pan'], ['f-patent-1932.webp', 'doc', 'frying-pan'], ['f-archive.webp', 'ph', 'frying-pan'],
  ['es-150.webp', 'cut', 'es-150'], ['f-charlie.webp', 'ph', 'es-150'], ['f-gibson-ad.webp', 'doc', 'es-150'], ['f-catalog.webp', 'doc', 'es-150'], ['f-launch.webp', 'ph', 'es-150'],
  ['es-175.webp', 'cut', 'es-175'], ['f-players-175.webp', 'ph', 'es-175'],
  ['les-paul-goldtop.webp', 'cut', 'les-paul-goldtop'], ['f-sensation.webp', 'doc', 'les-paul-goldtop'], ['f-gold.webp', 'ph', 'les-paul-goldtop'],
  ['bassman.webp', 'cut', 'bassman'], ['f-n59-chassis.webp', 'ph', 'bassman'],
  ['f-drafting.webp', 'ph', 'stratocaster'], ['f-cashbox.webp', 'doc', 'stratocaster'],
  ['gretsch-6120.webp', 'cut', 'gretsch-6120'], ['f-cochran.webp', 'ph', 'gretsch-6120'], ['f-head-1957.webp', 'ph', 'gretsch-6120'], ['f-western-head.webp', 'ph', 'gretsch-6120'],
  ['tweed-deluxe.webp', 'cut', 'tweed-deluxe'], ['f-chassis56.webp', 'ph', 'tweed-deluxe'],
  ['es-335.webp', 'cut', 'es-335'], ['f-paf58.webp', 'ph', 'es-335'], ['f-clapton.webp', 'ph', 'es-335'],
  ['f-albert-king.webp', 'ph', 'flying-v'], ['f-patent-v.webp', 'doc', 'flying-v'],
  ['f-patent-explorer.webp', 'doc', 'explorer'], ['f-korina-head.webp', 'ph', 'explorer'],
  ['vox-ac30.webp', 'cut', 'vox-ac30'], ['f-beatles.webp', 'ph', 'vox-ac30'], ['f-brian-may.webp', 'ph', 'vox-ac30'], ['f-top-boost.webp', 'ph', 'vox-ac30'], ['f-shadows.webp', 'ph', 'vox-ac30'],
  ['f-derek-trucks.webp', 'ph', 'gibson-sg'], ['f-sg-head.webp', 'ph', 'gibson-sg'],
  ['maestro-fz1.webp', 'cut', 'maestro-fz1'], ['f-marty-robbins.webp', 'ph', 'maestro-fz1'], ['f-ad-1962.webp', 'doc', 'maestro-fz1'], ['f-fz1-board.webp', 'ph', 'maestro-fz1'],
  ['marshall-jtm45.webp', 'cut', 'marshall-jtm45'], ['f-jim-drums.webp', 'ph', 'marshall-jtm45'], ['f-early-chassis.webp', 'ph', 'marshall-jtm45'],
  ['twin-reverb.webp', 'cut', 'twin-reverb'], ['f-panel-1966.webp', 'ph', 'twin-reverb'],
  ['f-burst.webp', 'ph', 'les-paul-standard'], ['f-patent-humbucker.webp', 'doc', 'les-paul-standard'],
  ['jazzmaster.webp', 'cut', 'jazzmaster'], ['f-costello.webp', 'ph', 'jazzmaster'],
  ['rickenbacker-325.webp', 'cut', 'rickenbacker-325'], ['f-sullivan.webp', 'ph', 'rickenbacker-325'],
  ['marshall-super-lead.webp', 'cut', 'marshall-super-lead'], ['f-hendrix-1967.webp', 'ph', 'marshall-super-lead'],
  ['fuzz-face.webp', 'cut', 'fuzz-face'], ['f-ladyland-ad.webp', 'doc', 'fuzz-face'],
  ['vox-v846.webp', 'cut', 'vox-v846'], ['f-miles.webp', 'ph', 'vox-v846'], ['f-wah-flyer.webp', 'doc', 'vox-v846'],
  ['roland-re-201.webp', 'cut', 'roland-re-201'], ['f-black-ark.webp', 'ph', 'roland-re-201'], ['f-re201-brochure.webp', 'doc', 'roland-re-201'],
  ['boss-ds-1.webp', 'cut', 'boss-ds-1'], ['f-nirvana.webp', 'ph', 'boss-ds-1'],
  ['proco-rat.webp', 'cut', 'proco-rat'], ['f-burnham.webp', 'ph', 'proco-rat'],
  ['ibanez-ts808.webp', 'cut', 'ibanez-ts808'], ['f-srv.webp', 'ph', 'ibanez-ts808'],
  ['marshall-jcm800.webp', 'cut', 'marshall-jcm800'], ['f-jcm800-ad.webp', 'doc', 'marshall-jcm800'],
  ['prs-custom-24.webp', 'cut', 'prs-custom-24'], ['f-young-paul.webp', 'ph', 'prs-custom-24'],
  ['ibanez-rg550.webp', 'cut', 'ibanez-rg550'], ['f-vai.webp', 'ph', 'ibanez-rg550'],
  ['klon-centaur.webp', 'cut', 'klon-centaur'], ['f-klon-bench.webp', 'ph', 'klon-centaur'],
  ['kemper-profiler.webp', 'cut', 'kemper-profiler'], ['f-kemper.webp', 'ph', 'kemper-profiler'],
  ['strandberg-boden.webp', 'cut', 'strandberg-boden'], ['f-holdsworth.webp', 'ph', 'strandberg-boden'],
].map(([file, kind, ch]) => ({ file, kind, ch, src: `assets/home/${file}` }));
const byFile = Object.fromEntries(ITEMS.map((it) => [it.file, it]));

// 첫 화면 구도 — 파일, 화면 비율(x, y %), 높이(svh). 가운데 문장 자리는 비워 둔다
const HERO_WIDE = [
  ['es-150.webp', 8, 30, 34], ['f-ad-1930s.webp', 22, 15, 17], ['f-cochran.webp', 36, 12, 15], ['maestro-fz1.webp', 50, 16, 8],
  ['f-re201-brochure.webp', 63, 13, 16], ['marshall-jtm45.webp', 77, 8, 6], ['les-paul-goldtop.webp', 91, 36, 34], ['f-brian-may.webp', 78, 30, 13],
  ['klon-centaur.webp', 14, 42, 8], ['frying-pan.webp', 16, 77, 36], ['f-sensation.webp', 31, 84, 16], ['bassman.webp', 46, 85, 12],
  ['f-srv.webp', 60, 87, 13], ['twin-reverb.webp', 73, 84, 12], ['prs-custom-24.webp', 86, 79, 34], ['f-nirvana.webp', 3.5, 62, 11],
];
const HERO_SLIM = [
  ['es-150.webp', 14, 19, 24], ['f-ad-1930s.webp', 50, 13, 10], ['les-paul-goldtop.webp', 86, 21, 24],
  ['marshall-jtm45.webp', 36, 30, 3.6], ['maestro-fz1.webp', 68, 31, 5.5],
  ['frying-pan.webp', 14, 79, 26], ['f-srv.webp', 50, 70, 10], ['strandberg-boden.webp', 86, 80, 24],
];
// 깊은 곳 자료의 높이(svh) — 종류와 물건에 맞춘다
const CUT_H = {   // 누끼 높이(svh) — 기타 30, 앰프 콤보 12, 헤드 6, 페달 8, 가로로 긴 물건은 낮게
  'maestro-fz1.webp': 8, 'marshall-jtm45.webp': 6, 'marshall-super-lead.webp': 6, 'marshall-jcm800.webp': 6,
  'fuzz-face.webp': 8, 'vox-v846.webp': 9, 'boss-ds-1.webp': 8, 'proco-rat.webp': 8, 'ibanez-ts808.webp': 8, 'klon-centaur.webp': 8,
  'roland-re-201.webp': 7, 'kemper-profiler.webp': 7, 'rickenbacker-325.webp': 15, 'prs-custom-24.webp': 34,
};
const sizeOf = (it) => {
  if (it.kind === 'cut') return CUT_H[it.file] ?? (/vox|tweed|bassman|twin/.test(it.file) ? 12 : 30);
  return it.kind === 'doc' ? 18 : 15;
};

/* ---------- 원근 — 카메라가 스스로 천천히 나아간다(스크롤과 무관) ---------- */
const P = 1000;                        // 시점 거리
const Z_FAR = -3000;                   // 가장 깊은 자리
const Z_PASS = 660;                    // 이만큼 다가오면(배율 약 2.9) 지나간 것으로 보고 다시 깊은 곳으로 보낸다
const LOOP = Z_PASS - Z_FAR;
const SPEED = 112;                     // 초당 다가오는 거리 — 한 장이 나타나 지나가기까지 약 25초(사용자 요청으로 70에서 60% 빠르게)
const inOut = (m) => (m < 0.5 ? 4 * m * m * m : 1 - Math.pow(-2 * m + 2, 3) / 2);
let nodes = [];
let order = [];                        // 인화지에 맺히는 순서(챕터 순서) — nodes의 순번

function buildField() {
  const field = $('.field');
  field.textContent = '';
  const narrow = NARROW();
  const hero = narrow ? HERO_SLIM : HERO_WIDE;
  const used = new Set(hero.map((h) => h[0]));
  const old = new Map(nodes.map((nd) => [nd.it.file, nd]));
  nodes = [];
  // 첫 화면 자료 — 깊이를 조금씩 달리하되, 처음 보이는 자리·크기는 정해 둔 구도와 같게 되돌려 계산한다
  hero.forEach(([file, x, y, h], i) => {
    const z0 = -((i * 37) % hero.length) / hero.length * 600;
    const s0 = P / (P - z0);
    nodes.push(node(byFile[file], 0.5 + (x / 100 - 0.5) / s0, 0.5 + (y / 100 - 0.5) / s0, h / s0, z0, old));
  });
  // 깊은 곳 자료 — 황금각으로 방향을 흩고, 깊이를 고르게 나눠 끊기지 않고 이어서 다가오게 한다
  const deep = ITEMS.filter((it) => !used.has(it.file));
  const n = deep.length;
  const GOLD = 2.39996;
  deep.forEach((it, i) => {
    const a = i * GOLD + 0.6;
    const r = 0.78 + 0.32 * ((i * 7) % 5) / 4;
    const z0 = lerp(-650, Z_FAR, (i + 0.5) / n);
    nodes.push(node(it, 0.5 + Math.cos(a) * r * 0.5, 0.5 + Math.sin(a) * r * 0.5, sizeOf(it) * (narrow ? 0.7 : 1), z0, old));
  });
  for (const nd of nodes) field.appendChild(nd.el);
  const idx = new Map(nodes.map((nd, i) => [nd.it.file, i]));
  order = ITEMS.map((it) => idx.get(it.file));
}
function node(it, x, y, h, z0, old) {
  const prev = old.get(it.file);
  const im = prev ? prev.el : new Image();
  if (!prev) {
    im.className = `it is-${it.kind}`;
    im.alt = '';
    im.decoding = 'async';
    im.src = it.src;
  }
  im.style.setProperty('--h', `${h}svh`);
  return { el: im, it, x, y, z0, w: 0, hpx: 0, shownAt: prev ? prev.shownAt : 0 };
}

/* ---------- 밀착 인화지 — 칸의 크기와 자리 ---------- */
// 인화지에는 자료를 모두 넣는다(2026-11-30 기준 81장). 첫 화면에서 처음부터 또렷한 자료는 칸에서 제자리로 퍼지고,
// 아직 멀리 있어 옅은 자료는 옅어지지 않고 또렷한 채로 화면 밖으로 날아 나간다(나중에 깊은 곳에서 다시 다가온다)
let sheetOrder = [];
const nearRange = () => (NARROW() ? [0.6, 0.85] : [0.45, 0.72]);
function pickSheet() {
  const [a, b] = nearRange();
  sheetOrder = [...order];
  for (const nd of nodes) {
    const s0 = P / (P - nd.z0);
    nd.startVis = smooth(range(s0, a, b)) * (1 - smooth(range(s0, 1.9, 2.8))) >= 0.98;
  }
}
function sheetGeom(W, H) {
  const n = Math.max(1, sheetOrder.length);
  const cols = NARROW() ? 8 : 14;   // 81장 — 넓은 화면 14×6, 좁은 화면 8×11
  const rows = Math.ceil(n / cols);
  const gap = NARROW() ? 8 : 12;
  const cell = Math.min((W * (NARROW() ? 0.86 : 0.7) - gap * (cols - 1)) / cols, (H * 0.56 - gap * (rows - 1)) / rows);
  const gw = cols * cell + (cols - 1) * gap, gh = rows * cell + (rows - 1) * gap;
  return { cols, cell, gap, x0: (W - gw) / 2, y0: (H - gh) / 2 - H * 0.02, gh };
}

/* ---------- 움직임 ---------- */
const stage = $('.stage');
const pin = $('.stage-pin');
const panels = [...document.querySelectorAll('.panel')];
const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  ptr.tx = (e.clientX / innerWidth) * 2 - 1;
  ptr.ty = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

let releasedAt = 0;                    // 인화지에서 퍼지기 시작한 시각
let travelled = 0;
let motionPaused = false;
// 저절로 계속 움직이는 화면의 멈춤 버튼(WCAG 2.2.2) — 라벨이 Pause/Play 로 바뀌므로 aria-pressed 는 쓰지 않는다
const motionBtn = (onToggle) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'motion-btn'; b.textContent = 'Pause';
  b.addEventListener('click', () => { const p = b.textContent === 'Pause'; b.textContent = p ? 'Play' : 'Pause'; onToggle(p); });
  return b;
};
if (!REDUCED) pin.appendChild(motionBtn((p) => { motionPaused = p; }));
let last = 0;
let FLY = 1250;                        // 칸에서 제자리까지 — 멀리 가는 움직임이라 넉넉하게(다시 온 방문은 짧게)
const APPEAR = 320;                    // 한 장이 칸에 맺히는 시간
function frame(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  const W = innerWidth, H = pin.clientHeight;
  const r = stage.getBoundingClientRect();
  ptr.x = lerp(ptr.x, REDUCED ? 0 : ptr.tx, 0.06);
  ptr.y = lerp(ptr.y, REDUCED ? 0 : ptr.ty, 0.06);
  const near = nearRange();   // 먼 자료는 가운데 문장 주변이 붐비지 않게 가까이 와서야 보인다
  const g = sheetGeom(W, H);
  const slot = new Map(sheetOrder.map((ni, k) => [ni, k]));

  if (r.bottom > 0) {
    if (releasedAt && !REDUCED && !motionPaused) travelled += dt * SPEED;
    nodes.forEach((nd, ni) => {
      const k = slot.has(ni) ? slot.get(ni) : -1;
      const el = nd.el;
      if (!nd.hpx || !nd.w) { nd.hpx = el.offsetHeight; nd.w = el.offsetWidth; }
      if (!nd.w) return;
      // 첫 화면의 자리
      const Z = Z_FAR + ((((nd.z0 + travelled) - Z_FAR) % LOOP) + LOOP) % LOOP;
      const s = P / (P - Z);
      const fOp = smooth(range(s, near[0], near[1])) * (1 - smooth(range(s, 1.9, 2.8)));
      const fx = W / 2 + (nd.x - 0.5) * W * s + ptr.x * 16 * s;
      const fy = H / 2 + (nd.y - 0.5) * H * s + ptr.y * 10 * s;
      if (k < 0) {
        // 인화지에 없던 자료 — 퍼진 뒤 제자리에서 나타난다(옅어지지 않고 나타나기만 한다)
        const b = releasedAt ? outExpo(clamp((now - releasedAt - 350) / 900)) : 0;
        const op = fOp * b;
        if (op <= 0.002) { el.style.visibility = 'hidden'; return; }
        el.style.visibility = 'visible';
        el.style.opacity = op.toFixed(3);
        el.style.filter = '';
        el.style.zIndex = Math.round(s * 100);
        el.style.transform = `translate3d(${(fx - nd.w / 2).toFixed(1)}px, ${(fy - nd.hpx / 2).toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
        return;
      }
      // 인화지의 칸 — 사진은 제 비율 그대로 칸 안에 들어간다
      const gx = g.x0 + (k % g.cols) * (g.cell + g.gap) + g.cell / 2;
      const gy = g.y0 + Math.floor(k / g.cols) * (g.cell + g.gap) + g.cell / 2;
      const gs = Math.min(g.cell / nd.w, g.cell / nd.hpx);
      // 맺힘(0→1)과 퍼짐(0→1)
      const a = nd.shownAt ? outExpo(clamp((now - nd.shownAt) / APPEAR)) : 0;
      const delay = (Math.hypot(gx - W / 2, gy - H / 2) / Math.hypot(W / 2, H / 2)) * 180;   // 가운데 칸부터 먼저 떠난다
      const m = releasedAt ? inOut(clamp((now - releasedAt - delay) / FLY)) : 0;
      // 다 나간 뒤(m = 1)에는 아래 평소 계산으로 넘어간다 — 멀리 있어 보이지 않다가 다가오면서 나타난다
      if (!nd.startVis && m > 0 && m < 1) {
        // 가운데에서 바깥쪽으로, 점점 빨라지며 화면 밖까지 — 투명해지지 않는다
        const dx = gx - W / 2, dy = gy - H / 2, len = Math.hypot(dx, dy) || 1;
        const reach = Math.hypot(W, H) * 0.75;
        const e = m * m;
        const ox = gx + (dx / len) * reach * e, oy = gy + (dy / len) * reach * e;
        el.style.visibility = 'visible';
        el.style.opacity = '1';
        el.style.filter = '';
        el.style.zIndex = 60;
        el.style.transform = `translate3d(${(ox - nd.w / 2).toFixed(1)}px, ${(oy - nd.hpx / 2).toFixed(1)}px, 0) scale(${(gs * (1 + 0.6 * e)).toFixed(4)})`;
        return;
      }
      const cx = lerp(gx, fx, m), cy = lerp(gy, fy, m) + (1 - a) * 8;
      const sc = lerp(gs, s, m);
      const op = lerp(a, fOp, m);
      const blur = (1 - a) * 6;
      if (op <= 0.002) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = 'visible';
      el.style.opacity = op.toFixed(3);
      el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';
      el.style.zIndex = m > 0.5 ? Math.round(s * 100) : 50;
      el.style.transform = `translate3d(${(cx - nd.w / 2).toFixed(1)}px, ${(cy - nd.hpx / 2).toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
    });
  }

  // 섹션 사진 — 올라오는 동안 살짝 줄어들며 자리 잡는다
  for (const pn of panels) {
    const t = pn.getBoundingClientRect().top;
    if (t > H || t < -H) continue;
    pn.style.setProperty('--ps', (REDUCED ? 1 : 1 + 0.08 * clamp(t / H)).toFixed(4));
  }
  headlineFrame();
  requestAnimationFrame(frame);
}

/* ---------- 제목 인터랙션 — Extrafazant 히어로처럼 ----------
   · 커서 가까운 글자일수록 산세리프는 가늘고 넓어지고(Instrument Sans 굵기 700 → 400, 폭 80% → 100%),
     세리프는 굵어진다(Instrument Serif는 굵기가 하나뿐이라 글자 외곽선을 덧그려 굵힌다)
   · 굵기와 함께 자간도 벌어진다(최대 0.07em)
   · 터치 기기와 움직임 줄이기에서는 쓰지 않는다 */
const HOVER = matchMedia('(hover: hover) and (pointer: fine)').matches && !REDUCED;
const hx = { chars: [], box: null, mx: -1e4, my: -1e4, sx: -1e4, sy: -1e4 };
function splitHeadline() {
  const addWord = (parent, text, serif) => {
    const ws = document.createElement('span');
    ws.className = 'hx-w';
    for (const ch of text) {
      const c = document.createElement('span');
      c.className = 'hx-c';
      c.textContent = ch;
      ws.appendChild(c);
      hx.chars.push({ el: c, serif, x: 0, y: 0, t: 0, w: -1, ls: -1 });
    }
    parent.appendChild(ws);
  };
  for (const line of document.querySelectorAll('.hl')) {
    const parts = [...line.childNodes];
    line.textContent = '';
    for (const node of parts) {
      if (node.nodeType === 1 && node.classList.contains('sf')) {
        // 세리프 단어 — 자기 감싸개를 그대로 두고 그 안을 글자로 나눈다
        const em = node.cloneNode(false);
        addWord(em, node.textContent.trim(), true);
        line.appendChild(em);
        continue;
      }
      const words = node.textContent.split(/(\s+)/);
      for (const w of words) {
        if (!w) continue;
        if (/^\s+$/.test(w)) line.appendChild(document.createTextNode(' '));
        else addWord(line, w, false);
      }
    }
  }
}
function measureHeadline() {
  const h = $('#h-title');
  if (!h) return;
  hx.box = h.getBoundingClientRect();
  for (const c of hx.chars) {
    const r = c.el.getBoundingClientRect();
    c.x = r.left + r.width / 2;
    c.y = r.top + r.height / 2;
  }
}
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  hx.mx = e.clientX; hx.my = e.clientY;
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { hx.mx = hx.my = -1e4; });
let hxMeasure = 0;
addEventListener('scroll', () => { cancelAnimationFrame(hxMeasure); hxMeasure = requestAnimationFrame(measureHeadline); }, { passive: true });

function headlineFrame() {
  if (!HOVER || !hx.box || document.body.classList.contains('is-booting')) return;
  const b = hx.box;
  const R = clamp(innerWidth * 0.21, 240, 420);              // 반응하는 반경
  const near = hx.mx >= b.left - R * 0.5 && hx.mx <= b.right + R * 0.5 && hx.my >= b.top - R * 0.5 && hx.my <= b.bottom + R * 0.5;
  // 커서를 조금 늦게 따라가는 점을 기준으로 물결처럼 번진다
  hx.sx = hx.sx < -9e3 ? hx.mx : lerp(hx.sx, hx.mx, 0.2);
  hx.sy = hx.sy < -9e3 ? hx.my : lerp(hx.sy, hx.my, 0.2);
  const fs = parseFloat(getComputedStyle($('#h-title')).fontSize);
  for (const c of hx.chars) {
    const d = Math.hypot(c.x - hx.sx, c.y - hx.sy);
    const target = near ? 1 - smooth(clamp(d / R)) : 0;
    c.t = lerp(c.t, target, 0.14);
    if (c.serif) {
      const w = +(c.t * fs * 0.032).toFixed(2);              // 외곽선 굵기(px)
      if (w !== c.w) { c.w = w; c.el.style.webkitTextStroke = w > 0.01 ? `${w}px currentColor` : ''; }
    } else {
      const w = Math.round(700 - 300 * c.t);
      if (w !== c.w) { c.w = w; c.el.style.fontWeight = w; c.el.style.fontStretch = `${(80 + 20 * c.t).toFixed(1)}%`; }
    }
    const ls = +(c.t * 0.07).toFixed(3);                     // 자간(em) — 글자 오른쪽에 더해진다
    if (ls !== c.ls) { c.ls = ls; c.el.style.marginRight = ls > 0.001 ? `${ls}em` : ''; }
  }
}

/* ---------- 공개 범위 — Timeline(js/timeline.js)의 BUILD_UNTIL·BUILD_SKIP을 그대로 읽는다 ---------- */
async function chapters() {
  const [src, data] = await Promise.all([
    fetch('js/timeline.js?v=202612021227').then((r) => r.text()),
    fetch('data/timeline.en.json?v=202612021227').then((r) => r.json()),
  ]);
  const until = (src.match(/const BUILD_UNTIL = '([^']+)'/) || [])[1];
  const skip = ((src.match(/const BUILD_SKIP = \[([^\]]*)\]/) || [])[1] || '').match(/'([^']+)'/g)?.map((s) => s.slice(1, -1)) || [];
  let list = data.chapters.filter((c) => !skip.includes(c.id));
  const cut = until ? list.findIndex((c) => c.id === until) : -1;
  if (cut >= 0) list = list.slice(0, cut + 1);
  return list.map((c) => ({ id: c.id, year: c.year, name: `${c.brand} ${c.model}`.trim() }));
}

/* ---------- 프리로더 — 한 장씩 맺히고, 다 차면 퍼진다 ---------- */
let skipping = false;
const skip = () => { skipping = true; };
for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, skip, { passive: true, once: true });

// 한 장이 맺히는 간격 — 자료가 늘어도(47→81장) 인화지가 다 차는 시간은 약 2초로 같게
const STEP = Math.max(16, Math.round(2000 / ITEMS.length));
// 프리로더 전체는 브라우저 탭마다 처음 한 번만 — 이번 방문에서 이미 봤으면 짧은 축약판(저장소를 못 쓰면 매번 전체)
const plSeen = (k) => { try { if (sessionStorage.getItem(k)) return true; sessionStorage.setItem(k, '1'); } catch {} return false; };
async function sheet(list) {
  const done = () => document.body.classList.add('pre-gone');
  if (REDUCED) {
    pickSheet();
    for (const nd of nodes) nd.shownAt = 1;
    releasedAt = performance.now() - FLY * 2;
    document.body.classList.remove('is-booting');
    done();
    return;
  }
  const quick = plSeen('gs-pl-home');     // 축약판(약 0.9초) — 인화지에 한꺼번에 맺혔다가 바로 퍼진다
  if (quick) FLY = 700;
  document.body.classList.add('pre-sheet');
  pickSheet();
  if (quick) { const t = performance.now(); for (const ni of sheetOrder) nodes[ni].shownAt = t; await wait(220); }
  else for (const ni of sheetOrder) {
    const nd = nodes[ni];
    if (!skipping && !nd.el.complete) {
      // 사진이 올 때까지 기다리되, 너무 늦으면 넘어간다 — 느린 연결에서 붙잡지 않게
      await Promise.race([new Promise((r) => nd.el.addEventListener('load', r, { once: true })), wait(600)]);
    }
    nd.shownAt = performance.now();
    if (!skipping) await wait(STEP);
  }
  if (!skipping && !quick) await wait(260);
  // 퍼진다 — 사진이 제자리에 닿을 즈음 가운데 문장이 맺힌다
  document.body.classList.add('pre-release');
  releasedAt = performance.now();
  await wait(FLY * 0.55);
  document.body.classList.remove('is-booting');
  setTimeout(measureHeadline, 900);                  // 제목이 자리 잡은 뒤 글자 위치를 잰다
  await wait(FLY * 0.6);
  done();
}

/* ---------- 시작 ---------- */
async function start() {
  splitHeadline();
  document.fonts?.ready.then(() => setTimeout(measureHeadline, 50));
  scrollTo(0, 0);
  buildField();
  requestAnimationFrame(frame);
  let list = [];
  try { list = await chapters(); } catch (e) { console.warn('챕터 목록을 읽지 못했습니다', e); }
  if (list.length) {
    // 인화지 순서 — 공개된 챕터 순서대로, 그 챕터의 자료를 모두
    const pos = new Map(list.map((c, i) => [c.id, i]));
    order = [...order].sort((a, b) => (pos.get(nodes[a].it.ch) ?? 99) - (pos.get(nodes[b].it.ch) ?? 99) || a - b);
  }
  await sheet(list);
}

let rz = 0;
let wasNarrow = NARROW();
addEventListener('resize', () => {
  cancelAnimationFrame(rz);
  rz = requestAnimationFrame(() => {
    if (NARROW() !== wasNarrow) { wasNarrow = NARROW(); const keep = order.map((i) => nodes[i].it.file); buildField(); const idx = new Map(nodes.map((nd, i) => [nd.it.file, i])); order = keep.map((f) => idx.get(f)); }
    for (const nd of nodes) { nd.hpx = 0; nd.w = 0; }
    measureHeadline();
  });
});

/* ---------- 섹션 스냅 — 세 섹션(Timeline·Artists·Gallery) 근처에서 스크롤을 멈추면 그 섹션에 살짝 맞춘다 ----------
   섹션은 sticky로 겹쳐 쌓이므로 CSS scroll-snap 대신, 멈춘 자리가 섹션 시작에서 화면 높이의 30% 안이면 부드럽게 맞춘다 */
let snapT = 0, snapping = false;
addEventListener('scroll', () => {
  if (snapping || document.body.classList.contains('is-booting')) return;
  clearTimeout(snapT);
  snapT = setTimeout(() => {
    const H = innerHeight, base = document.getElementById('sections').offsetTop, y = scrollY;
    const stops = [0, ...panels.map((_, i) => base + i * H)];
    const near = stops.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
    if (Math.abs(near - y) < 2 || Math.abs(near - y) > H * 0.3) return;
    snapping = true;
    scrollTo({ top: near, behavior: REDUCED ? 'auto' : 'smooth' });
    setTimeout(() => { snapping = false; }, 700);
  }, 160);
}, { passive: true });

start();
