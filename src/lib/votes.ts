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
