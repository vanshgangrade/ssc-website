// Shared by the server and the browser, so this file must not import Prisma.
// Ratings are stored in half-stars: 1 = ½★ … 10 = ★★★★★.
export const RATING_MIN = 1;
export const RATING_MAX = 10;
export const REVIEW_MAX_CHARS = 2000;
export const BIO_MAX_CHARS = 280;
export const NAME_MAX_CHARS = 40;
export const COMMENT_MAX_CHARS = 500;
export const REPORT_MAX_CHARS = 300;

// Who someone is on campus, read from their BITS email (never shown itself):
// f2023…@ → first degree, h2024…@ → higher degree, p2022…@ → PhD, anything else → faculty/staff.
export type MemberGroup = { kind: "fd" | "hd" | "phd" | "staff" | "club"; label: string; year: number | null };

export function memberGroup(email: string | null | undefined): MemberGroup {
  const e = (email ?? "").trim().toLowerCase();
  if (e.startsWith("filmclub@")) return { kind: "club", label: "Silver Screen Club", year: null };
  const m = /^([fhp])(20\d{2})\d*@/.exec(e);
  if (!m) return { kind: "staff", label: "Faculty / Staff", year: null };
  const year = Number(m[2]);
  const yy = m[2].slice(2);
  if (m[1] === "f") return { kind: "fd", label: `'${yy} batch`, year };
  if (m[1] === "h") return { kind: "hd", label: `Higher degree '${yy}`, year };
  return { kind: "phd", label: `PhD '${yy}`, year };
}
