import type { Metadata } from "next";
import { Dela_Gothic_One, Jersey_15, Onest } from "next/font/google";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clipSelect, toSheetClip } from "@/lib/movies";
import { getPollState } from "@/lib/poll";
import DemoBallot from "@/components/hostel/DemoBallot";

// A try-out of voting for several films, showing the live poll's films. It reads them only: nothing here is saved.
export const metadata: Metadata = {
  title: "Demo: vote for more than one film",
  robots: { index: false },
};

const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--hb-display" });
const body = Onest({ subsets: ["latin"], variable: "--hb-body" });
const pixel = Jersey_15({ weight: "400", subsets: ["latin"], variable: "--hb-pixel", preload: false }); // only the ticket uses it

export default async function VoteDemoPage() {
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

  return (
    <div className={`${display.variable} ${body.variable} ${pixel.variable}`}>
      <DemoBallot
        name={session?.user?.name || "Your name"}
        movies={movies.map(({ clip, ...m }) => ({ ...m, poster: `/api/posters/${m.id}?v=${version.get(m.id)}`, clip: toSheetClip(m.id, clip) }))}
        displayFont={display.style.fontFamily}
      />
    </div>
  );
}
