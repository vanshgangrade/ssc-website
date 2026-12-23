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
 * can't load, it is simply the poster, or the poster in windows when `pixels` is set.
 */
export default function Lit({ poster, clip, alt, pixels = false }: { poster?: string; clip?: Clip; alt: string; pixels?: boolean }) {
  const root = useRef<HTMLSpanElement>(null);
  const panes = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const moving = !!clip && !failed;
  const inWindows = moving || pixels;
  const src = moving ? clip.src : poster;
  const focus = clip?.x ?? 0.5;

  useEffect(() => {
    const cv = panes.current;
    const host = root.current;
    if (!src || !cv || !host) return;
    const g = cv.getContext("2d")!;
    const tiny = document.createElement("canvas");
    tiny.width = COLS;
    tiny.height = ROWS;
    const t = tiny.getContext("2d")!;
    t.imageSmoothingQuality = "high";
    t.filter = "saturate(1.15) contrast(1.06) brightness(1.12)";

    // Crop to 2:3 around the focus, shrink to one pixel per window, then blow it up again.
    const show = (from: CanvasImageSource, fw: number, fh: number) => {
      const w = Math.min(fw, (fh * 2) / 3);
      const h = (w * 3) / 2;
      const x = Math.min(fw - w, Math.max(0, fw * focus - w / 2));
      t.drawImage(from, x, (fh - h) / 2, w, h, 0, 0, COLS, ROWS);
      g.imageSmoothingEnabled = false;
      g.drawImage(tiny, 0, 0, W, H);
      g.drawImage(frames(), 0, 0);
      cv.classList.add("on");
    };

    if (!moving) {
      const img = new Image();
      img.onload = () => show(img, img.naturalWidth, img.naturalHeight);
      img.src = src;
      return () => {
        img.onload = null;
      };
    }

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const video = document.createElement("video");
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "auto" });
    let raf = 0;
    let last = 0;
    let seen = false;
    const step = (ms: number) => {
      raf = seen && !calm ? requestAnimationFrame(step) : 0;
      if (ms - last < 45 || video.readyState < 2) return;
      last = ms;
      show(video, video.videoWidth, video.videoHeight);
    };
    video.onloadeddata = () => show(video, video.videoWidth, video.videoHeight);
    video.onerror = () => setFailed(true);
    // Clips load only when their film is about to be seen, and stop when it is not.
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        // On data saver or 2G the poster stands in for the clip.
        const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        if (net?.saveData || /2g/.test(net?.effectiveType ?? "")) return setFailed(true);
        if (!seen) return video.pause();
        if (!video.src) video.src = src;
        if (calm) return;
        video.play().catch(() => {});
        if (!raf) raf = requestAnimationFrame(step);
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(host);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      video.onerror = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [src, moving, focus]);

  return (
    <span className="hb-poster" ref={root} role="img" aria-label={alt || undefined} aria-hidden={!alt || undefined}>
      {inWindows ? (
        <canvas ref={panes} width={W} height={H} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- posters are data: URIs, which next/image can't optimize
        poster && <img src={poster} alt="" />
      )}
    </span>
  );
}
