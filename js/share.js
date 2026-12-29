const APP_URL = 'passcool17.github.io/anunnaki-enbuyuksir';
export const SIZES = { portrait: [1080, 1350], landscape: [1200, 630] };
const C = { night: '#070d22', bg: '#0b1430', lapis: '#22366c', gold: '#e3b65a', goldHi: '#f3d48e', ink: '#f1e9d8', muted: '#c3c8dc', clay: '#e4cba3', clay2: '#d6b788', clayInk: '#2a1a0c', clayEdge: '#8a6236', clayAccent: '#7a3412' };

function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
async function fonts() {
  try {
    await Promise.all([document.fonts.load('600 48px Cinzel'), document.fonts.load('500 48px "EB Garamond"'), document.fonts.load('600 32px Figtree'), document.fonts.load('400 32px Figtree')]);
    await document.fonts.ready;
  } catch {}
}
function wrap(ctx, text, max) {
  const words = text.split(/[ \t\n]+/), lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (ctx.measureText(next).width > max && line) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
function fit(ctx, text, max, maxH, start, min) {
  for (let s = start; s >= min; s -= 2) {
    ctx.font = '500 ' + s + 'px "EB Garamond", Georgia, serif';
    const lines = wrap(ctx, text, max);
    if (lines.length * s * 1.3 <= maxH || s - 2 < min) return { s, lines };
  }
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function motif(ctx, cx, cy, w) {
  const src = document.querySelector('.mark');
  const k = w / 120;
  ctx.save(); ctx.translate(cx - w / 2, cy - 20 * k); ctx.scale(k, k);
  ctx.strokeStyle = C.gold; ctx.fillStyle = C.gold; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.arc(60, 20, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(60, 20, 3.5, 0, Math.PI * 2); ctx.fill();
  const p = src?.querySelector('path');
  if (p) ctx.stroke(new Path2D(p.getAttribute('d')));
  ctx.restore();
}
function fitLine(ctx, text, max, size, weight) {
  let s = size;
  do { ctx.font = weight + ' ' + s + 'px Figtree, system-ui, sans-serif'; s -= 1; } while (ctx.measureText(text).width > max && s > 12);
}

export async function drawQuote({ text, url, lang, format, credit, belief, app }) {
  await fonts();
  const [stars, clay] = await Promise.all([loadImg('img/stars.svg'), loadImg('img/clay.svg')]);
  const [W, H] = SIZES[format];
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(W * 0.8, 0, 0, W * 0.8, 0, Math.max(W, H));
  g.addColorStop(0, C.lapis); g.addColorStop(0.6, C.bg); g.addColorStop(1, C.night);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (stars) { const pat = ctx.createPattern(stars, 'repeat'); if (pat) { ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); } }
  ctx.strokeStyle = 'rgba(227,182,90,.55)'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, W - 48, H - 48);
  const quote = lang === 'fr' ? '«\u00a0' + text + '\u00a0»' : '“' + text + '”';
  const post = url.replace('https://', '');
  ctx.textBaseline = 'alphabetic';
  const tablet = (x, y, w, h, start, min, pad) => {
    const tg = ctx.createLinearGradient(x, y, x + w, y + h); tg.addColorStop(0, C.clay); tg.addColorStop(1, C.clay2);
    rr(ctx, x, y, w, h, 28); ctx.fillStyle = tg; ctx.fill();
    if (clay) { ctx.save(); rr(ctx, x, y, w, h, 28); ctx.clip(); const pat = ctx.createPattern(clay, 'repeat'); if (pat) { ctx.fillStyle = pat; ctx.fillRect(x, y, w, h); } ctx.restore(); }
    rr(ctx, x, y, w, h, 28); ctx.strokeStyle = C.clayEdge; ctx.lineWidth = 3; ctx.stroke();
    const { s, lines } = fit(ctx, quote, w - pad * 2, h - pad * 2, start, min);
    const lh = s * 1.3;
    let ty = y + (h - lines.length * lh) / 2 + s * 0.95;
    ctx.fillStyle = C.clayInk; ctx.textAlign = 'left';
    for (const l of lines) { ctx.fillText(l, x + pad, ty); ty += lh; }
  };
  ctx.textAlign = 'center';
  if (format === 'portrait') {
    motif(ctx, W / 2, 120, 300);
    ctx.textAlign = 'center'; ctx.fillStyle = C.goldHi; ctx.font = '600 64px Cinzel, Georgia, serif';
    ctx.fillText(app, W / 2, 250);
    tablet(80, 300, W - 160, 690, 76, 36, 64);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.goldHi; fitLine(ctx, credit, W - 160, 38, 700); ctx.fillText(credit, W / 2, 1062);
    ctx.fillStyle = C.ink; fitLine(ctx, post, W - 160, 30, 400); ctx.fillText(post, W / 2, 1112);
    ctx.fillStyle = C.muted; fitLine(ctx, belief, W - 160, 26, 400); ctx.fillText(belief, W / 2, 1164);
    ctx.strokeStyle = 'rgba(227,182,90,.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(240, 1206); ctx.lineTo(W - 240, 1206); ctx.stroke();
    ctx.fillStyle = C.gold; fitLine(ctx, APP_URL, W - 160, 30, 600); ctx.fillText(APP_URL, W / 2, 1262);
  } else {
    tablet(56, 56, 720, H - 112, 54, 24, 44);
    const cx = 980, mw = 340;
    motif(ctx, cx, 120, 220);
    ctx.textAlign = 'center'; ctx.fillStyle = C.goldHi; ctx.font = '600 44px Cinzel, Georgia, serif'; ctx.fillText(app, cx, 220);
    ctx.fillStyle = C.goldHi; fitLine(ctx, credit, mw, 26, 700); ctx.fillText(credit, cx, 290);
    const [host, id] = [post.slice(0, post.lastIndexOf('/') + 1), post.slice(post.lastIndexOf('/') + 1)];
    ctx.fillStyle = C.ink; fitLine(ctx, host, mw, 20, 400); ctx.fillText(host, cx, 334); ctx.fillText(id, cx, 362);
    ctx.fillStyle = C.muted; ctx.font = '400 18px Figtree, system-ui, sans-serif';
    wrap(ctx, belief, mw).forEach((l, i) => ctx.fillText(l, cx, 420 + i * 26));
    const slash = APP_URL.indexOf('/') + 1;
    ctx.fillStyle = C.gold; ctx.font = '600 22px Figtree, system-ui, sans-serif';
    ctx.fillText(APP_URL.slice(0, slash), cx, 520); ctx.fillText(APP_URL.slice(slash), cx, 550);
  }
  return cv;
}
export const toBlob = (cv) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
