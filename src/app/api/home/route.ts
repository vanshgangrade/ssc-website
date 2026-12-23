import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPollState, isPollOpen } from "@/lib/poll";

// The film whose reviews the home page shows off.
const REVIEWED_SLUG = "ramayana-part-1";

// Public — everything the home page (public/club/) needs in one small response: the live ballot
// with counts per film, and rating totals. Never who voted. Posters are left out on purpose:
// they are stored as data: URIs and would make this hundreds of KB.
export async function GET() {
  const { pollId } = await getPollState();
  const [open, movies, grouped, ratings, written] = await Promise.all([
    isPollOpen(),
    pollId
      ? prisma.movie.findMany({ where: { pollId }, orderBy: { order: "asc" }, select: { id: true, name: true, tagline: true } })
      : [],
    pollId ? prisma.vote.groupBy({ by: ["movieId"], where: { pollId }, _count: { _all: true } }) : [],
    prisma.review.aggregate({ where: { film: { slug: REVIEWED_SLUG } }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.review.count({ where: { film: { slug: REVIEWED_SLUG }, body: { not: "" } } }),
  ]);

  const counts = new Map(grouped.map((g) => [g.movieId, g._count._all]));
  const average = ratings._avg.rating;
  return NextResponse.json(
    {
      open,
      movies: movies.map((m) => ({
        id: m.id,
        name: m.name,
        // Taglines start like "[English subtitles will be available] Imdb: …"
        note: /^\s*\[([^\]]*)\]/.exec(m.tagline)?.[1] ?? "",
        votes: counts.get(m.id) ?? 0,
      })),
      // Ratings are stored in half-stars (1–10).
      film: { average: average === null ? null : Math.round((average / 2) * 10) / 10, ratings: ratings._count._all, reviews: written },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
