import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";
import { memberGroup, type MemberGroup } from "@/lib/filmRules";

// Admin-only insights for the film diary. Includes email addresses, so only call this after
// checking viewer.isAdmin, and never render it on a public page.

const person = { name: true, email: true, profile: { select: { handle: true, displayName: true } } } as const;

export type AdminPerson = { name: string; handle: string | null; email: string; group: string; groupKind: MemberGroup["kind"] };

function toPerson(u: { name: string | null; email: string; profile: { handle: string; displayName: string | null } | null }): AdminPerson {
  const g = memberGroup(u.email);
  return {
    name: u.profile?.displayName?.trim() || u.name?.trim() || "SSC member",
    handle: u.profile?.handle ?? null,
    email: u.email,
    group: g.label,
    groupKind: g.kind,
  };
}

export type AdminReviewRow = {
  id: string;
  film: { slug: string; title: string };
  author: AdminPerson;
  rating: number;
  body: string;
  spoiler: boolean;
  atScreening: boolean;
  createdAt: string;
  edited: boolean;
  likes: { by: AdminPerson; at: string }[];
  replies: { id: string; by: AdminPerson; body: string; at: string }[];
};

export type AdminMemberRow = AdminPerson & {
  joined: string;
  role: string;
  ratings: number;
  written: number;
  likesGiven: number;
  likesReceived: number;
  replies: number;
  followers: number;
  following: number;
  atScreening: number;
};

export type AdminActivity = {
  kind: "like" | "reply" | "review" | "follow";
  at: string;
  actor: AdminPerson;
  // Whose review was liked or replied to, or who was followed.
  target: AdminPerson | null;
  film: { slug: string; title: string } | null;
  reviewId: string | null;
  text: string;
  rating: number | null;
};

export type AdminGroupStat = { label: string; kind: MemberGroup["kind"]; members: number; ratings: number; average: number | null };

export type AdminInsights = {
  totals: {
    members: number;
    ratings: number;
    written: number;
    average: number | null;
    likes: number;
    replies: number;
    follows: number;
    atScreening: number;
    openReports: number;
    newThisWeek: number;
  };
  groups: AdminGroupStat[];
  reviews: AdminReviewRow[];
  members: AdminMemberRow[];
  activity: AdminActivity[];
};

const avgStars = (ratings: number[]) => (ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length / 2) * 10) / 10 : null);

export async function getAdminInsights(): Promise<AdminInsights> {
  const [profiles, reviews, checkins, follows, followCount, openReports] = await Promise.all([
    prisma.profile.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        handle: true,
        displayName: true,
        role: true,
        createdAt: true,
        userId: true,
        user: {
          select: {
            name: true,
            email: true,
            _count: { select: { reviewLikes: true, comments: true, followers: true, following: true, checkins: true } },
          },
        },
      },
    }),
    prisma.review.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true,
        filmId: true,
        rating: true,
        body: true,
        spoiler: true,
        createdAt: true,
        updatedAt: true,
        film: { select: { slug: true, title: true } },
        user: { select: person },
        likes: { orderBy: { createdAt: "desc" }, select: { createdAt: true, user: { select: person } } },
        comments: { orderBy: { createdAt: "asc" }, select: { id: true, body: true, createdAt: true, user: { select: person } } },
      },
    }),
    prisma.checkin.findMany({ select: { userId: true, filmId: true } }),
    prisma.follow.findMany({
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { createdAt: true, follower: { select: person }, following: { select: person } },
    }),
    prisma.follow.count(),
    prisma.report.count({ where: { resolvedAt: null } }),
  ]);

  const checked = new Set(checkins.map((c) => `${c.userId}|${c.filmId}`));
  const byUser = new Map<string, { ratings: number; written: number; likesReceived: number }>();

  const reviewRows: AdminReviewRow[] = reviews.map((r) => {
    const s = byUser.get(r.userId) ?? { ratings: 0, written: 0, likesReceived: 0 };
    s.ratings++;
    if (r.body.trim()) s.written++;
    s.likesReceived += r.likes.length;
    byUser.set(r.userId, s);
    return {
      id: r.id,
      film: r.film,
      author: toPerson(r.user),
      rating: r.rating,
      body: r.body,
      spoiler: r.spoiler,
      atScreening: checked.has(`${r.userId}|${r.filmId}`),
      createdAt: r.createdAt.toISOString(),
      edited: r.updatedAt.getTime() - r.createdAt.getTime() > 60_000,
      likes: r.likes.map((l) => ({ by: toPerson(l.user), at: l.createdAt.toISOString() })),
      replies: r.comments.map((c) => ({ id: c.id, by: toPerson(c.user), body: c.body, at: c.createdAt.toISOString() })),
    };
  });

  const members: AdminMemberRow[] = profiles.map((p) => {
    const s = byUser.get(p.userId) ?? { ratings: 0, written: 0, likesReceived: 0 };
    return {
      ...toPerson({ name: p.user.name, email: p.user.email, profile: { handle: p.handle, displayName: p.displayName } }),
      joined: p.createdAt.toISOString(),
      role: isAdminEmail(p.user.email) ? "admin" : p.role,
      ratings: s.ratings,
      written: s.written,
      likesGiven: p.user._count.reviewLikes,
      likesReceived: s.likesReceived,
      replies: p.user._count.comments,
      followers: p.user._count.followers,
      following: p.user._count.following,
      atScreening: p.user._count.checkins,
    };
  });

  // Breakdown by campus group: first-degree batches newest first, then HD, PhD, faculty/staff.
  const groupMap = new Map<string, { kind: MemberGroup["kind"]; year: number; members: number; ratings: number[] }>();
  const groupFor = (email: string) => {
    const g = memberGroup(email);
    const key = g.kind === "fd" ? g.label : g.kind === "hd" ? "Higher degree" : g.kind === "phd" ? "PhD" : g.label;
    let cur = groupMap.get(key);
    if (!cur) {
      cur = { kind: g.kind, year: g.kind === "fd" ? (g.year ?? 0) : 0, members: 0, ratings: [] };
      groupMap.set(key, cur);
    }
    return cur;
  };
  for (const m of members) groupFor(m.email).members++;
  for (const r of reviewRows) groupFor(r.author.email).ratings.push(r.rating);
  const kindOrder = { fd: 0, hd: 1, phd: 2, staff: 3, club: 4 } as const;
  const groups: AdminGroupStat[] = [...groupMap.entries()]
    .sort(([, a], [, b]) => kindOrder[a.kind] - kindOrder[b.kind] || b.year - a.year)
    .map(([label, g]) => ({ label, kind: g.kind, members: g.members, ratings: g.ratings.length, average: avgStars(g.ratings) }));

  const activity: AdminActivity[] = [];
  for (const r of reviewRows) {
    activity.push({ kind: "review", at: r.createdAt, actor: r.author, target: null, film: r.film, reviewId: r.id, text: r.body, rating: r.rating });
    for (const l of r.likes) activity.push({ kind: "like", at: l.at, actor: l.by, target: r.author, film: r.film, reviewId: r.id, text: "", rating: null });
    for (const c of r.replies) activity.push({ kind: "reply", at: c.at, actor: c.by, target: r.author, film: r.film, reviewId: r.id, text: c.body, rating: null });
  }
  for (const f of follows)
    activity.push({ kind: "follow", at: f.createdAt.toISOString(), actor: toPerson(f.follower), target: toPerson(f.following), film: null, reviewId: null, text: "", rating: null });
  activity.sort((a, b) => b.at.localeCompare(a.at));

  const weekAgo = Date.now() - 7 * 86_400_000;
  return {
    totals: {
      members: members.length,
      ratings: reviewRows.length,
      written: reviewRows.filter((r) => r.body.trim()).length,
      average: avgStars(reviewRows.map((r) => r.rating)),
      likes: reviewRows.reduce((n, r) => n + r.likes.length, 0),
      replies: reviewRows.reduce((n, r) => n + r.replies.length, 0),
      follows: followCount,
      atScreening: checkins.length,
      openReports,
      newThisWeek: profiles.filter((p) => p.createdAt.getTime() >= weekAgo).length,
    },
    groups,
    reviews: reviewRows,
    members,
    activity: activity.slice(0, 500),
  };
}
