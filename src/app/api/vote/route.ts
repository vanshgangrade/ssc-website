import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPollState, isPollOpen } from "@/lib/poll";
import { sendVoteConfirmationEmail } from "@/lib/email";
import { picksOf } from "@/lib/votes";

// movieIds holds every pick on ballots that take several films; movieId is one pick.
const id = z.string().min(1).max(64);
const voteSchema = z.union([z.object({ movieIds: z.array(id).min(1).max(20) }), z.object({ movieId: id })]);

// Returns only *this user's* vote. Public aggregate counts live in /api/results;
// per-voter details are admin-only (see /api/admin/stats).
export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { pollId } = await getPollState();
  const pollOpen = await isPollOpen();

  if (!pollId) {
    return NextResponse.json({ myVote: null, myVotes: [], pollOpen: false });
  }

  const vote = await prisma.vote.findUnique({
    where: { userId_pollId: { userId: session.user.id, pollId } },
  });

  return NextResponse.json({
    myVote: vote?.movieId ?? null,
    myVotes: vote ? picksOf(vote) : [],
    pollOpen,
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid movie selection" }, { status: 400 });
  }

  const { pollId, multi } = await getPollState();
  if (!pollId) {
    return NextResponse.json({ error: "No poll is currently live" }, { status: 403 });
  }
  if (!(await isPollOpen())) {
    return NextResponse.json({ error: "Voting is closed" }, { status: 403 });
  }

  const picks = [...new Set("movieIds" in parsed.data ? parsed.data.movieIds : [parsed.data.movieId])];
  if (picks.length > 1 && !multi) {
    return NextResponse.json({ error: "This poll takes one film each" }, { status: 400 });
  }
  // Scoped to the live poll so a movie id from a past poll can't be voted for. Kept in ballot order.
  const movies = await prisma.movie.findMany({ where: { id: { in: picks }, pollId }, orderBy: { order: "asc" }, select: { id: true, name: true } });
  if (movies.length !== picks.length) {
    return NextResponse.json({ error: "That movie no longer exists" }, { status: 400 });
  }
  const [movieId, ...alsoIds] = movies.map((m) => m.id);

  // Upsert on the unique (userId, pollId) is what makes "one vote per email per
  // poll" hold even under concurrent requests — a second vote in the same poll
  // updates the same row, never inserts a new one.
  const vote = await prisma.vote.upsert({
    where: { userId_pollId: { userId: session.user.id, pollId } },
    create: { userId: session.user.id, pollId, movieId, alsoIds },
    update: { movieId, alsoIds },
  });

  await sendVoteConfirmationEmail(session.user.email, new Intl.ListFormat("en-GB").format(movies.map((m) => m.name)));

  return NextResponse.json({ myVote: vote.movieId, myVotes: picksOf(vote) });
}
