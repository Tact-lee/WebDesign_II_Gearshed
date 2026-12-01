// GEARSHED — 언어 (다섯 페이지 공용)
// ?lang=ko|ja (kr·jp도 받음). 고른 언어는 저장하지 않고 주소로만 이어 간다 — 첫 화면은 언제나 영어.
// 번역은 data/i18n/<lang>.json: { 페이지: { 키: 문구 } }. 영어는 코드와 HTML에 있는 원문 그대로 쓴다.

const LANGS = ['en', 'ko', 'ja'];
const q = new URLSearchParams(location.search).get('lang');
const qp = { kr: 'ko', jp: 'ja' }[q] || q;
export const lang = LANGS.includes(qp) ? qp : 'en';
document.documentElement.lang = lang;

// shortcut: Artists 본문까지 한 파일(언어당 약 50KB)이라 모든 페이지가 받는다. 무거워지면 페이지별로 나눈다
const dict = lang === 'en' ? {} : await fetch(`data/i18n/${lang}.json?v=202612020350`).then((r) => r.json()).catch(() => ({}));

// 한글·가나 명조 — 해당 언어일 때만 받는다 (각 CSS의 :root[lang] 글꼴 목록에서 영문 글꼴 뒤). 한국어는 마루 부리(네이버, Regular 약 430KB), 일본어는 Shippori Mincho
if (lang !== 'en') {
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = lang === 'ko'
    ? 'https://hangeul.pstatic.net/hangeul_static/css/maru-buri.css'
    : 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@400;600&display=swap';
  document.head.appendChild(l);
}

const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

// t('signal', 'Play') → 지금 언어의 문구. 없으면 en(기본은 키 자체). {이름} 자리는 vars로 채운다
export const t = (page, key, en = key, vars = {}) => fill(dict[page]?.[key] ?? en, vars);

// HTML에 적힌 문구: data-t="키" (비어 있으면 글자 자체가 키).
// 안에 링크가 있으면 번역문의 {…} 자리에 원래 링크를 차례로 다시 넣는다. 번역문에 태그가 있으면(랜딩 제목의 세리프 낱말) 그대로 쓴다
export function applyStatic(page) {
  if (lang === 'en') return;
  document.querySelectorAll('[data-t]').forEach((el) => {
    const s = dict[page]?.[el.dataset.t || el.textContent.trim()];
    if (s == null) return;
    const links = [...el.querySelectorAll('a')].map((a) => a.outerHTML);
    if (links.length) { let i = 0; el.innerHTML = s.replace(/\{\w+\}/g, () => links[i++] ?? ''); }
    else if (s.includes('<')) el.innerHTML = s;
    else el.textContent = s;
  });
}

// 언어 버튼 (.lang button[data-lang]) — 같은 화면(해시 포함)을 그 언어로 다시 연다
document.querySelectorAll('.lang button[data-lang]').forEach((b) => {
  b.classList.toggle('is-on', b.dataset.lang === lang);
  b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  b.addEventListener('click', () => {
    if (b.dataset.lang === lang) return;
    const u = new URL(location.href);
    if (b.dataset.lang === 'en') u.searchParams.delete('lang');
    else u.searchParams.set('lang', b.dataset.lang);
    location.href = u.toString();
  });
});

// 다른 페이지로 가는 링크에 언어를 붙인다. 나중에 그려지는 링크도 있어서 누르는 순간 고친다
if (lang !== 'en') {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const u = new URL(a.getAttribute('href'), location.href);
    if (u.origin !== location.origin || u.searchParams.has('lang') || !/(\/|\.html)$/.test(u.pathname)) return;
    if (u.pathname === location.pathname && u.search === location.search) return;   // 같은 페이지 안의 #이동
    u.searchParams.set('lang', lang);
    a.href = u.href;
  }, true);
}

// 좁은 화면(≤760px) — 페이지 메뉴와 언어 버튼을 햄버거 버튼 하나로 모은다(펼치면 화면을 덮는 목록). 넓은 화면에서는 버튼이 숨는다
const bar = document.querySelector('.bar, .topbar');
if (bar) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'menu-btn';
  btn.setAttribute('aria-label', 'Menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<i></i><i></i>';
  bar.appendChild(btn);
  const set = (on) => {
    bar.classList.toggle('is-open', on);
    document.documentElement.classList.toggle('menu-open', on);
    btn.setAttribute('aria-expanded', String(on));
  };
  btn.addEventListener('click', () => set(!bar.classList.contains('is-open')));
  bar.addEventListener('click', (e) => { if (e.target.closest('nav a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  matchMedia('(min-width: 761px)').addEventListener('change', (e) => { if (e.matches) set(false); });
}
