// Usage: node tests/narration.mjs [URL] [--lang fr|en]
// Mocks speechSynthesis (fake voices, fake timing) in Android-size emulation.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
const ROOT = new URL('../', import.meta.url).pathname;
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const req = createRequire(import.meta.url);
let pw;
for (const m of ['playwright-core', '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core']) { try { pw = req(m); break; } catch {} }
const args = process.argv.slice(2);
const li = args.indexOf('--lang'); const lang = li >= 0 ? args[li + 1] : 'fr';
const S = json('strings/' + lang + '.json'), C = json('data/content.' + lang + '.json'), story = json('data/story.json');
let pass = 0; const fails = [];
const ok = (c, m) => { if (c) pass++; else { fails.push(m); console.log('FAIL ' + m); } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let srv, base = args.find((a) => a.startsWith('http'));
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
const V = (l, n) => ({ lang: l, name: n, voiceURI: n, localService: true, default: false });
const VOICES = [V('en-US', 'English'), V('fr-FR', 'France'), V('fr-BE', 'Belgique'), V('fr-CA', 'Quebec'), V('de-DE', 'Deutsch')];
function mock({ voices, delay, ms }) {
  const et = new EventTarget();
  let list = delay ? [] : voices, cur = null, tm = 0;
  const log = window.__tts = { spoken: [], cancels: 0, active: 0, maxActive: 0, ms };
  class U { constructor(t) { this.text = t; this.rate = 1; this.voice = null; this.lang = ''; } }
  const s = {
    getVoices: () => list,
    speak(u) {
      if (cur) { log.maxActive = 2; }
      cur = u; log.active = 1;
      log.spoken.push({ text: u.text, voice: u.voice?.voiceURI, rate: u.rate, lit: document.querySelector('.reading')?.id || document.querySelector('.reading')?.className || '' });
      u.onstart?.({});
      tm = setTimeout(() => { cur = null; log.active = 0; u.onend?.({}); }, log.ms);
    },
    cancel() { log.cancels++; clearTimeout(tm); const u = cur; cur = null; log.active = 0; u?.onerror?.({ error: 'canceled' }); },
    pause() { throw new Error('native pause should not be used'); },
    resume() {},
    addEventListener: (...a) => et.addEventListener(...a),
    removeEventListener: (...a) => et.removeEventListener(...a),
  };
  Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true });
  window.SpeechSynthesisUtterance = U;
  log.load = (v) => { list = v; et.dispatchEvent(new Event('voiceschanged')); };
  if (delay) setTimeout(() => log.load(voices), delay);
}
async function open({ voices = VOICES, delay = 0, ms = 60, l = lang, none = false, reduced = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: reduced ? 'reduce' : 'no-preference',
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-G781W) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  ctx.setDefaultTimeout(10000);
  await ctx.route('https://pbs.twimg.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="36"/>' }));
  if (none) await ctx.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); });
  else await ctx.addInitScript(mock, { voices, delay, ms });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  await p.goto(base + '?lang=' + l);
  await p.waitForSelector('#start');
  return { ctx, p };
}
const spoken = (p) => p.evaluate(() => window.__tts.spoken);
const active = (p) => p.evaluate(() => window.__tts.active);
const state = (p) => p.getAttribute('#narr', 'data-state');
const chapter = async (p, n = 1) => { await p.click('[data-ch="' + n + '"]'); await p.waitForSelector('[data-chapter="' + n + '"]'); };
const waitSpoken = (p, n) => p.waitForFunction((n) => window.__tts.spoken.length >= n, n);
const pref = lang === 'fr' ? 'Quebec' : 'English';

try {
  // voice priority + late voices
  for (const [l, vs, want] of [['fr', VOICES, 'Quebec'], ['fr', VOICES.filter((v) => v.lang !== 'fr-CA'), 'France'], ['fr', [V('en-US', 'English'), V('fr-BE', 'Belgique')], 'Belgique'], ['en', VOICES, 'English']]) {
    const { ctx, p } = await open({ voices: vs, delay: 400, l });
    await chapter(p); await p.click('#narr-play'); await waitSpoken(p, 1);
    ok((await spoken(p))[0].voice === want, 'voice priority ' + l + ' -> ' + want);
    await ctx.close();
  }
  {
    const { ctx, p } = await open({ ms: 40 });
    await chapter(p);
    await p.click('#narr-more');
    await p.selectOption('#narr-rate', '1.2');
    await p.click('#narr-more');
    await p.click('#narr-play');
    ok(await p.getAttribute('#narr-play', 'aria-pressed') === 'true', 'aria-pressed while playing');
    await p.waitForFunction(() => document.querySelector('#narr').dataset.state === 'idle' && window.__tts.spoken.length > 3, null, { timeout: 30000 });
    const sp = await spoken(p);
    ok(sp.every((s) => s.text.length <= 180), 'chunks <= 180 chars');
    const long = await p.evaluate(async () => {
      const m = await import(document.querySelector('script[type=module]').src.replace('app.js', 'narration.js'));
      const s = Array.from({ length: 60 }, (_, i) => 'mot' + i).join(' ') + '.';
      const c = m.chunk(s + ' Fin.');
      return { n: c.length, max: Math.max(...c.map((x) => x.length)), same: c.join(' ') === s + ' Fin.' };
    });
    ok(long.n > 2 && long.max <= 180 && long.same, 'long sentence split under 180 chars ' + JSON.stringify(long));
    ok(sp.every((s) => s.rate === 1.2), 'speed applied');
    const ch = story.chapters[0];
    const order = ['ch1-title', ...ch.blocks.flatMap((ids, i) => ['ch1-p' + (i + 1), ...ids.map((id) => 'q-' + id)])];
    const seen = sp.map((s) => s.lit).filter((x, i, a) => x !== a[i - 1]);
    ok(JSON.stringify(seen) === JSON.stringify(order), 'highlight follows reading order ' + seen.join(','));
    const prose = sp.filter((s) => s.lit === 'ch1-p1').map((s) => s.text);
    ok(prose.length > 1 && prose.join(' ') === C.chapters[0].prose[0].replace(/\s+/g, ' ').trim(), 'prose chunked by sentence without loss');
    ok(sp.some((s) => s.text.startsWith(S.quoteCue)), 'quote cue spoken');
    ok(await p.textContent('#narr-status') === S.narrDone, 'done status');
    ok(await p.evaluate(() => scrollY) > 0, 'auto-scroll moved');
    ok(await p.evaluate(() => window.__tts.maxActive) < 2, 'one utterance at a time');

    // pause / resume
    await p.evaluate(() => { window.__tts.ms = 400; window.__tts.spoken.length = 0; });
    await p.click('#narr-play'); await waitSpoken(p, 2);
    await p.click('#narr-play');
    ok(await state(p) === 'paused' && await active(p) === 0, 'pause stops speech');
    const n1 = (await spoken(p)).length; const last = (await spoken(p)).at(-1).text;
    await p.waitForTimeout(600);
    ok((await spoken(p)).length === n1, 'silent while paused');
    await p.click('#narr-play'); await waitSpoken(p, n1 + 1);
    ok((await spoken(p))[n1].text === last && await state(p) === 'playing', 'resume from current chunk');
    await p.click('#narr-stop');
    ok(await state(p) === 'idle' && await active(p) === 0 && !(await p.$('.reading')), 'stop');

    // hidden tab
    await p.click('#narr-play'); await p.waitForFunction(() => window.__tts.active === 1);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    ok(await active(p) === 0 && await state(p) === 'idle', 'stop on hidden tab');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); });

    // about sheet
    await p.click('#narr-play'); await p.waitForFunction(() => window.__tts.active === 1);
    const barH = await p.evaluate(() => document.querySelector('#narr').getBoundingClientRect().height);
    ok(barH <= 90, 'collapsed narration bar <= 90px (' + Math.round(barH) + ')');
    await p.click('#about-btn'); await p.waitForSelector('#sheet[open]');
    ok(await active(p) === 0 && await state(p) === 'idle', 'stop when About opens');
    await p.keyboard.press('Escape'); await p.waitForSelector('#sheet:not([open])', { state: 'attached' });

    // chapter change
    await p.click('#narr-play'); await p.waitForFunction(() => window.__tts.active === 1);
    await p.click('#next'); await p.waitForSelector('[data-chapter="2"]');
    ok(await active(p) === 0 && await state(p) === 'idle', 'stop on chapter change');

    // continue to next chapter
    await p.click('#narr-more');
    await p.check('#narr-auto');
    await p.click('#narr-more');
    await p.evaluate(() => { window.__tts.ms = 5; window.__tts.spoken.length = 0; });
    await p.click('#narr-play');
    await p.waitForSelector('[data-chapter="3"]', { timeout: 30000 });
    await p.waitForFunction(() => window.__tts.spoken.some((s) => s.lit === 'ch3-title'));
    ok(await state(p) === 'playing', 'continues to next chapter');
    await p.evaluate(() => { window.__tts.ms = 400; });

    // tab change
    await p.click('[data-tab=posts]'); await p.waitForSelector('.card');
    ok(await active(p) === 0, 'stop on tab change');

    // card play
    await p.evaluate(() => { window.__tts.ms = 30; window.__tts.spoken.length = 0; });
    const id = await p.getAttribute('.card', 'data-id');
    await p.click('.card [data-listen]');
    await waitSpoken(p, 1);
    await p.waitForFunction(() => document.querySelector('.card [data-listen]').getAttribute('aria-pressed') === 'false');
    const cs = (await spoken(p)).map((s) => s.text).join(' ');
    const norm = (x) => x.replace(/\s+/g, ' ').trim();
    ok(cs === norm(C.posts[id][0]) + ' ' + S.quoteCue + ' ' + norm(C.posts[id][1]), 'card reads summary + quote');
    await p.evaluate(() => { window.__tts.ms = 500; });
    const btns = await p.$$('.card [data-listen]');
    await btns[0].click(); await btns[1].click();
    ok(await btns[0].getAttribute('aria-pressed') === 'false' && await btns[1].getAttribute('aria-pressed') === 'true', 'one reader at a time');
    await btns[1].click();
    ok(await active(p) === 0, 'card stop');

    // voice picker + persistence
    await p.click('#about-btn'); await p.waitForSelector('#voice');
    const pick = lang === 'fr' ? 'France' : 'English';
    await p.selectOption('#voice', pick);
    await p.keyboard.press('Escape');
    await p.reload(); await p.waitForSelector('#start');
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('anunnaki.v1')));
    ok(st.rate === 1.2 && st.autoNext === true && st.voices[lang] === pick, 'settings persisted');
    await p.click('#start'); await p.waitForSelector('#narr-play');
    await p.click('#narr-play'); await waitSpoken(p, 1);
    ok((await spoken(p))[0].voice === pick, 'chosen voice used');
    ok(!p.errs.length, 'console clean ' + p.errs.join('|'));
    await ctx.close();
  }
  // reduced motion: no smooth scroll
  {
    const { ctx, p } = await open({ ms: 30, reduced: true });
    await p.evaluate(() => { window.__beh = []; const o = window.scrollTo.bind(window); window.scrollTo = (...a) => { if (a[0] && typeof a[0] === 'object') window.__beh.push(a[0].behavior); return o(...a); }; });
    await chapter(p); await p.click('#narr-play');
    await p.waitForFunction(() => window.__beh.length > 0);
    ok((await p.evaluate(() => window.__beh)).every((x) => x === 'auto'), 'reduced motion auto-scroll');
    await ctx.close();
  }
  // no voice
  {
    const { ctx, p } = await open({ voices: [V('de-DE', 'Deutsch')] });
    await chapter(p); await p.click('#narr-play');
    await p.waitForSelector('#narr[data-state=none]');
    ok(await p.textContent('#narr') === S.noVoice && !(await p.$('#narr-play')), 'no-voice message, no dead button');
    await p.evaluate((v) => window.__tts.load(v), VOICES);
    await p.waitForSelector('#narr-play');
    ok(true, 'player returns when voices arrive');
    await ctx.close();
  }
  {
    const { ctx, p } = await open({ voices: [] });
    await p.click('[data-tab=posts]'); await p.waitForSelector('.card');
    await p.click('.card [data-listen]');
    await p.waitForSelector('#posts-novoice');
    ok(!(await p.$('[data-listen]')), 'cards: no-voice message, buttons removed');
    await ctx.close();
  }
  {
    const { ctx, p } = await open({ none: true });
    await chapter(p);
    ok(await p.textContent('#narr') === S.noVoice, 'unsupported message');
    await p.click('[data-tab=posts]'); await p.waitForSelector('.card');
    ok(!!(await p.$('#posts-novoice')) && !(await p.$('[data-listen]')), 'unsupported on posts');
    ok(!p.errs.length, 'unsupported console clean ' + p.errs.join('|'));
    await ctx.close();
  }
} catch (e) { ok(false, 'exception ' + e.message.split('\n')[0]); }
await b.close(); srv?.close();
console.log(pass + ' passed, ' + fails.length + ' failed');
process.exit(fails.length ? 1 : 0);
