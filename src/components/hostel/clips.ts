import type { SheetClip } from "@/lib/movies";

// Clips are uploaded at /admin. The ones below came with the site and are used when a film with a
// matching name has none of its own. `match` is looked for in the film's name; `x` is the part to keep, 0 (left) to 1 (right).
type VideoClip = { src: string; x: number };
export type Clip = VideoClip | SheetClip;

const CLIPS: (VideoClip & { match: string })[] = [
  { match: "ramayana", src: "/club/clips/ramayana.mp4", x: 0.5 },
  { match: "catch me if you can", src: "/club/clips/catch.mp4", x: 0.5 },
  { match: "obsession", src: "/club/clips/obsession.mp4", x: 0.46 },
  { match: "drishyam", src: "/club/clips/drishyam.mp4", x: 0.5 },
  { match: "mirzapur", src: "/club/clips/mirzapur.mp4", x: 0.5 },
  { match: "fight club", src: "/club/clips/fightclub.mp4", x: 0.5 },
  { match: "shawshank", src: "/club/clips/shawshank.mp4", x: 0.5 },
  { match: "shutter island", src: "/club/clips/shutterisland.mp4", x: 0.5 },
];

export const clipFor = (name: string): Clip | undefined => CLIPS.find((c) => name.toLowerCase().includes(c.match));
