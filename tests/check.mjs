// Usage: node tests/check.mjs [URL] [--shots DIR]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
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

// browser
const req = createRequire(import.meta.url);
let pw;
for (const m of ['playwright-core', '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core']) { try { pw = req(m); break; } catch {} }
const args = process.argv.slice(2);
const live = args.find((a) => a.startsWith('http'));
const si = args.indexOf('--shots'); const shots = si >= 0 ? args[si + 1] : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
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
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id + ':' + x.nodes[0].target));
  ok(!v.length, 'axe ' + n + ' ' + v.join(', '));
};
await p.goto(base);
await p.waitForSelector('#start');
ok(await p.evaluate(() => document.documentElement.lang) === def, 'default language');
ok(await p.isVisible('.notice'), 'notice visible');
ok((await p.$$('.toc [data-ch]')).length === story.chapters.length, 'toc');
await overflow('home'); await taps('home'); await a11y('home'); await shot('01-home');
await p.click('#start'); await p.waitForSelector('[data-chapter="1"]');
ok((await p.$$('.quote')).length === story.chapters[0].blocks.flat().length, 'chapter quotes');
const hrefs = await p.$$eval('.quote a', (as) => as.map((a) => a.href));
ok(hrefs.length && hrefs.every((h) => ids.has(h.split('/').pop()) && h.startsWith('https://x.com/enbuyuksir/status/')), 'quote links');
await p.waitForFunction(() => { const i = document.querySelector('.quote img'); return i && i.complete && i.naturalWidth > 0; });
await overflow('chapter'); await taps('chapter'); await a11y('chapter'); await shot('02-chapter');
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
await p.click('[data-mode=timeline]'); await p.waitForSelector('.tl');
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
await shot('08-offline');
await ctx.setOffline(false);
await p.setViewportSize({ width: 915, height: 412 });
await p.click('[data-tab=story]'); await p.waitForSelector('.story');
await overflow('landscape'); await shot('09-landscape');
await p.click('[data-tab=posts]'); await p.waitForSelector('.card'); await overflow('landscape posts');
if (langs.length > 1) {
  await p.setViewportSize({ width: 412, height: 915 });
  await p.click('#about-btn'); await p.click('#lang');
  await p.waitForFunction((d) => document.documentElement.lang !== d, def);
  await p.waitForSelector('.card, .story');
  await overflow('other lang');
}
ok(!errs.length, 'console clean: ' + errs.slice(0, 5).join(' | '));
await b.close(); srv?.close();
console.log(pass + ' passed, ' + fails.length + ' failed');
process.exit(fails.length ? 1 : 0);
