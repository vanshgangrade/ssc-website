import { parseDetails, shortNote } from "@/lib/filmDetails";

// The "voting is open" email. Built from the films in a poll and never mentions votes.
// Email apps only understand old-fashioned HTML, hence the tables and inline styles.

const SITE = "https://www.silverscreenbitsgoa.com";
const COLORS = ["#ffb02e", "#4db5ff", "#2ed3b0", "#ff6f9c", "#b18cff", "#ff8a5c"]; // the same order as the voting page
const BODY = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const LOUD = "font-family:'Arial Black','Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:900;";

/** Moving pictures made for the email: apps can't run the site's own animation, but they do play GIFs. */
const GIFS = [
  { match: "ramayana", file: "ramayana.gif" },
  { match: "obsession", file: "obsession.gif" },
  { match: "catch me if you can", file: "catch.gif" },
  { match: "drishyam", file: "drishyam.gif" },
  { match: "mirzapur", file: "mirzapur.gif" },
];

/** `poster` is a path on the site. */
export type EmailFilm = { name: string; meta: string; tagline: string; poster: string };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

function button(label: string, href: string, color: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${color}" style="background:${color};"><a href="${href}" target="_blank" style="display:inline-block;padding:15px 28px;${BODY}font-size:17px;line-height:20px;font-weight:700;color:#160f2a;text-decoration:none;">${esc(label)}</a></td></tr></table>`;
}

function film(f: EmailFilm, i: number) {
  const { note, imdb, blurb } = parseDetails(f.tagline);
  const color = COLORS[i % COLORS.length];
  const link = `${SITE}/vote#film-${i + 1}`;
  const gif = GIFS.find((g) => f.name.toLowerCase().includes(g.match));
  const facts = [f.meta.replace(/\s*·\s*/g, ", "), imdb && `IMDb ${imdb}`, shortNote(note)].filter(Boolean).map((t) => esc(t as string));
  const picture = gif
    ? `<a href="${link}" target="_blank"><img src="${SITE}/club/email/${gif.file}" width="560" alt="${esc(f.name)}" style="display:block;width:100%;max-width:560px;height:auto;border:0;"></a>`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#1d1638" style="background:#1d1638;"><a href="${link}" target="_blank"><img src="${SITE}${esc(f.poster)}" width="210" alt="${esc(f.name)}" style="display:block;width:210px;height:auto;border:0;"></a></td></tr></table>`;
  return `
<tr><td style="padding:36px 20px 0;">${picture}</td></tr>
<tr><td style="padding:18px 20px 0;">
<h2 style="margin:0;${LOUD}font-size:27px;line-height:32px;color:${color};">${esc(f.name)}</h2>
<p style="margin:6px 0 0;${BODY}font-size:15px;line-height:22px;color:#bdb3cf;">${facts.join("<br>")}</p>
<p style="margin:12px 0 0;${BODY}font-size:16px;line-height:25px;color:#fbf3e4;">${esc(blurb).replace(/\n+/g, "<br>")}</p>
</td></tr>`;
}

export function announcementSubject(films: EmailFilm[]) {
  return `Vote for the next screening: ${films.map((f) => f.name).join(", ").replace(/, ([^,]*)$/, " or $1")}`;
}

export function buildAnnouncement(films: EmailFilm[], closesAt: string | null, multi = false): string {
  const count = COUNT[films.length] ?? String(films.length);
  const deadline = closesAt
    ? new Date(closesAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })
    : null;
  const vote = `${SITE}/vote`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(announcementSubject(films))}</title>
</head>
<body style="margin:0;padding:0;background:#0b0818;" bgcolor="#0b0818">
<div style="display:none;max-height:0;overflow:hidden;">${esc(films.map((f) => f.name).join(", "))}. ${multi ? "Pick every film you’d come for." : "One vote each."}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b0818" style="background:#0b0818;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b0818" style="width:100%;max-width:600px;background:#0b0818;">
<tr><td><a href="${vote}" target="_blank"><img src="${SITE}/club/email/hero.jpg" width="600" alt="Silver Screen Club" style="display:block;width:100%;max-width:600px;height:auto;border:0;${LOUD}font-size:30px;line-height:60px;color:#ffc65c;text-align:center;"></a></td></tr>
<tr><td style="padding:30px 20px 0;">
<h1 style="margin:0;${LOUD}font-size:36px;line-height:41px;color:#fbf3e4;">${count} film${films.length === 1 ? "" : "s"}. You pick what plays.</h1>
<p style="margin:14px 0 22px;${BODY}font-size:17px;line-height:27px;color:#fbf3e4;">Voting is open for our next screening on campus. Watch the clips, ${multi ? "pick every film you’d come for and get your friends to vote too" : "pick your film and bring your friends to the same side"}.${deadline ? ` <b style="color:#ffc65c;">Voting closes on ${esc(deadline)}.</b>` : ""}</p>
${button("Vote now", vote, "#ffc65c")}
</td></tr>
${films.map(film).join("")}
<tr><td style="padding:44px 20px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#4a2fa6" style="background:#4a2fa6;padding:28px 24px;">
<h2 style="margin:0;${LOUD}font-size:25px;line-height:30px;color:#ffffff;">Made up your mind?</h2>
<p style="margin:10px 0 20px;${BODY}font-size:16px;line-height:25px;color:#f3ecff;">Sign in with your BITS Google account and vote. ${multi ? "Pick one film, two or all of them, and change it any time until voting closes." : "It’s one vote each, and you can switch until voting closes."} You get a ticket to show off.</p>
${button("Vote now", vote, "#ffc65c")}
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 20px 44px;${BODY}font-size:14px;line-height:22px;color:#bdb3cf;">Silver Screen Club, BITS Pilani, K K Birla Goa Campus<br><a href="${SITE}" target="_blank" style="color:#fbf3e4;">silverscreenbitsgoa.com</a></td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
