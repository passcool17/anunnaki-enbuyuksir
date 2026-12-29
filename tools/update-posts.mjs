#!/usr/bin/env node
// Prepares a preview of new @enbuyuksir Anunnaki posts. Never commits, pushes or publishes.
// See tools/README-update.md
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('../', import.meta.url).pathname);
const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = path.resolve(opt('--out', '/workspace/apps/anunnaki/preview'));
const RAW_KNOWN = opt('--known', '/workspace/apps/anunnaki/data-raw/posts.json');
const QUERY = 'from:enbuyuksir Anunnaki';
const AUTHOR_ID = '1709547903167959040';
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const wr = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v, null, 1) + '\n'); };
const die = (m) => { console.error('ERROR: ' + m); process.exit(1); };
const big = (a, b) => (BigInt(a) > BigInt(b) ? 1 : BigInt(a) < BigInt(b) ? -1 : 0);

if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) die('--out must be outside the repository');

const data = rd(path.join(ROOT, 'data/posts.json'));
const story = rd(path.join(ROOT, 'data/story.json'));
const content = { en: rd(path.join(ROOT, 'data/content.en.json')), fr: rd(path.join(ROOT, 'data/content.fr.json')) };
const themes = Object.keys(rd(path.join(ROOT, 'strings/en.json')).themes);
const known = fs.existsSync(RAW_KNOWN) ? rd(RAW_KNOWN) : [];
const knownIds = new Set([...data.posts.map((p) => p.id), ...known.map((p) => p.id)]);
const lastId = [...knownIds].sort(big).at(-1);
const fold = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').toLowerCase();
const fingerprint = (s) => fold(s).replace(/https?:\/\/\S+/g, '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 160);

const KEYS = {
  source: /monad|bythos|kaynak|source|pleroma|gercek tanri|true god/,
  arrival: /nibiru|gokten|from the sky|altin|gold|elohim|dilmun|uzayli|alien/,
  enki: /\benki\b|\benlil\b|ninhursag|marduk/,
  dna: /\bdna\b|genetik|genetic|kromozom|chromosome|lulu|homo erectus/,
  watchers: /gozcu|watcher|enoch|hanok|nefilim|nephilim|igigi|prometheus/,
  atlantis: /atlantis|lemur|tufan|flood|\bnuh\b|noah|utnapis/,
  life: /omur|lifespan|yaslanma|aging|telomer/,
  kings: /kral|king|bloodline|babil|babyl/,
  yahweh: /yahve|yahweh|yehova|jehovah|yhwh|eski ahit|old testament/,
  jesus: /\bisa\b|jesus|gnostik|gnostic|pavlus|hiristiyan|christian/,
  matrix: /matris|matrix|arkon|archon|reenkarnasyon|reincarnation|demiurg|frekans|frequency/,
  today: /bugun|today|donus|return|vatikan|vatican|illuminati/,
};
const CH = { source: 1, arrival: 3, enki: 4, dna: 4, watchers: 5, atlantis: 6, life: 6, kings: 7, yahweh: 8, jesus: 9, matrix: 10, today: 11 };
function guess(text) {
  const f = fold(text);
  const hits = Object.entries(KEYS).map(([k, re]) => [k, (f.match(new RegExp(re.source, 'g')) || []).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
  const th = hits.length ? hits : ['arrival'];
  return { themes: th, chapter: CH[th[0]] };
}
function guessSource(text) {
  const last = text.trim().split('\n').filter(Boolean).at(-1) || '';
  return last.length < 120 && /\s[-–—]\s/.test(last) ? last.trim() : '';
}

function prepare() {
  const since = opt('--since-id', lastId);
  if (!/^\d+$/.test(since)) die('--since-id must be digits');
  const call = { query: QUERY, since_id: since, max_results: 25, sort_order: 'recency',
    'post.fields': ['created_at', 'public_metrics', 'lang', 'conversation_id', 'attachments', 'note_post', 'entities'],
    expansions: ['attachments.media_keys', 'referenced_posts', 'author_id'],
    'media.fields': ['media_key', 'type', 'url', 'width', 'height', 'preview_image_url'],
    'user.fields': ['username'] };
  wr(path.join(OUT, 'fetch-request.json'), call);
  console.log('Last known post id: ' + since);
  console.log('Call the X tool search_posts_all with these parameters (also saved in ' + path.join(OUT, 'fetch-request.json') + '):');
  console.log(JSON.stringify(call, null, 1));
  console.log('Follow meta.next_token with pagination_token until absent. Save every page as a JSON array in ' + path.join(OUT, 'raw.json'));
  console.log('Then run: node tools/update-posts.mjs ingest ' + path.join(OUT, 'raw.json'));
}

function ingest() {
  const file = args[1];
  if (!file || file.startsWith('--') || !fs.existsSync(file)) die('usage: ingest <raw.json>');
  const since = opt('--since-id', lastId);
  const raw = rd(file);
  const pages = Array.isArray(raw) ? raw : [raw];
  const stagingFile = path.join(OUT, 'staging.json');
  const prev = fs.existsSync(stagingFile) ? rd(stagingFile) : { posts: [] };
  const prevBy = new Map(prev.posts.map((p) => [p.id, p]));
  const prints = new Map(known.map((p) => [fingerprint(p.text || ''), p.id]));
  const posts = [], skipped = [], seen = new Set();
  for (const pg of pages) {
    if (pg.title && !pg.data) die('X refused the call: ' + pg.title + ' ' + (pg.detail || ''));
    const media = new Map((pg.includes?.media || []).map((m) => [m.media_key, m]));
    for (const t of pg.data || []) {
      if (seen.has(t.id)) continue; seen.add(t.id);
      const refs = t.referenced_tweets || t.referenced_posts || [];
      const text = t.note_tweet?.text || t.note_post?.text || t.text || '';
      const why = knownIds.has(t.id) ? 'already known' : big(t.id, since) <= 0 ? 'not newer' : t.author_id && t.author_id !== AUTHOR_ID ? 'other author'
        : refs.some((r) => r.type === 'retweeted' || r.type === 'reposted') ? 'repost' : !/anunnaki/i.test(text) ? 'no Anunnaki' : prints.has(fingerprint(text)) ? 'duplicate of ' + prints.get(fingerprint(text)) : '';
      if (why) { skipped.push({ id: t.id, why }); continue; }
      prints.set(fingerprint(text), t.id);
      const images = (t.attachments?.media_keys || []).map((k) => media.get(k)).filter((m) => m && m.type === 'photo' && /^https:\/\/pbs\.twimg\.com\/media\//.test(m.url || '')).map((m) => ({ url: m.url, w: m.width, h: m.height }));
      const g = guess(text);
      posts.push(prevBy.get(t.id) || {
        id: t.id, url: 'https://x.com/enbuyuksir/status/' + t.id, date: t.created_at, likes: t.public_metrics?.like_count ?? 0,
        reply: refs.some((r) => r.type === 'replied_to'), lang: t.lang || 'tr', images, original: text,
        keep: text.replace(/https?:\/\/\S+/g, '').trim().length >= 80,
        themes: g.themes, chapter: g.chapter, source: guessSource(text),
        en: { summary: '', quote: '' }, fr: { summary: '', quote: '' },
      });
    }
  }
  posts.sort((a, b) => big(b.id, a.id));
  wr(stagingFile, { since, created: new Date().toISOString(), posts, skipped });
  const todo = posts.filter((p) => p.keep && !(p.en.summary && p.en.quote && p.fr.summary && p.fr.quote));
  const lines = ['# Translation TODO', '', 'Fill en.summary, en.quote, fr.summary, fr.quote in ' + stagingFile + '.', 'Check themes, chapter, source and keep for each post.', '',
    'Themes: ' + themes.join(', '), '', 'Chapters:', ...content.fr.chapters.map((c, i) => (i + 1) + '. ' + c.title), '',
    'Style: summary = one sentence framed as a claim ("X says…", "The post says…"). quote = one short translated sentence from the post (max ~180 characters).', ''];
  for (const p of todo) lines.push('## ' + p.id, p.url, 'Proposed: chapter ' + p.chapter + ', themes ' + p.themes.join(', '), '', p.original, '');
  wr(path.join(OUT, 'TODO.md'), lines.join('\n'));
  console.log(posts.length + ' new post(s), ' + skipped.length + ' skipped, ' + todo.length + ' to translate.');
  console.log('Staging: ' + stagingFile);
  console.log('TODO: ' + path.join(OUT, 'TODO.md'));
  if (!posts.length) resume([], skipped, since);
}

function resume(list, skipped, since) {
  const L = ['# Anunnaki : aperçu des nouveaux posts', '', 'Préparé le ' + new Date().toLocaleString('fr-CA', { timeZone: 'America/Toronto' }) + ' (heure de Toronto).',
    'Recherche : ' + QUERY + ', depuis le post ' + since + '.', '', '**' + list.length + ' nouveau(x) post(s) proposé(s).** ' + skipped.length + ' écarté(s).', '',
    'Rien n’est publié. La publication attend le go de Pascal.', ''];
  for (const p of list) L.push('- ' + p.date.slice(0, 10) + ' : ' + p.fr.summary, '  - Chapitre proposé : ' + p.chapter + '. ' + content.fr.chapters[p.chapter - 1].title, '  - Thèmes : ' + p.themes.join(', '), '  - ' + p.url);
  if (skipped.length) L.push('', '## Écartés', ...skipped.map((s) => '- ' + s.id + ' : ' + s.why));
  if (list.length) L.push('', 'Aperçu : ' + path.join(OUT, 'site/index.html'));
  wr(path.join(OUT, 'RESUME.md'), L.join('\n') + '\n');
  console.log('Summary: ' + path.join(OUT, 'RESUME.md'));
}

function buildPreview() {
  const stagingFile = path.join(OUT, 'staging.json');
  if (!fs.existsSync(stagingFile)) die('run ingest first');
  const st = rd(stagingFile);
  const list = st.posts.filter((p) => p.keep);
  const skipped = [...st.skipped, ...st.posts.filter((p) => !p.keep).map((p) => ({ id: p.id, why: 'keep=false' }))];
  const errs = [];
  for (const p of list) {
    for (const l of ['en', 'fr']) {
      if (!(p[l]?.summary?.length > 20)) errs.push(p.id + ' ' + l + '.summary missing');
      if (!(p[l]?.quote?.length > 5)) errs.push(p.id + ' ' + l + '.quote missing');
      else if (p[l].quote.length > 220) errs.push(p.id + ' ' + l + '.quote too long');
    }
    if (!p.themes?.length || !p.themes.every((t) => themes.includes(t))) errs.push(p.id + ' bad themes');
    if (!story.chapters.some((c) => c.id === p.chapter)) errs.push(p.id + ' bad chapter');
    if (isNaN(Date.parse(p.date))) errs.push(p.id + ' bad date');
    if (!Number.isInteger(p.likes)) errs.push(p.id + ' bad likes');
  }
  if (errs.length) die('validation failed:\n' + errs.join('\n'));
  if (!list.length) { resume([], skipped, st.since); return; }
  const site = path.join(OUT, 'site');
  fs.mkdirSync(site, { recursive: true });
  for (const f of ['index.html', 'manifest.webmanifest', 'og-card.png', 'css', 'js', 'data', 'fonts', 'icons', 'img', 'strings']) fs.cpSync(path.join(ROOT, f), path.join(site, f), { recursive: true });
  // The preview gets an empty service worker, so it cannot mix with the live app's caches.
  fs.writeFileSync(path.join(site, 'sw.js'), "self.addEventListener('install', () => self.skipWaiting());\n");
  const nd = structuredClone(data), ns = structuredClone(story);
  for (const p of list) {
    nd.posts.push({ id: p.id, url: p.url, date: p.date, likes: p.likes, reply: !!p.reply, lang: p.lang, themes: p.themes, chapter: p.chapter, source: p.source || '', images: p.images });
    ns.chapters.find((c) => c.id === p.chapter).more.unshift(p.id);
  }
  nd.posts.sort((a, b) => b.date.localeCompare(a.date));
  nd.total = nd.posts.length;
  nd.fetched = new Date().toISOString().slice(0, 10);
  const put = (f, v) => fs.writeFileSync(path.join(site, f), JSON.stringify(v));
  put('data/posts.json', nd); put('data/story.json', ns);
  for (const l of ['en', 'fr']) {
    const c = structuredClone(content[l]);
    for (const p of list) c.posts[p.id] = [p[l].summary, p[l].quote];
    put('data/content.' + l + '.json', c);
  }
  console.log('Preview site: ' + site + ' (' + nd.total + ' posts)');
  resume(list, skipped, st.since);
}

({ prepare, ingest, 'build-preview': buildPreview }[cmd] || (() => die('usage: node tools/update-posts.mjs prepare|ingest <raw.json>|build-preview [--out DIR] [--since-id ID]')))();
