import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listPolls } from "@/lib/poll";
import { picksOf } from "@/lib/votes";
import PollsManager from "./_components/PollsManager";
import PollToggle from "./_components/PollToggle";
import VoteRule from "./_components/VoteRule";
import ResetVotes from "./_components/ResetVotes";
import MovieManager from "./_components/MovieManager";
import ForceSignOutButton from "./_components/ForceSignOutButton";
import PaginatedVoters from "./_components/PaginatedVoters";
import PaginatedRecommendations from "./_components/PaginatedRecommendations";
import PaginatedEmailLogs from "./_components/PaginatedEmailLogs";
import ExportButton from "./_components/ExportButton";
import VotersExport from "./_components/VotersExport";
import EmailTester from "./_components/EmailTester";
import AnnouncementEmail from "./_components/AnnouncementEmail";
import { clipSelect, toSheetClip } from "@/lib/movies";
import "@/components/hostel/hostel.css";
import "./admin.css";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ poll?: string }>;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/signin?callbackUrl=/admin");
  }
  if (!session.user.isAdmin) {
    return (
      <main className="admin-wrap">
        <div className="admin-card">
          <h1>Not authorized</h1>
          <p>{session.user.email} is not on the admin list.</p>
        </div>
      </main>
    );
  }

  const polls = await listPolls();
  const { poll: pollParam } = await searchParams;
  const livePoll = polls.find((p) => p.status === "LIVE");
  const selectedPoll = polls.find((p) => p.id === pollParam) ?? livePoll ?? polls[0] ?? null;

  const [votes, movies, recommendations, emailLogs] = await Promise.all([
    selectedPoll
      ? prisma.vote.findMany({
          where: { pollId: selectedPoll.id },
          include: { user: { select: { email: true, name: true } }, movie: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    selectedPoll
      ? prisma.movie.findMany({ where: { pollId: selectedPoll.id }, orderBy: { order: "asc" }, include: { clip: clipSelect } })
      : Promise.resolve([]),
    prisma.recommendation.findMany({
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  const names = new Map(movies.map((m) => [m.id, m.name]));
  const voterRows = votes.map((v) => ({
    userId: v.userId,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
    user: v.user,
    movie: { name: picksOf(v).map((id) => names.get(id)).filter(Boolean).join(", ") || v.movie.name },
  }));

  const counts: Record<string, number> = Object.fromEntries(movies.map((m) => [m.id, 0]));
  for (const v of votes) {
    for (const id of picksOf(v)) if (id in counts) counts[id] += 1;
  }
  const total = votes.length;

  return (
    <main className="admin-wrap">
      <div className="admin-header">
        <div>
          <p className="admin-eyebrow">Silver Screen Club</p>
          <h1>Admin</h1>
        </div>
        <div className="admin-header-actions">
          <ForceSignOutButton />
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          >
            <button className="admin-btn admin-btn-ghost" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </div>

      <section className="admin-card">
        <h2>Polls</h2>
        <PollsManager polls={polls} selectedPollId={selectedPoll?.id ?? null} />
      </section>

      {!selectedPoll && (
        <section className="admin-card">
          <p className="admin-empty">Create a poll above to get started.</p>
        </section>
      )}

      {selectedPoll && (
        <>
          <section className="admin-card">
            <h2>
              Managing: {selectedPoll.title}{" "}
              {selectedPoll.status === "LIVE" && <span className="poll-status-pill live">Live</span>}
            </h2>
            <PollToggle
              key={selectedPoll.id}
              pollId={selectedPoll.id}
              initialOpen={selectedPoll.isOpen}
              initialClosesAt={selectedPoll.closesAt ? selectedPoll.closesAt.toISOString() : null}
            />
            <VoteRule
              key={`${selectedPoll.id}-rule`}
              pollId={selectedPoll.id}
              initialMulti={selectedPoll.multi}
              locked={selectedPoll.status !== "LIVE" && selectedPoll.status !== "DRAFT"}
            />
          </section>

          <section className="admin-card">
            <h2>
              Standings ({selectedPoll.multi ? `${total} ${total === 1 ? "person" : "people"}` : `${total} vote${total === 1 ? "" : "s"}`})
            </h2>
            <div className="admin-bars">
              {movies.map((m) => {
                const pct = total > 0 ? Math.round((counts[m.id] / total) * 100) : 0;
                return (
                  <div key={m.id} className="admin-bar-row">
                    <div className="admin-bar-label">
                      <span>{m.name}</span>
                      <span>
                        {counts[m.id]} · {pct}%
                      </span>
                    </div>
                    <div className="admin-bar-track">
                      <div className="admin-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              {movies.length === 0 && <p className="admin-empty">No movies yet.</p>}
            </div>
          </section>

          <section className="admin-card">
            <h2>Films</h2>
            <MovieManager key={selectedPoll.id} pollId={selectedPoll.id} initialMovies={movies.map(({ clip, ...m }) => ({ ...m, clip: toSheetClip(m.id, clip) }))} />
          </section>

          <section className="admin-card">
            <h2>Announcement email</h2>
            <AnnouncementEmail
              films={movies.map((m) => ({
                name: m.name,
                meta: m.meta,
                tagline: m.tagline,
                poster: `/api/posters/${m.id}?v=${createHash("md5").update(m.posterUrl).digest("hex").slice(0, 10)}`,
              }))}
              closesAt={selectedPoll.closesAt ? selectedPoll.closesAt.toISOString() : null}
              live={selectedPoll.status === "LIVE"}
              multi={selectedPoll.multi}
            />
          </section>

          <section className="admin-card">
            <div className="admin-section-head">
              <h2>Voters ({votes.length})</h2>
              <VotersExport votes={voterRows} pollTitle={selectedPoll.title} />
            </div>
            <PaginatedVoters votes={voterRows} />
            {(selectedPoll.status === "LIVE" || selectedPoll.status === "DRAFT") && <ResetVotes key={`${selectedPoll.id}-reset`} pollId={selectedPoll.id} pollTitle={selectedPoll.title} count={votes.length} />}
          </section>
        </>
      )}

      <section className="admin-card">
        <div className="admin-section-head">
          <h2>Movie Recommendations ({recommendations.length})</h2>
          <ExportButton
            recommendations={recommendations.map((r) => ({
              id: r.id,
              movieName: r.movieName,
              createdAt: r.createdAt.toISOString(),
              user: r.user,
            }))}
          />
        </div>
        <PaginatedRecommendations
          recommendations={recommendations.map((r) => ({
            id: r.id,
            movieName: r.movieName,
            createdAt: r.createdAt.toISOString(),
            user: r.user,
          }))}
        />
      </section>

      <section className="admin-card">
        <div className="admin-section-head">
          <h2>Email Delivery Logs</h2>
          <div className="admin-provider-tally">
            Resend: {emailLogs.filter((l) => l.provider === "resend").length} · Brevo:{" "}
            {emailLogs.filter((l) => l.provider === "brevo").length} · ZeptoMail:{" "}
            {emailLogs.filter((l) => l.provider === "zeptomail").length}
          </div>
        </div>
        <EmailTester />
        <PaginatedEmailLogs
          logs={emailLogs.map((l) => ({
            ...l,
            createdAt: l.createdAt.toISOString(),
          }))}
        />
      </section>
    </main>
  );
}
