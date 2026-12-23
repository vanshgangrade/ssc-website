// A film's subtitle note, IMDb rating and description share one text field in the database:
//   "[English subtitles will be available] Imdb: 8.2/10\n\nA science teacher wakes up…"
// These two turn it into separate parts and back.

export type FilmDetails = { note: string; imdb: string; blurb: string };

export function parseDetails(tagline: string): FilmDetails {
  let blurb = tagline.trim();
  const note = /^\[([^\]]+)\]\s*/.exec(blurb);
  if (note) blurb = blurb.slice(note[0].length);
  const imdb = /imdb\s*:?\s*([\d.]+)\s*(?:\/\s*10)?/i.exec(blurb);
  if (imdb) blurb = blurb.replace(imdb[0], "").trim();
  return { note: note?.[1].trim() ?? "", imdb: imdb?.[1] ?? "", blurb };
}

export function composeDetails({ note, imdb, blurb }: FilmDetails): string {
  const head = [note.trim() && `[${note.trim().replace(/[[\]]/g, "")}]`, imdb.trim() && `Imdb: ${imdb.trim()}/10`].filter(Boolean).join(" ");
  return [head, blurb.trim()].filter(Boolean).join("\n\n");
}

/** The short form shown to voters. */
export function shortNote(note: string): string {
  const n = note.toLowerCase();
  return !n.includes("subtitle") ? note : /not be|^no\b/.test(n) ? "No English subtitles" : "English subtitles";
}
