import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { picksOf } from "@/lib/votes";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const pollId = new URL(req.url).searchParams.get("pollId");
  if (!pollId) {
    return NextResponse.json({ error: "pollId is required" }, { status: 400 });
  }

  const [movies, votes] = await Promise.all([
    prisma.movie.findMany({ where: { pollId }, orderBy: { order: "asc" }, select: { id: true, name: true } }),
    prisma.vote.findMany({
      where: { pollId },
      include: { user: { select: { email: true, name: true } }, movie: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const counts: Record<string, number> = Object.fromEntries(movies.map((m) => [m.id, 0]));
  for (const v of votes) {
    for (const id of picksOf(v)) if (id in counts) counts[id] += 1;
  }

  const names = new Map(movies.map((m) => [m.id, m.name]));

  return NextResponse.json({
    total: votes.length,
    movies,
    counts,
    voters: votes.map((v) => ({
      email: v.user.email,
      name: v.user.name,
      movie: picksOf(v).map((id) => names.get(id)).filter(Boolean).join(", ") || v.movie.name,
      votedAt: v.createdAt,
      updatedAt: v.updatedAt,
    })),
  });
}
