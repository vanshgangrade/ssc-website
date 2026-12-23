import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// The film whose reviews the home page shows off.
const REVIEWED_SLUG = "ramayana-part-1";

// Public — rating totals for the home page (public/club/). Voting lives at /vote, not there.
export async function GET() {
  const [ratings, reviews] = await Promise.all([
    prisma.review.aggregate({ where: { film: { slug: REVIEWED_SLUG } }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.review.count({ where: { film: { slug: REVIEWED_SLUG }, body: { not: "" } } }),
  ]);
  const average = ratings._avg.rating;
  return NextResponse.json(
    // Ratings are stored in half-stars (1–10).
    { film: { average: average === null ? null : Math.round((average / 2) * 10) / 10, ratings: ratings._count._all, reviews } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
