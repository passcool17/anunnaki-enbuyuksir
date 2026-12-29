// Usage: node tests/explore.mjs [URL] [--shots DIR] [--lang fr|en]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { validate } from './explore-data.mjs';
const ROOT = new URL('../', import.meta.url).pathname;
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let pass = 0; const fails = [];
const ok = (c, m) => { if (c) pass++; else { fails.push(m); if (fails.length < 30) console.log('FAIL ' + m); } };

const data = json('data/posts.json'), story = json('data/story.json'), X = json('data/explore.json');
const TX = { en: json('data/explore.en.json'), fr: json('data/explore.fr.json') };
const bad = validate(X, TX, data, story);
ok(!bad.length, 'explore data ' + bad.slice(0, 5).join(', '));
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
for (const f of ['js/explore.js', 'js/share.js', 'data/explore.json', 'data/explore.en.json', 'data/explore.fr.json']) ok(sw.includes("'" + f + "'"), 'precached ' + f);

const args = process.argv.slice(2);
const live = args.find((a) => a.startsWith('http'));
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const shots = opt('--shots'), lang = opt('--lang') || 'fr';
if (shots) fs.mkdirSync(shots, { recursive: true });
const S = json('strings/' + lang + '.json');
const req = createRequire(import.meta.url);
let pw;
for (const m of ['playwright-core', '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core']) { try { pw = req(m); break; } catch {} }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let srv, base = live;
if (!base) {
  srv = http.createServer((q, r) => {
    let f = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html';
    const fp = path.join(ROOT, f);
    if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(fp)] || 'application/octet-stream' }); fs.createReadStream(fp).pipe(r);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = 'http://localhost:' + srv.address().port + '/';
}
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
ctx.setDefaultTimeout(15000);
const p = await ctx.newPage();
const errs = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
p.on('pageerror', (e) => errs.push(e.message));
const shot = async (n) => { if (shots) { await p.waitForTimeout(600); await p.screenshot({ path: path.join(shots, n + '.png') }); } };
const axe = fs.existsSync('/tmp/axe.min.js') ? fs.readFileSync('/tmp/axe.min.js', 'utf8') : null;
const audit = async (n) => {
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no overflow ' + n);
  const small = await p.evaluate(() => [...document.querySelectorAll('button, a, input, select')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44); }).map((e) => e.outerHTML.slice(0, 80)));
  ok(!small.length, 'tap targets ' + n + ' ' + small.slice(0, 3).join(' | '));
  if (axe) {
    await p.waitForTimeout(500); await p.evaluate(axe);
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map((x) => x.id + ':' + x.nodes[0].target));
    ok(!v.length, 'axe ' + n + ' ' + v.join(', '));
  }
};
const closeSheet = async () => { await p.keyboard.press('Escape'); await p.waitForSelector('#sheet:not([open])', { state: 'attached' }); };
const sec = async (k) => {
  await p.click('[data-tab=explore]'); await p.waitForSelector('.explore'); await p.waitForTimeout(150);
  if (await p.$('#ex-back')) { await p.click('#ex-back'); await p.waitForSelector('.hub'); }
  await p.click('[data-sec=' + k + ']'); await p.waitForSelector('[data-section=' + k + ']');
};

await p.goto(base + '?lang=' + lang); await p.waitForSelector('#start');
await p.evaluate(() => document.fonts.ready);
ok((await p.$$('[data-tab]')).length <= 5, 'bottom nav <= 5');
const firstCh = await p.evaluate(() => { const r = document.querySelector('[data-ch="1"]').getBoundingClientRect(); return r.bottom <= document.querySelector('.tabs').getBoundingClientRect().top; });
ok(firstCh, 'first chapter visible above fold');
await shot('10-home');
await p.click('[data-ch="1"]'); await p.waitForSelector('[data-chapter="1"]');
const hero = story.chapters[0].hero;
ok(await p.$('#q-' + hero + ' .hero-ref') && !(await p.$('#q-' + hero + ' .media')), 'hero image not repeated');
await p.click('[data-tab=story]'); await p.waitForSelector('#start');
ok((await p.textContent('.progress span')) === S.progress1.replace('{total}', story.chapters.length), 'singular progress');

await p.click('[data-tab=explore]'); await p.waitForSelector('.hub');
await audit('explore'); await shot('11-explore');
await p.click('[data-sec=lex]'); await p.waitForSelector('.entry-row');
ok((await p.$$('.entry-row')).length === X.figures.length, 'lexicon count');
await audit('lexicon'); await shot('12-lexicon');
await p.fill('#lexq', 'enki'); await p.waitForTimeout(100);
ok((await p.$$('.entry-row')).length < X.figures.length && await p.$('[data-fig=enki]'), 'lexicon search');
await p.fill('#lexq', 'zzzz'); await p.click('.state .btn');
ok((await p.$$('.entry-row')).length === X.figures.length, 'lexicon cleared');
await p.click('[data-fig=enki]'); await p.waitForSelector('#sheet .entry[data-fig=enki]');
ok((await p.$$('#sheet [data-open]')).length === X.figures.find((f) => f.id === 'enki').posts.length, 'figure posts');
await audit('figure sheet'); await shot('13-figure');
await p.click('#sheet [data-open]'); await p.waitForSelector('#sheet-back');
await p.click('#sheet-back'); await p.waitForSelector('#sheet .entry[data-fig=enki]');
ok(true, 'sheet back');
await closeSheet();

await sec('rel');
ok((await p.$$('#rel-list li')).length === X.relations.length, 'relations list');
await audit('relations'); await shot('14-relations');
await p.click('[data-k=rival]');
ok((await p.$$('#rel-list li')).length === X.relations.filter((r) => r.k === 'rival').length, 'relation filter');
await audit('relations filtered');
await p.click('[data-k=""]');
await p.click('[data-node=enlil]'); await p.waitForSelector('#sheet .entry[data-fig=enlil]'); ok(true, 'node opens card');
await closeSheet();

await sec('map');
await audit('map'); await shot('15-map');
await p.click('[data-pin=babylon]'); await p.waitForSelector('#sheet .entry[data-place=babylon]');
ok((await p.$$('#sheet [data-goch]')).length > 0 && (await p.$$('#sheet [data-open]')).length > 0, 'map sheet links');
await audit('place sheet'); await shot('16-place');
await closeSheet();

await sec('src');
ok((await p.$$('.entry-row')).length === X.sources.length, 'sources count');
await audit('sources'); await shot('17-sources');
await p.click('[data-src=sitchin]'); await p.waitForSelector('#sheet .entry[data-src=sitchin]');
await closeSheet();

await sec('quiz');
await audit('quiz list'); await shot('18-quiz-list');
await p.click('[data-quiz="1"]'); await p.waitForSelector('[data-quiz-run="1"]');
const qs = X.quiz[1];
for (let i = 0; i < qs.length; i++) {
  ok((await p.textContent('.quiz-q')).startsWith(S.quizPrefix.split('{')[0]), 'quiz framing');
  const pick = i === 0 ? (qs[i].answer + 1) % 3 : qs[i].answer;
  await p.click('[data-opt="' + pick + '"]');
  if (i === 0) { await audit('quiz answer'); await shot('19-quiz'); }
  await p.click('#quiz-next');
}
ok((await p.textContent('#quiz-score')) === S.quizScore.replace('{n}', qs.length - 1).replace('{total}', qs.length), 'quiz score');
await audit('quiz end'); await shot('20-quiz-end');
await p.reload(); await p.waitForSelector('#start');
ok((await p.textContent('[data-ch="1"] .best')) === S.quizBest.replace('{n}', qs.length - 1).replace('{total}', qs.length), 'best score persists on chapter list');
await p.click('[data-ch="1"]'); await p.waitForSelector('#quiz-cta');

await p.click('.quote [data-share]');
await p.waitForSelector('#share-img[data-format=portrait]');
await audit('share'); await shot('21-share');
for (const [f, w, h] of [['portrait', 1080, 1350], ['landscape', 1200, 630]]) {
  await p.click('[data-format=' + f + ']');
  await p.waitForSelector('#share-img[data-format=' + f + ']');
  const info = await p.evaluate(async () => {
    const i = document.querySelector('#share-img'); await i.decode();
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data; const set = new Set(); for (let k = 0; k < d.length; k += 4) set.add((d[k] >> 4) + ',' + (d[k + 1] >> 4) + ',' + (d[k + 2] >> 4));
    return { w: i.naturalWidth, h: i.naturalHeight, colors: set.size };
  });
  ok(info.w === w && info.h === h && info.colors > 10, 'share image ' + f + ' ' + JSON.stringify(info));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#share-go')]);
  const buf = fs.readFileSync(await dl.path());
  ok(buf.readUInt32BE(16) === w && buf.readUInt32BE(20) === h && buf.length > 20000, 'download fallback ' + f);
  if (shots) fs.writeFileSync(path.join(shots, 'share-' + f + '.png'), buf);
}
await closeSheet();

for (const [w, h, n] of [[915, 412, 'landscape'], [1366, 768, 'desktop']]) {
  await p.setViewportSize({ width: w, height: h });
  for (const k of ['lex', 'rel', 'map', 'src', 'quiz']) {
    await sec(k);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no overflow ' + n + ' ' + k);
    if (k === 'map' || k === 'rel') await shot('22-' + n + '-' + k);
  }
}
await p.setViewportSize({ width: 412, height: 915 });
await p.evaluate(() => navigator.serviceWorker.ready);
await p.waitForFunction(() => !!navigator.serviceWorker.controller);
await ctx.setOffline(true);
await p.reload(); await p.waitForSelector('#start');
await sec('map'); ok(await p.$('[data-pin=ur]'), 'offline explore');
await ctx.setOffline(false);
ok(!errs.length, 'console clean: ' + errs.slice(0, 5).join(' | '));
await b.close(); srv?.close();
console.log(pass + ' passed, ' + fails.length + ' failed');
process.exit(fails.length ? 1 : 0);
