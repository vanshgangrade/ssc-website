"use client";

import { useEffect, useRef, useState } from "react";
import type { Clip } from "./clips";

const COLS = 32;
const ROWS = 48;
const S = 14; // canvas pixels per brick
const W = COLS * S;
const H = ROWS * S;
const N = COLS * ROWS;

/** One sheet of studs, all shadow and highlight, laid over flat colours to turn them into bricks. */
let sheet: HTMLCanvasElement | null = null;
function studs() {
  if (sheet) return sheet;
  sheet = document.createElement("canvas");
  sheet.width = W;
  sheet.height = H;
  const g = sheet.getContext("2d")!;
  for (let i = 0; i < N; i++) {
    const x = (i % COLS) * S;
    const y = Math.floor(i / COLS) * S;
    const dot = (dx: number, dy: number, fill: string) => {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(x + S / 2 + dx, y + S / 2 + dy, S * 0.33, 0, 7);
      g.fill();
    };
    g.fillStyle = "#0000001f";
    g.fillRect(x, y, S, S);
    g.fillStyle = "#0000004d";
    g.fillRect(x, y + S - 1.2, S, 1.2);
    g.fillRect(x + S - 1.2, y, 1.2, S);
    dot(1, 1.3, "#00000059");
    dot(0, 0, "#ffffff2e");
    g.strokeStyle = "#ffffff4d";
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(x + S / 2, y + S / 2, S * 0.28, 3.3, 4.9);
    g.stroke();
  }
  return sheet;
}

/**
 * A film in studded bricks, lit from behind by its own colours, built brick by brick when it comes
 * into view. With a clip, the bricks play it on a loop. With only a poster, the bricks lift off
 * again and leave the real poster, unless `keep` is set. `now` skips waiting to be on screen.
 */
export default function Mosaic({ poster, clip, alt, keep, now = false }: { poster?: string; clip?: Clip; alt: string; keep: boolean; now?: boolean }) {
  const root = useRef<HTMLSpanElement>(null);
  const bricks = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const at = useRef({ built: 0, lifted: 0 });
  const [failed, setFailed] = useState(false);
  const src = clip && !failed ? clip.src : poster;
  const moving = !!clip && !failed;
  const focus = clip?.x ?? 0.5;

  useEffect(() => {
    const cv = bricks.current;
    const host = root.current;
    const light = glow.current?.getContext("2d");
    if (!src || !cv || !host || !light) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stay = keep || moving;
    const g = cv.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    const tiny = document.createElement("canvas");
    tiny.width = COLS;
    tiny.height = ROWS;
    const t = tiny.getContext("2d")!;
    t.imageSmoothingQuality = "high";
    t.filter = "saturate(1.3) contrast(1.12) brightness(1.1)";
    const order = Float32Array.from({ length: N }, (_, i) => (1 - Math.floor(i / COLS) / ROWS) * 0.72 + Math.random() * 0.28);
    let loaded = false;
    let shown = now;
    let started = now;
    let raf = 0;
    let prev = 0;
    let sampled = -1;
    let video: HTMLVideoElement | null = null;

    // Crop to 2:3 around the focus, then shrink to one pixel per brick.
    const sample = (from: CanvasImageSource, fw: number, fh: number) => {
      const w = Math.min(fw, (fh * 2) / 3);
      const h = (w * 3) / 2;
      t.drawImage(from, clampTo(fw * focus - w / 2, fw - w), (fh - h) / 2, w, h, 0, 0, COLS, ROWS);
      light.filter = "saturate(1.8) brightness(1.25)";
      light.drawImage(tiny, 0, 0, 8, 12);
      loaded = true;
    };

    const draw = () => {
      const { built, lifted } = at.current;
      g.clearRect(0, 0, W, H);
      if (built >= 1 && lifted <= 0) {
        g.drawImage(tiny, 0, 0, W, H);
        g.drawImage(studs(), 0, 0);
      } else
        for (let i = 0; i < N; i++) {
          const age = built * 1.12 - order[i];
          if (age <= 0 || lifted * 1.02 > order[i]) continue;
          const c = i % COLS;
          const r = Math.floor(i / COLS);
          const y = r * S - Math.max(0, 1 - age / 0.12) * S * 2.2; // drops into place
          g.drawImage(tiny, c, r, 1, 1, c * S, y, S, S);
          g.drawImage(studs(), c * S, r * S, S, S, c * S, y, S, S);
        }
      host.classList.toggle("ready", built >= 1 && !moving);
    };

    const step = (ms: number) => {
      raf = 0;
      const dt = Math.min(0.05, (ms - prev) / 1000 || 0);
      prev = ms;
      const s = at.current;
      const goal = stay ? 0 : 1;
      const settled = s.built >= 1 && s.lifted === goal;
      if (calm) {
        s.built = 1;
        s.lifted = goal;
      } else if (s.built < 1) s.built = Math.min(1, s.built + dt / 1.1);
      else s.lifted = stay ? Math.max(0, s.lifted - dt / 0.8) : Math.min(1, s.lifted + dt / 0.9);
      let fresh = false;
      if (video && video.readyState > 1 && ms - sampled > 60) {
        sample(video, video.videoWidth, video.videoHeight);
        sampled = ms;
        fresh = true;
      }
      if (fresh || !settled) draw();
      if ((video && !calm && shown) || s.built < 1 || s.lifted !== goal) raf = requestAnimationFrame(step);
    };
    const start = () => {
      if (loaded && started && !raf) raf = requestAnimationFrame(step);
    };

    if (moving) {
      video = document.createElement("video");
      Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "auto" });
      video.onloadeddata = () => {
        if (video) sample(video, video.videoWidth, video.videoHeight);
        start();
      };
      video.onerror = () => setFailed(true);
    } else {
      const img = new Image();
      img.onload = () => {
        sample(img, img.naturalWidth, img.naturalHeight);
        start();
      };
      img.src = src;
    }
    // Clips load only when their film is about to be seen, and stop when it is not.
    const look = () => {
      if (!video) return;
      if (shown && !video.src) video.src = src;
      if (shown && !calm) video.play().catch(() => {});
      else video.pause();
    };
    const io = new IntersectionObserver(
      ([e]) => {
        shown = e.isIntersecting;
        started = started || shown;
        // On data saver or 2G the poster stands in for the clip.
        const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        if (video && (net?.saveData || /2g/.test(net?.effectiveType ?? ""))) return setFailed(true);
        look();
        start();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(host);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      if (video) {
        video.onerror = null;
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [src, moving, focus, keep, now]);

  return (
    <span className="hb-lit" ref={root}>
      <canvas className="hb-glow" ref={glow} width={8} height={12} aria-hidden="true" />
      <span className="hb-poster" role="img" aria-label={alt || undefined} aria-hidden={!alt || undefined}>
        {poster && !moving && (
          // eslint-disable-next-line @next/next/no-img-element -- posters are data: URIs, which next/image can't optimize
          <img src={poster} alt="" />
        )}
        <canvas ref={bricks} width={W} height={H} aria-hidden="true" />
      </span>
    </span>
  );
}

const clampTo = (v: number, max: number) => Math.min(max, Math.max(0, v));
