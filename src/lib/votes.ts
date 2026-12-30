import { prisma } from "@/lib/prisma";

// A person has one Vote row per poll. movieId is their pick; on ballots that take several films
// (Poll.multi), the rest of their picks are in alsoIds.
export const picksOf = (v: { movieId: string; alsoIds: string[] }): string[] => [...new Set([v.movieId, ...v.alsoIds])];

/** How many people voted, and how many of them picked each film. */
export async function tally(pollId: string): Promise<{ total: number; counts: Record<string, number> }> {
  const [total, rows] = await Promise.all([
    prisma.vote.count({ where: { pollId } }),
    prisma.$queryRaw<{ id: string; n: number }[]>`
      SELECT p.id, count(DISTINCT v."id")::int AS n
      FROM "Vote" v, unnest(array_append(v."alsoIds", v."movieId")) AS p(id)
      WHERE v."pollId" = ${pollId}
      GROUP BY p.id`,
  ]);
  return { total, counts: Object.fromEntries(rows.map((r) => [r.id, r.n])) };
}

/** Deletes a film without losing the other picks of the people who chose it. */
export async function deleteMovie(id: string): Promise<void> {
  await prisma.$transaction([
    prisma.$executeRaw`UPDATE "Vote" SET "movieId" = "alsoIds"[1], "alsoIds" = "alsoIds"[2:] WHERE "movieId" = ${id} AND cardinality("alsoIds") > 0`,
    prisma.$executeRaw`UPDATE "Vote" SET "alsoIds" = array_remove("alsoIds", ${id}) WHERE ${id} = ANY("alsoIds")`,
    prisma.movie.delete({ where: { id } }), // cascades to votes for this film alone
  ]);
}

/** Deletes every vote in a live or draft poll, or says why it didn't. Finished results are never touched. */
export async function resetVotes(pollId: string, expect: number): Promise<string | null> {
  const poll = await prisma.poll.findUnique({ where: { id: pollId }, select: { status: true } });
  if (!poll) return "Poll not found";
  if (poll.status !== "LIVE" && poll.status !== "DRAFT") return "This poll is over, so its votes can’t be reset";
  const CHANGED = "the count moved";
  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.vote.deleteMany({ where: { pollId } });
      if (count !== expect) throw new Error(CHANGED); // undoes the delete
    });
    return null;
  } catch (e) {
    if (e instanceof Error && e.message === CHANGED) return "The number of votes has changed since you opened this page. Reload and check before resetting";
    throw e;
  }
}
