"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { AdminActivity, AdminInsights, AdminMemberRow, AdminPerson, AdminReviewRow } from "@/lib/diaryInsights";
import { deleteComment, removeReview } from "@/app/diary/actions";
import { Stars } from "./Stars";
import { formatDate } from "./formatDate";

// --- tabs ---

export type AdminTab = { id: string; label: string; count?: number; node: ReactNode };

export function AdminTabs({ tabs }: { tabs: AdminTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  return (
    <>
      <div className="atabs" role="tablist" aria-label="Admin sections">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={active === t.id} className={active === t.id ? "on" : ""} onClick={() => setActive(t.id)}>
            {t.label}
            {t.count !== undefined && <span className="acount">{t.count}</span>}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" hidden={active !== t.id}>
          {t.node}
        </div>
      ))}
    </>
  );
}

// --- shared bits ---

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function Who({ p, base, email = true }: { p: AdminPerson; base: string; email?: boolean }) {
  return (
    <span className="awho">
      {p.handle ? (
        <Link href={`${base}/${p.handle}`} target="_blank">
          <b>{p.name}</b>
        </Link>
      ) : (
        <b>{p.name}</b>
      )}{" "}
      <span className="grp">{p.group}</span>
      {email && (
        <>
          {" "}
          <a className="amail" href={`mailto:${p.email}`}>
            {p.email}
          </a>
        </>
      )}
    </span>
  );
}

const matches = (q: string, ...fields: (string | null | undefined)[]) => {
  const s = q.trim().toLowerCase();
  return !s || fields.some((f) => f?.toLowerCase().includes(s));
};

function csvDownload(name: string, rows: (string | number | boolean)[][]) {
  const esc = (v: string | number | boolean) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob(["﻿" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const stars = (r: number) => (r / 2).toFixed(1).replace(/\.0$/, "");

// --- overview ---

export function AdminOverview({ data, base }: { data: AdminInsights; base: string }) {
  const t = data.totals;
  const topReviews = [...data.reviews].filter((r) => r.likes.length || r.replies.length).sort((a, b) => b.likes.length + b.replies.length - (a.likes.length + a.replies.length)).slice(0, 5);
  const topMembers = [...data.members].sort((a, b) => b.ratings + b.likesReceived + b.replies - (a.ratings + a.likesReceived + a.replies)).slice(0, 5);
  const tiles: [string, string | number, string?][] = [
    ["Members", t.members, `${t.newThisWeek} joined this week`],
    ["Ratings", t.ratings, `${t.written} with a written review`],
    ["Average", t.average === null ? "–" : `${t.average}★`, "across all films"],
    ["Likes", t.likes],
    ["Replies", t.replies],
    ["Follows", t.follows],
    ["At the screening", t.atScreening, "self-reported"],
    ["Open reports", t.openReports],
  ];
  return (
    <section className="apanel">
      <div className="atiles">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="card atile">
            <span className="atile-k">{label}</span>
            <span className="atile-v">{value}</span>
            {sub && <span className="muted small">{sub}</span>}
          </div>
        ))}
      </div>

      <h3>Who&rsquo;s rating</h3>
      <div className="atable-wrap">
        <table className="atable">
          <thead>
            <tr>
              <th>Group</th>
              <th>Members</th>
              <th>Ratings</th>
              <th>Average</th>
            </tr>
          </thead>
          <tbody>
            {data.groups.map((g) => (
              <tr key={g.label}>
                <td>{g.label}</td>
                <td>{g.members}</td>
                <td>{g.ratings}</td>
                <td>{g.average === null ? "–" : `${g.average}★`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="acols">
        <div>
          <h3>Most talked-about reviews</h3>
          {topReviews.length === 0 ? (
            <p className="empty">No likes or replies yet.</p>
          ) : (
            <ol className="alist">
              {topReviews.map((r) => (
                <li key={r.id} className="card arow">
                  <p className="ameta">
                    <Who p={r.author} base={base} email={false} /> on{" "}
                    <Link href={`${base}/film/${r.film.slug}#review-${r.id}`} target="_blank">
                      {r.film.title}
                    </Link>
                  </p>
                  <p className="muted small">
                    {r.likes.length} likes · {r.replies.length} replies · {stars(r.rating)}★
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div>
          <h3>Most active members</h3>
          <ol className="alist">
            {topMembers.map((m) => (
              <li key={m.email} className="card arow">
                <p className="ameta">
                  <Who p={m} base={base} email={false} />
                </p>
                <p className="muted small">
                  {m.ratings} ratings · {m.written} written · {m.likesReceived} likes received · {m.replies} replies
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// --- reviews ---

type ReviewSort = "new" | "likes" | "replies" | "high" | "low" | "long";

export function AdminReviewsTable({ reviews, base }: { reviews: AdminReviewRow[]; base: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [film, setFilm] = useState("");
  const [only, setOnly] = useState<"all" | "written" | "rating">("all");
  const [sort, setSort] = useState<ReviewSort>("new");
  const [open, setOpen] = useState<Set<string>>(new Set());

  const films = useMemo(() => [...new Map(reviews.map((r) => [r.film.slug, r.film.title])).entries()], [reviews]);
  const list = useMemo(() => {
    const l = reviews.filter(
      (r) =>
        (!film || r.film.slug === film) &&
        (only === "all" || (only === "written" ? !!r.body.trim() : !r.body.trim())) &&
        matches(q, r.author.name, r.author.email, r.author.handle, r.author.group, r.body, ...r.likes.map((x) => x.by.email), ...r.replies.map((x) => x.by.email)),
    );
    const by: Record<ReviewSort, (a: AdminReviewRow, b: AdminReviewRow) => number> = {
      new: (a, b) => b.createdAt.localeCompare(a.createdAt),
      likes: (a, b) => b.likes.length - a.likes.length,
      replies: (a, b) => b.replies.length - a.replies.length,
      high: (a, b) => b.rating - a.rating,
      low: (a, b) => a.rating - b.rating,
      long: (a, b) => b.body.length - a.body.length,
    };
    return l.sort(by[sort]);
  }, [reviews, q, film, only, sort]);

  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const act = (fn: () => Promise<{ ok: true } | { error: string }>, msg: string) => {
    if (!window.confirm(msg)) return;
    start(async () => {
      const res = await fn();
      if ("error" in res) window.alert(res.error);
      router.refresh();
    });
  };

  return (
    <section className="apanel">
      <div className="afilters">
        <input className="asearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, batch or text…" aria-label="Search reviews" />
        <select value={film} onChange={(e) => setFilm(e.target.value)} aria-label="Film">
          <option value="">All films</option>
          {films.map(([slug, title]) => (
            <option key={slug} value={slug}>
              {title}
            </option>
          ))}
        </select>
        <select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} aria-label="Type">
          <option value="all">Ratings + reviews</option>
          <option value="written">Written reviews</option>
          <option value="rating">Rating only</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as ReviewSort)} aria-label="Sort">
          <option value="new">Newest</option>
          <option value="likes">Most liked</option>
          <option value="replies">Most replies</option>
          <option value="high">Highest rated</option>
          <option value="low">Lowest rated</option>
          <option value="long">Longest</option>
        </select>
        <button
          className="btn ghost"
          type="button"
          onClick={() =>
            csvDownload("ssc-reviews.csv", [
              ["Film", "Name", "Username", "Email", "Group", "Stars", "Review", "Spoiler", "At screening", "Likes", "Liked by", "Replies", "Date"],
              ...list.map((r) => [
                r.film.title,
                r.author.name,
                r.author.handle ?? "",
                r.author.email,
                r.author.group,
                stars(r.rating),
                r.body,
                r.spoiler,
                r.atScreening,
                r.likes.length,
                r.likes.map((l) => l.by.email).join("; "),
                r.replies.length,
                r.createdAt,
              ]),
            ])
          }
        >
          Export CSV
        </button>
      </div>
      <p className="muted small">
        Showing {list.length} of {reviews.length}
      </p>

      <ol className="alist">
        {list.map((r) => (
          <li key={r.id} className="card arow arev">
            <div className="arev-top">
              <p className="ameta">
                <Who p={r.author} base={base} />
              </p>
              <button className="btn ghost danger small" type="button" disabled={pending} onClick={() => act(() => removeReview(r.id), `Delete ${r.author.name}'s review for everyone?`)}>
                Delete
              </button>
            </div>
            <p className="muted small">
              <Link href={`${base}/film/${r.film.slug}#review-${r.id}`} target="_blank">
                {r.film.title}
              </Link>{" "}
              · {dateTime(r.createdAt)}
              {r.edited && " · edited"}
            </p>
            <p>
              <Stars value={r.rating} size="1rem" /> <span className="muted small">{stars(r.rating)}★</span>
              {r.atScreening && <span className="badge">✓ At the screening</span>}
              {r.spoiler && <span className="badge warn">Spoiler</span>}
            </p>
            {r.body.trim() ? <blockquote className="aquote">{r.body}</blockquote> : <p className="muted small">(rating only)</p>}

            <button className="alink" type="button" onClick={() => toggle(r.id)} aria-expanded={open.has(r.id)}>
              {r.likes.length} {r.likes.length === 1 ? "like" : "likes"} · {r.replies.length} {r.replies.length === 1 ? "reply" : "replies"}{" "}
              {r.likes.length + r.replies.length > 0 && (open.has(r.id) ? "▴" : "▾")}
            </button>
            {open.has(r.id) && (
              <div className="adetail">
                {r.likes.length > 0 && (
                  <>
                    <p className="adetail-h">Liked by</p>
                    <ul>
                      {r.likes.map((l) => (
                        <li key={l.by.email}>
                          <Who p={l.by} base={base} /> <span className="muted small">· {dateTime(l.at)}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {r.replies.length > 0 && (
                  <>
                    <p className="adetail-h">Replies</p>
                    <ul>
                      {r.replies.map((c) => (
                        <li key={c.id} className="areply">
                          <div>
                            <Who p={c.by} base={base} /> <span className="muted small">· {dateTime(c.at)}</span>
                            <p className="cbody">{c.body}</p>
                          </div>
                          <button className="btn ghost danger small" type="button" disabled={pending} onClick={() => act(() => deleteComment(c.id), "Delete this reply for everyone?")}>
                            Delete
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

// --- activity log ---

const kindLabel: Record<AdminActivity["kind"], string> = { like: "Likes", reply: "Replies", review: "Ratings", follow: "Follows" };

export function AdminActivityLog({ activity, base }: { activity: AdminActivity[]; base: string }) {
  const [kind, setKind] = useState<AdminActivity["kind"] | "all">("all");
  const [q, setQ] = useState("");
  const list = activity.filter(
    (a) => (kind === "all" || a.kind === kind) && matches(q, a.actor.name, a.actor.email, a.actor.group, a.target?.name, a.target?.email, a.film?.title, a.text),
  );
  return (
    <section className="apanel">
      <div className="afilters">
        <input className="asearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or film…" aria-label="Search activity" />
        <div className="achips">
          {(["all", "like", "reply", "review", "follow"] as const).map((k) => (
            <button key={k} type="button" className={kind === k ? "on" : ""} onClick={() => setKind(k)}>
              {k === "all" ? "All" : kindLabel[k]}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small">Latest {list.length} events, newest first. Shows who liked or replied to whose review.</p>
      <ol className="alist alog">
        {list.map((a, i) => (
          <li key={`${a.kind}-${a.at}-${i}`} className="card alog-row">
            <span className={`akind ${a.kind}`}>{a.kind === "review" ? "rated" : a.kind === "like" ? "liked" : a.kind === "reply" ? "replied" : "followed"}</span>
            <div>
              <p>
                <Who p={a.actor} base={base} />{" "}
                {a.kind === "review" && (
                  <>
                    rated{" "}
                    <FilmLink a={a} base={base} /> {a.rating !== null && <b>{stars(a.rating)}★</b>}
                  </>
                )}
                {a.kind === "like" && a.target && (
                  <>
                    liked <Who p={a.target} base={base} />
                    &rsquo;s review of <FilmLink a={a} base={base} />
                  </>
                )}
                {a.kind === "reply" && a.target && (
                  <>
                    replied to <Who p={a.target} base={base} />
                    &rsquo;s review of <FilmLink a={a} base={base} />
                  </>
                )}
                {a.kind === "follow" && a.target && (
                  <>
                    followed <Who p={a.target} base={base} />
                  </>
                )}
              </p>
              {a.text.trim() && <p className="alog-text">“{a.text.length > 220 ? `${a.text.slice(0, 220)}…` : a.text}”</p>}
              <p className="muted small">{dateTime(a.at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function FilmLink({ a, base }: { a: AdminActivity; base: string }) {
  if (!a.film) return null;
  return (
    <Link href={`${base}/film/${a.film.slug}${a.reviewId ? `#review-${a.reviewId}` : ""}`} target="_blank">
      {a.film.title}
    </Link>
  );
}

// --- members ---

type MemberSort = keyof Pick<AdminMemberRow, "joined" | "ratings" | "written" | "likesGiven" | "likesReceived" | "replies" | "followers">;

export function AdminMembersTable({ members, base }: { members: AdminMemberRow[]; base: string }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [sort, setSort] = useState<MemberSort>("joined");
  const groups = useMemo(() => [...new Set(members.map((m) => m.group))].sort(), [members]);
  const list = members
    .filter((m) => (!group || m.group === group) && matches(q, m.name, m.email, m.handle, m.group))
    .sort((a, b) => (sort === "joined" ? b.joined.localeCompare(a.joined) : (b[sort] as number) - (a[sort] as number)));

  const cols: [MemberSort, string][] = [
    ["ratings", "Ratings"],
    ["written", "Written"],
    ["likesGiven", "Likes given"],
    ["likesReceived", "Likes got"],
    ["replies", "Replies"],
    ["followers", "Followers"],
  ];

  return (
    <section className="apanel">
      <div className="afilters">
        <input className="asearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or username…" aria-label="Search members" />
        <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group">
          <option value="">Everyone</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <button
          className="btn ghost"
          type="button"
          onClick={() =>
            csvDownload("ssc-members.csv", [
              ["Name", "Username", "Email", "Group", "Role", "Joined", "Ratings", "Written", "Likes given", "Likes received", "Replies", "Followers", "Following", "At screening"],
              ...list.map((m) => [
                m.name,
                m.handle ?? "",
                m.email,
                m.group,
                m.role,
                m.joined,
                m.ratings,
                m.written,
                m.likesGiven,
                m.likesReceived,
                m.replies,
                m.followers,
                m.following,
                m.atScreening,
              ]),
            ])
          }
        >
          Export CSV
        </button>
      </div>
      <p className="muted small">
        Showing {list.length} of {members.length}. Click a column to sort.
      </p>
      <div className="atable-wrap">
        <table className="atable">
          <thead>
            <tr>
              <th>Member</th>
              <th>
                <button type="button" className={sort === "joined" ? "on" : ""} onClick={() => setSort("joined")}>
                  Joined
                </button>
              </th>
              {cols.map(([k, label]) => (
                <th key={k}>
                  <button type="button" className={sort === k ? "on" : ""} onClick={() => setSort(k)}>
                    {label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.email}>
                <td>
                  <Who p={m} base={base} />
                  {m.role !== "member" && <span className="badge">{m.role}</span>}
                </td>
                <td className="nowrap">{formatDate(m.joined)}</td>
                {cols.map(([k]) => (
                  <td key={k}>{m[k] as number}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
