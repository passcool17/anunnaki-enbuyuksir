// Browser narration with speechSynthesis. One reader at a time, one sentence-sized chunk at a time.
const MAX = 180;
const synth = () => globalThis.speechSynthesis;
export const supported = () => !!synth() && typeof globalThis.SpeechSynthesisUtterance === 'function';

export function chunk(text, lang = 'fr') {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  let parts;
  if (globalThis.Intl?.Segmenter) parts = [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(clean)].map((s) => s.segment.trim()).filter(Boolean);
  else parts = clean.match(/[^.!?…]+[.!?…]*\s*/g).map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (let p of parts) {
    while (p.length > MAX) {
      const head = p.slice(0, MAX);
      let cut = Math.max(head.lastIndexOf(', '), head.lastIndexOf('; '), head.lastIndexOf(': '));
      if (cut < MAX / 3) cut = head.lastIndexOf(' ');
      if (cut <= 0) cut = MAX - 1;
      out.push(p.slice(0, cut + 1).trim());
      p = p.slice(cut + 1).trim();
    }
    if (p) out.push(p);
  }
  return out;
}

const norm = (l) => String(l || '').replace('_', '-').toLowerCase();
export function voicesFor(lang) {
  if (!supported()) return [];
  const all = synth().getVoices() || [];
  const mine = all.filter((v) => norm(v.lang) === lang || norm(v.lang).startsWith(lang + '-'));
  const order = lang === 'fr' ? ['fr-ca', 'fr-fr'] : ['en-ca', 'en-us', 'en-gb'];
  const rank = (v) => { const i = order.indexOf(norm(v.lang)); return (i < 0 ? order.length : i) * 2 + (v.localService === false ? 1 : 0); };
  return mine.map((v, i) => [v, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
}
export function pickVoice(lang, uri) {
  const list = voicesFor(lang);
  return list.find((v) => v.voiceURI === uri) || list[0] || null;
}
export function onVoices(fn) {
  if (!supported()) return;
  synth().addEventListener?.('voiceschanged', fn);
  synth().getVoices();
}
// Voices can arrive late: wait briefly for voiceschanged before giving up.
export function waitVoices(lang, ms = 1200) {
  if (!supported()) return Promise.resolve([]);
  const now = voicesFor(lang);
  if (now.length) return Promise.resolve(now);
  return new Promise((res) => {
    const done = () => { clearTimeout(tm); synth().removeEventListener?.('voiceschanged', check); res(voicesFor(lang)); };
    const check = () => { if (voicesFor(lang).length) done(); };
    const tm = setTimeout(done, ms);
    synth().addEventListener?.('voiceschanged', check);
  });
}

export function createReader({ lang, rate, voiceURI, onState, onItem, onEnd, onError }) {
  let items = [], queue = [], pos = 0, state = 'idle', gen = 0, current = null, owner = null, lastItem = -1;
  const set = (s) => { state = s; onState(s, owner); };
  const halt = () => { gen++; current = null; if (supported()) synth().cancel(); };
  function next() {
    if (state !== 'playing') return;
    if (pos >= queue.length) { const o = owner; finish(); onEnd(o); return; }
    const q = queue[pos];
    if (q.item !== lastItem) { lastItem = q.item; onItem(items[q.item]); }
    const my = ++gen;
    const u = new SpeechSynthesisUtterance(q.text);
    const v = pickVoice(lang(), voiceURI());
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang();
    u.rate = rate();
    u.onend = () => { if (my !== gen) return; pos++; next(); };
    u.onerror = (e) => {
      if (my !== gen) return;
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      finish(); onError(e.error);
    };
    current = u; // keep a reference: Chrome may drop events of a collected utterance
    synth().speak(u);
  }
  function finish() { halt(); items = []; queue = []; pos = 0; lastItem = -1; const o = owner; state = 'idle'; owner = null; onItem(null); onState('idle', o); }
  return {
    get state() { return state; },
    get owner() { return owner; },
    start(o, list) {
      if (owner != null) finish();
      owner = o; items = list;
      queue = list.flatMap((it, i) => chunk(it.text, lang()).map((text) => ({ item: i, text })));
      pos = 0; lastItem = -1;
      set('playing');
      next();
    },
    // Pause = cancel and remember the chunk; resume speaks that chunk again (avoids Chrome's pause/resume bug).
    pause() { if (state !== 'playing') return; halt(); set('paused'); },
    resume() { if (state !== 'paused') return; set('playing'); next(); },
    stop() { if (owner == null) return; finish(); },
    restartChunk() { if (state !== 'playing') return; halt(); next(); },
  };
}
