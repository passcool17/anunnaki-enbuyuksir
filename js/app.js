import { supported, voicesFor, onVoices, waitVoices, createReader } from './narration.js?v=1.2.0';
import { createExplore } from './explore.js?v=1.2.0';
import { drawQuote, toBlob, SIZES } from './share.js?v=1.2.0';
const VERSION = '1.2.0';
const DEFAULT_LANG = 'fr';
const LANGS = ['fr', 'en'];
const KEY = 'anunnaki.v1';
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

const ICONS = {
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  mark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
  graph: '<circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="m10.5 7.6-4 8.8M13.5 7.6l4 8.8"/>',
  map: '<path d="M14.1 5.6 9.9 3.4a2 2 0 0 0-1.8 0L3.6 5.7A1 1 0 0 0 3 6.6v12.8a1 1 0 0 0 1.4.9l3.7-1.9a2 2 0 0 1 1.8 0l4.2 2.2a2 2 0 0 0 1.8 0l4.5-2.3a1 1 0 0 0 .6-.9V4.6a1 1 0 0 0-1.4-.9l-3.7 1.9a2 2 0 0 1-1.8 0zM15 5.8v15M9 3.2v15"/>',
  quiz: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  book: '<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
};
function icon(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICONS[n]; return s; }
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(3)) if (k != null && k !== false) e.append(k);
  return e;
}
const buzz = () => { try { navigator.vibrate?.(10); } catch {} };

let store = { favs: [], read: [], chapter: 0, scroll: 0, lang: DEFAULT_LANG, rate: 1, autoNext: false, voices: {}, quiz: {} };
try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (!LANGS.includes(store.lang)) store.lang = DEFAULT_LANG;
const RATES = [0.8, 0.9, 1, 1.1, 1.2, 1.4];
if (!RATES.includes(store.rate)) store.rate = 1;
if (!store.voices || typeof store.voices !== 'object') store.voices = {};
if (!store.quiz || typeof store.quiz !== 'object' || Array.isArray(store.quiz)) store.quiz = {};
const qLang = new URLSearchParams(location.search).get('lang');
if (LANGS.includes(qLang)) store.lang = qLang;
function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { toast(t('storageFail')); return false; } }

let T = {}, C = null, POSTS = [], BY = new Map(), STORY = null, X = null, XT = null;
const t = (k, v = {}) => String(T[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
const loc = () => (store.lang === 'fr' ? 'fr-CA' : 'en-CA');
const fmtDate = (d) => new Date(d).toLocaleDateString(loc(), { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'America/Toronto' });
const fmtMonth = (d) => new Date(d).toLocaleDateString(loc(), { year: 'numeric', month: 'long', timeZone: 'America/Toronto' });
const num = (n) => n.toLocaleString(loc());
const countLabel = (n) => (n === 1 ? t('count1') : t('count', { n: num(n) }));

const S = { tab: 'story', chapter: 0, q: '', theme: '', sort: 'new', mode: 'cards', limit: 12, sec: '', quiz: 0, lexq: '', srcq: '', relK: '' };

async function getJSON(u) { const r = await fetch(u + '?v=' + VERSION); if (!r.ok) throw new Error(u); return r.json(); }
async function load() {
  stopNarration();
  const label = store.lang === 'fr' ? 'Chargement des posts' : 'Loading posts';
  if ($('.loading', view)) $('.loading', view).setAttribute('aria-label', label);
  else view.replaceChildren(el('div', { class: 'story loading', role: 'status', 'aria-label': label }, el('div', { class: 'skel skel-hero' }), el('div', { class: 'skel' }), el('div', { class: 'skel' })));
  try {
    const [posts, story, strings, content, ex, ext] = await Promise.all([getJSON('data/posts.json'), getJSON('data/story.json'), getJSON('strings/' + store.lang + '.json'), getJSON('data/content.' + store.lang + '.json'), getJSON('data/explore.json'), getJSON('data/explore.' + store.lang + '.json')]);
    POSTS = posts.posts; STORY = story; T = strings; C = content; X = ex; XT = ext;
    BY = new Map(POSTS.map((p) => [p.id, p]));
    applyStrings();
    render();
  } catch (e) {
    
    view.replaceChildren(el('div', { class: 'state' }, el('h2', {}, T.errorTitle || (store.lang === 'fr' ? 'Impossible de charger les posts' : 'The posts could not be loaded')), el('p', {}, T.errorBody || (store.lang === 'fr' ? 'Vérifie ta connexion et réessaie.' : 'Check your connection and try again.')), el('button', { class: 'btn primary', type: 'button', onclick: load }, T.retry || (store.lang === 'fr' ? 'Réessayer' : 'Try again'))));
  }
}
function applyStrings() {
  document.documentElement.lang = store.lang;
  document.title = t('title');
  document.querySelectorAll('[data-t]').forEach((n) => (n.textContent = t(n.dataset.t)));
  document.querySelectorAll('[data-a]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.a)));
}
function go(fn, top = true) {
  stopNarration();
  const run = () => { fn(); render(); if (top) scrollTo(0, 0); };
  if (document.startViewTransition && !reduce.matches) return document.startViewTransition(run).updateCallbackDone;
  run(); return Promise.resolve();
}
function render() {
  document.querySelectorAll('[data-tab]').forEach((b) => (b.dataset.tab === S.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  stopNarration();
  document.body.dataset.view = S.tab === 'story' ? (S.chapter ? 'chapter' : 'home') : S.tab;
  if (S.tab === 'story') view.replaceChildren(S.chapter ? chapterView(S.chapter) : storyHome());
  else if (S.tab === 'explore') view.replaceChildren(explore.view());
  else view.replaceChildren(postsView());
  reveal(view);
}

/* ---------- shared pieces ---------- */
function xLink(p, cls = 'btn') { return el('a', { class: cls, href: p.url, target: '_blank', rel: 'noopener noreferrer' }, icon('ext'), t('viewX')); }
function favBtn(p) {
  const on = store.favs.includes(p.id);
  const b = el('button', { class: 'icon-btn fav', type: 'button', 'aria-pressed': String(on), 'aria-label': t(on ? 'favRemove' : 'favAdd'), 'data-fav': p.id }, icon('mark'));
  b.addEventListener('click', () => toggleFav(p.id));
  return b;
}
function syncFav(id) {
  const on = store.favs.includes(id);
  document.querySelectorAll('[data-fav="' + id + '"]').forEach((b) => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', t(on ? 'favRemove' : 'favAdd')); });
}
function toggleFav(id) {
  buzz();
  const i = store.favs.indexOf(id);
  if (i < 0) store.favs.push(id); else store.favs.splice(i, 1);
  save(); syncFav(id);
  if (i >= 0) toast(t('favRemoved'), () => { store.favs.push(id); save(); syncFav(id); if (S.tab === 'fav') render(); });
  if (S.tab === 'fav' && !sheet.open) render();
}
function watchImg(img, frame) {
  const fail = () => frame.classList.add('failed');
  img.addEventListener('error', fail);
  // The service worker answers a missing image with a 7x3 marker.
  img.addEventListener('load', () => { if (img.naturalWidth === 7 && img.naturalHeight === 3) fail(); });
}
function motif(cls = 'motif') { const m = $('.mark').cloneNode(true); m.setAttribute('class', cls); return m; }
function divider() { return el('div', { class: 'divider', 'aria-hidden': 'true' }, motif()); }
function media(p, eager = false) {
  return p.images.map((im) => {
    const img = el('img', { src: im.url + '?name=small', width: im.w, height: im.h, alt: t('imgAlt'), crossorigin: 'anonymous', decoding: 'async', referrerpolicy: 'no-referrer' });
    if (eager) img.setAttribute('fetchpriority', 'high'); else img.setAttribute('loading', 'lazy');
    const fb = el('div', { class: 'fallback' }, $('.mark').cloneNode(true), el('span', {}, t('imgFail')));
    fb.firstChild.removeAttribute('class');
    const frame = el('div', { class: 'frame' }, img, fb);
    watchImg(img, frame);
    return el('figure', { class: 'media' }, frame, el('figcaption', { class: 'credit' }, el('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer' }, t('imgCredit'))));
  });
}
function meta(p) {
  return el('div', { class: 'meta' }, el('time', { datetime: p.date }, fmtDate(p.date)), el('span', {}, icon('heart'), p.likes === 1 ? t('likes1') : t('likes', { n: num(p.likes) })), p.reply ? el('span', {}, t('reply')) : null);
}
function tags(p) { return el('ul', { class: 'tags' }, p.themes.map((k) => el('li', {}, T.themes[k]))); }
function body(p) {
  const [s, q] = C.posts[p.id];
  return [meta(p), el('p', { class: 'summary' }, s), el('blockquote', { cite: p.url }, q), p.source ? el('p', { class: 'src' }, t('quoted', { s: p.source })) : null, tags(p), el('p', { class: 'by' }, t('credit'))];
}
function card(p, i) {
  return el('article', { class: 'card' + (i < 6 ? ' enter' : ' lazy'), style: i < 6 ? '--i:' + i : null, 'data-id': p.id },
    media(p, i === 0),
    el('div', { class: 'card-in' }, body(p), el('div', { class: 'q-actions' }, xLink(p), el('span', { class: 'grow' }), shareBtn(p), cardListen(p), favBtn(p))));
}
function mini(p) {
  return el('li', {}, el('button', { type: 'button', 'data-open': p.id, onclick: () => openPost(p) }, el('time', { datetime: p.date }, fmtDate(p.date)), C.posts[p.id][0]));
}

/* ---------- story ---------- */
const chCount = (c) => c.blocks.flat().length + c.more.length;
function openChapter(n, restore = false) {
  buzz();
  const done = go(() => {
    S.tab = 'story'; S.chapter = n; store.chapter = n;
    if (!store.read.includes(n)) store.read.push(n);
    if (!restore) store.scroll = 0;
    save();
  }, !restore);
  if (restore) requestAnimationFrame(() => requestAnimationFrame(() => scrollTo(0, store.scroll || 0)));
  return done;
}
function heroImg(p, eager) {
  const im = p.images[0];
  const img = el('img', { src: im.url + '?name=small', width: im.w, height: im.h, alt: eager ? t('imgAlt') : '', crossorigin: 'anonymous', decoding: 'async', referrerpolicy: 'no-referrer' });
  if (eager) img.setAttribute('fetchpriority', 'high'); else img.setAttribute('loading', 'lazy');
  return img;
}
function storyHome() {
  const total = STORY.chapters.length, done = store.read.length;
  const resume = store.chapter > 0;
  return el('section', { class: 'story' },
    el('div', { class: 'home-hero' },
      motif('motif big'),
      el('h2', {}, t('storyTitle')),
      el('p', { class: 'lead' }, t('storyIntro')),
      el('button', { class: 'btn primary cta', id: 'start', type: 'button', onclick: () => openChapter(resume ? store.chapter : 1, resume) }, icon('book'), resume ? t('resume', { n: store.chapter }) : t('start'))),
    el('div', { class: 'progress' }, el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'transform:scaleX(' + done / total + ')' })), el('span', {}, t(done === 1 ? 'progress1' : 'progress', { n: done, total }))),
    el('h2', { class: 'toc-title' }, t('toc')),
    el('ol', { class: 'toc' }, STORY.chapters.map((c, i) => {
      const cc = C.chapters[i];
      return el('li', { class: (store.read.includes(c.id) ? 'done ' : '') + (store.chapter === c.id ? 'here' : '') },
        el('button', { type: 'button', 'data-ch': c.id, onclick: () => openChapter(c.id) },
          el('span', { class: 'num' }, String(c.id)),
          el('span', { class: 'toc-card' },
            el('span', { class: 'toc-txt' }, el('span', { class: 'toc-t' }, cc.title), cc.era ? el('span', { class: 'toc-m toc-era' }, cc.era) : null, el('span', { class: 'toc-m' }, countLabel(chCount(c))), store.quiz[c.id] != null ? el('span', { class: 'toc-m best' }, t('quizBest', { n: store.quiz[c.id], total: X.quiz[c.id].length })) : null))));
    })),
    STORY.others.length ? el('div', { class: 'more' }, el('h3', {}, t('others')), el('ul', { class: 'mini' }, STORY.others.map((id) => mini(BY.get(id))))) : null);
}
function quoteBlock(p, eager, hero) {
  return el('article', { class: 'quote', 'data-id': p.id, id: 'q-' + p.id },
    el('div', { class: 'quote-in' },
      el('blockquote', { cite: p.url }, C.posts[p.id][1]),
      p.source ? el('p', { class: 'src' }, t('quoted', { s: p.source })) : null,
      el('p', { class: 'by' }, t('credit')),
      el('div', { class: 'q-actions' }, xLink(p), el('button', { class: 'btn', type: 'button', onclick: () => openPost(p) }, t('read')), el('span', { class: 'grow' }), shareBtn(p), favBtn(p)), hero ? el('p', { class: 'hero-ref' }, t('heroRef')) : null), hero ? media(p, eager).slice(1) : media(p, eager));
}
function chapterHero(c, cc, n, total) {
  const p = BY.get(c.hero);
  const frame = el('div', { class: 'hero-frame' });
  const fb = el('div', { class: 'fallback' }, motif('motif'), el('span', {}, t('imgFail')));
  if (p?.images.length) { const img = heroImg(p, true); watchImg(img, frame); frame.append(img, fb); }
  else { frame.classList.add('failed'); frame.append(fb); }
  return el('header', { class: 'ch-head hero' },
    frame,
    el('div', { class: 'hero-in' },
      el('div', { class: 'ch-kicker' }, el('span', {}, t('chapterOf', { n, total })), el('button', { class: 'btn', type: 'button', id: 'toc-btn', onclick: openToc }, icon('list'), t('toc'))),
      el('div', { class: 'hero-title' },
        el('span', { class: 'hero-num', 'aria-hidden': 'true' }, String(n).padStart(2, '0')),
        el('h2', { id: 'ch' + n + '-title' }, cc.title),
        cc.era ? el('p', { class: 'era' }, icon('clock'), cc.era) : null)),
    p?.images.length ? el('div', { class: 'credit hero-credit' },
      el('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer' }, t('imgCredit')),
      xLink(p, 'hero-x')) : null);
}
function chapterView(n) {
  const c = STORY.chapters[n - 1], cc = C.chapters[n - 1], total = STORY.chapters.length;
  let first = true;
  const blocks = c.blocks.map((ids, i) => [
    i > 0 ? divider() : null,
    el('div', { class: 'prose', id: 'ch' + n + '-p' + (i + 1) }, el('span', { class: 'prose-l' }, i === 0 ? t('prose') + ' — ' + t('proseHint') : t('prose')), el('p', {}, cc.prose[i])),
    ...ids.map((id) => { const p = BY.get(id); const hero = id === c.hero; const e = first && !hero && p.images.length > 0; if (e) first = false; return quoteBlock(p, e, hero); }),
  ]);
  return el('section', { class: 'story', 'data-chapter': n },
    chapterHero(c, cc, n, total),
    narrator(n),
    blocks,
    el('div', { class: 'quiz-cta' }, el('button', { class: 'btn', type: 'button', id: 'quiz-cta', onclick: () => explore.startQuiz(n) }, icon('quiz'), t('quizStart')),
      store.quiz[n] != null ? el('span', { class: 'toc-m best' }, t('quizBest', { n: store.quiz[n], total: X.quiz[n].length })) : null),
    c.more.length ? el('div', { class: 'more' }, el('h3', {}, t('more', { n: c.more.length })), el('ul', { class: 'mini' }, c.more.map((id) => mini(BY.get(id))))) : null,
    el('div', { class: 'pager' },
      el('button', { class: 'btn', type: 'button', id: 'prev', disabled: n === 1, onclick: () => openChapter(n - 1) }, icon('left'), t('prev')),
      n < total ? el('button', { class: 'btn primary', type: 'button', id: 'next', onclick: () => openChapter(n + 1) }, t('next'), icon('right'))
        : el('button', { class: 'btn primary', type: 'button', id: 'next', onclick: () => go(() => (S.chapter = 0)) }, t('finish'))));
}
let io = null;
function reveal(root) {
  io?.disconnect(); io = null;
  if (reduce.matches || !('IntersectionObserver' in window)) return;
  io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('shown'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
  for (const q of root.querySelectorAll('.quote')) {
    if (q.getBoundingClientRect().top < innerHeight) continue;
    q.classList.add('reveal'); io.observe(q);
  }
}
let scrollT;
addEventListener('scroll', () => {
  if (S.tab !== 'story' || !S.chapter) return;
  clearTimeout(scrollT);
  scrollT = setTimeout(() => { if (S.tab === 'story' && S.chapter) { store.scroll = Math.round(scrollY); try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} } }, 300);
}, { passive: true });

/* ---------- posts ---------- */
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function filtered() {
  const q = fold(S.q.trim());
  let list = POSTS.filter((p) => {
    if (S.tab === 'fav' && !store.favs.includes(p.id)) return false;
    if (S.tab === 'posts' && S.theme && !p.themes.includes(S.theme)) return false;
    if (S.tab === 'posts' && q) {
      const [s, qq] = C.posts[p.id];
      const hay = fold([s, qq, p.source, ...p.themes.map((k) => T.themes[k])].join(' '));
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  list = list.slice().sort((a, b) => (S.sort === 'new' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  return list;
}
function postsView() {
  const root = el('section', { class: 'posts' });
  const out = el('div', { id: 'results' });
  if (S.tab === 'fav') {
    root.append(el('h2', { class: 'toc-title' }, t('tabFav')));
    if (!store.favs.length) { root.append(el('div', { class: 'state' }, el('h2', {}, t('favEmptyTitle')), el('p', {}, t('favEmptyBody')), el('button', { class: 'btn primary', type: 'button', onclick: () => setTab('posts') }, t('goPosts')))); return root; }
  } else {
    root.append(el('h2', { class: 'toc-title posts-title' }, t('postsTitle')));
    const input = el('input', { type: 'search', id: 'q', placeholder: t('searchPh'), value: S.q, autocomplete: 'off', enterkeyhint: 'search' });
    let tm;
    input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { S.q = input.value; S.limit = 12; fill(out); }, 150); });
    root.append(el('div', { class: 'field field-q' }, el('label', { for: 'q' }, t('searchLabel')), el('div', { class: 'search' }, icon('search'), input)));
    const counts = {}; POSTS.forEach((p) => p.themes.forEach((k) => (counts[k] = (counts[k] || 0) + 1)));
    const chips = el('div', { class: 'chips', role: 'group', 'aria-label': t('themesLabel') });
    const mk = (k, label, n) => el('button', { class: 'chip', type: 'button', 'data-theme': k, 'aria-pressed': String(S.theme === k), onclick: (e) => {
      buzz(); S.theme = k; S.limit = 12; chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget))); fill(out);
    } }, label, el('small', {}, String(n)));
    chips.append(mk('', t('all'), POSTS.length), ...Object.keys(T.themes).map((k) => mk(k, T.themes[k], counts[k] || 0)));
    root.append(chips);
  }
  const sel = el('select', { id: 'sort', onchange: (e) => { S.sort = e.target.value; fill(out); } }, el('option', { value: 'new' }, t('newest')), el('option', { value: 'old' }, t('oldest')));
  sel.value = S.sort;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': t('viewLabel') }, ['cards', 'timeline'].map((m) => el('button', { type: 'button', 'data-mode': m, 'aria-pressed': String(S.mode === m), onclick: () => {
    buzz(); S.mode = m; seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m))); fill(out);
  } }, t(m))));
  root.append(el('div', { class: 'tools' }, el('div', { class: 'field' }, el('label', { for: 'sort' }, t('sortLabel')), sel), seg));
  if (!supported()) root.append(el('p', { class: 'narr-none', id: 'posts-novoice' }, t('noVoice')));
  root.append(out);
  fill(out);
  return root;
}
function fill(out) {
  stopNarration();
  const list = filtered();
  const head = el('p', { class: 'count', role: 'status' }, countLabel(list.length));
  if (!list.length) {
    out.replaceChildren(head, el('div', { class: 'state' }, el('h2', {}, t('emptyTitle')), el('p', {}, t('emptyBody')), el('button', { class: 'btn primary', type: 'button', onclick: () => { S.q = ''; S.theme = ''; render(); } }, t('clear'))));
    return;
  }
  if (S.mode === 'timeline') {
    const groups = new Map();
    for (const p of list) { const m = fmtMonth(p.date); if (!groups.has(m)) groups.set(m, []); groups.get(m).push(p); }
    out.replaceChildren(head, el('ol', { class: 'tl' }, [...groups].map(([m, ps]) => el('li', {}, el('h3', {}, m), el('ul', { class: 'mini' }, ps.map(mini))))));
    return;
  }
  const grid = el('div', { class: 'list' }, list.slice(0, S.limit).map(card));
  out.replaceChildren(head, grid);
  if (list.length > S.limit) {
    const more = el('button', { class: 'btn more-btn', type: 'button', onclick: () => {
      const from = S.limit; S.limit += 12;
      grid.append(...list.slice(from, S.limit).map((p, i) => card(p, i + 6)));
      if (S.limit >= list.length) more.remove();
    } }, t('loadMore'));
    out.append(more);
  }
}

/* ---------- sheet ---------- */
const sheet = $('#sheet');
let opener = null, stack = [], current = null;
function showSheet(title, content) {
  current = { title, content };
  $('#sheet-title').textContent = title;
  const back = stack.length ? el('button', { class: 'btn sheet-back', type: 'button', id: 'sheet-back', onclick: () => { const prev = stack.pop(); showSheet(prev.title, prev.content); $('#sheet-body').scrollTop = prev.top; } }, icon('left'), t('sheetBack')) : null;
  $('#sheet-body').replaceChildren(...[back, content].flat(3).filter(Boolean));
  $('#sheet-body').scrollTop = 0;
}
function openSheet(title, content) {
  if (sheet.open) { stack.push({ ...current, top: $('#sheet-body').scrollTop }); showSheet(title, content); $('#sheet-close').focus({ preventScroll: true }); return; }
  opener = document.activeElement; stack = [];
  showSheet(title, content);
  sheet.style.transform = '';
  sheet.showModal();
  $('#sheet-body').scrollTop = 0;
}
sheet.addEventListener('close', () => { stack = []; current = null; sheet.style.transform = ''; if (S.tab === 'fav') render(); else if (opener?.isConnected) opener.focus({ preventScroll: true }); });
$('#sheet-close').addEventListener('click', () => sheet.close());
if (!('closedBy' in HTMLDialogElement.prototype)) {
  sheet.addEventListener('click', (e) => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right) return;
    sheet.close();
  });
}
for (const h of [$('#grip'), $('.sheet-head')]) {
  let y0 = null;
  h.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; h.setPointerCapture(e.pointerId); });
  h.addEventListener('pointermove', (e) => { if (y0 != null) sheet.style.transform = 'translateY(' + Math.max(0, e.clientY - y0) + 'px)'; });
  const end = (e) => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; if (d > 90) sheet.close(); else sheet.style.transform = ''; };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
}
function openPost(p) {
  buzz();
  openSheet(T.themes[p.themes[0]], [media(p), body(p), el('div', { class: 'q-actions' }, xLink(p, 'btn primary'), el('span', { class: 'grow' }), shareBtn(p), favBtn(p)),
    el('div', { class: 'q-actions' }, el('button', { class: 'btn', type: 'button', onclick: () => { sheet.close(); openChapter(p.chapter); } }, icon('book'), t('inChapter', { n: p.chapter })))]);
}
function openToc() {
  openSheet(t('toc'), el('ol', { class: 'toc-sheet' }, STORY.chapters.map((c, i) => el('li', {}, el('button', { type: 'button', 'aria-current': c.id === S.chapter ? 'true' : null, onclick: () => { sheet.close(); openChapter(c.id); } }, c.id + '. ' + C.chapters[i].title)))));
}
$('#about-btn').addEventListener('click', () => {
  if (!C) return;
  stopNarration();
  const other = LANGS.find((l) => l !== store.lang);
  openSheet(t('about'), el('div', { class: 'stack' },
    el('p', {}, t('aboutBody')),
    el('a', { class: 'btn', href: 'https://x.com/enbuyuksir', target: '_blank', rel: 'noopener noreferrer' }, icon('ext'), '@enbuyuksir'),
    voicePicker(),
    other ? el('button', { class: 'btn', type: 'button', id: 'lang', lang: other, 'aria-label': t('langLabel'), onclick: () => { store.lang = other; save(); sheet.close(); load(); } }, t('lang')) : null,
    el('h3', {}, t('install')), el('p', {}, t('installAndroid')), el('p', {}, t('installIos'))));
});

/* ---------- share ---------- */
function shareBtn(p) { return el('button', { class: 'icon-btn share', type: 'button', 'data-share': p.id, 'aria-label': t('share'), onclick: () => openShare(p) }, icon('share')); }
function openShare(p) {
  buzz();
  let format = 'portrait', file = null, objUrl = null, gen = 0;
  const img = el('img', { class: 'share-img', id: 'share-img', alt: t('shareAlt'), width: SIZES.portrait[0], height: SIZES.portrait[1], hidden: true });
  const status = el('p', { class: 'count', id: 'share-status', role: 'status' });
  const canShare = (f) => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); } catch { return false; } };
  const saveFile = () => {
    if (!file) return;
    const link = el('a', { href: objUrl, download: file.name });
    document.body.append(link); link.click(); link.remove();
  };
  const go1 = el('button', { class: 'btn primary', type: 'button', id: 'share-go', disabled: true, onclick: async () => {
    buzz();
    if (!file) return;
    if (canShare(file)) {
      try { await navigator.share({ files: [file], title: t('shareApp'), text: t('shareCredit') + ' ' + p.url }); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
    saveFile();
  } }, icon('share'), t('shareGo'));
  const dl = el('button', { class: 'btn', type: 'button', id: 'share-dl', disabled: true, onclick: () => { buzz(); saveFile(); } }, icon('down'), t('shareSave'));
  const make = async () => {
    const my = ++gen;
    file = null; go1.disabled = dl.disabled = true; status.textContent = t('shareBusy');
    try {
      const cv = await drawQuote({ text: C.posts[p.id][1], url: p.url, lang: store.lang, format, credit: t('shareCredit'), belief: t('shareBelief'), app: t('shareApp') });
      const blob = await toBlob(cv);
      if (my !== gen) return;
      file = new File([blob], 'anunnaki-' + p.id + '-' + format + '.png', { type: 'image/png' });
      if (objUrl) URL.revokeObjectURL(objUrl);
      objUrl = URL.createObjectURL(blob);
      img.width = cv.width; img.height = cv.height; img.src = objUrl; img.hidden = false; img.dataset.format = format;
      status.textContent = ''; go1.disabled = dl.disabled = false;
    } catch { if (my === gen) status.textContent = t('shareFail'); }
  };
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': t('shareFormat') }, ['portrait', 'landscape'].map((f) => el('button', { type: 'button', 'data-format': f, 'aria-pressed': String(f === format), onclick: () => {
    buzz(); format = f; seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.format === f))); make();
  } }, t(f))));
  openSheet(t('shareTitle'), el('div', { class: 'stack share-box' }, seg, img, status, el('div', { class: 'wrap-row' }, go1, dl)));
  make();
}

/* ---------- narration ---------- */
let lit = null;
const reader = createReader({
  lang: () => store.lang,
  rate: () => store.rate,
  voiceURI: () => store.voices[store.lang],
  onState: (s, o) => syncNarr(s, o),
  onItem: (it) => {
    lit?.classList.remove('reading');
    lit = it?.node || null;
    if (!lit) return;
    lit.classList.add('reading', 'shown');
    if (reader.owner?.kind === 'chapter') {
      const r = lit.getBoundingClientRect();
      const bar = ($('#narr')?.offsetHeight || 0) + 12;
      if (lit.tagName === 'H2') return;
      if (r.top < bar || r.top > innerHeight * 0.5) scrollTo({ top: Math.max(0, r.top + scrollY - bar), behavior: reduce.matches ? 'auto' : 'smooth' });
    }
  },
  onEnd: (o) => {
    if (o?.kind !== 'chapter') return;
    if (store.autoNext && o.n < STORY.chapters.length) {
      const n = o.n + 1;
      openChapter(n).then(() => { if (S.tab === 'story' && S.chapter === n && !document.hidden) playChapter(n); });
    } else narrStatus(t('narrDone'));
  },
  onError: () => narrStatus(t('voiceFail')),
});
let pending = 0;
function stopNarration() { pending++; reader.stop(); }
function narrStatus(msg) { const s = $('#narr-status'); if (s) s.textContent = msg; }
function syncNarr(s, o) {
  if (o?.kind === 'card') {
    const b = document.querySelector('[data-listen="' + o.id + '"]');
    if (b) setCardBtn(b, s !== 'idle');
    return;
  }
  const box = $('#narr');
  if (!box) return;
  const play = $('#narr-play'), stop = $('#narr-stop');
  const key = s === 'playing' ? 'pause' : s === 'paused' ? 'resumeRead' : 'listen';
  play.replaceChildren(icon(s === 'playing' ? 'pause' : 'play'), t(key));
  play.setAttribute('aria-pressed', String(s === 'playing'));
  stop.hidden = s === 'idle';
  box.dataset.state = s;
  narrStatus(s === 'playing' ? t('narrPlaying') : s === 'paused' ? t('narrPaused') : t('narrStopped'));
}
async function withVoice(fn, fail) {
  const my = ++pending;
  const list = await waitVoices(store.lang);
  if (my !== pending || document.hidden) return;
  if (!list.length) { fail(); return; }
  fn();
}
function chapterItems(n) {
  const c = STORY.chapters[n - 1], cc = C.chapters[n - 1];
  const out = [{ node: document.getElementById('ch' + n + '-title'), text: cc.title }];
  c.blocks.forEach((ids, i) => {
    out.push({ node: document.getElementById('ch' + n + '-p' + (i + 1)), text: cc.prose[i] });
    for (const id of ids) out.push({ node: document.getElementById('q-' + id), text: t('quoteCue') + ' ' + C.posts[id][1] });
  });
  return out;
}
function noVoice(box) {
  box.dataset.state = 'none';
  box.replaceChildren(el('p', { class: 'narr-none', id: 'narr-status', role: 'status' }, t('noVoice')));
}
function playChapter(n) {
  const box = $('#narr');
  if (!box) return;
  withVoice(() => reader.start({ kind: 'chapter', n }, chapterItems(n)), () => noVoice(box));
}
function narrator(n) {
  const box = el('section', { class: 'narr', id: 'narr', 'aria-label': t('narrLabel'), 'data-state': 'idle' });
  if (!supported()) { noVoice(box); return box; }
  const play = el('button', { class: 'btn primary', type: 'button', id: 'narr-play', 'aria-pressed': 'false', onclick: () => {
    buzz();
    if (reader.owner?.kind === 'chapter' && reader.state === 'playing') reader.pause();
    else if (reader.owner?.kind === 'chapter' && reader.state === 'paused') reader.resume();
    else playChapter(n);
  } }, icon('play'), t('listen'));
  const stop = el('button', { class: 'btn', type: 'button', id: 'narr-stop', hidden: true, onclick: () => { buzz(); stopNarration(); play.focus(); } }, icon('stop'), t('stop'));
  const rate = el('select', { id: 'narr-rate', onchange: (e) => { store.rate = Number(e.target.value); save(); reader.restartChunk(); } },
    RATES.map((r) => el('option', { value: String(r) }, r.toLocaleString(loc()) + '×')));
  rate.value = String(store.rate);
  const auto = el('input', { type: 'checkbox', id: 'narr-auto', onchange: (e) => { store.autoNext = e.target.checked; save(); } });
  auto.checked = !!store.autoNext;
  const opts = el('div', { class: 'narr-opts', id: 'narr-opts', hidden: true },
    el('label', { class: 'narr-rate', for: 'narr-rate' }, el('span', {}, t('speed')), rate),
    el('label', { class: 'narr-auto', for: 'narr-auto' }, auto, el('span', {}, t('autoNext'))));
  const more = el('button', { class: 'icon-btn', type: 'button', id: 'narr-more', 'aria-expanded': 'false', 'aria-controls': 'narr-opts', 'aria-label': t('narrMore'), onclick: () => {
    buzz(); opts.hidden = !opts.hidden; more.setAttribute('aria-expanded', String(!opts.hidden));
  } }, icon('sliders'));
  box.append(
    el('div', { class: 'narr-row' }, play, stop, more),
    opts,
    el('p', { class: 'narr-status', id: 'narr-status', role: 'status', 'aria-live': 'polite' }));
  return box;
}
function setCardBtn(b, on) {
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', t(on ? 'cardStop' : 'cardListen'));
  b.replaceChildren(icon(on ? 'stop' : 'play'));
}
function cardListen(p) {
  if (!supported()) return null;
  const b = el('button', { class: 'icon-btn listen', type: 'button', 'data-listen': p.id });
  setCardBtn(b, false);
  b.addEventListener('click', () => {
    buzz();
    if (reader.owner?.kind === 'card' && reader.owner.id === p.id) { stopNarration(); return; }
    stopNarration();
    const card = b.closest('.card');
    withVoice(() => reader.start({ kind: 'card', id: p.id }, [
      { node: $('.summary', card), text: C.posts[p.id][0] },
      { node: $('blockquote', card), text: t('quoteCue') + ' ' + C.posts[p.id][1] },
    ]), () => { document.querySelectorAll('[data-listen]').forEach((x) => x.remove()); const r = $('#results'); if (r && !$('#posts-novoice')) r.before(el('p', { class: 'narr-none', id: 'posts-novoice', role: 'status' }, t('noVoice'))); });
  });
  return b;
}
function voicePicker() {
  const box = el('div', { class: 'field voice' });
  const draw = () => {
    const list = voicesFor(store.lang);
    if (!list.length) { box.replaceChildren(el('p', { class: 'narr-none' }, t('noVoice'))); return; }
    const sel = el('select', { id: 'voice', onchange: (e) => { store.voices[store.lang] = e.target.value; save(); reader.restartChunk(); } },
      el('option', { value: '' }, t('voiceAuto') + ' (' + list[0].name + ')'),
      list.map((v) => el('option', { value: v.voiceURI }, v.name + ' (' + v.lang + ')')));
    const saved = store.voices[store.lang];
    sel.value = list.some((v) => v.voiceURI === saved) ? saved : '';
    box.replaceChildren(el('label', { for: 'voice' }, t('voiceLabel')), sel);
  };
  draw();
  voicePicker.redraw = () => { if (box.isConnected) draw(); };
  return box;
}
onVoices(() => {
  voicePicker.redraw?.();
  const box = $('#narr');
  if (box?.dataset.state === 'none' && voicesFor(store.lang).length && S.chapter) box.replaceWith(narrator(S.chapter));
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopNarration(); });
addEventListener('pagehide', stopNarration);

/* ---------- toast, tabs, boot ---------- */
let toastT;
function toast(msg, undo) {
  const box = $('#toast'), b = $('#toast-undo');
  $('#toast-msg').textContent = msg; b.hidden = !undo;
  b.onclick = () => { box.hidden = true; undo?.(); };
  box.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (box.hidden = true), 6000);
}
function setTab(tab) {
  buzz();
  if (tab === S.tab && tab === 'story') { go(() => (S.chapter = 0)); return; }
  if (tab === S.tab && tab === 'explore') { go(() => { S.sec = ''; S.quiz = 0; }); return; }
  go(() => { S.tab = tab; S.limit = 12; });
}
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => C && setTab(b.dataset.tab)));
const net = () => ($('#offline').hidden = navigator.onLine);
addEventListener('online', net); addEventListener('offline', net); net();
const explore = createExplore({ el, t, icon, buzz, fold, S, store, save, go, num, countLabel, mini, motif, openSheet, openPost, openChapter, closeSheet: () => sheet.close(),
  X: () => X, XT: () => XT, BY: () => BY, C: () => C, STORY: () => STORY });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
load();
