import type { CSSProperties } from "react";
import { hash } from "./HostelBallot";

/** Where a vote is: on its way, or confirmed by the server. */
export type Phase = "sending" | "saved" | null;
export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** A fast reply still gets shown for this long, so people see their vote go. */
export const SENDING_MS = 1500;
export const SAVED_MS = 900;

const COLS = 11;
const ROWS = 5;

/** Covers the page while a vote is sent: windows flicker, then all light up once it is really saved. */
export default function Sending({ phase, colors }: { phase: Phase; colors: string[] }) {
  if (!phase) return null;
  return (
    <div className={`hb-send ${phase}`} role="status">
      <svg viewBox={`0 0 ${COLS * 10 - 3} ${ROWS * 14 - 4}`} shapeRendering="crispEdges" aria-hidden="true">
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const h = hash(`${i}w`) >>> 5;
          const style = { "--c": colors[h % colors.length] ?? "#ffc65c", animationDelay: `-${(h >>> 4) % 1600}ms`, transitionDelay: `${(i % COLS) * 28}ms` } as CSSProperties;
          return <rect key={i} x={(i % COLS) * 10} y={Math.floor(i / COLS) * 14} width={7} height={10} style={style} />;
        })}
      </svg>
      <p>{phase === "saved" ? "Vote saved" : "Sending your vote…"}</p>
    </div>
  );
}
