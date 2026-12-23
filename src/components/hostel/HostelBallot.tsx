"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { signIn, signOut } from "next-auth/react";
import { Wall } from "./wall";
import "./hostel.css";

type Session = { email: string; name: string | null } | null;
export type HostelFilm = { id: string; name: string; meta: string; tagline: string };
type Results = { total: number; counts: Record<string, number> };
type Css = CSSProperties & Record<`--${string}`, string | number>;

const COLORS = ["#ffb02e", "#4db5ff", "#2ed3b0", "#ff6f9c", "#b18cff", "#ff8a5c"];
const fmt = (n: number) => n.toLocaleString("en-IN");
const votes = (n: number) => `${fmt(n)} ${n === 1 ? "vote" : "votes"}`;
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

export default function HostelBallot({
  session,
  movies,
  initialPollOpen,
  initialClosesAt,
  displayFont,
}: {
  session: Session;
  movies: HostelFilm[];
  initialPollOpen: boolean;
  initialClosesAt: string | null;
  displayFont: string;
}) {
  const [results, setResults] = useState<Results | null>(null);
  const [posters, setPosters] = useState<Record<string, string>>({});
  const [myVote, setMyVote] = useState<string | null>(null);
  const [pollOpen, setPollOpen] = useState(initialPollOpen);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [landed, setLanded] = useState(false);
  const [hot, setHot] = useState(-1);
  const [per, setPer] = useState(1);
  const canvas = useRef<HTMLCanvasElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLDialogElement>(null);
  const wall = useRef<Wall | null>(null);
  const left = useCountdown(initialClosesAt);

  const closed = !pollOpen || left === "";
  const films = useMemo(
    () => movies.map((m, i) => ({ ...m, ...parseTagline(m.tagline), color: COLORS[i % COLORS.length], votes: results?.counts[m.id] ?? 0 })),
    [movies, results],
  );
  const total = results?.total ?? 0;
  const top = Math.max(0, ...films.map((f) => f.votes));
  const winners = closed && results && top > 0 ? films.filter((f) => f.votes === top) : [];
  const mineAt = films.findIndex((f) => f.id === myVote);
  const mine = films[mineAt] ?? null;

  // ----- data -----
  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/results", { cache: "no-store" });
      if (res.ok) setResults(await res.json());
    } catch {
      // keep showing the last good numbers
    }
  }, []);

  useEffect(() => {
    const tick = () => {
      if (!document.hidden) void refresh();
    };
    tick();
    const timer = setInterval(tick, 3000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  // Posters are large data: URIs, so they arrive after the page is already usable.
  useEffect(() => {
    fetch("/api/movies")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { movies: { id: string; posterUrl: string }[] } | null) => {
        if (d) setPosters(Object.fromEntries(d.movies.map((m) => [m.id, m.posterUrl])));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!session) return;
    fetch("/api/vote", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { myVote: string | null; pollOpen: boolean } | null) => {
        if (!d) return;
        setMyVote(d.myVote);
        setPollOpen(d.pollOpen);
      })
      .catch(() => {});
  }, [session]);

  async function castVote(id: string) {
    if (pending || closed) return;
    const before = myVote;
    setError(null);
    setPending(id);
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ movieId: id }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setMyVote(id);
      setLanded(true);
      await refresh();
      // Back up to the block, to watch the window light.
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      setTimeout(() => wall.current?.cheer(), 650);
      navigator.vibrate?.(35);
    } catch (e) {
      const why = e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : "That didn’t go through";
      setMyVote(before);
      setError(`${why}. ${before ? "Your earlier vote still stands." : "Your vote wasn’t saved. Try again."}`);
    } finally {
      setPending(null);
    }
  }

  // ----- the block -----
  useEffect(() => {
    if (!canvas.current || !band.current) return;
    const w = new Wall(canvas.current, band.current, displayFont);
    w.onScale = setPer;
    wall.current = w;
    document.fonts?.load(`100px ${displayFont}`, "0123456789 SOON").then(() => w.redraw(), () => {});
    return () => {
      w.destroy();
      wall.current = null;
    };
  }, [displayFont]);

  useEffect(() => {
    const won = (id: string) => winners.some((w) => w.id === id);
    wall.current?.set({
      bars: films.map((f) => ({ votes: f.votes, color: f.color, dim: winners.length > 0 && !won(f.id) })),
      mine: mineAt,
      hot: closed || mineAt >= 0 ? -1 : hot,
      idle: films.length ? null : "SOON",
    });
  }); // cheap: hands the latest numbers to the canvas after every render

  // ----- words -----
  let title = "One lit window, one vote";
  let line: string;
  if (!films.length) {
    title = "The next ballot goes up soon";
    line = "Nothing to vote on right now. Go and argue about the last film.";
  } else if (!results) line = "Counting the windows…";
  else if (winners.length === 1) {
    title = `${winners[0].name} takes it`;
    line = `Voting is closed. ${fmt(top)} of ${votes(total)}.`;
  } else if (winners.length) {
    title = "It’s a tie";
    line = `Voting is closed. ${winners.map((w) => w.name).join(" and ")} got ${votes(top)} each.`;
  } else if (closed) {
    title = "Voting is closed";
    line = "The next ballot goes up soon.";
  } else if (landed && mine) line = `Yours is the white window. A confirmation is on its way to ${session?.email}.`;
  else if (mine) line = `You voted for ${mine.name}. Yours is the white window.`;
  else line = total ? `${votes(total)} so far. Pick a film and one more window lights up.` : "No windows lit yet. Be the first.";

  return (
    <div className="hb">
      <header className="hb-nav">
        <a className="hb-brand" href="/" aria-label="Silver Screen Club home">
          SSC
        </a>
        {session ? (
          <div>
            <span className="hb-who">{session.name || session.email}</span>
            <button className="hb-line" type="button" onClick={() => signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <button className="hb-btn" type="button" onClick={() => signIn("google")}>
            Sign in
          </button>
        )}
      </header>

      <main>
        <section className="hb-stage" aria-label="The count so far">
          <canvas ref={canvas} role="img" aria-label={films.map((f) => `${f.name}: ${votes(f.votes)}`).join(", ") || "A dark hostel block"} />
          <div className="hb-room" />
          <div className="hb-band" ref={band}>
            <div className="hb-wrap">
              <div>
                <h1>{title}</h1>
                <p aria-live="polite">{line}</p>
                {left && !closed && films.length > 0 && <p className="hb-left">Closes in {left}</p>}
                {per > 1 && <p className="hb-left">Each window is {per} votes.</p>}
                {mine && session && !closed && (
                  <button className="hb-text" type="button" onClick={() => ticket.current?.showModal()}>
                    See your ticket
                  </button>
                )}
              </div>
              {films.length > 0 && (
                <ul className="hb-key" style={{ "--n": Math.min(films.length, 3) } as Css}>
                  {films.map((f, i) => (
                    <li key={f.id} className={f.id === myVote ? "on" : ""} style={{ "--c": f.color } as Css}>
                      <a href={`#film-${i + 1}`} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(-1)}>
                        <b>{f.name}</b>
                        <span>{results ? votes(f.votes) : " "}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {films.length > 0 && (
          <section className="hb-films hb-wrap" aria-label="The films">
            <div className="hb-head">
              <h2>{closed ? "What was on the ballot" : `${NUMBERS[films.length] ?? films.length} film${films.length === 1 ? "" : "s"}. Pick one.`}</h2>
              {!closed && <p>{session ? "You can switch until voting closes." : "Sign in with your BITS account to vote. One vote each."}</p>}
            </div>
            <ol>
              {films.map((f, i) => {
                const isMine = f.id === myVote;
                return (
                  <li
                    key={f.id}
                    id={`film-${i + 1}`}
                    className={isMine ? "mine" : winners.length && !winners.includes(f) ? "out" : ""}
                    style={{ "--c": f.color } as Css}
                    onPointerEnter={() => setHot(i)}
                    onPointerLeave={() => setHot(-1)}
                  >
                    <span className="hb-poster">
                      {posters[f.id] && (
                        // eslint-disable-next-line @next/next/no-img-element -- posters are data: URIs, which next/image can't optimize
                        <img src={posters[f.id]} alt={`${f.name} poster`} />
                      )}
                    </span>
                    <div className="hb-about">
                      <h3>{f.name}</h3>
                      <p className="hb-meta">{f.meta.replace(/\s*·\s*/g, ", ")}</p>
                      <p className="hb-meta">
                        {f.imdb && <>IMDb {f.imdb}</>}
                        {f.imdb && f.note && <br />}
                        {f.note}
                      </p>
                    </div>
                    {f.blurb && <p className="hb-blurb">{f.blurb}</p>}
                    {!closed &&
                      (isMine ? (
                        <p className="hb-yours">Your vote is here</p>
                      ) : (
                        <button className="hb-btn" type="button" disabled={pending !== null} onClick={() => (session ? castVote(f.id) : signIn("google"))}>
                          {pending === f.id ? "Lighting your window…" : !session ? "Sign in to vote" : myVote ? "Switch to this one" : "Vote for this one"}
                        </button>
                      ))}
                    {winners.includes(f) && <p className="hb-yours">{winners.length > 1 ? "Tied for first" : "Playing next"}</p>}
                  </li>
                );
              })}
            </ol>
            {error && (
              <p className="hb-error" role="alert">
                {error}
              </p>
            )}
          </section>
        )}
      </main>

      <footer className="hb-foot hb-wrap">
        <a href="/">What we’ve screened</a>
        <a href="https://films.silverscreenbitsgoa.com">Film diary</a>
      </footer>

      {mine && session && (
        <dialog ref={ticket} className="hb-ticket" aria-label="Your ticket" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
          <div style={{ "--c": mine.color } as Css}>
            <Windows seed={`${session.email}|${mine.id}`} />
            <h2>{mine.name}</h2>
            <dl>
              <dt>Name</dt>
              <dd>{session.name || session.email.split("@")[0]}</dd>
              <dt>Venue</dt>
              <dd>The Auditorium</dd>
              <dt>Time</dt>
              <dd>8:00 pm</dd>
            </dl>
            <p>Valid only if this film wins. A souvenir of your vote, not an entry pass.</p>
            <form method="dialog">
              <button className="hb-btn">Close</button>
            </form>
          </div>
        </dialog>
      )}
    </div>
  );
}

/** A strip of lit windows, different for every voter. Decorative only. */
function Windows({ seed }: { seed: string }) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  const lit: boolean[] = [];
  while (lit.length < 72) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    lit.push((h >>> 9) % 5 < 2);
  }
  return (
    <svg viewBox="0 0 24 4.5" aria-hidden="true">
      {lit.map((on, i) => (
        <rect key={i} x={(i % 24) + 0.15} y={Math.floor(i / 24) * 1.5 + 0.2} width={0.7} height={1.1} className={on ? "on" : ""} />
      ))}
    </svg>
  );
}

// Taglines on the ballot read like "[English subtitles will be available] Imdb: 8.2/10 A science teacher…".
function parseTagline(tagline: string) {
  let blurb = tagline.trim();
  const note = /^\[([^\]]+)\]\s*/.exec(blurb);
  if (note) blurb = blurb.slice(note[0].length);
  const imdb = /imdb\s*:?\s*([\d.]+)\s*(?:\/\s*10)?/i.exec(blurb);
  if (imdb) blurb = blurb.replace(imdb[0], "").trim();
  const said = note?.[1].trim().toLowerCase();
  return {
    blurb,
    imdb: imdb?.[1] ?? null,
    note: !said ? null : said.includes("subtitle") ? (/not be|^no\b/.test(said) ? "No English subtitles" : "English subtitles") : note![1].trim(),
  };
}

/** Time left as text; "" once it has passed; null when there is no deadline. */
function useCountdown(iso: string | null): string | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!iso) return;
    // The current time only means something in the browser, so this sync after mount is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [iso]);
  if (!iso || now === null) return null;
  const s = Math.floor((new Date(iso).getTime() - now) / 1000);
  if (s <= 0) return "";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h ${m}m` : h ? `${h}h ${m}m ${s % 60}s` : `${m}m ${s % 60}s`;
}
