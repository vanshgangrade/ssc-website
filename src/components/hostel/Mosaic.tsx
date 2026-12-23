"use client";

import { useEffect, useRef } from "react";

const COLS = 30;
const ROWS = 45;
const S = 16; // canvas pixels per brick

/**
 * A film poster made of studded bricks, lit from behind by its own colours.
 * It is built brick by brick when it comes into view. Then, unless `keep` is set, the bricks
 * lift off again and leave the real poster. `now` skips waiting for it to be on screen.
 */
export default function Mosaic({ src, alt, keep, now = false }: { src: string | undefined; alt: string; keep: boolean; now?: boolean }) {
  const root = useRef<HTMLSpanElement>(null);
  const bricks = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const at = useRef({ built: 0, lifted: 0 });

  useEffect(() => {
    const cv = bricks.current;
    const host = root.current;
    if (!src || !cv || !host) return;
    const g = cv.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const order = Float32Array.from({ length: COLS * ROWS }, (_, i) => (1 - Math.floor(i / COLS) / ROWS) * 0.72 + Math.random() * 0.28);
    let px: Uint8ClampedArray | null = null;
    let raf = 0;
    let prev = 0;
    let seen = now;

    const draw = () => {
      if (!px) return;
      const { built, lifted } = at.current;
      g.clearRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < COLS * ROWS; i++) {
        const age = built * 1.12 - order[i];
        if (age <= 0 || lifted * 1.02 > order[i]) continue;
        const [r, gr, b] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
        const x = (i % COLS) * S;
        const y = Math.floor(i / COLS) * S - Math.max(0, 1 - age / 0.12) * S * 2.2; // drops into place
        const tone = (k: number, add = 0) => `rgb(${r * k + add},${gr * k + add},${b * k + add})`;
        g.fillStyle = tone(0.86);
        g.fillRect(x, y, S, S);
        g.fillStyle = tone(0.58);
        g.fillRect(x, y + S - 1.4, S, 1.4);
        g.fillRect(x + S - 1.4, y, 1.4, S);
        g.beginPath();
        g.arc(x + S / 2 + 1.1, y + S / 2 + 1.5, S * 0.33, 0, 7);
        g.fill();
        g.fillStyle = tone(1.04, 10);
        g.beginPath();
        g.arc(x + S / 2, y + S / 2, S * 0.33, 0, 7);
        g.fill();
        g.strokeStyle = tone(1.1, 58);
        g.lineWidth = 1.3;
        g.beginPath();
        g.arc(x + S / 2, y + S / 2, S * 0.28, 3.3, 4.9);
        g.stroke();
      }
      host.classList.toggle("ready", built >= 1);
    };

    const step = (ms: number) => {
      raf = 0;
      const dt = Math.min(0.05, (ms - prev) / 1000 || 0);
      prev = ms;
      const s = at.current;
      if (calm) {
        s.built = 1;
        s.lifted = keep ? 0 : 1;
      } else if (s.built < 1) s.built = Math.min(1, s.built + dt / 1.1);
      else s.lifted = keep ? Math.max(0, s.lifted - dt / 0.8) : Math.min(1, s.lifted + dt / 0.9);
      draw();
      if (s.built < 1 || s.lifted !== (keep ? 0 : 1)) raf = requestAnimationFrame(step);
    };
    const start = () => {
      if (px && seen && !raf) raf = requestAnimationFrame(step);
    };

    const img = new Image();
    img.onload = () => {
      // Crop to 2:3 like the poster itself, then shrink to one pixel per brick.
      const w = Math.min(img.naturalWidth, (img.naturalHeight * 2) / 3);
      const h = (w * 3) / 2;
      const from = [(img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h] as const;
      const tiny = document.createElement("canvas");
      tiny.width = COLS;
      tiny.height = ROWS;
      const t = tiny.getContext("2d", { willReadFrequently: true })!;
      t.imageSmoothingQuality = "high";
      t.filter = "saturate(1.3) contrast(1.12) brightness(1.08)";
      t.drawImage(img, ...from, 0, 0, COLS, ROWS);
      px = t.getImageData(0, 0, COLS, ROWS).data;
      const l = glow.current?.getContext("2d");
      if (l) {
        l.filter = "saturate(1.8) brightness(1.25)";
        l.drawImage(tiny, 0, 0, 8, 12);
      }
      start();
    };
    img.src = src;
    const io = new IntersectionObserver(
      ([e]) => {
        seen = seen || e.isIntersecting;
        start();
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(host);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [src, keep, now]);

  return (
    <span className="hb-lit" ref={root}>
      <canvas className="hb-glow" ref={glow} width={8} height={12} aria-hidden="true" />
      <span className="hb-poster">
        {src && (
          // eslint-disable-next-line @next/next/no-img-element -- posters are data: URIs, which next/image can't optimize
          <img src={src} alt={alt} />
        )}
        <canvas ref={bricks} width={COLS * S} height={ROWS * S} aria-hidden="true" />
      </span>
    </span>
  );
}
