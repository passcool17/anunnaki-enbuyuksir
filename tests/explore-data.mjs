export function validate(X, TX, data, story) {
  const bad = [];
  const chk = (c, m) => { if (!c) bad.push(m); };
  const ids = new Set(data.posts.map((p) => p.id));
  const chOf = new Map(data.posts.map((p) => [p.id, p.chapter]));
  const figs = new Set(X.figures.map((f) => f.id));
  for (const [kind, list] of [['figure', X.figures], ['place', X.places], ['source', X.sources]]) {
    chk(list.length > 0 && new Set(list.map((e) => e.id)).size === list.length, kind + ' unique');
    for (const e of list) chk(e.posts.length > 0 && e.posts.every((id) => ids.has(id)) && new Set(e.posts).size === e.posts.length, kind + ' posts ' + e.id);
  }
  const onGraph = new Set(X.figures.filter((f) => f.x != null && f.y != null).map((f) => f.id));
  for (const r of X.relations) {
    chk(figs.has(r.a) && figs.has(r.b) && r.a !== r.b && onGraph.has(r.a) && onGraph.has(r.b), 'relation ends ' + r.a + '-' + r.b);
    chk(['parent', 'sibling', 'rival', 'ally'].includes(r.k), 'relation kind');
    chk(r.s === 'author' ? ids.has(r.post) : r.s === 'tradition', 'relation source ' + r.a + '-' + r.b);
  }
  for (const p of X.places) chk(p.lon > 29 && p.lon < 53 && p.lat > 24.5 && p.lat < 38, 'place on map ' + p.id);
  for (const c of story.chapters) {
    const qs = X.quiz[c.id] || [];
    chk(qs.length >= 4, 'quiz size ' + c.id);
    for (const q of qs) chk(ids.has(q.post) && chOf.get(q.post) === c.id && Number.isInteger(q.answer), 'quiz post ' + c.id);
  }
  for (const [l, T] of Object.entries(TX)) {
    for (const f of X.figures) { const x = T.figures[f.id]; chk(x && x.name && x.bio?.length > 20 && x.trad?.length > 10, l + ' figure ' + f.id); }
    chk(T.relations.length === X.relations.length && T.relations.every((s) => s.length > 5), l + ' relations');
    for (const p of X.places) { const x = T.places[p.id]; chk(x && x.name && x.note?.length > 20 && x.trad, l + ' place ' + p.id); }
    for (const s of X.sources) chk(T.sources[s.id]?.length > 20, l + ' source ' + s.id);
    for (const c of story.chapters) {
      const qs = X.quiz[c.id] || [], ts = T.quiz[c.id] || [];
      chk(qs.length === ts.length, l + ' quiz count ' + c.id);
      qs.forEach((q, i) => { const x = ts[i]; chk(x && x.q && x.o.length >= 2 && new Set(x.o).size === x.o.length && x.o.every(Boolean) && q.answer >= 0 && q.answer < x.o.length, l + ' quiz answerable ' + c.id + '.' + i); });
    }
  }
  return bad;
}

