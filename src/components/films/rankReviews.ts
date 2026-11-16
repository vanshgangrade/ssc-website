import type { ReviewDTO } from "@/lib/films";

// "Reviews first" ordering: the reviews someone should read to get a feel for the film, best first.
//
// 1. Each written review gets a quality score from how much it actually says (length with
//    diminishing returns, word variety, no low-effort filler), how people reacted to it
//    (likes and replies, smoothed so one like doesn't dominate), whether the writer saw it at
//    the screening, and a small freshness nudge. Spoiler-tagged reviews drop a little, since
//    they start hidden.
// 2. The list is then built greedily so the top of the page mirrors the overall opinion:
//    ratings fall into loved (8-10) / mixed (5-7) / disliked (1-4), and at each step the
//    bucket furthest below its real share gets a boost. If 70% loved it and 30% didn't, the
//    first few reviews show both sides in roughly that ratio instead of ten raves in a row.
// 3. Rating-only entries follow, newest first.

type Bucket = "loved" | "mixed" | "disliked";

function bucketOf(rating: number): Bucket {
  if (rating >= 8) return "loved";
  if (rating >= 5) return "mixed";
  return "disliked";
}

const FILLER = /^(good|great|nice|ok|okay|bad|awesome|amazing|mid|meh|loved it|must watch|worth it|superb|boring|average)[\s.!]*(movie|film)?[\s.!]*$/i;

function substance(text: string): number {
  const len = text.length;
  // Climbs quickly up to a few sentences, then flattens: a 1500-char essay isn't 5x a good 300-char take.
  const lengthScore = Math.min(1, Math.log1p(len / 30) / Math.log1p(500 / 30));

  const words = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  if (words.length === 0) return 0;
  const variety = new Set(words).size / words.length; // repeated "best best best" scores low
  const varietyScore = words.length < 8 ? 0.6 : Math.min(1, variety / 0.6);

  let penalty = 1;
  if (FILLER.test(text)) penalty *= 0.3;
  if (/(.)\1{4,}/u.test(text)) penalty *= 0.8; // "sooooooo gooood"
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (letters.length > 20 && letters === letters.toUpperCase()) penalty *= 0.7; // ALL CAPS

  return lengthScore * (0.7 + 0.3 * varietyScore) * penalty;
}

function engagement(r: ReviewDTO): number {
  // log scale so 3 likes vs 0 matters more than 40 vs 37
  return Math.log1p(r.likes + 1.5 * r.commentCount) / Math.log1p(20);
}

function freshness(createdAt: string, now: number): number {
  const days = (now - new Date(createdAt).getTime()) / 86_400_000;
  return Math.exp(-Math.max(0, days) / 30); // fades over about a month
}

function quality(r: ReviewDTO, now: number): number {
  let score = 0.55 * substance(r.body.trim()) + 0.3 * Math.min(1, engagement(r)) + 0.08 * freshness(r.createdAt, now);
  if (r.atScreening) score += 0.07;
  if (r.spoiler) score *= 0.85;
  return score;
}

// Freshness is measured against the newest review, not the clock, so the server render and the
// browser's hydration produce exactly the same order.
export function rankReviews(list: ReviewDTO[]): ReviewDTO[] {
  const now = list.reduce((m, r) => Math.max(m, new Date(r.createdAt).getTime()), 0);
  const written = list.filter((r) => r.body.trim());
  const ratingsOnly = list.filter((r) => !r.body.trim()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (written.length < 3) {
    return [...written.sort((a, b) => quality(b, now) - quality(a, now)), ...ratingsOnly];
  }

  // Real opinion split, from every rating (written or not).
  const share: Record<Bucket, number> = { loved: 0, mixed: 0, disliked: 0 };
  for (const r of list) share[bucketOf(r.rating)] += 1 / list.length;

  const pool = written.map((r) => ({ r, q: quality(r, now), b: bucketOf(r.rating) }));
  const shown: Record<Bucket, number> = { loved: 0, mixed: 0, disliked: 0 };
  const out: ReviewDTO[] = [];

  while (pool.length) {
    const n = out.length + 1;
    let best = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const { q, b } = pool[i];
      // How far this side of the opinion is below its fair share if we picked it now.
      const deficit = share[b] - shown[b] / n;
      const s = q + 0.35 * deficit;
      if (s > bestScore) {
        bestScore = s;
        best = i;
      }
    }
    const [pick] = pool.splice(best, 1);
    shown[pick.b] += 1;
    out.push(pick.r);
  }
  return [...out, ...ratingsOnly];
}
