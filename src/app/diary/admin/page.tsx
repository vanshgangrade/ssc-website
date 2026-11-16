import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getViewer } from "@/lib/films";
import { getDiaryBase } from "@/lib/diaryServer";
import { listAdminFilms, listModerators, listOpenReports } from "@/lib/diaryAdmin";
import { AdminFilms, AdminModerators, AdminReports } from "@/components/films/AdminPanels";
import { getAdminInsights } from "@/lib/diaryInsights";
import { AdminActivityLog, AdminMembersTable, AdminOverview, AdminReviewsTable, AdminTabs } from "@/components/films/AdminInsights";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function DiaryAdminPage() {
  const [session, base] = await Promise.all([auth(), getDiaryBase()]);
  const viewer = await getViewer(session?.user);
  // To everyone else this page simply doesn't exist.
  if (!viewer?.isMod) notFound();

  const [reports, films, mods, insights] = await Promise.all([
    listOpenReports(),
    viewer.isAdmin ? listAdminFilms() : Promise.resolve([]),
    viewer.isAdmin ? listModerators() : Promise.resolve([]),
    // Emails and the full activity log are for admins only; moderators just handle reports.
    viewer.isAdmin ? getAdminInsights() : Promise.resolve(null),
  ]);

  return (
    <main className="s-wrap profile admin">
      <span className="sign off">
        <span>{viewer.isAdmin ? "Admin" : "Moderator"} panel</span>
      </span>
      <h2>
        Keep the diary <span className="hl">tidy</span>
      </h2>
      <p className="lead">Only you can see this page. Moderators look like any other member everywhere else on the site.</p>

      {insights ? (
        <AdminTabs
          tabs={[
            { id: "overview", label: "Overview", node: <AdminOverview data={insights} base={base} /> },
            { id: "reviews", label: "Reviews", count: insights.reviews.length, node: <AdminReviewsTable reviews={insights.reviews} base={base} /> },
            { id: "activity", label: "Likes & replies", node: <AdminActivityLog activity={insights.activity} base={base} /> },
            { id: "members", label: "Members", count: insights.members.length, node: <AdminMembersTable members={insights.members} base={base} /> },
            { id: "reports", label: "Reports", count: reports.length, node: <AdminReports reports={reports} base={base} /> },
            { id: "films", label: "Films", count: films.length, node: <AdminFilms films={films} base={base} /> },
            { id: "mods", label: "Moderators", count: mods.length, node: <AdminModerators mods={mods} /> },
          ]}
        />
      ) : (
        <AdminReports reports={reports} base={base} />
      )}
    </main>
  );
}
