const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const k of kids.flat(3)) if (k != null) e.append(k);
  return e;
}
const SECTIONS = [['lex', 'secLex', 'users'], ['rel', 'secRel', 'graph'], ['map', 'secMap', 'map'], ['src', 'secSrc', 'book'], ['quiz', 'secQuiz', 'quiz']];
const KINDS = { parent: 'kParent', sibling: 'kSibling', rival: 'kRival', ally: 'kAlly' };
const RELT = { parent: 'relParent', sibling: 'relSibling', rival: 'relRival', ally: 'relAlly' };

export function createExplore(A) {
  const { el, t, icon, buzz, fold, S, store, save, go } = A;
  const X = () => A.X(), XT = () => A.XT();
  const fig = (id) => X().figures.find((f) => f.id === id);
  const fname = (id) => XT().figures[id].name;
  const short = (id) => fname(id).replace(/\s*\(.*\)/, '');
  const cnt = (n, k) => (n === 1 ? t(k + '1') : t(k, { n: A.num(n) }));
  const open = (sec, extra = {}) => { buzz(); go(() => { S.tab = 'explore'; S.sec = sec; S.quiz = 0; Object.assign(S, extra); }); };

  function claim(label, text, trad) {
    return el('div', { class: 'claim' + (trad ? ' trad' : '') }, el('p', { class: 'claim-l' }, label), el('p', {}, text));
  }
  function postList(ids) {
    return [el('h3', { class: 'sub-h' }, t('linkedPosts') + ' (' + A.num(ids.length) + ')'), el('ul', { class: 'mini' }, ids.map((id) => A.mini(A.BY().get(id))))];
  }
  function relText(r) { return t(RELT[r.k], { a: short(r.a), b: short(r.b) }); }
  function relItem(r, i, from) {
    const other = from ? (r.a === from ? r.b : r.a) : null;
    return el('li', { class: 'rel-item k-' + r.k + ' s-' + r.s },
      el('p', { class: 'rel-t' }, relText(r)),
      el('p', { class: 'rel-n' }, XT().relations[i]),
      el('p', { class: 'rel-src' }, el('span', { class: 'badge' + (r.s === 'tradition' ? ' trad' : '') }, t(r.s === 'tradition' ? 'tradShort' : 'authorShort'))),
      el('div', { class: 'rel-act' },
        other ? el('button', { class: 'btn', type: 'button', onclick: () => openFig(other) }, short(other)) : [
          el('button', { class: 'btn', type: 'button', onclick: () => openFig(r.a) }, short(r.a)),
          el('button', { class: 'btn', type: 'button', onclick: () => openFig(r.b) }, short(r.b))],
        r.post ? el('button', { class: 'btn', type: 'button', onclick: () => A.openPost(A.BY().get(r.post)) }, t('seePost')) : null));
  }
  function openFig(id) {
    buzz();
    const f = fig(id), x = XT().figures[id];
    const rs = X().relations.map((r, i) => [r, i]).filter(([r]) => r.a === id || r.b === id);
    A.openSheet(x.name, el('div', { class: 'entry', 'data-fig': id },
      claim(t('byAuthor'), x.bio), claim(t('byTrad'), x.trad, true),
      rs.length ? [el('h3', { class: 'sub-h' }, t('relOf')), el('ul', { class: 'rel-list' }, rs.map(([r, i]) => relItem(r, i, id)))] : null,
      postList(f.posts)));
  }
  function openPlace(id) {
    buzz();
    const p = X().places.find((q) => q.id === id), x = XT().places[id];
    const chs = [...new Set(p.posts.map((pid) => A.BY().get(pid).chapter))].sort((a, b) => a - b);
    A.openSheet(x.name, el('div', { class: 'entry', 'data-place': id },
      claim(t('byAuthor'), x.note), claim(t('byTrad'), x.trad, true),
      el('h3', { class: 'sub-h' }, t('chaptersLinked')),
      el('div', { class: 'wrap-row' }, chs.map((n) => el('button', { class: 'btn', type: 'button', 'data-goch': n, onclick: () => { A.closeSheet(); A.openChapter(n); } }, icon('book'), t('chapterN', { n })))),
      postList(p.posts)));
  }
  function openSrc(id) {
    buzz();
    const s = X().sources.find((q) => q.id === id);
    A.openSheet(s.name, el('div', { class: 'entry', 'data-src': id }, claim(t('srcClaim'), XT().sources[id]), postList(s.posts)));
  }

  function hub() {
    return el('section', { class: 'story explore' },
      el('div', { class: 'ex-head' }, A.motif('motif'), el('h2', {}, t('exploreTitle')), el('p', { class: 'ex-intro' }, t('exploreIntro'))),
      el('ul', { class: 'hub' }, SECTIONS.map(([k, l, ic], i) => el('li', { class: 'enter', style: '--i:' + i },
        el('button', { type: 'button', 'data-sec': k, onclick: () => open(k) },
          el('span', { class: 'hub-i' }, icon(ic)),
          el('span', { class: 'hub-t' }, el('span', { class: 'toc-t' }, t(l)), el('span', { class: 'toc-m' }, t(l + 'D'))),
          icon('right'))))));
  }
  function frame(sec, ...body) {
    const [, l] = SECTIONS.find((s) => s[0] === sec);
    return el('section', { class: 'story explore', 'data-section': sec },
      el('div', { class: 'ex-bar' },
        el('button', { class: 'btn', type: 'button', id: 'ex-back', onclick: () => open('') }, icon('left'), t('back')),
        el('h2', {}, t(l))),
      body);
  }
  function searchable(key, label, ph, items, hay, row, ck, emptyT, emptyB) {
    const input = el('input', { type: 'search', id: key, placeholder: t(ph), value: S[key] || '', autocomplete: 'off', enterkeyhint: 'search' });
    const out = el('div', {});
    const fill = () => {
      const q = fold((S[key] || '').trim());
      const list = items.filter((it) => !q || q.split(/\s+/).every((w) => fold(hay(it)).includes(w)));
      const head = el('p', { class: 'count', role: 'status' }, cnt(list.length, ck));
      if (!list.length) { out.replaceChildren(head, el('div', { class: 'state' }, el('h3', {}, t(emptyT)), el('p', {}, t(emptyB)), el('button', { class: 'btn primary', type: 'button', onclick: () => { S[key] = ''; input.value = ''; fill(); input.focus(); } }, t('clearSearch')))); return; }
      out.replaceChildren(head, el('ul', { class: 'entries' }, list.map(row)));
    };
    input.addEventListener('input', () => { S[key] = input.value; fill(); });
    fill();
    return [el('div', { class: 'field ex-search' }, el('label', { for: key }, t(label)), el('div', { class: 'search' }, icon('search'), input)), out];
  }
  function entryRow(attr, id, name, text, n, fn) {
    return el('li', {}, el('button', { type: 'button', class: 'entry-row', [attr]: id, onclick: fn },
      el('span', { class: 'toc-t' }, name), el('span', { class: 'entry-x' }, text), el('span', { class: 'toc-m' }, A.countLabel(n))));
  }
  function lex() {
    return frame('lex', searchable('lexq', 'lexSearch', 'lexPh', X().figures,
      (f) => { const x = XT().figures[f.id]; return [x.name, f.alias, x.bio, x.trad].join(' '); },
      (f) => { const x = XT().figures[f.id]; return entryRow('data-fig', f.id, x.name, x.bio, f.posts.length, () => openFig(f.id)); },
      'lexCount', 'lexEmpty', 'lexEmptyBody'));
  }
  function src() {
    return frame('src', el('p', { class: 'ex-intro' }, t('srcIntro')), searchable('srcq', 'srcSearch', 'srcPh', X().sources,
      (s) => s.name + ' ' + XT().sources[s.id],
      (s) => entryRow('data-src', s.id, s.name, XT().sources[s.id], s.posts.length, () => openSrc(s.id)),
      'srcCount', 'srcEmpty', 'srcEmptyBody'));
  }

  function rel() {
    const W = 380, H = 950;
    const nodes = X().figures.filter((f) => f.x != null);
    const P = new Map(nodes.map((f) => [f.id, f]));
    const lines = svg('svg', { class: 'graph-lines', viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const seen = new Map();
    const edges = X().relations.map((r) => {
      const a = P.get(r.a), b = P.get(r.b);
      const key = [r.a, r.b].sort().join('|'); const n = seen.get(key) || 0; seen.set(key, n + 1);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const off = (n ? 26 : 8) * (n % 2 ? -1 : 1);
      const cx = mx - (dy / len) * off, cy = my + (dx / len) * off;
      const e = svg('path', { class: 'edge k-' + r.k + ' s-' + r.s, d: 'M' + a.x + ' ' + a.y + ' Q' + cx + ' ' + cy + ' ' + b.x + ' ' + b.y, 'vector-effect': 'non-scaling-stroke' });
      lines.append(e);
      return [r, e];
    });
    const board = el('div', { class: 'graph', role: 'group', 'aria-label': t('relGraph') }, lines,
      nodes.map((f) => el('button', { type: 'button', class: 'node', 'data-node': f.id, style: 'left:' + (f.x / W * 100) + '%;top:' + (f.y / H * 100) + '%', onclick: () => openFig(f.id) }, short(f.id))));
    const list = el('ul', { class: 'rel-list', id: 'rel-list' });
    const chips = el('div', { class: 'chips', role: 'group', 'aria-label': t('relFilter') });
    const apply = () => {
      const k = S.relK || '';
      for (const [r, e] of edges) e.classList.toggle('off', !!k && r.k !== k);
      const on = new Set(X().relations.filter((r) => !k || r.k === k).flatMap((r) => [r.a, r.b]));
      board.querySelectorAll('.node').forEach((b) => b.classList.toggle('dim', !on.has(b.dataset.node)));
      chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.k === k)));
      list.replaceChildren(...X().relations.map((r, i) => [r, i]).filter(([r]) => !k || r.k === k).map(([r, i]) => relItem(r, i)));
    };
    for (const k of ['', ...Object.keys(KINDS)]) chips.append(el('button', { class: 'chip' + (k ? ' k-' + k : ''), type: 'button', 'data-k': k, onclick: () => { buzz(); S.relK = k; apply(); } }, k ? el('i', { class: 'swatch', 'aria-hidden': 'true' }) : null, t(k ? KINDS[k] : 'relAll')));
    apply();
    const legend = el('ul', { class: 'legend' },
      el('li', {}, el('i', { class: 'lg solid', 'aria-hidden': 'true' }), t('authorShort')),
      el('li', {}, el('i', { class: 'lg dashed', 'aria-hidden': 'true' }), t('tradShort')));
    return frame('rel', el('p', { class: 'ex-intro' }, t('relIntro')), chips, legend, el('div', { class: 'graph-wrap' }, board), el('h3', { class: 'sub-h' }, t('relList')), list);
  }

  const GEO = {
    med: [[28, 37.2], [30.5, 36.3], [32.5, 36.1], [34.5, 36.8], [36.1, 36.6], [35.8, 35.5], [35.9, 34.6], [35.4, 33.6], [34.9, 32.6], [34.3, 31.4], [32.3, 31.2], [30.5, 31.5], [28, 31]],
    red: [[32.5, 29.9], [33.5, 27.8], [34.2, 27.9], [34.9, 29.5], [35.1, 28.2], [36.5, 26.2], [37.8, 24], [34.6, 24], [33.8, 27.2], [32.4, 29.8]],
    gulf: [[48.0, 30.0], [49.5, 30.1], [50.2, 29.3], [51.0, 28.0], [52.5, 27.3], [54, 26.8], [54, 23.5], [51.6, 24.2], [51.5, 25.9], [50.9, 25.2], [50.2, 26.4], [49.5, 27.2], [48.5, 28.4], [48.0, 29.4]],
    euph: [[38.8, 38.2], [38.5, 37.0], [38.1, 36.0], [39.0, 35.9], [40.2, 35.3], [41.0, 34.4], [42.3, 34.3], [43.3, 33.4], [44.3, 32.7], [44.5, 32.0], [45.2, 31.3], [46.2, 31.0], [47.4, 31.0], [48.5, 30.0]],
    tig: [[40.2, 38.2], [41.5, 37.7], [42.4, 37.2], [43.1, 36.3], [43.3, 35.4], [43.9, 34.6], [44.4, 33.3], [45.0, 32.9], [45.8, 32.5], [46.8, 31.8], [47.4, 31.0]],
    nile: [[32.9, 24], [32.6, 25.7], [31.2, 27.2], [31.1, 29.0], [31.2, 30.1], [30.4, 31.4]],
    nile2: [[31.2, 30.1], [31.8, 31.5]],
  };
  function mapPanel(box, places, labels, name) {
    const [lo0, lo1, la0, la1] = box;
    const MW = 400, MH = Math.round(MW * (la1 - la0) / ((lo1 - lo0) * 0.85));
    const px = (lon, lat) => [((lon - lo0) / (lo1 - lo0)) * MW, ((la1 - lat) / (la1 - la0)) * MH];
    const path = (pts, close) => {
      if (close) return pts.map(([lo, la], i) => { const [x, y] = px(lo, la); return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }).join('') + 'Z';
      const q = pts.map(([lo, la]) => px(lo, la));
      let d = 'M' + q[0][0].toFixed(1) + ' ' + q[0][1].toFixed(1);
      for (let i = 1; i < q.length - 1; i++) { const [x, y] = q[i], [nx, ny] = q[i + 1]; d += 'Q' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + ((x + nx) / 2).toFixed(1) + ' ' + ((y + ny) / 2).toFixed(1); }
      const z = q[q.length - 1]; d += 'L' + z[0].toFixed(1) + ' ' + z[1].toFixed(1);
      return d + (close ? 'Z' : '');
    };
    const art = svg('svg', { class: 'map-art', viewBox: '0 0 ' + MW + ' ' + MH, 'aria-hidden': 'true' },
      svg('rect', { width: MW, height: MH, class: 'land' }),
      ['med', 'red', 'gulf'].map((k) => svg('path', { d: path(GEO[k], 1), class: 'sea' })),
      ['euph', 'tig', 'nile', 'nile2'].map((k) => svg('path', { d: path(GEO[k]), class: 'river' })),
      labels.map(([k, lo, la, cls]) => { const [x, y] = px(lo, la); return svg('text', { x, y, class: 'mlab ' + cls, 'text-anchor': 'middle' }, t(k)); }));
    const marks = places.map((p) => {
      const [x, y] = px(p.lon, p.lat);
      return el('button', { type: 'button', class: 'pin lab-' + (p.lab || 'r'), 'data-pin': p.id, 'aria-label': XT().places[p.id].name, style: 'left:' + (x / MW * 100) + '%;top:' + (y / MH * 100) + '%', onclick: () => openPlace(p.id) },
        el('i', { 'aria-hidden': 'true' }), el('span', { 'aria-hidden': 'true' }, XT().places[p.id].name));
    });
    return el('div', { class: 'map', role: 'group', 'aria-label': t(name), style: 'aspect-ratio:' + MW + '/' + MH }, art, marks);
  }
  function map() {
    const all = X().places;
    const core = all.filter((p) => p.lon >= 41 && p.lat > 30);
    const south = all.filter((p) => p.lon >= 41 && p.lat <= 30);
    const main = mapPanel([42.3, 49.0, 29.3, 36.2], core, [
      ['tigris', 44.0, 34.9, 'riv-l'], ['euphrates', 43.2, 34.0, 'riv-l'], ['sumer', 47.6, 32.7, 'reg-l'], ['gulf', 47.6, 29.6, 'sea-l']], 'mapLabel');
    const gulf = mapPanel([47.2, 53.5, 25.4, 30.3], south, [['gulf', 51.0, 28.0, 'sea-l']], 'gulf');
    const west = mapPanel([29.5, 39.5, 28.8, 36.8], all.filter((p) => p.lon < 41), [
      ['med', 32.3, 33.6, 'sea-l'], ['nile', 32.0, 29.1, 'riv-l']], 'mapWest');
    return frame('map', el('p', { class: 'ex-intro' }, t('mapIntro')), el('div', { class: 'maps' }, main,
      el('div', { class: 'map-side' }, el('div', {}, el('h3', { class: 'sub-h' }, t('gulf')), gulf), el('div', {}, el('h3', { class: 'sub-h' }, t('mapWest')), west))),
      el('h3', { class: 'sub-h' }, t('mapPlaces')),
      el('ul', { class: 'entries' }, all.map((p) => entryRow('data-place', p.id, XT().places[p.id].name, XT().places[p.id].note, p.posts.length, () => openPlace(p.id)))));
  }

  function quiz() {
    if (S.quiz) return quizRun(S.quiz);
    return frame('quiz', el('p', { class: 'ex-intro' }, t('quizIntro')),
      el('ol', { class: 'toc' }, A.STORY().chapters.map((c, i) => {
        const best = store.quiz[c.id], total = X().quiz[c.id].length;
        return el('li', { class: best != null ? 'done' : '' }, el('button', { type: 'button', 'data-quiz': c.id, onclick: () => startQuiz(c.id) },
          el('span', { class: 'num' }, String(c.id)),
          el('span', { class: 'toc-card' }, el('span', { class: 'toc-txt' }, el('span', { class: 'toc-t' }, A.C().chapters[i].title),
            el('span', { class: 'toc-m' + (best != null ? ' best' : '') }, best != null ? t('quizBest', { n: best, total }) : t('quizNone'))))));
      })));
  }
  function startQuiz(n) { open('quiz', { quiz: n }); }
  function quizRun(n) {
    const qs = X().quiz[n], tx = XT().quiz[n];
    let i = 0, score = 0;
    const box = el('div', { class: 'quiz', 'data-quiz-run': n });
    const draw = (focus) => {
      if (i >= qs.length) {
        const prev = store.quiz[n];
        if (prev == null || score > prev) { store.quiz[n] = score; save(); }
        const h = el('h3', { tabindex: '-1' }, t('quizDone'));
        box.replaceChildren(el('div', { class: 'quiz-end' }, A.motif('motif'), h,
          el('p', { class: 'quiz-score', id: 'quiz-score', role: 'status' }, t('quizScore', { n: score, total: qs.length })),
          el('p', { class: 'toc-m best' }, t('quizBest', { n: store.quiz[n], total: qs.length })),
          el('div', { class: 'wrap-row center' },
            el('button', { class: 'btn primary', type: 'button', id: 'quiz-again', onclick: () => { buzz(); i = 0; score = 0; draw(true); } }, t('quizAgain')),
            el('button', { class: 'btn', type: 'button', onclick: () => A.openChapter(n) }, t('quizRead')),
            el('button', { class: 'btn', type: 'button', id: 'quiz-all', onclick: () => open('quiz') }, t('quizBack')))));
        if (focus) h.focus();
        return;
      }
      const q = qs[i], x = tx[i];
      const head = el('h3', { class: 'quiz-q', tabindex: '-1' }, t('quizPrefix', { q: x.q }));
      const fb = el('p', { class: 'quiz-fb', role: 'status' });
      const next = el('button', { class: 'btn primary', type: 'button', id: 'quiz-next', hidden: true, onclick: () => { buzz(); i++; draw(true); } }, t(i === qs.length - 1 ? 'quizSee' : 'quizNext'));
      const see = el('button', { class: 'btn', type: 'button', hidden: true, onclick: () => A.openPost(A.BY().get(q.post)) }, t('seePost'));
      const opts = el('div', { class: 'opts', role: 'group', 'aria-label': t('quizStep', { n: i + 1, total: qs.length }) });
      x.o.forEach((o, j) => opts.append(el('button', { class: 'opt', type: 'button', 'data-opt': j, onclick: (e) => {
        if (opts.dataset.done) return;
        buzz(); opts.dataset.done = '1';
        const good = j === q.answer; if (good) score++;
        [...opts.children].forEach((b, k) => { b.setAttribute('aria-disabled', 'true'); if (k === q.answer) { b.classList.add('good'); b.prepend(icon('check')); } });
        if (!good) { e.currentTarget.classList.add('bad'); e.currentTarget.prepend(icon('x')); }
        fb.textContent = good ? t('quizRight') : t('quizWrong', { a: x.o[q.answer] });
        next.hidden = false; see.hidden = false; next.focus({ preventScroll: true });
      } }, o)));
      box.replaceChildren(
        el('div', { class: 'progress' }, el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'transform:scaleX(' + i / qs.length + ')' })), el('span', {}, t('quizStep', { n: i + 1, total: qs.length }))),
        head, opts, fb, el('div', { class: 'wrap-row' }, next, see));
      if (focus) head.focus();
    };
    draw(false);
    return el('section', { class: 'story explore', 'data-section': 'quiz' },
      el('div', { class: 'ex-bar' }, el('button', { class: 'btn', type: 'button', id: 'ex-back', onclick: () => open('quiz') }, icon('left'), t('secQuiz')), el('h2', {}, t('quizOf', { n }))),
      el('p', { class: 'ex-intro' }, A.C().chapters[n - 1].title), box);
  }
  function view() {
    return ({ lex, rel, map, src, quiz }[S.sec] || hub)();
  }
  return { view, startQuiz, openFig };
}
