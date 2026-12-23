"use client";

import { useEffect, useRef, useState } from "react";
import type { Clip } from "./clips";

const COLS = 88;
const ROWS = 132;
const S = 6; // canvas pixels per window
const W = COLS * S;
const H = ROWS * S;

/** The wall between the windows: laid over flat colours it turns them into the lit block next door. */
let sheet: HTMLCanvasElement | null = null;
function frames() {
  if (sheet) return sheet;
  sheet = document.createElement("canvas");
  sheet.width = W;
  sheet.height = H;
  const g = sheet.getContext("2d")!;
  g.fillStyle = "#0d091980";
  for (let c = 0; c < COLS; c++) g.fillRect(c * S + S - 1, 0, 1, H);
  for (let r = 0; r < ROWS; r++) g.fillRect(0, r * S + S - 1, W, 1);
  return sheet;
}

/**
 * A film. With a clip, a wall of small windows plays it on a loop. Without one, or if the clip
 * can't load, it is simply the poster.
 */
export default function Lit({ poster, clip, alt }: { poster?: string; clip?: Clip; alt: string }) {
  const root = useRef<HTMLSpanElement>(null);
  const panes = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const moving = !!clip && !failed;

  useEffect(() => {
    const cv = panes.current;
    const host = root.current;
    if (!moving || !cv || !host) return;
    const g = cv.getContext("2d")!;
    const tiny = document.createElement("canvas");
    tiny.width = COLS;
    tiny.height = ROWS;
    const t = tiny.getContext("2d")!;
    t.imageSmoothingQuality = "high";
    t.filter = "saturate(1.15) contrast(1.06) brightness(1.12)";

    // Shrink part of a picture to one pixel per window, then blow it up again.
    const show = (from: CanvasImageSource, x: number, y: number, w: number, h: number) => {
      t.drawImage(from, x, y, w, h, 0, 0, COLS, ROWS);
      g.imageSmoothingEnabled = false;
      g.drawImage(tiny, 0, 0, W, H);
      g.drawImage(frames(), 0, 0);
      cv.classList.add("on");
    };

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let source: { load(): void; play(): void; pause(): void; draw(ms: number): void; drop(): void };
    if ("sheet" in clip) {
      const img = new Image();
      let ready = false;
      let shown = -1;
      const draw = (ms: number) => {
        const i = Math.floor((ms / 1000) * clip.fps) % clip.count;
        if (!ready || i === shown) return;
        shown = i;
        const w = img.naturalWidth / clip.cols;
        const h = img.naturalHeight / Math.ceil(clip.count / clip.cols);
        show(img, (i % clip.cols) * w, Math.floor(i / clip.cols) * h, w, h);
      };
      img.onload = () => {
        ready = true;
        draw(0);
      };
      img.onerror = () => setFailed(true);
      source = {
        load: () => {
          if (!img.src) img.src = clip.sheet;
        },
        play: () => {},
        pause: () => {},
        draw,
        drop: () => {
          img.onload = img.onerror = null;
        },
      };
    } else {
      const video = document.createElement("video");
      Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "auto" });
      let last = -99;
      const draw = (ms: number) => {
        if (ms - last < 45 || video.readyState < 2) return;
        last = ms;
        // Crop to 2:3 around the focus.
        const [fw, fh] = [video.videoWidth, video.videoHeight];
        const w = Math.min(fw, (fh * 2) / 3);
        const h = (w * 3) / 2;
        show(video, Math.min(fw - w, Math.max(0, fw * clip.x - w / 2)), (fh - h) / 2, w, h);
      };
      video.onloadeddata = () => draw(performance.now());
      video.onerror = () => setFailed(true);
      source = {
        load: () => {
          if (!video.src) video.src = clip.src;
        },
        play: () => void video.play().catch(() => {}),
        pause: () => video.pause(),
        draw,
        drop: () => {
          video.onerror = null;
          video.pause();
          video.removeAttribute("src");
          video.load();
        },
      };
    }

    let raf = 0;
    const step = (ms: number) => {
      raf = requestAnimationFrame(step);
      source.draw(ms);
    };
    // Clips load only when their film is about to be seen, and stop when it is not.
    const io = new IntersectionObserver(
      ([e]) => {
        cancelAnimationFrame(raf);
        if (!e.isIntersecting) return source.pause();
        // On data saver or 2G the poster stands in for the clip.
        const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        if (net?.saveData || /2g/.test(net?.effectiveType ?? "")) return setFailed(true);
        source.load();
        if (calm) return;
        source.play();
        raf = requestAnimationFrame(step);
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(host);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      source.drop();
    };
  }, [clip, moving]);

  return (
    <span className="hb-poster" ref={root} role="img" aria-label={alt || undefined} aria-hidden={!alt || undefined}>
      {moving ? (
        <canvas ref={panes} width={W} height={H} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- already sized and cached for this page (/api/posters), or a data: URI in the admin preview
        poster && <img src={poster} alt="" loading="lazy" decoding="async" />
      )}
    </span>
  );
}
