// Usage: node tests/check.mjs [URL] [--shots DIR]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { validate } from './explore-data.mjs';
const ROOT = new URL('../', import.meta.url).pathname;
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = (f) => JSON.parse(read(f));
let pass = 0; const fails = [];
const ok = (c, m) => { if (c) pass++; else { fails.push(m); if (fails.length < 30) console.log('FAIL ' + m); } };

const data = json('data/posts.json'), story = json('data/story.json');
const html = read('index.html'), app = read('js/app.js'), sw = read('sw.js');
const def = app.match(/DEFAULT_LANG = '(\w+)'/)[1];
const langs = JSON.parse(app.match(/LANGS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
const ids = new Set(data.posts.map((p) => p.id));
ok(data.total === data.posts.length && ids.size === data.posts.length, 'post count matches data');
const en = json('strings/en.json');
for (const l of langs) {
  const s = json('strings/' + l + '.json'), c = json('data/content.' + l + '.json');
  for (const k of Object.keys(en)) ok(k in s, l + ' string ' + k);
  ok(Object.keys(c.posts).length === data.posts.length, l + ' content count');
  ok(c.chapters.length === story.chapters.length, l + ' chapter count');
  for (const p of data.posts) {
    const v = c.posts[p.id];
    ok(v && v[0]?.length > 20 && v[1]?.length > 5, l + ' summary+quote ' + p.id);
    ok(p.themes.length > 0 && p.themes.every((t) => s.themes[t]), l + ' themes ' + p.id);
  }
  story.chapters.forEach((ch, i) => ok(c.chapters[i].title && c.chapters[i].prose.length === ch.blocks.length && c.chapters[i].prose.every((x) => x.length > 20), l + ' chapter text ' + ch.id));
}
for (const p of data.posts) {
  ok(p.url === 'https://x.com/enbuyuksir/status/' + p.id, 'url ' + p.id);
  ok(!isNaN(Date.parse(p.date)), 'date ' + p.id);
  ok(Number.isInteger(p.likes), 'likes ' + p.id);
  for (const im of p.images) ok(/^https:\/\/pbs\.twimg\.com\/media\//.test(im.url) && im.w > 0 && im.h > 0, 'image ' + p.id);
}
const used = new Set(story.others);
for (const ch of story.chapters) {
  const q = ch.blocks.flat();
  ok(q.length >= 1, 'chapter has posts ' + ch.id);
  for (const id of [...q, ...ch.more]) { ok(ids.has(id), 'chapter post exists ' + id); used.add(id); }
}
ok(used.size === ids.size, 'every post is in a chapter or others');
ok(/og:image/.test(html) && /summary_large_image/.test(html), 'OG and Twitter tags');
ok(!/data-raw/.test(sw), 'raw data not cached');
const ver = app.match(/VERSION = '([\d.]+)'/)[1];
ok(sw.includes("VERSION = '" + ver + "'") && html.includes('?v=' + ver), 'version matches in app, sw, html');
for (const l of langs) ok(json('strings/' + l + '.json').version.includes(ver), l + ' version string');
for (const ch of story.chapters) {
  const hp = data.posts.find((x) => x.id === ch.hero);
  ok(hp && hp.images.length && [...ch.blocks.flat(), ...ch.more].includes(ch.hero), 'hero image from its chapter ' + ch.id);
}
for (const x of data.posts) for (const im of x.images) ok(!(im.w === 7 && im.h === 3), 'no real image has marker size');

const xbad = validate(json('data/explore.json'), Object.fromEntries(langs.map((l) => [l, json('data/explore.' + l + '.json')])), data, story);
ok(!xbad.length, 'explore data ' + xbad.slice(0, 5).join(', '));

// browser
const req = createRequire(import.meta.url);
let pw;
for (const m of ['playwright-core', '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core']) { try { pw = req(m); break; } catch {} }
const args = process.argv.slice(2);
const live = args.find((a) => a.startsWith('http'));
const si = args.indexOf('--shots'); const shots = si >= 0 ? args[si + 1] : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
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
const S = json('strings/' + def + '.json');
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
ctx.setDefaultTimeout(15000);
const p = await ctx.newPage();
const errs = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
p.on('pageerror', (e) => errs.push(e.message));
const shot = async (n) => { if (shots) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(shots, n + '.png') }); } };
const overflow = async (n) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no overflow ' + n);
const taps = async (n) => {
  const small = await p.evaluate(() => [...document.querySelectorAll('button, a, input, select')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44); }).map((e) => e.outerHTML.slice(0, 80)));
  ok(!small.length, 'tap targets ' + n + ' ' + small.slice(0, 3).join(' | '));
};
const axe = fs.existsSync('/tmp/axe.min.js') ? fs.readFileSync('/tmp/axe.min.js', 'utf8') : null;
const a11y = async (n) => {
  if (!axe) return;
  await p.waitForTimeout(600);
  await p.evaluate(axe);
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map((x) => x.id + ':' + x.nodes[0].target));
  ok(!v.length, 'axe ' + n + ' ' + v.join(', '));
};
await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
await p.goto(base);
await p.waitForSelector('#start');
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
const cls = await p.evaluate(() => window.__cls);
ok(cls <= 0.1, 'load CLS <= 0.1 (' + cls.toFixed(3) + ')');
ok(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme) === 'dark', 'dark color-scheme');
const subLines = () => p.evaluate(() => {
  const n = document.querySelector('.brand p'), r = document.createRange(), t = n.firstChild, lines = {};
  for (const m of t.data.matchAll(/\S+/g)) { r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); const y = Math.round(r.getBoundingClientRect().top); lines[y] = (lines[y] || 0) + 1; }
  return Object.values(lines);
});
let sl = await subLines();
ok(sl.length === 1 || sl.at(-1) > 1, 'subtitle has no lone last word ' + sl);
ok(await p.evaluate(() => document.documentElement.lang) === def, 'default language');
ok(await p.isVisible('.notice'), 'notice visible');
ok((await p.$$('.toc [data-ch]')).length === story.chapters.length, 'toc');
ok(await p.evaluate(() => document.querySelector('[data-ch="1"]').getBoundingClientRect().bottom <= document.querySelector('.tabs').getBoundingClientRect().top), 'first chapter above fold');
await overflow('home'); await taps('home'); await a11y('home'); await shot('01-home');
await p.click('#start'); await p.waitForSelector('[data-chapter="1"]');
ok((await p.$$('.quote')).length === story.chapters[0].blocks.flat().length, 'chapter quotes');
const hrefs = await p.$$eval('.quote a', (as) => as.map((a) => a.href));
ok(hrefs.length && hrefs.every((h) => ids.has(h.split('/').pop()) && h.startsWith('https://x.com/enbuyuksir/status/')), 'quote links');
await p.waitForFunction(() => { const i = document.querySelector('.quote img'); return i && i.complete && i.naturalWidth > 0; });
await p.waitForFunction(() => { const i = document.querySelector('.hero-frame img'); return i && i.complete && i.naturalWidth > 7; });
const hc = await p.$$eval('.hero-credit a', (as) => as.map((a) => [a.textContent, a.href]));
ok(hc.length === 2 && hc[0][0] === S.imgCredit && hc[1][0] === S.viewX && hc.every((x) => x[1].endsWith(story.chapters[0].hero)), 'hero credited and linked');
ok(await p.$('#narr-play') !== null, 'narration player present');
ok(!(await p.$('#q-' + story.chapters[0].hero + ' .media')), 'hero image not repeated in its quote');
await overflow('chapter'); await taps('chapter'); await a11y('chapter'); await shot('02-chapter');
await p.click('[data-tab=story]'); await p.waitForSelector('#start');
ok((await p.textContent('.progress span')) === S.progress1.replace('{total}', story.chapters.length), 'singular progress label');
await p.click('#start'); await p.waitForSelector('[data-chapter="1"]');
await p.click('#next'); await p.waitForSelector('[data-chapter="2"]');
await p.click('#toc-btn'); await p.waitForSelector('#sheet[open]'); await shot('03-toc');
await p.click('.toc-sheet li:nth-child(7) button'); await p.waitForSelector('[data-chapter="7"]');
ok(await p.isVisible('.era'), 'era label');
await shot('04-chapter7');
await p.reload(); await p.waitForSelector('#start');
ok((await p.textContent('#start')).includes('7'), 'resume saved');
await p.click('#start'); await p.waitForSelector('[data-chapter="7"]');
await p.click('[data-tab=posts]'); await p.waitForSelector('.card');
ok((await p.textContent('.count')).includes(String(data.posts.length)), 'posts count shown');
await overflow('posts'); await taps('posts'); await a11y('posts'); await shot('05-posts');
const first = await p.getAttribute('.card', 'data-id');
ok(first === data.posts[0].id, 'newest first');
await p.click('.card .fav');
await p.selectOption('#sort', 'old');
ok(await p.getAttribute('.card', 'data-id') === data.posts.at(-1).id, 'oldest first');
await p.selectOption('#sort', 'new');
await p.click('[data-theme=life]');
const nLife = data.posts.filter((x) => x.themes.includes('life')).length;
ok((await p.$$('.card')).length === Math.min(12, nLife), 'theme filter');
await p.click('[data-theme=""]');
await p.fill('#q', 'atlantis'); await p.waitForTimeout(400);
const nq = parseInt(await p.textContent('.count'));
ok(nq > 0 && nq < data.posts.length, 'search');
await p.fill('#q', 'zzzzqqq'); await p.waitForSelector('.state');
await p.click('.state .btn'); await p.waitForSelector('.card');
await p.addStyleTag({ content: 'html{font-size:200% !important}' }); await p.waitForTimeout(200);
const sortLines = await p.evaluate(() => { const l = document.querySelector('label[for=sort]'); const r = document.createRange(); r.selectNodeContents(l); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; });
ok(sortLines <= 2, 'sort label at 200% text on ' + sortLines + ' lines');
await overflow('200% text');
await p.evaluate(() => document.querySelectorAll('style').forEach((s) => s.remove()));
await p.click('[data-mode=timeline]'); await p.waitForSelector('.tl');
const hs = await p.$$eval('h1, h2, h3', (h) => h.filter((x) => x.offsetParent).map((x) => +x.tagName[1]));
ok(hs.every((h, i) => i === 0 || h <= hs[i - 1] + 1), 'timeline heading order');
await overflow('timeline'); await taps('timeline'); await a11y('timeline'); await shot('06-timeline');
await p.click('.tl [data-open]'); await p.waitForSelector('#sheet[open]');
await taps('sheet'); await a11y('sheet'); await shot('07-sheet');
await p.keyboard.press('Escape'); await p.waitForSelector('#sheet:not([open])', { state: 'attached' });
await p.reload(); await p.waitForSelector('#start');
await p.click('[data-tab=fav]'); await p.waitForSelector('.card');
ok(await p.getAttribute('.card', 'data-id') === first, 'favourite persists');
await p.evaluate(() => navigator.serviceWorker.ready);
await p.waitForFunction(() => !!navigator.serviceWorker.controller);
const keys = await p.evaluate(() => caches.keys());
ok(keys.some((k) => k.startsWith('anunnaki-app-')) && keys.includes('anunnaki-img-v1'), 'caches ' + keys);
await ctx.setOffline(true);
await p.reload(); await p.waitForSelector('#start');
ok(await p.isVisible('#offline'), 'offline notice');
await p.click('[data-tab=posts]'); await p.waitForSelector('.card');
await p.waitForFunction(() => { const i = document.querySelector('.card img'); return i && i.complete && i.naturalWidth > 0; });
ok(true, 'offline reload');
// an image the service worker cannot provide shows the fallback text
await p.evaluate(async () => { const c = await caches.open('anunnaki-img-v1'); for (const k of await c.keys()) await c.delete(k); });
await p.click('.more-btn');
await p.waitForFunction(() => document.querySelectorAll('.card').length > 12);
await p.evaluate(() => document.querySelectorAll('.card')[13].scrollIntoView());
await p.waitForFunction(() => [...document.querySelectorAll('.card .frame.failed .fallback')].some((f) => f.offsetParent));
ok(await p.evaluate((s) => [...document.querySelectorAll('.card .frame.failed .fallback')].some((f) => f.textContent === s), S.imgFail), 'fallback text with service worker');
await shot('08-offline');
await ctx.setOffline(false);
await p.setViewportSize({ width: 915, height: 412 });
await p.click('[data-tab=story]'); await p.waitForSelector('.story');
await overflow('landscape'); await shot('09-landscape');
await p.click('[data-ch="3"]'); await p.waitForSelector('[data-chapter="3"]'); await p.waitForTimeout(400);
const proseTop = await p.evaluate(() => document.querySelector('.prose').getBoundingClientRect().top);
const tabTop = await p.evaluate(() => document.querySelector('.tabs').getBoundingClientRect().top);
ok(tabTop - proseTop >= 100, 'landscape chapter shows prose above fold (' + Math.round(tabTop - proseTop) + 'px)');
await p.click('[data-tab=posts]'); await p.waitForSelector('.card'); await overflow('landscape posts'); await p.waitForTimeout(500);
const cardTop = await p.evaluate(() => document.querySelector('.card').getBoundingClientRect().top);
ok(tabTop - cardTop >= 80, 'landscape posts shows a card above fold (' + Math.round(tabTop - cardTop) + 'px)');
if (langs.length > 1) {
  await p.setViewportSize({ width: 412, height: 915 });
  await p.click('#about-btn'); await p.click('#lang');
  await p.waitForFunction((d) => document.documentElement.lang !== d, def);
  await p.waitForSelector('.card, .story');
  await overflow('other lang');
  sl = await subLines();
  ok(sl.length === 1 || sl.at(-1) > 1, 'other lang subtitle has no lone last word ' + sl);
}
ok(!errs.length, 'console clean: ' + errs.slice(0, 5).join(' | '));
await b.close(); srv?.close();
console.log(pass + ' passed, ' + fails.length + ' failed');
process.exit(fails.length ? 1 : 0);
