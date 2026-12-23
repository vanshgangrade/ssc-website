"use client";

import { useEffect, useRef, useState } from "react";
import type { Clip } from "./clips";

const COLS = 44;
const ROWS = 66;
const S = 12; // canvas pixels per window
const W = COLS * S;
const H = ROWS * S;
const N = COLS * ROWS;

/** The wall between the windows: laid over flat colours it turns them into the lit block next door. */
let sheet: HTMLCanvasElement | null = null;
function frames() {
  if (sheet) return sheet;
  sheet = document.createElement("canvas");
  sheet.width = W;
  sheet.height = H;
  const g = sheet.getContext("2d")!;
  g.fillStyle = "#0d0919b8";
  for (let c = 0; c < COLS; c++) g.fillRect(c * S + S - 2, 0, 2, H);
  for (let r = 0; r < ROWS; r++) g.fillRect(0, r * S + S - 2, W, 2);
  return sheet;
}

/**
 * A film on a wall of windows, which come on one by one when it is scrolled to.
 * With a clip, the windows play it on a loop. With only a poster, they clear to show the real
 * poster, unless `keep` is set. `now` skips waiting to be on screen.
 */
export default function Lit({ poster, clip, alt, keep, now = false }: { poster?: string; clip?: Clip; alt: string; keep: boolean; now?: boolean }) {
  const root = useRef<HTMLSpanElement>(null);
  const panes = useRef<HTMLCanvasElement>(null);
  const at = useRef({ built: 0, lifted: 0 });
  const [failed, setFailed] = useState(false);
  const src = clip && !failed ? clip.src : poster;
  const moving = !!clip && !failed;
  const focus = clip?.x ?? 0.5;

  useEffect(() => {
    const cv = panes.current;
    const host = root.current;
    if (!src || !cv || !host) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stay = keep || moving;
    const g = cv.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    const tiny = document.createElement("canvas");
    tiny.width = COLS;
    tiny.height = ROWS;
    const t = tiny.getContext("2d")!;
    t.imageSmoothingQuality = "high";
    t.filter = "saturate(1.3) contrast(1.15) brightness(1.18)";
    const order = Float32Array.from({ length: N }, () => Math.random() * 0.99);
    let loaded = false;
    let shown = now;
    let started = now;
    let raf = 0;
    let prev = 0;
    let sampled = -1;
    let video: HTMLVideoElement | null = null;

    // Crop to 2:3 around the focus, then shrink to one pixel per window.
    const sample = (from: CanvasImageSource, fw: number, fh: number) => {
      const w = Math.min(fw, (fh * 2) / 3);
      const h = (w * 3) / 2;
      t.drawImage(from, clampTo(fw * focus - w / 2, fw - w), (fh - h) / 2, w, h, 0, 0, COLS, ROWS);
      loaded = true;
    };

    const draw = () => {
      const { built, lifted } = at.current;
      g.clearRect(0, 0, W, H);
      if (built >= 1 && lifted <= 0) {
        g.drawImage(tiny, 0, 0, W, H);
        g.drawImage(frames(), 0, 0);
      } else
        for (let i = 0; i < N; i++) {
          if (built <= order[i] || lifted * 1.02 > order[i]) continue;
          const c = i % COLS;
          const r = Math.floor(i / COLS);
          const y = r * S;
          g.drawImage(tiny, c, r, 1, 1, c * S, y, S, S);
          g.drawImage(frames(), c * S, y, S, S, c * S, y, S, S);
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
      <span className="hb-poster" role="img" aria-label={alt || undefined} aria-hidden={!alt || undefined}>
        {poster && !moving && (
          // eslint-disable-next-line @next/next/no-img-element -- posters are data: URIs, which next/image can't optimize
          <img src={poster} alt="" />
        )}
        <canvas ref={panes} width={W} height={H} aria-hidden="true" />
      </span>
    </span>
  );
}

const clampTo = (v: number, max: number) => Math.min(max, Math.max(0, v));
