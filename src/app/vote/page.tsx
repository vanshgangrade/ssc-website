import type { Metadata } from "next";
import { Dela_Gothic_One, Jersey_15, Onest } from "next/font/google";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clipSelect, toSheetClip } from "@/lib/movies";
import { getPollState } from "@/lib/poll";
import HostelBallot from "@/components/hostel/HostelBallot";
import MultiBallot from "@/components/hostel/MultiBallot";

// The voting page, in the hostel block. The previous one is kept at /vote/old.
export const metadata: Metadata = {
  title: "Vote — Silver Screen Club",
  description: "Pick what Silver Screen Club shows next at BITS Goa.",
};

const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--hb-display" });
const body = Onest({ subsets: ["latin"], variable: "--hb-body" });
const pixel = Jersey_15({ weight: "400", subsets: ["latin"], variable: "--hb-pixel", preload: false }); // only the ticket uses it

export default async function VotePage() {
  const [session, poll] = await Promise.all([auth(), getPollState()]);
  const movies = poll.pollId
    ? await prisma.movie.findMany({
        where: { pollId: poll.pollId },
        orderBy: { order: "asc" },
        select: { id: true, name: true, meta: true, tagline: true, clip: clipSelect },
      })
    : [];

  // A fingerprint of each poster, worked out by the database so the pictures themselves aren't loaded here.
  const prints = poll.pollId
    ? await prisma.$queryRaw<{ id: string; v: string }[]>`SELECT "id", left(md5("posterUrl"), 10) AS "v" FROM "Movie" WHERE "pollId" = ${poll.pollId}`
    : [];
  const version = new Map(prints.map((p) => [p.id, p.v]));

  const Ballot = poll.multi ? MultiBallot : HostelBallot;

  return (
    <div className={`${display.variable} ${body.variable} ${pixel.variable}`}>
      <Ballot
        session={session?.user ? { email: session.user.email ?? "", name: session.user.name ?? null } : null}
        movies={movies.map(({ clip, ...m }) => ({ ...m, poster: `/api/posters/${m.id}?v=${version.get(m.id)}`, clip: toSheetClip(m.id, clip) }))}
        initialPollOpen={poll.isOpen}
        initialClosesAt={poll.closesAt ? poll.closesAt.toISOString() : null}
        displayFont={display.style.fontFamily}
      />
    </div>
  );
}
