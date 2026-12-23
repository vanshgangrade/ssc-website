// Short looping clips for the voting page. A film without one shows its poster instead.
// To add a clip: put a small, silent mp4 in public/club/clips/ and add a line here. `match` is
// looked for in the film's name on the ballot; `x` is the part to keep, 0 (left) to 1 (right).
export type Clip = { src: string; x: number };

const CLIPS: (Clip & { match: string })[] = [
  { match: "ramayana", src: "/club/clips/ramayana.mp4", x: 0.5 },
  { match: "catch me if you can", src: "/club/clips/catch.mp4", x: 0.5 },
  { match: "obsession", src: "/club/clips/obsession.mp4", x: 0.46 },
  { match: "drishyam", src: "/club/clips/drishyam.mp4", x: 0.5 },
  { match: "mirzapur", src: "/club/clips/mirzapur.mp4", x: 0.5 },
];

export const clipFor = (name: string): Clip | undefined => CLIPS.find((c) => name.toLowerCase().includes(c.match));
