// The hostel block from the home page (public/club/block.js), showing one thing: the count.
// Every lit window is a vote. Drawn on a tiny hidden canvas first, one pixel per window.

export type Bar = { votes: number; color: string; dim: boolean };
export type WallState = { bars: Bar[]; mine: number | number[]; hot: number; idle: string | null; people?: number };

const TOP = 104;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seeded = (a: number) => () => (a = (a * 16807) % 2147483647) / 2147483647;
const PERCENT = ["11001", "11010", "00100", "01011", "10011"];

export class Wall {
  state: WallState = { bars: [], mine: -1, hot: -1, idle: null };
  /** Votes each window stands for: 1 unless the block runs out of windows. */
  onScale: ((per: number) => void) | null = null;

  private g: CanvasRenderingContext2D;
  private lo = document.createElement("canvas");
  private lg: CanvasRenderingContext2D;
  private wall = document.createElement("canvas");
  private front = document.createElement("canvas");
  private shown: number[] = [];
  private crowd: [number, number, number, number][] = [];
  private noise = new Float32Array(0);
  private key = "";
  private C = 0;
  private R = 0;
  private x = 0;
  private h = 0;
  private W = 0;
  private H = 0;
  private D = 1;
  private per = 0;
  private raf = 0;
  private prev = 0;
  private t = 0;
  private cheerAt = -99;
  private calm = matchMedia("(prefers-reduced-motion: reduce)");
  private seen = true;
  private io: IntersectionObserver;
  private ro: ResizeObserver;

  constructor(
    private cv: HTMLCanvasElement,
    private band: HTMLElement,
    private face: string,
  ) {
    this.g = cv.getContext("2d")!;
    this.lg = this.lo.getContext("2d", { willReadFrequently: true })!;
    this.io = new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      this.kick();
    });
    this.io.observe(cv);
    this.ro = new ResizeObserver(() => this.kick());
    this.ro.observe(cv);
    this.ro.observe(band);
    document.addEventListener("visibilitychange", this.kick);
    this.kick();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.io.disconnect();
    this.ro.disconnect();
    document.removeEventListener("visibilitychange", this.kick);
  }

  set(state: WallState) {
    this.state = state;
    this.kick();
  }

  /** A light runs up the voter's film when their vote lands. */
  cheer() {
    this.cheerAt = this.t;
    this.kick();
  }

  redraw() {
    this.kick();
  }

  private kick = () => {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  };

  private tick = (ms: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, (ms - this.prev) / 1000 || 0);
    this.prev = ms;
    if (document.hidden || !this.seen) return;
    this.t += dt;
    const still = this.calm.matches;
    this.shown = this.state.bars.map((b, i) => {
      const was = this.shown[i] ?? 0;
      return still || Math.abs(b.votes - was) < 0.6 ? b.votes : was + (b.votes - was) * Math.min(1, dt * 3.2);
    });
    this.size();
    if (this.C) this.draw();
    if (!still) this.kick();
  };

  /** Width of one film's block of windows, and the space between blocks. */
  private plan(C: number, R: number, per: number): [number, number] {
    const m = Math.max(1, this.state.bars.length);
    const wide = Math.floor((C - (C > 90 ? 18 : 4) - m * 2) / m);
    if (C < 90) return [wide, 3];
    const tallest = Math.max(1, ...this.state.bars.map((b) => b.votes)) / per;
    const w = Math.min(wide, Math.max(Math.round(wide * 0.62), Math.ceil(tallest / (R * 0.42))));
    return [w, w < wide ? Math.round(C * 0.04) : 3];
  }

  private size() {
    const W = this.cv.clientWidth;
    const H = this.cv.clientHeight;
    const D = Math.min(devicePixelRatio || 1, 2);
    const band = this.band.offsetHeight;
    const top = Math.max(1, ...this.state.bars.map((b) => b.votes));
    const key = [W, H, D, band, this.state.bars.length, Math.ceil(top / 50)].join();
    if (key === this.key || !W || H - band < 160) return;
    this.key = key;
    Object.assign(this, { W, H, D });
    this.cv.width = W * D;
    this.cv.height = H * D;
    const phone = W < 760;
    this.x = phone ? 0 : Math.round(W * 0.045);
    this.h = H - band - TOP;
    let C = phone ? 74 : W < 1000 ? 100 : 118;
    let R = 0;
    let per = 1;
    // Enough windows for every vote, plus the number standing on top of them.
    const fits = () => Math.ceil(top / per / this.plan(C, R, per)[0]) <= R - 17;
    const rows = () => Math.max(26, Math.round(this.h / (((W - this.x * 2) / C) * 1.12)));
    for (R = rows(); C < (phone ? 128 : 226) && (!fits() || (!phone && R < 58)); R = rows()) C += 6;
    while (!fits()) per++;
    this.C = C;
    this.R = R;
    this.lo.width = C;
    this.lo.height = R;
    if (per !== this.per) this.onScale?.(per);
    this.per = per;
    this.noise = Float32Array.from({ length: C * R }, seeded(91));
    this.paint();
  }

  /** Everything that does not move: sky, roof, wall with holes in it, palms, crowd positions. */
  private paint() {
    const { W, H, D, C, R, x, h } = this;
    const y = TOP;
    const r = seeded(91);
    const cw = (W - x * 2) / C;
    const ch = h / R;
    const g = this.wall.getContext("2d")!;
    this.wall.width = W * D;
    this.wall.height = H * D;
    g.scale(D, D);
    g.fillStyle = "#151029";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#fbf3e4";
    for (let i = 0; i < W / 14; i++) {
      g.globalAlpha = 0.25 + r() * 0.6;
      const s = r() < 0.12 ? 2.4 : 1.3;
      g.fillRect(r() * W, r() * y * 1.05, s, s);
    }
    g.globalAlpha = 1;
    const base = y - 7;
    const span = W - x * 2;
    const tank = (tx: number, s: number) => {
      g.fillStyle = "#33285a";
      g.beginPath();
      g.roundRect(tx, base - 25 * s, 26 * s, 26 * s, [5 * s, 5 * s, 0, 0]);
      g.rect(tx + 7 * s, base - 29 * s, 12 * s, 5 * s);
      g.fill();
      g.strokeStyle = "#1d1638";
      g.lineWidth = 1.4;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        g.moveTo(tx + 1, base - i * 6 * s);
        g.lineTo(tx + 26 * s - 1, base - i * 6 * s);
        g.stroke();
      }
    };
    tank(x + span * 0.1, 1);
    tank(x + span * 0.1 + 32, 0.84);
    tank(x + span * 0.8, 1.05);
    if (W > 760) {
      tank(x + span * 0.52, 0.9);
      tank(x + span * 0.8 + 34, 0.9);
    }
    g.strokeStyle = "#33285a";
    g.lineWidth = 2;
    const ax = x + span * 0.36;
    g.beginPath();
    g.moveTo(ax, base);
    g.lineTo(ax, base - 34);
    for (let i = 0; i < 4; i++) {
      g.moveTo(ax - 11 + i * 2, base - 32 + i * 6);
      g.lineTo(ax + 11 - i * 2, base - 32 + i * 6);
    }
    g.stroke();
    const l = x + span * 0.62;
    const q = Math.min(130, span * 0.13);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(l, base);
    g.lineTo(l, base - 24);
    g.quadraticCurveTo(l + q / 2, base - 16, l + q, base - 24);
    g.lineTo(l + q, base);
    g.stroke();
    ["#ff5a36", "#fbf3e4", "#4db5ff", "#ffc65c"].forEach((c, i) => {
      g.fillStyle = c;
      g.globalAlpha = 0.8;
      g.fillRect(l + q * (0.14 + i * 0.2), base - 20 + (i % 2), q * 0.11, 10 + (i % 3) * 2);
    });
    g.globalAlpha = 1;
    g.fillStyle = "#0d0919";
    g.fillRect(x - 5, y - 7, span + 10, h + 12);
    g.fillStyle = "#2a2146";
    g.fillRect(x - 8, y - 9, span + 16, 4);
    g.fillStyle = "#1b1431";
    for (let i = 0; i < R; i++) g.fillRect(x - 5, y + (i + 1) * ch - ch * 0.13, span + 10, Math.max(1, ch * 0.1));
    for (let j = 0; j < R; j++)
      for (let i = 0; i < C; i++) g.clearRect(x + i * cw + cw * 0.15, y + j * ch + ch * 0.14, cw * 0.7, ch * 0.66);
    if (cw > 6) {
      g.fillStyle = "#0d0919";
      for (let i = 0; i < C; i++) g.fillRect(x + (i + 0.5) * cw - 0.5, y, 1, h);
    }

    const k = this.front.getContext("2d")!;
    this.front.width = W * D;
    this.front.height = H * D;
    k.scale(D, D);
    const gy = y + h;
    k.fillStyle = "#0b0818";
    k.fillRect(0, gy + 6, W, H);
    const palm = (px: number, ht: number, lean: number, s: number) => {
      k.strokeStyle = k.fillStyle = "#07050f";
      k.lineWidth = 9 * s;
      k.lineCap = "round";
      const tx = px + lean;
      const ty = gy + 20 - ht;
      k.beginPath();
      k.moveTo(px, gy + 40);
      k.quadraticCurveTo(px + lean * 0.1, gy - ht * 0.5, tx, ty);
      k.stroke();
      for (let i = 0; i < 9; i++) {
        const a = -2.95 + i * 0.36 + Math.sin(i * 7) * 0.07;
        const L = (74 + (i % 3) * 14) * s;
        const ex = tx + Math.cos(a) * L;
        const ey = ty + Math.sin(a) * L * 0.5 + L * 0.42;
        const mx = tx + Math.cos(a) * L * 0.6;
        const my = ty + Math.sin(a) * L * 0.85;
        k.beginPath();
        k.moveTo(tx, ty - 3);
        k.quadraticCurveTo(mx, my - 8 * s, ex, ey);
        k.quadraticCurveTo(mx, my + 15 * s, tx, ty + 5);
        k.fill();
      }
    };
    if (W >= 1000) {
      palm(W * 0.018, h * 0.72, 14, 1.05);
      palm(W * 0.06, h * 0.42, -20, 0.8);
      palm(W * 0.984, h * 0.6, -10, 1);
      palm(W * 0.945, h * 0.34, 18, 0.72);
    } else if (W >= 700) {
      palm(W * 0.012, h * 0.5, -8, 0.72);
      palm(W * 0.985, h * 0.4, 8, 0.7);
    }
    const c = seeded(17);
    this.crowd = [];
    for (let row = 0; row < 2; row++)
      for (let px = row * 17 - 10; px < W + 20; px += (W < 760 ? 30 : 38) + c() * 20)
        this.crowd.push([px, gy + 8 + row * 15 + c() * 5, (W < 760 ? 8.5 : 10.5) + c() * 2.5, row]);
  }

  /** Draws text so its ink fills the box exactly. */
  private word(s: string, x: number, y: number, w: number, h: number) {
    const g = this.lg;
    const m = g.measureText(s);
    g.save();
    g.translate(x, y);
    g.scale(w / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
    g.fillText(s, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    g.restore();
  }

  private draw() {
    const { C, R, per, lg, noise, t, W, H, D, x, h, g } = this;
    const { bars, mine, hot, idle } = this.state;
    const y = TOP;
    lg.clearRect(0, 0, C, R);
    lg.font = `100px ${this.face}, "Arial Black", sans-serif`;
    lg.textAlign = "left";
    lg.textBaseline = "alphabetic";
    if (idle) {
      const m = lg.measureText(idle);
      const bw = m.width;
      const bh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const w = Math.min(C * 0.8, ((R * 0.6) / bh) * bw * 1.1);
      const th = Math.min(R * 0.6, (w / bw) * bh * 1.5);
      lg.fillStyle = "#ffc65c";
      this.word(idle, Math.round((C - w) / 2), Math.round((R - th) / 2), Math.round(w), Math.round(th));
    } else {
      const [w, gap] = this.plan(C, R, per);
      const x0 = Math.floor((C - w * bars.length - (bars.length - 1) * gap) / 2);
      const total = this.state.people ?? bars.reduce((a, b) => a + b.votes, 0); // percent of people, when one person can pick several films
      const cheer = (t - this.cheerAt) / 1.3;
      bars.forEach((b, i) => {
        const n = Math.round((this.shown[i] ?? 0) / per);
        const bx = x0 + i * (w + gap);
        const full = Math.floor(n / w);
        lg.globalAlpha = b.dim ? 0.42 : hot >= 0 && hot !== i ? 0.5 : 1;
        lg.fillStyle = b.color;
        lg.fillRect(bx, R - full, w, full);
        lg.fillRect(bx, R - full - 1, n % w, 1);
        if ((mine === i || (Array.isArray(mine) && mine.includes(i))) && n) {
          if (cheer >= 0 && cheer < 1) {
            lg.fillStyle = "#fff";
            lg.fillRect(bx, R - 1 - Math.floor(cheer * (full + 1)), w, 2);
          }
          const p = n - 1;
          lg.fillStyle = this.calm.matches || Math.sin(t * 5) > -0.4 ? "#fff" : b.color;
          lg.fillRect(clamp(bx + (p % w) - 1, bx, bx + w - 3), R - 2 - Math.floor(p / w), 3, 2);
        }
        const s = String(total ? Math.round((b.votes / total) * 100) : 0);
        const pw = Math.max(5, Math.round(w * 0.2));
        const dw = w - pw - 2;
        // Sized for two digits, so every film's number is the same height.
        const m = lg.measureText(s.length > 2 ? s : "00");
        const ratio = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft);
        const nh = Math.max(7, Math.min(Math.round(dw * ratio * (C < 90 ? 1.9 : 1.3)), R - full - 6, Math.round(R * 0.36)));
        const nw = Math.min(dw, Math.round(((nh / ratio) * 1.05 * Math.max(1, s.length)) / Math.max(2, s.length)));
        const ny = R - full - 3 - nh;
        const e = Math.max(1, Math.floor(pw / 5));
        lg.fillStyle = "#fff3d6";
        this.word(s, bx, ny, nw, nh);
        PERCENT.forEach((line, a) => [...line].forEach((v, c) => v === "1" && lg.fillRect(bx + nw + 2 + c * e, ny + a * e, e, e)));
      });
      lg.globalAlpha = 1;
    }

    const im = lg.getImageData(0, 0, C, R);
    const o = im.data;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (let c = 0; c < C * R; c++) {
      const p = c * 4;
      const v = noise[c];
      const a = clamp((o[p + 3] / 255 - 0.22) / 0.56);
      const k = (0.84 + v * 0.22) * a;
      o[p] = (31 + v * 9) * (1 - a) + o[p] * k;
      o[p + 1] = (24 + v * 7) * (1 - a) + o[p + 1] * k;
      o[p + 2] = (54 + v * 14) * (1 - a) + o[p + 2] * k;
      o[p + 3] = 255;
      sr += o[p];
      sg += o[p + 1];
      sb += o[p + 2];
    }
    lg.putImageData(im, 0, 0);
    g.setTransform(D, 0, 0, D, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.lo, x, y, W - x * 2, h);
    g.drawImage(this.wall, 0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.2;
    g.drawImage(this.lo, x, y, W - x * 2, h);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.drawImage(this.front, 0, 0, W, H);
    // The crowd is lit by whatever is on the wall.
    const n = C * R;
    const lit = (s: number) => Math.min(255, (s / n) * 1.5) | 0;
    const rim = `rgb(${lit(sr)},${lit(sg)},${lit(sb)})`;
    for (const [px, py, s, row] of this.crowd) {
      for (const [dy, fill] of [[0, rim], [2.4, row ? "#0b0818" : "#120c22"]] as const) {
        g.beginPath();
        g.arc(px, py + dy, s, 0, 7);
        g.moveTo(px - s * 1.9, py + s * 3.4 + dy);
        g.quadraticCurveTo(px - s * 1.8, py + s * 1.05 + dy, px, py + s * 1.05 + dy);
        g.quadraticCurveTo(px + s * 1.8, py + s * 1.05 + dy, px + s * 1.9, py + s * 3.4 + dy);
        g.fillStyle = fill;
        g.fill();
      }
    }
    g.fillStyle = "#0b0818";
    g.fillRect(0, y + h + 46, W, H);
  }
}
