/* A hostel block whose windows are pixels.
   Each scene is drawn very small on a hidden canvas, one pixel per window. */
{
const $ = i => document.getElementById(i);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
const seeded = a => () => (a = a * 16807 % 2147483647) / 2147483647;

/* ---------- lettering: heavy type, sampled one pixel per window ---------- */
const FACE = '100px "Dela Gothic One","Arial Black",sans-serif';
const box = (g, s) => { g.font = FACE; const m = g.measureText(s); return [m.actualBoundingBoxLeft, m.actualBoundingBoxRight + m.actualBoundingBoxLeft, m.actualBoundingBoxAscent, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent]; };
/* draws s with its ink filling the rectangle exactly */
const word = (g, s, x, y, w, h) => { const [l, bw, a, bh] = box(g, s); g.save(); g.translate(x, y); g.scale(w / bw, h / bh); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, l, a); g.restore(); };
const lines = (g, C, R, L, col) => {
  const gap = Math.max(2, Math.round(R * .05)), n = L.length, b = L.map(s => box(g, s)), mw = Math.max(...b.map(v => v[1])), tall = b[0][3];
  let h = Math.floor((R * .86 - gap * (n - 1)) / n); const px = Math.min((C * .88) / mw, h / tall * 1.35); h = Math.min(h, Math.round(px * tall * 1.5));
  let y = Math.round((R - (n * h + (n - 1) * gap)) / 2);
  L.forEach((s, i) => { const w = Math.round(b[i][1] * px); g.fillStyle = col[i % col.length]; word(g, s, Math.round((C - w) / 2), y, w, h); y += h + gap; });
};

/* ---------- scenes. Coordinates run -100..100 across, centred ---------- */
const mid = (g, C, R, f) => { const u = Math.min(C / 200, R / 104); g.save(); g.translate(C / 2, R / 2); g.scale(u, u / 1.12); f(C / u / 2, R / u / 2 * 1.12); g.restore(); };
const fade = (g, C, R, a, b) => { const l = g.createLinearGradient(0, 0, 0, R); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, C, R); };
const shape = (g, col, d) => { g.fillStyle = col; g.fill(new Path2D(d)); };

const title = { amb: .05, rim: [255, 214, 140], draw(g, C, R) { lines(g, C, R, ['SILVER', 'SCREEN', 'CLUB'], ['#fff3d6', '#fff3d6', '#ffc65c']); } };

const jet = { amb: 0, rim: [110, 195, 255], draw(g, C, R, t) {
  fade(g, C, R, '#0f4fa8', '#58b9f7');
  mid(g, C, R, (X, Y) => {
    g.fillStyle = '#8fd2ff';
    for (let i = 0; i < 5; i++) { const x = ((i * 67 - t * (9 + i * 3)) % (X * 2 + 80) + X * 2 + 80) % (X * 2 + 80) - X - 40, y = -Y * .72 + i * Y * .27; g.beginPath(); g.ellipse(x, y, 26, 6, 0, 0, 7); g.ellipse(x + 11, y - 5, 13, 7, 0, 0, 7); g.fill(); }
    g.save(); g.translate(6 + Math.sin(t * .6) * 8, -10 + Math.sin(t * 1.1) * 4); g.rotate(-.1 + Math.sin(t * .7) * .03);
    g.fillStyle = '#d6efff'; g.fillRect(-X * 2 - 60, -1, X * 2 + 8, 4);
    shape(g, '#e8372c', 'M-56-6L-74-36H-58L-34-8Z');
    shape(g, '#ffffff', 'M-60-10H40Q66-10 72 2Q66 12 40 12H-40Q-60 10-60-10Z');
    shape(g, '#e8372c', 'M-60 4H71Q64 12 40 12H-40Q-56 11-60 4Z');
    shape(g, '#0f3f86', 'M52-6H62L68 0H52Z'); shape(g, '#c6dbee', 'M-4 5H24L-14 38H-30Z');
    for (let i = 0; i < 8; i++) { g.fillStyle = '#0f3f86'; g.fillRect(-40 + i * 11, -5, 5, 5); } g.restore();
    /* the man on the ground, late as usual */
    g.fillStyle = '#0a2450'; g.fillRect(-X, Y - 9, X * 2, 12);
    const x = ((t * 26) % (X * 2 + 60)) - X - 30, a = Math.sin(t * 9), y = Y - 9;
    g.strokeStyle = '#0a1230'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + a * 11, y); g.moveTo(x, y - 14); g.lineTo(x - a * 11, y - 1); g.moveTo(x + 2, y - 28); g.lineTo(x + 5, y - 14); g.moveTo(x + 2, y - 26); g.lineTo(x + 14, y - 22 + a * 4); g.stroke();
    g.beginPath(); g.arc(x + 4, y - 36, 5.5, 0, 7); g.fillStyle = '#0a1230'; g.fill(); g.fillRect(x - 16, y - 20 - a * 2, 12, 9);
  }); } };

const rug = { amb: 0, rim: [255, 120, 50], draw(g, C, R, t) {
  g.fillStyle = '#5a0d12'; g.fillRect(0, 0, C, R);
  mid(g, C, R, (X, Y) => {
    const cols = ['#ff8a1f', '#a51520', '#ffd06a', '#5a0d12', '#e2461f'];
    const step = 62, sh = 0;
    for (let cx = -Math.ceil(X / step) * step; cx <= X + step; cx += step) for (let k = 0; k < 5; k++) {
      const s = 36 - k * 7.4 + Math.sin(t * 1.4 + cx * .05 - k * .6) * 1.6; g.fillStyle = cols[k];
      g.beginPath(); g.moveTo(cx + sh, -s * 1.05); g.lineTo(cx + s, 0); g.lineTo(cx, s * 1.05); g.lineTo(cx - s, 0); g.fill();
    }
    for (const e of [-1, 1]) { g.fillStyle = '#a51520'; g.fillRect(-X, e * (Y - 7) - 7, X * 2, 14);
      for (let x = -Math.ceil(X / 14) * 14; x < X + 14; x += 14) { g.fillStyle = '#ffd06a'; g.beginPath(); g.moveTo(x, e * (Y - 13)); g.lineTo(x + 7, e * (Y - 2)); g.lineTo(x + 14, e * (Y - 13)); g.fill(); } }
    /* loom bar */
    const p = (t * .16) % 1.5; if (p < 1) { const y = -Y + p * Y * 2; g.fillStyle = '#fff1cf'; g.fillRect(-X, y, X * 2, 3); }
  }); } };

const eye = { amb: 0, rim: [70, 215, 185], draw(g, C, R, t) {
  fade(g, C, R, '#04262d', '#0c5a58');
  mid(g, C, R, (X, Y) => {
    g.fillStyle = '#1f8f84'; for (let i = 0; i < 46; i++) { const x = (i * 53.7) % (X * 2) - X, y = ((i * 31.3 + t * (70 + i % 5 * 12)) % (Y * 2 + 20)) - Y - 10; g.fillRect(x, y, 2, 11); }
    const b = t % 4.2, o = b < .3 ? Math.abs(b - .15) / .15 : 1, h = 44 * Math.max(.06, o), look = Math.max(-1, Math.min(1, Math.sin(t * .9) * 2.2)) * 24;
    g.save(); g.beginPath(); g.moveTo(-84, 0); g.quadraticCurveTo(0, -h * 1.9, 84, 0); g.quadraticCurveTo(0, h * 1.9, -84, 0); g.fillStyle = '#eafff6'; g.fill(); g.clip();
    g.fillStyle = '#12a38b'; g.beginPath(); g.arc(look, 0, 31, 0, 7); g.fill(); g.fillStyle = '#5ff0cf'; g.beginPath(); g.arc(look, 0, 23, 0, 7); g.fill(); g.fillStyle = '#03191e'; g.beginPath(); g.arc(look, 0, 14, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(look + 5, -14, 8, 8); g.restore();
    g.strokeStyle = '#03191e'; g.lineWidth = 6; g.beginPath(); g.moveTo(-88, 2); g.quadraticCurveTo(0, -h * 2 - 4, 88, 2); g.stroke();
  }); } };

const heart = { amb: 0, rim: [255, 80, 140], draw(g, C, R, t) {
  g.fillStyle = '#2a0626'; g.fillRect(0, 0, C, R);
  const H = 'M0 40C-20 22-50 4-50-20C-50-40-33-48-20-48C-10-48-3-42 0-34C3-42 10-48 20-48C33-48 50-40 50-20C50 4 20 22 0 40Z';
  mid(g, C, R, () => {
    const b = (t * 1.05) % 1, beat = Math.exp(-b * 7) + .6 * Math.exp(-Math.max(0, b - .24) * 9) * (b > .24), cols = ['#4a0a3b', '#7d1050', '#b81864'];
    for (let i = 5; i > 0; i--) { g.save(); const s = 1 + (i - 1 + b) * .52; g.scale(s, s); shape(g, cols[(i + Math.floor(t * 1.05)) % 3], H); g.restore(); }
    g.save(); const s = .86 + beat * .17; g.scale(s, s); shape(g, '#ff4f8b', H); shape(g, '#ffd3e0', 'M-34-22C-34-32-28-37-20-37V-29C-24-29-26-26-26-22Z'); g.restore();
  }); } };

const bow = { amb: 0, rim: [255, 180, 70], draw(g, C, R, t) {
  fade(g, C, R, '#7d1230', '#ff9d2e');
  mid(g, C, R, (X, Y) => {
    g.fillStyle = '#ffb63f'; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + t * .05; g.beginPath(); g.moveTo(26, 6); g.lineTo(26 + Math.cos(a) * 260, 6 + Math.sin(a) * 260); g.lineTo(26 + Math.cos(a + .16) * 260, 6 + Math.sin(a + .16) * 260); g.globalAlpha = .5; g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(26, 6, 39, 0, 7); g.fill();
    const c = t % 3.4, pull = c < 1.5 ? ease(c / 1.5) : c < 1.62 ? 1 - (c - 1.5) / .12 : 0, fly = c > 1.55 ? (c - 1.55) * 260 : 0, px = -52 - pull * 26;
    g.strokeStyle = '#3a0716'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-62 - pull * 4, -47); g.quadraticCurveTo(-8 + pull * 6, 0, -62 - pull * 4, 47); g.stroke();
    g.lineWidth = 2.4; g.beginPath(); g.moveTo(-62 - pull * 4, -47); g.lineTo(px, 0); g.lineTo(-62 - pull * 4, 47); g.stroke();
    if (c < 3) { const x = px + fly; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 66, 0); g.stroke(); shape(g, '#3a0716', `M${x + 82} 0L${x + 62}-10V10Z`); g.fillStyle = '#e8372c'; g.fillRect(x - 2, -6, 12, 12); }
    shape(g, '#5a0d22', `M${-X} ${Y}V${Y - 14}Q${-X * .5} ${Y - 30} 0 ${Y - 13}T${X} ${Y - 18}V${Y}Z`);
  }); } };

/* ---------- ballot ---------- */
let F = [], mine = -1, ready = false, open = true;
const COL = ['#ffb02e', '#4db5ff', '#2ed3b0', '#ff6f9c', '#b18cff'];
const votes = i => F[i].n, total = () => F.reduce((a, f) => a + f.n, 0), most = () => Math.max(1, ...F.map(f => f.n));
const ballot = { amb: 0, rim: [255, 200, 110], draw(g, C, R, t) {
  if (!F.length) { if (ready) lines(g, C, R, ['SOON'], ['#ffc65c']); return; }
  const m = F.length, wide = Math.floor((C - (C > 90 ? 18 : 4) - m * 2) / m), w = C < 90 ? wide : Math.min(wide, Math.max(Math.round(wide * .62), Math.ceil(most() / (R * .42)))), gp = w < wide ? Math.round(C * .04) : 3, x0 = Math.floor((C - w * m - (m - 1) * gp) / 2);
  F.forEach((f, i) => {
    const n = votes(i), x = x0 + i * (w + gp), full = Math.floor(n / w), rest = n % w;
    g.fillStyle = f.c; g.fillRect(x, R - full, w, full); g.fillRect(x, R - full - 1, rest, 1);
    if (mine === i) { const p = n - 1; g.fillStyle = Math.sin(t * 7) > -.2 ? '#fff' : f.c; g.fillRect(x + p % w - 1, R - 1 - Math.floor(p / w) - 1, 3, 2); }
    /* two fat digits and a small, plain percent sign */
    const s = '' + Math.round(n / (total() || 1) * 100), pw = Math.max(5, Math.round(w * .2)), dw = w - pw - 2, [, bw, , bh] = box(g, s), h = Math.max(7, Math.min(Math.round(dw * bh / bw * (C < 90 ? 1.9 : 1.3)), R - full - 6)), y = R - full - 3 - h, e = Math.max(1, Math.floor(pw / 5));
    g.fillStyle = '#fff3d6'; word(g, s, x, y, dw, h);
    ['11001', '11010', '00100', '01011', '10011'].forEach((row, a) => [...row].forEach((b, c) => b === '1' && g.fillRect(x + dw + 2 + c * e, y + a * e, e, e)));
  }); } };

/* film leader: three, two, one */
const leader = { amb: 0, rim: [255, 240, 210], draw(g, C, R, t) {
  const k = t % 3, n = 3 - Math.floor(k), f = k % 1;
  g.fillStyle = '#f7ecd6'; g.fillRect(0, 0, C, R);
  mid(g, C, R, (X, Y) => {
    g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 400, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.fill();
    g.strokeStyle = '#2a1c4a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-X, 0); g.lineTo(X, 0); g.moveTo(0, -Y); g.lineTo(0, Y); g.stroke();
    g.fillStyle = '#f7ecd6'; g.beginPath(); g.arc(0, 0, 45, 0, 7); g.fill();
    g.strokeStyle = '#ff5a36'; g.lineWidth = 4.5; for (const q of [45, 37]) { g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); }
    g.fillStyle = '#1b1130'; const w = n === 1 ? 24 : 38; word(g, '' + n, -w / 2, -24, w, 48);
  }); } };

/* reviews, shouted across the whole building */
const RV = [
  [.5, 'An expensive insult to an extraordinary epic.', 'PhD ’23'], [5, 'Hans zimmer my goat', '’24 batch'], [3, 'Didn’t really feel like a movie, lacked immersion', '’24 batch'],
  [5, 'Nerfed Lakshman... Guy could have solo-ed that army in the jungle', '’26 batch'], [3.5, 'VFX were good but the story seemed to deviate in some places', '’26 batch'], [5, 'Thanks for screening this epic movie. And kudos to the SSC team for making it happen', 'PhD ’25'],
  [4.5, 'Best vfx and sounds with great Laxman acting', '’26 batch'], [2.5, 'Movie was overall entertaining. Completely off story, vfx could have been better', '’24 batch']
];
let qi = 0;
const STAR = 'M0-10L2.900-3.600 9.800-2.900 4.700 1.700 6.100 8.500 0 5 -6.100 8.500 -4.700 1.700 -9.800-2.900 -2.900-3.600Z', tone = n => n < 2 ? '#ff5a36' : n < 4 ? '#6cc4ff' : '#ffc65c';
const shout = { amb: .03, rim: [255, 190, 120], draw(g, C, R, t) {
  const n = R > 60 ? 4 : 3, gap = Math.max(3, Math.round(R * .07)), h = Math.floor((R - gap * (n + 1)) / n), px = h / .76;
  g.font = FACE.replace('100px', px + 'px'); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  for (let r = 0; r < n; r++) {
    const y = gap + r * (h + gap), seg = [0, 1, 2].map(i => RV[(r * 3 + i * (r % 2 ? 5 : 1) + (r > 1 ? 1 : 0)) % RV.length]).map(([s, q]) => [s, q.toUpperCase().replace(/’/g, "'").replace(/\.$/, '')]);
    const sq = .74, ws = seg.map(([, q]) => g.measureText(q).width * sq), sep = h * 2.1, all = ws.reduce((a, b) => a + b + sep, 0), v = C * (.17 + r * .035);
    let x = r % 2 ? ((t * v + C * .4) % all) - all : -((t * v + r * 19) % all);
    for (; x < C; ) for (let i = 0; i < seg.length; i++) { g.fillStyle = tone(seg[i][0]); if (x < C && x + ws[i] > 0) { g.save(); g.translate(Math.round(x), y + h); g.scale(sq, 1); g.fillText(seg[i][1], 0, 0); g.restore(); } x += ws[i]; g.save(); g.translate(x + sep / 2, y + h / 2); g.scale(h / 19, h / 19); g.fillStyle = '#fff3d6'; g.fill(new Path2D(STAR)); g.restore(); x += sep; }
  } } };

/* five stars. Yours, once you give them */
let mark = 0, markAt = -9, avg = 4.4;
const five = { amb: .04, rim: [255, 205, 110],
  geo: (C, R) => { const u = Math.min(C * .92 / 5.4, R * .5), y = R * .31; return { u, y, x: i => C / 2 + (i - 2) * u * 1.1 }; },
  tap(c, C, R) { const { u, x } = this.geo(C, R), i = [0, 1, 2, 3, 4].find(i => Math.abs(c % C - x(i)) < u * .55); if (i === undefined || Math.floor(c / C) > R * .62) return false; rate(i + 1); return true; },
  draw(g, C, R, t) {
    const { u, y, x } = this.geo(C, R), v = mark || avg, p = new Path2D(STAR);
    for (let i = 0; i < 5; i++) {
      const b = t - markAt - i * .09, pop = mark && b > 0 && b < .5 ? 1 + .22 * Math.sin(b / .5 * Math.PI) : 1, tw = 1 + .03 * Math.sin(t * 2.2 + i * 1.3);
      g.save(); g.translate(x(i), y); g.scale(u / 20 * pop * tw, u / 20 / 1.05 * pop * tw); g.fillStyle = '#43366e'; g.fill(p);
      g.save(); g.clip(p); g.fillStyle = mark && mark < 3 ? '#ff5a36' : '#ffc65c'; g.fillRect(-10, -11, 20 * clamp(v - i), 22); g.restore(); g.restore();
    }
    const s = mark ? mark + '/5' : avg.toFixed(1), [, bw, , bh] = box(g, s), h = Math.floor(R * .27), w = Math.min(C * .6, h * bw / bh * 1.25); g.fillStyle = '#fff3d6'; word(g, s, Math.round((C - w) / 2), Math.floor(R * .65), Math.round(w), h);
  } };

const fin = { amb: .3, rim: [255, 214, 140], draw(g, C, R) { g.fillStyle = '#120c22'; const p = Math.floor(R * .1); g.fillRect(0, p, C, R - p * 2); lines(g, C, R, ['THE', 'END'], ['#fff3d6', '#ffc65c']); } };
const out = { amb: 0, rim: [70, 60, 110], draw(g, C, R) { g.fillStyle = '#ffc65c'; g.fillRect(Math.floor(C * .64), Math.floor(R * .38), 1, 1); }, zoom: 1 };

/* ---------- real footage: any video file, played by the windows ---------- */
class Clip {
  constructor(blob) {
    const v = this.v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto' }); this.url = v.src = URL.createObjectURL(blob);
    this.top = 0; this.end = 1; this.seen = 0; this.rows = new Float32Array(72); this.probe = document.createElement('canvas'); this.probe.width = 32; this.probe.height = 72; this.pg = this.probe.getContext('2d', { willReadFrequently: true });
    v.addEventListener('loadeddata', () => kick()); v.addEventListener('seeked', () => kick()); v.load();
  }
  /* only five seconds ever play, from wherever the slider says */
  get long() { return isFinite(this.v.duration) && this.v.duration > 5.4 && !this.whole; }
  loop() { const v = this.v, a = this.start || 0; if (this.long && !v.seeking && (v.currentTime > a + 5 || v.currentTime < a - .2)) v.currentTime = a; }
  get ok() { return this.v.readyState >= 2 && this.v.videoWidth > 0; }
  /* find the black bars that trailers carry, and crop them off */
  bars() {
    if (this.whole || this.seen > 90 || this.v.currentTime === this.at) return; this.at = this.v.currentTime; this.seen++; this.pg.drawImage(this.v, 0, 0, 32, 72); const d = this.pg.getImageData(0, 0, 32, 72).data;
    for (let y = 0; y < 72; y++) for (let x = 0; x < 32; x++) { const p = (y * 32 + x) * 4, l = d[p] + d[p + 1] + d[p + 2]; if (l > this.rows[y]) this.rows[y] = l; }
    if (this.seen < 12) return; let a = 0, b = 71; while (a < 20 && this.rows[a] < 60) a++; while (b > 51 && this.rows[b] < 60) b--; this.top = a / 72; this.end = (b + 1) / 72;
  }
  draw(g, C, R, shape) { const v = this.v, W = v.videoWidth, y0 = v.videoHeight * this.top, H = v.videoHeight * (this.end - this.top), k = Math.min(W / shape, H), w = k * shape; let f = this.focus || .5; if (Array.isArray(f)) f = f[Math.min(f.length - 1, Math.floor(v.currentTime / v.duration * f.length))];
    if (f === 'all') g.drawImage(v, 0, y0, W, H, 0, 0, C, R); /* a title: squeeze it rather than cut letters off */
    else g.drawImage(v, clamp(W * f - w / 2, 0, W - w), y0 + (H - k) / 2, w, k, 0, 0, C, R); }
  free() { this.v.pause(); this.v.removeAttribute('src'); this.v.load(); URL.revokeObjectURL(this.url); }
}
const clips = {};

/* ---------- the building ---------- */
const live = [];
class Block {
  constructor(cv, host, scenes) {
    Object.assign(this, { cv, host, scenes, g: cv.getContext('2d'), s: 0, flip: new Set(), heat: new Map(), cutAt: -99, pans: [...host.querySelectorAll('.pan')] });
    this.lo = [0, 1, 2].map(() => document.createElement('canvas')); this.lg = this.lo.map(c => c.getContext('2d', { willReadFrequently: true }));
    this.fine = [0, 1].map(() => document.createElement('canvas')); this.mask = document.createElement('canvas'); this.mg = this.mask.getContext('2d');
    this.wall = document.createElement('canvas'); this.front = document.createElement('canvas');
    cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const c = this.at(e); if (c >= 0) this.heat.set(c, now); } });
    cv.addEventListener('click', e => { const c = this.at(e); const sc = this.scenes[this.a]; if (c >= 0 && sc.tap && sc.tap(c, this.C, this.R)) return; if (c >= 0) { this.flip.has(c) ? this.flip.delete(c) : this.flip.add(c); kick(); } });
    live.push(this);
  }
  at(e) { const r = this.cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - this.x) / this.cw), y = Math.floor((e.clientY - r.top - this.y) / this.ch); return x >= 0 && y >= 0 && x < this.C && y < this.R ? y * this.C + x : -1; }
  pos() { return clamp(-this.host.getBoundingClientRect().top / (this.host.offsetHeight - this.cv.clientHeight)) * (this.scenes.length - 1); }
  size() {
    const W = this.cv.clientWidth, H = this.cv.clientHeight, D = Math.min(devicePixelRatio || 1, 2);
    if (W === this.W && H === this.H && D === this.D) return; Object.assign(this, { W, H, D });
    this.cv.width = W * D; this.cv.height = H * D;
    const phone = W < 760, band = phone ? Math.max(.39 * H, 330) : Math.max(.31 * H, 230); this.host.style.setProperty('--band', band + 'px');
    this.y = phone ? 96 : 104; const m = phone ? 0 : Math.round(W * .045), h = H - band - this.y;
    for (this.C = phone ? 74 : W < 1000 ? 100 : 118; ; this.C += 6) { /* enough windows for every vote, plus its number on top */
      this.cw = (W - m * 2) / this.C; this.R = Math.max(26, Math.round(h / (this.cw * 1.12)));
      if (this.C > 228 || (this.R >= (phone ? 0 : 58)) && Math.floor((this.C - (this.C > 90 ? 24 : 10)) / Math.max(3, F.length)) * (this.R - 17) > most()) break;
    } this.ch = h / this.R; this.x = m; this.h = h;
    const { C, R } = this, r = seeded(91);
    for (const c of [...this.lo, this.mask]) { c.width = C; c.height = R; }
    this.th = Float32Array.from({ length: C * R }, r); this.rn = Float32Array.from({ length: C * R }, r); this.im = this.lg[2].createImageData(C, R);
    this.flip.clear(); this.heat.clear(); this.paint(r);
  }
  paint(r) {
    const { W, H, D, C, R, cw, ch, x, y, h } = this, w = this.wall, g = w.getContext('2d');
    w.width = W * D; w.height = H * D; g.scale(D, D);
    /* sky */
    g.fillStyle = '#151029'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fbf3e4'; for (let i = 0; i < W / 14; i++) { g.globalAlpha = .25 + r() * .6; const s = r() < .12 ? 2.4 : 1.3; g.fillRect(r() * W, r() * y * 1.05, s, s); } g.globalAlpha = 1;
    /* roof: tanks, ladder, aerial, washing */
    const B = '#33285a'; g.fillStyle = B; const base = y - 7, tank = (tx, s) => { g.fillStyle = B; g.beginPath(); g.roundRect(tx, base - 25 * s, 26 * s, 26 * s, [5 * s, 5 * s, 0, 0]); g.rect(tx + 7 * s, base - 29 * s, 12 * s, 5 * s); g.fill(); g.strokeStyle = '#1d1638'; g.lineWidth = 1.4; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(tx + 1, base - i * 6 * s); g.lineTo(tx + 26 * s - 1, base - i * 6 * s); g.stroke(); } };
    const span = W - x * 2; tank(x + span * .1, 1); tank(x + span * .1 + 32, .84); tank(x + span * .8, 1.05); if (W > 760) { tank(x + span * .52, .9); tank(x + span * .8 + 34, .9); }
    g.strokeStyle = B; g.lineWidth = 2; const ax = x + span * .36; g.beginPath(); g.moveTo(ax, base); g.lineTo(ax, base - 34); for (let i = 0; i < 4; i++) { g.moveTo(ax - 11 + i * 2, base - 32 + i * 6); g.lineTo(ax + 11 - i * 2, base - 32 + i * 6); } g.stroke();
    const l = x + span * .62, q = Math.min(130, span * .13); g.lineWidth = 1.5; g.beginPath(); g.moveTo(l, base); g.lineTo(l, base - 24); g.quadraticCurveTo(l + q / 2, base - 16, l + q, base - 24); g.lineTo(l + q, base); g.stroke();
    ['#ff5a36', '#fbf3e4', '#4db5ff', '#ffc65c'].forEach((c, i) => { g.fillStyle = c; g.globalAlpha = .8; const a = l + q * (.14 + i * .2); g.fillRect(a, base - 20 + (i % 2), q * .11, 10 + i % 3 * 2); }); g.globalAlpha = 1;
    /* wall, with holes where the windows are */
    g.fillStyle = '#0d0919'; g.fillRect(x - 5, y - 7, W - x * 2 + 10, h + 12);
    g.fillStyle = '#2a2146'; g.fillRect(x - 8, y - 9, W - x * 2 + 16, 4);
    for (let i = 0; i < R; i++) { g.fillStyle = '#1b1431'; g.fillRect(x - 5, y + (i + 1) * ch - ch * .13, W - x * 2 + 10, Math.max(1, ch * .1)); }
    const ix = cw * .15, iy = ch * .14, ww = cw * .7, wh = ch * .66;
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) g.clearRect(x + i * cw + ix, y + j * ch + iy, ww, wh);
    if (cw > 6) { g.fillStyle = '#0d0919'; for (let i = 0; i < C; i++) g.fillRect(x + (i + .5) * cw - .5, y, 1, h); }
    /* trees and ground in front */
    const f = this.front, k = f.getContext('2d'); f.width = W * D; f.height = H * D; k.scale(D, D); k.fillStyle = '#0b0818'; const gy = y + h;
    k.fillRect(0, gy + 6, W, H);
    const palm = (px, ht, lean, s) => { k.strokeStyle = '#07050f'; k.fillStyle = '#07050f'; k.lineWidth = 9 * s; k.lineCap = 'round'; const tx = px + lean, ty = gy + 20 - ht; k.beginPath(); k.moveTo(px, gy + 40); k.quadraticCurveTo(px + lean * .1, gy - ht * .5, tx, ty); k.stroke();
      for (let i = 0; i < 9; i++) { const a = -2.95 + i * .36 + Math.sin(i * 7) * .07, L = (74 + (i % 3) * 14) * s, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * .5 + L * .42, mx = tx + Math.cos(a) * L * .6, my = ty + Math.sin(a) * L * .85; k.beginPath(); k.moveTo(tx, ty - 3); k.quadraticCurveTo(mx, my - 8 * s, ex, ey); k.quadraticCurveTo(mx, my + 15 * s, tx, ty + 5); k.fill(); } };
    if (W >= 1000) { palm(W * .018, h * .72, 14, 1.05); palm(W * .06, h * .42, -20, .8); palm(W * .984, h * .6, -10, 1); palm(W * .945, h * .34, 18, .72); } else if (W >= 700) { palm(W * .012, h * .5, -8, .72); palm(W * .985, h * .4, 8, .7); }
    const c = seeded(17); this.crowd = []; for (let row = 0; row < 2; row++) for (let px = row * 17 - 10; px < W + 20; px += (W < 760 ? 30 : 38) + c() * 20) this.crowd.push([px, gy + 8 + row * 15 + c() * 5, (W < 760 ? 8.5 : 10.5) + c() * 2.5, row, c() < .06]);
  }
  frame(t) {
    this.size(); const { W, H, D, C, R, x, y, h, lo, lg, th, rn, im, g } = this, S = this.scenes;
    const i = Math.min(S.length - 2, Math.floor(this.s)), f = this.s - i, k = clamp((f - .25) / .5), A = S[i], B = S[i + 1], d = [], hd = [];
    for (const c in clips) { const v = clips[c].v, go = Math.abs(c - this.s) < .75 && !calm.matches; if (go) clips[c].loop(); if (go && v.paused) v.play().catch(() => {}); else if (!go && !v.paused) v.pause(); }
    [A, B].forEach((s, n) => { if (n ? k > 0 : k < 1) { lg[n].clearRect(0, 0, C, R); const c = clips[i + n]; if (c && c.ok) { c.bars(); c.draw(lg[n], C, R, (W - x * 2) / h); hd[n] = c; } else s.draw(lg[n], C, R, t); d[n] = lg[n].getImageData(0, 0, C, R).data; } });
    const o = im.data, intro = this.intro ? 1 : clamp((t - this.t0) / 1.5), q = t - this.cutAt, dark = q < 4;
    let sr = 0, sg = 0, sb = 0;
    for (let c = 0; c < C * R; c++) {
      const useB = k > th[c], s = useB ? d[1] : d[0], amb = (useB ? B : A).amb, p = c * 4, v = .84 + rn[c] * .22;
      let r = 31 + rn[c] * 9, G = 24 + rn[c] * 7, b = 54 + rn[c] * 14, a = clamp((s[p + 3] / 255 - .22) / .56); if (intro < 1 && th[c] > intro) a = 0;
      if (rn[c] < amb || (intro < 1 && rn[c] < .24 * (1 - intro))) { const e = calm.matches ? .6 : .5 + .16 * Math.sin(t * .7 + c); r = 205 * e; G = 140 * e; b = 72 * e; }
      r = r * (1 - a) + s[p] * v * a; G = G * (1 - a) + s[p + 1] * v * a; b = b * (1 - a) + s[p + 2] * v * a;
      if (!calm.matches && k > 0 && k < 1 && Math.abs(k - th[c]) < .018) { r *= .25; G *= .25; b *= .25; }
      if (this.flip.has(c)) { if (r + G + b > 260) { r = 31; G = 24; b = 54; } else { r = 255; G = 206; b = 110; } }
      if (dark && q > th[c] * .22 && q < 1.7 + Math.floor((c % C) / (C / 6)) * .3 + th[c] * .12) { r = 17; G = 13; b = 32; }
      o[p] = r; o[p + 1] = G; o[p + 2] = b; o[p + 3] = 255; sr += r; sg += G; sb += b;
    }
    /* windows showing footage get four times the detail: two panes across, two down */
    const fine = hd.map((c, n) => { if (!c) return null; const F = this.fine[n], M = this.mask, mg = this.mg, md = mg.createImageData(C, R); for (let j = 0; j < C * R; j++) { const p = j * 4, on = (k > th[j]) === !!n && !this.flip.has(j) && !this.heat.has(j) && !(dark && q > th[j] * .22 && q < 1.7 + Math.floor((j % C) / (C / 6)) * .3 + th[j] * .12) && !(k > 0 && k < 1 && Math.abs(k - th[j]) < .018); md.data[p + 3] = on ? 255 : 0; } mg.putImageData(md, 0, 0);
      if (F.width !== C * 2 || F.height !== R * 2) { F.width = C * 2; F.height = R * 2; } const fg = F.getContext('2d'); fg.globalCompositeOperation = 'source-over'; fg.filter = 'contrast(1.22) saturate(1.35) brightness(1.18)'; c.draw(fg, C * 2, R * 2, (W - x * 2) / h); fg.filter = 'none'; fg.imageSmoothingEnabled = false; fg.globalCompositeOperation = 'destination-in'; fg.drawImage(M, 0, 0, C * 2, R * 2); return F; });
    for (const [c, at] of this.heat) { const a = 1 - (t - at) / 1.1; if (a <= 0) this.heat.delete(c); else { const p = c * 4; o[p] += (255 - o[p]) * a; o[p + 1] += (236 - o[p + 1]) * a; o[p + 2] += (190 - o[p + 2]) * a; } }
    lg[2].putImageData(im, 0, 0);
    g.setTransform(D, 0, 0, D, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = false; g.drawImage(lo[2], x, y, W - x * 2, h); for (const F of fine) if (F) g.drawImage(F, x, y, W - x * 2, h); g.drawImage(this.wall, 0, 0, W, H);
    g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .2; g.drawImage(lo[2], x, y, W - x * 2, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.drawImage(this.front, 0, 0, W, H);
    /* the audience, lit by whatever is on */
    const n = C * R, m = 1.15, rim = `rgb(${Math.min(255, sr / n * m) | 0},${Math.min(255, sg / n * m) | 0},${Math.min(255, sb / n * m) | 0})`;
    for (const [px, py, s, row, ph] of this.crowd) { g.beginPath(); g.arc(px, py, s, 0, 7); g.moveTo(px - s * 1.9, py + s * 3.4); g.quadraticCurveTo(px - s * 1.8, py + s * 1.05, px, py + s * 1.05); g.quadraticCurveTo(px + s * 1.8, py + s * 1.05, px + s * 1.9, py + s * 3.4); g.fillStyle = rim; g.fill();
      g.beginPath(); g.arc(px, py + 2, s, 0, 7); g.moveTo(px - s * 1.9, py + s * 3.4 + 3); g.quadraticCurveTo(px - s * 1.8, py + s * 1.05 + 2.4, px, py + s * 1.05 + 2.4); g.quadraticCurveTo(px + s * 1.8, py + s * 1.05 + 2.4, px + s * 1.9, py + s * 3.4 + 3); g.fillStyle = row ? '#0b0818' : '#120c22'; g.fill(); }
    g.fillStyle = '#0b0818'; g.fillRect(0, y + h + 50, W, H);
  }
  tick(dt, t) {
    const r = this.host.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return false;
    if (this.t0 === undefined) this.t0 = t; const p = this.pos(); this.s = calm.matches ? p : this.s + (p - this.s) * Math.min(1, dt * 9);
    const a = Math.round(p); if (a !== this.a) { this.a = a; this.pans.forEach((e, i) => e.classList.toggle('on', i === a)); if (this.onstop) this.onstop(a); }
    this.frame(t); return true;
  }
}
const SHOW = [title, jet, heart, bow, eye, rug, ballot, leader, shout, five, fin, out];
const main = new Block($('block'), $('show'), SHOW);
main.intro = calm.matches;
for (const [id, sc] of [['ballot', ballot], ['reviews', shout]]) $(id).style.top = `calc((100% - 100svh) * ${SHOW.indexOf(sc) / (SHOW.length - 1)})`;

/* Scrolling changes the windows, a few at a time, both ways. Around each stop there is a stretch where the
   picture holds, and a hard flick is caught at the next stop instead of flying past it. */
const STOPS = ['Title', 'Catch Me If You Can', 'Obsession', 'Ramayana', 'Drishyam', 'Mirzapur', 'the ballot', 'the winner', 'the reviews', 'the rating', 'the end', 'lights out'], LAST = STOPS.length - 1;
const HOLD = .25, topOf = i => main.host.offsetTop + i / LAST * (main.host.offsetHeight - main.cv.clientHeight), at = y => (y - topOf(0)) / (topOf(1) - topOf(0));
const nextStop = (p, dir) => clamp(dir > 0 ? Math.floor(p + HOLD) + 1 : Math.ceil(p - HOLD) - 1, 0, LAST);
/* the button and the row of windows play the change at a watchable speed */
let ride = 0; const halt = () => { cancelAnimationFrame(ride); ride = 0; };
const go = i => {
  halt(); const from = scrollY, to = topOf(i); if (calm.matches || Math.abs(at(from) - i) > 1.6) return scrollTo(0, to);
  let t0 = 0; const step = t => { t0 = t0 || t; const k = clamp((t - t0) / 1500); scrollTo(0, from + (to - from) * ease(k)); ride = k < 1 ? requestAnimationFrame(step) : 0; }; ride = requestAnimationFrame(step);
};
STOPS.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', n); b.title = n[0].toUpperCase() + n.slice(1); b.onclick = () => go(i); $('rail').append(b); });
$('cue').onclick = () => go(Math.min(LAST, main.a + 1));
main.onstop = a => { const c = $('cue'); c.hidden = a === LAST; c.classList.toggle('first', !a); if (!c.hidden) c.firstElementChild.textContent = a ? 'Next: ' + STOPS[a + 1] : 'Scroll to start'; [...$('rail').children].forEach((b, i) => i === a ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); };
/* wheel and trackpad: one gesture can go as far as the next stop, then the leftover momentum is dropped */
let last = -9e9, size = 0, way = 0, aim = 0, wall = 0, caught = 0;
addEventListener('wheel', e => {
  if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; halt();
  const d = e.deltaY * (e.deltaMode ? 30 : 1), n = Math.abs(d), dir = Math.sign(d), t = e.timeStamp;
  if (t - last > 140 || dir !== way || (caught && t - caught > 450 && n > 30 && n >= size)) { way = dir; aim = scrollY; wall = topOf(nextStop(at(scrollY), dir)); caught = 0; }
  last = t; size = n; aim += d;
  if (caught) return e.preventDefault();
  if ((aim - wall) * dir >= 0) { e.preventDefault(); caught = t; scrollTo(0, wall); }
}, { passive: false });
/* fingers: the drag is free, only the glide after letting go is caught */
let glide = null, idle = 0;
addEventListener('touchstart', () => { halt(); glide = null; }, { passive: true });
addEventListener('touchend', e => { if (!e.touches.length) glide = { y: scrollY, p: main.pos() }; }, { passive: true });
addEventListener('scroll', () => {
  if (!glide || ride) return; const dir = Math.sign(scrollY - glide.y); if (!dir) return; const y = topOf(nextStop(glide.p, dir));
  if ((scrollY - y) * dir >= 0) { glide = null; scrollTo(0, y); } else { clearTimeout(idle); idle = setTimeout(() => { glide = null; }, 250); }
}, { passive: true });

let now = calm.matches ? 2.2 : 0, prev = 0, id = 0;
const loop = ms => { id = 0; const dt = Math.min(.05, (ms - prev) / 1000 || 0); prev = ms; if (document.hidden) return; if (!calm.matches) now += dt; let on = false; for (const b of live) on = b.tick(dt, now) || on; if (on && !calm.matches) kick(); };
const kick = () => { if (!id) id = requestAnimationFrame(loop); };
for (const e of ['scroll', 'resize']) addEventListener(e, kick, { passive: true }); document.addEventListener('visibilitychange', kick); kick();

/* footage that ships with the page: scene number, file, which part to keep on narrow screens */
const FOOTAGE = Object.fromEntries([[1, 'catch', ['all', .44, .56, .55]], [5, 'mirzapur', [.5, .45, .5, .5, .5, .45, .45, .65, .38, .38, .42, .4, .62, ...Array(12).fill('all')]], [4, 'drishyam', [...Array(3).fill('all'), ...Array(17).fill(.5)]], [2, 'obsession', .46], [3, 'ramayana', [.5, .52, .78]]].map(([i, file, focus]) => [i, { file, focus }]));
/* fetched one or two scenes ahead, never all at once. On data saver or 2G the drawings stay */
const net = navigator.connection || {}, thrifty = () => net.saveData || /2g/.test(net.effectiveType || '');
const fetchNear = s => { for (const i in FOOTAGE) { const f = FOOTAGE[i]; if (f.busy || clips[i] || f.tries > 2 || i - s > 1.6 || s - i > .9 || thrifty()) continue; f.busy = true; f.tries = (f.tries || 0) + 1;
  fetch(`/club/clips/${f.file}.mp4`).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => { const c = clips[i] = new Clip(new Blob([b], { type: 'video/mp4' })); c.focus = f.focus; c.whole = true; c.v.addEventListener('error', () => { delete clips[i]; f.tries = 9; kick(); }); kick(); }).catch(() => setTimeout(() => { f.busy = false; kick(); }, 4000)); } };
const ahead = () => fetchNear(main.pos()); if (document.readyState === 'complete') ahead(); else addEventListener('load', ahead); addEventListener('scroll', ahead, { passive: true });

/* ---------- controls ---------- */
let hush = 0; const say = (m, ms) => { $('say').textContent = m; $('say').classList.add('on'); clearTimeout(hush); hush = setTimeout(() => $('say').classList.remove('on'), ms); };
$('cut').onclick = () => {
  if (calm.matches) return say('Power cut. Please imagine the dark.', 2200);
  main.cutAt = now; say('Power cut. The generator is considering it.', 1900); kick();
};
const LINE = { 'Ramayana: Part 1': 'Bold of you to back the favourite.', 'Project Hail Mary': 'Science thanks you.', 'Dune: Part One': 'The spice must flow.' };
const note = m => { const l = m.toLowerCase(); return !l.includes('subtitle') ? '' : l.includes('not be') || l.startsWith('no') ? 'No English subtitles' : 'English subtitles'; };
let signedIn = false, sending = false, error = '';
const count = () => {
  const o = $('opts'); if (o.children.length !== F.length || F.some((f, i) => o.children[i].dataset.id !== f.id)) {
    o.textContent = ''; o.style.setProperty('--n', F.length || 1);
    F.forEach(f => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = f.id; b.style.setProperty('--c', f.c); b.append(document.createElement('b'), document.createElement('span')); b.firstChild.textContent = f.t; b.onclick = () => vote(f.id); o.append(b); });
  }
  F.forEach((f, i) => { const b = o.children[i], e = document.createElement('em'); b.setAttribute('aria-pressed', mine === i); b.disabled = !open; e.textContent = mine === i ? 'Yours is the white one' : f.s; b.lastChild.replaceChildren(`${f.n.toLocaleString('en-IN')} vote${f.n === 1 ? '' : 's'}`, e); });
  const T = total().toLocaleString('en-IN'), top = F.reduce((a, f) => f.n > (a ? a.n : 0) ? f : a, null);
  $('tot').textContent = error || (!ready ? 'Counting the windows…' : !F.length ? 'No ballot right now. Go and argue about the last film.' : !open ? `Voting is closed.${top ? ` ${top.t} takes it, with ${top.n.toLocaleString('en-IN')} of ${T}.` : ''}` : mine >= 0 ? `${LINE[F[mine].t] || 'Noted.'} You can still switch.` : `${T} so far. Pick a film to switch yours on.`);
};
const load = () => fetch('/api/home', { cache: 'no-store' }).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
  if (sending) return; const id = mine >= 0 && F[mine] ? F[mine].id : load.id, before = most();
  F = d.movies.map((m, i) => ({ id: m.id, t: m.name, n: m.votes, s: note(m.note), c: COL[i % COL.length] })); open = d.open; ready = true; error = ''; mine = F.findIndex(f => f.id === id);
  if (most() > before) main.W = 0; if (d.film && d.film.ratings) stats(d.film); count(); kick();
}).catch(() => { if (!ready) { $('tot').innerHTML = 'The count isn’t loading. <a href="/vote">Open the ballot page</a>.'; setTimeout(load, 8000); } });
const vote = id => {
  const i = F.findIndex(f => f.id === id); if (i < 0 || i === mine || sending || !open) return;
  if (!signedIn) { location.href = '/signin?callbackUrl=' + encodeURIComponent('/#ballot'); return; }
  const was = mine; sending = true; error = ''; if (was >= 0) F[was].n--; F[i].n++; mine = i; count(); kick();
  fetch('/api/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ movieId: id }) }).then(async r => { if (r.status === 401) signedIn = false; if (!r.ok) throw (await r.json().catch(() => ({}))).error; }).catch(e => { F[i].n--; if (was >= 0) F[was].n++; mine = was; error = `${typeof e === 'string' ? e : 'That didn’t go through'}. Your vote hasn’t changed.`; }).finally(() => { sending = false; count(); kick(); });
};
fetch('/api/vote', { cache: 'no-store' }).then(r => { signedIn = r.ok; return r.ok ? r.json() : null; }).then(d => { if (!d) return; load.id = d.myVote; mine = F.findIndex(f => f.id === d.myVote); count(); kick(); }).catch(() => {});
setInterval(() => { if (main.a === SHOW.indexOf(ballot) && !document.hidden) load(); }, 20000);

/* ---------- reviews and rating ---------- */
const showQ = () => { const [n, t, w] = RV[qi]; $('q').textContent = t; $('qw').textContent = w; $('qs').style.setProperty('--w', n * 20 + '%'); $('qs').setAttribute('aria-label', n + ' out of 5 stars'); };
$('qn').onclick = () => { qi = (qi + 1) % RV.length; showQ(); }; showQ();
const N = [1, 2, 3, 4, 5], SAY = ['Your turn. Be reasonable.', 'One star. Someone on the third floor is writing you a reply.', 'Two stars. Cold, but legal.', 'Three stars. The coward’s rating. We respect it.', 'Four stars. You liked it and want us to know you have standards.', 'Five stars. You cried, didn’t you.'];
$('stars').innerHTML = N.map(i => `<button type="button" id="s${i}" aria-label="${i} star${i > 1 ? 's' : ''}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.5l3.2 7 7.6.8-5.7 5.1 1.6 7.5-6.7-3.8-6.7 3.8 1.6-7.5L1.2 9.3l7.6-.8z"/></svg></button>`).join('');
const paint = n => N.forEach(i => $('s' + i).classList.toggle('f', i <= n));
const rate = i => { mark = mark === i ? 0 : i; markAt = now; paint(mark); $('said').textContent = SAY[mark]; $('official').textContent = mark ? 'Make it official' : 'Read every review'; kick(); };
N.forEach(i => { const b = $('s' + i); b.onclick = () => rate(i); b.onpointerenter = () => paint(i); b.onpointerleave = () => paint(mark); }); $('said').textContent = SAY[0];
const stats = f => { avg = f.average; SAY[0] = `${f.ratings} ratings, ${f.reviews} reviews. Your turn. Be reasonable.`; $('avg').textContent = avg.toFixed(1); if (!mark) $('said').textContent = SAY[0]; };
count(); load();
}
