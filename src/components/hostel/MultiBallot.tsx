"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { signIn, signOut } from "next-auth/react";
import { parseDetails, shortNote } from "@/lib/filmDetails";
import { clipFor } from "./clips";
import { Barcode, COLORS, fmt, hash, useCountdown, type HostelFilm, type Session } from "./HostelBallot";
import Lit from "./Lit";
import Sending, { SAVED_MS, SENDING_MS, wait, type Phase } from "./Sending";
import { Wall } from "./wall";
import "./hostel.css";
import "./multi.css";

// The voting page for polls where people pick every film they'd come for (Poll.multi).
// Polls with one vote each use HostelBallot.
type Results = { total: number; counts: Record<string, number> };
type Css = CSSProperties & Record<`--${string}`, string | number>;

const KEEP = "ssc-picks"; // picks made before signing in, so they survive the trip to Google
const people = (n: number) => `${fmt(n)} ${n === 1 ? "person" : "people"}`;
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Picks made before signing in; cleared once a vote is saved. */
function keptPicks(): string[] {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEEP) ?? "[]");
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
}

export default function MultiBallot({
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
  const [picks, setPicks] = useState<string[]>([]); // ticked on the page
  const [saved, setSaved] = useState<string[]>([]); // what the server has
  const [pollOpen, setPollOpen] = useState(initialPollOpen);
  const [phase, setPhase] = useState<Phase>(null);
  const saving = phase !== null;
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(0); // goes up once per vote sent, to open the ticket
  const [hot, setHot] = useState(-1);
  const [per, setPer] = useState(1);
  const touched = useRef(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLDialogElement>(null);
  const wall = useRef<Wall | null>(null);
  const left = useCountdown(initialClosesAt);

  const closed = !pollOpen || left === "";
  const films = useMemo(
    () => movies.map((m, i) => ({ ...m, ...parseDetails(m.tagline), clip: m.clip ?? clipFor(m.name), color: COLORS[i % COLORS.length], votes: results?.counts[m.id] ?? 0 })),
    [movies, results],
  );
  const total = results?.total ?? 0;
  const top = Math.max(0, ...films.map((f) => f.votes));
  const winners = closed && results && top > 0 ? films.filter((f) => f.votes === top) : [];
  const mine = films.filter((f) => saved.includes(f.id));
  const picked = films.filter((f) => picks.includes(f.id));
  const changed = !same(picks, saved);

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

  useEffect(() => {
    if (!session) return;
    fetch("/api/vote", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { myVotes: string[]; pollOpen: boolean } | null) => {
        if (!d) return;
        const known = (ids: string[]) => ids.filter((id) => movies.some((m) => m.id === id));
        const has = known(d.myVotes);
        const kept = known(keptPicks());
        setSaved(has);
        setPollOpen(d.pollOpen);
        if (!touched.current) setPicks(kept.length ? kept : has);
      })
      .catch(() => {});
    // Once per visit: the films only change with a new page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle(id: string) {
    touched.current = true;
    setError(null);
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  async function submit() {
    if (!picked.length || saving || closed) return;
    if (!session) {
      try {
        sessionStorage.setItem(KEEP, JSON.stringify(picks));
      } catch {
        // private mode: they pick again after signing in
      }
      signIn("google");
      return;
    }
    setError(null);
    setPhase("sending");
    const shown = wait(SENDING_MS);
    try {
      const res = await fetch("/api/vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieIds: picked.map((f) => f.id) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      setSaved(data.myVotes);
      setPicks(data.myVotes);
      try {
        sessionStorage.removeItem(KEEP);
      } catch {
        // nothing was kept
      }
      await Promise.all([refresh(), shown]);
      setPhase("saved");
      navigator.vibrate?.(35);
      await wait(SAVED_MS);
      setSent((n) => n + 1);
    } catch (e) {
      const why = e instanceof Error && e.message && !/fetch|network|load failed/i.test(e.message) ? e.message : "That didn’t go through";
      setError(`${why}. ${saved.length ? "Your earlier vote still stands." : "Your vote wasn’t saved. Try again."}`);
    } finally {
      setPhase(null);
    }
  }

  // The ticket opens by itself the moment a vote is in.
  useEffect(() => {
    if (sent) openTicket();
  }, [sent]);

  function openTicket() {
    if (!ticket.current || ticket.current.open) return;
    ticket.current.showModal();
    ticket.current.scrollTop = 0; // focus lands on Done, which can sit below the fold on small phones
  }

  function ticketClosed() {
    if (ticket.current?.returnValue === "change") {
      document.getElementById("films")?.scrollIntoView();
    } else if (sent) {
      // Up to the block, to watch the windows light.
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      setTimeout(() => wall.current?.cheer(), 600);
    }
    if (ticket.current) ticket.current.returnValue = "";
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
    wall.current?.set({
      bars: films.map((f) => ({ votes: f.votes, color: f.color, dim: winners.length > 0 && !winners.includes(f) })),
      mine: films.flatMap((f, i) => (saved.includes(f.id) ? [i] : [])),
      hot: closed || saved.length ? -1 : hot,
      idle: films.length ? null : "SOON",
      people: total,
    });
  }); // cheap: hands the latest numbers to the canvas after every render

  // ----- words -----
  let title = "Every lit window is someone who’d come";
  let line: string;
  if (!films.length) {
    title = "The next ballot goes up soon";
    line = "Nothing to vote on right now. Go and argue about the last film.";
  } else if (!results) line = "Counting the windows…";
  else if (winners.length === 1) {
    title = `${winners[0].name} takes it`;
    line = `Voting is closed. ${fmt(top)} of ${people(total)} would come for it.`;
  } else if (winners.length) {
    title = "It’s a tie";
    line = `Voting is closed. ${list(winners.map((w) => w.name))} got ${people(top)} each.`;
  } else if (closed) {
    title = "Voting is closed";
    line = "The next ballot goes up soon.";
  } else if (mine.length)
    line = `You’re in for ${list(mine.map((f) => f.name))}. ${mine.length > 1 ? "Yours are the white windows." : "Yours is the white window."}${sent ? ` A confirmation is on its way to ${session?.email}.` : ""}`;
  else line = total ? `${people(total)} voted so far. Pick every film you’d come for.` : "No windows lit yet. Be the first.";

  const seed = `${session?.email}|${mine.map((f) => f.id).join("|")}`;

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
          <canvas ref={canvas} role="img" aria-label={films.map((f) => `${f.name}: ${people(f.votes)}`).join(", ") || "A dark hostel block"} />
          <div className="hb-room" />
          <div className="hb-band" ref={band}>
            <div className="hb-wrap">
              <div>
                <h1>{title}</h1>
                <p aria-live="polite">{line}</p>
                {left && !closed && films.length > 0 && <p className="hb-left">Closes in {left}</p>}
                {per > 1 && <p className="hb-left">Each window is {per} people.</p>}
                {mine.length > 0 && !closed && (
                  <button className="hb-text" type="button" onClick={openTicket}>
                    See your ticket
                  </button>
                )}
              </div>
              {films.length > 0 && (
                <ul className="hb-key" style={{ "--n": Math.min(films.length, 3) } as Css}>
                  {films.map((f, i) => (
                    <li key={f.id} style={{ "--c": f.color } as Css}>
                      <a href={`#film-${i + 1}`} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(-1)}>
                        <b>{f.name}</b>
                        <span>
                          {results ? `${fmt(f.votes)} of ${people(total)}` : " "}
                          {saved.includes(f.id) && <i aria-label=", including you" />}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {films.length > 0 && (
          <section id="films" className="hb-films hb-wrap" aria-label="The films">
            <div className="hb-head">
              <h2>{closed ? "What was on the ballot" : "Which would you come for?"}</h2>
              {!closed && <p>Pick as many as you like. You can change it until voting closes.</p>}
            </div>
            <ol>
              {films.map((f, i) => {
                const on = picks.includes(f.id);
                return (
                  <li
                    key={f.id}
                    id={`film-${i + 1}`}
                    className={winners.length && !winners.includes(f) ? "out" : ""}
                    style={{ "--c": f.color } as Css}
                    onPointerEnter={() => setHot(i)}
                    onPointerLeave={() => setHot(-1)}
                  >
                    <Lit poster={f.poster} clip={f.clip} alt={f.name} />
                    <div className="hb-about">
                      <h3>{f.name}</h3>
                      <p className="hb-meta">{f.meta.replace(/\s*·\s*/g, ", ")}</p>
                      <p className="hb-meta">
                        {f.imdb && <>IMDb {f.imdb}</>}
                        {f.imdb && f.note && <br />}
                        {shortNote(f.note)}
                      </p>
                      {f.blurb && <p className="hb-blurb">{f.blurb}</p>}
                      {!closed && (
                        <button className="hb-btn mb-tick" type="button" aria-pressed={on} disabled={saving} onClick={() => toggle(f.id)}>
                          <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
                            {on && <path d="M7 1h1v2h-1v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-2h1v1h1v1h1v-1h1v-1h1v-1h1z" />}
                          </svg>
                          I’d watch this
                        </button>
                      )}
                      {winners.includes(f) && <p className="hb-yours">{winners.length > 1 ? "Tied for first" : "Playing next"}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </main>

      <div className="mb-bar" hidden={closed || !changed} role="region" aria-label="Your vote">
        <div className="hb-wrap">
          <p aria-live="polite">
            {error ? (
              <span className="mb-problem">{error}</span>
            ) : !picked.length ? (
              "Pick at least one film"
            ) : (
              <>
                <b>{picked.length === films.length && films.length > 1 ? `All ${films.length} films` : `${picked.length} ${picked.length === 1 ? "film" : "films"}`}</b>
                <span>{list(picked.map((f) => f.name))}</span>
              </>
            )}
          </p>
          <button className="hb-btn" type="button" disabled={!picks.length || saving} onClick={submit}>
            {saving ? "Saving…" : !session ? "Sign in to vote" : saved.length ? "Update my vote" : "Submit my vote"}
          </button>
        </div>
      </div>

      <footer className="hb-foot hb-wrap">
        <a href="/">What we’ve screened</a>
        <a href="https://films.silverscreenbitsgoa.com">Film diary</a>
        <p>Page visits and IP addresses are logged, never your name or your vote. IPs are deleted after 30 days.</p>
      </footer>

      <Sending phase={phase} colors={picked.map((f) => f.color)} />

      {mine.length > 0 && session && (
        <dialog ref={ticket} className="hb-ticket" aria-label="Your ticket" onClose={ticketClosed} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
          <p className="tk-in">Your vote is in. Here is your ticket.</p>
          <div className="tk" style={{ "--c": mine[0].color } as Css}>
            <div className={`tk-main${mine.length > 1 ? " mb-many" : ""}`}>
              {mine.length === 1 && <Lit poster={mine[0].poster} alt="" />}
              <div>
                <p className="tk-top">
                  <span>Silver Screen Club</span>
                  <span>BITS Goa</span>
                </p>
                {mine.length === 1 ? (
                  <h2>{mine[0].name}</h2>
                ) : (
                  <ul className="mb-films">
                    {mine.map((f) => (
                      <li key={f.id}>
                        <Lit poster={f.poster} alt="" />
                        <h2>{f.name}</h2>
                      </li>
                    ))}
                  </ul>
                )}
                <dl>
                  <div>
                    <dt>Name</dt>
                    <dd>{session.name || session.email.split("@")[0]}</dd>
                  </div>
                  <div>
                    <dt>Venue</dt>
                    <dd>The Auditorium</dd>
                  </div>
                  <div>
                    <dt>Screening date</dt>
                    <dd>TBA</dd>
                  </div>
                </dl>
                <p>Valid only if {mine.length === 1 ? "this film" : "one of these"} wins the ballot. A souvenir of your vote, not an entry pass.</p>
              </div>
            </div>
            <div className="tk-stub">
              <b>Admit one</b>
              <Barcode seed={seed} />
              <span>SSC-{("000000" + hash(seed).toString(36).toUpperCase()).slice(-6)}</span>
            </div>
          </div>
          <form method="dialog">
            <button className="hb-btn hb-pick" value="">
              Done
            </button>
            {!closed && (
              <button className="hb-text" value="change">
                Change my vote
              </button>
            )}
          </form>
        </dialog>
      )}
    </div>
  );
}
