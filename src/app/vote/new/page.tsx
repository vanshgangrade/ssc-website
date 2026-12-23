import type { Metadata } from "next";
import { Dela_Gothic_One, Jersey_15, Onest } from "next/font/google";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPollState } from "@/lib/poll";
import HostelBallot from "@/components/hostel/HostelBallot";

// The hostel-block voting page, at an unlisted address while it is being tried out. Same votes,
// same sign-in and same confirmation mail as /vote.
export const metadata: Metadata = { title: "Vote — Silver Screen Club", robots: { index: false } };

const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--hb-display" });
const body = Onest({ subsets: ["latin"], variable: "--hb-body" });
const pixel = Jersey_15({ weight: "400", subsets: ["latin"], variable: "--hb-pixel", preload: false }); // only the ticket uses it

export default async function VotePage() {
  const [session, poll] = await Promise.all([auth(), getPollState()]);
  const movies = poll.pollId
    ? await prisma.movie.findMany({
        where: { pollId: poll.pollId },
        orderBy: { order: "asc" },
        select: { id: true, name: true, meta: true, tagline: true },
      })
    : [];

  return (
    <div className={`${display.variable} ${body.variable} ${pixel.variable}`}>
      <HostelBallot
        session={session?.user ? { email: session.user.email ?? "", name: session.user.name ?? null } : null}
        movies={movies}
        initialPollOpen={poll.isOpen}
        initialClosesAt={poll.closesAt ? poll.closesAt.toISOString() : null}
        displayFont={display.style.fontFamily}
      />
    </div>
  );
}
