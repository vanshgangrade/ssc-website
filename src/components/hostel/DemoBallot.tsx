"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { parseDetails, shortNote } from "@/lib/filmDetails";
import { clipFor } from "./clips";
import { Barcode, hash, type HostelFilm } from "./HostelBallot";
import Lit from "./Lit";
import { Wall } from "./wall";
import "./hostel.css";
import "./demo.css";

// A try-out of voting for more than one film. It never talks to the server: the numbers are
// made up, and nothing a visitor does here is saved or counted.
type Css = CSSProperties & Record<`--${string}`, string | number>;

const COLORS = ["#ffb02e", "#4db5ff", "#2ed3b0", "#ff6f9c", "#b18cff", "#ff8a5c"];
const SAMPLE = { people: 48, films: [31, 36, 22, 27, 18, 24] };
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export default function DemoBallot({ name, movies, displayFont }: { name: string; movies: HostelFilm[]; displayFont: string }) {
  const [picks, setPicks] = useState<string[]>([]); // ticked on the page
  const [saved, setSaved] = useState<string[]>([]); // submitted
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(0); // goes up once per submit, to open the ticket
  const [hot, setHot] = useState(-1);
  const canvas = useRef<HTMLCanvasElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLDialogElement>(null);
  const wall = useRef<Wall | null>(null);

  const films = useMemo(
    () =>
      movies.map((m, i) => ({
        ...m,
        ...parseDetails(m.tagline),
        clip: m.clip ?? clipFor(m.name),
        color: COLORS[i % COLORS.length],
        votes: SAMPLE.films[i % SAMPLE.films.length] + (saved.includes(m.id) ? 1 : 0),
      })),
    [movies, saved],
  );
  const total = SAMPLE.people + (saved.length ? 1 : 0);
  const mine = films.filter((f) => saved.includes(f.id));
  const picked = films.filter((f) => picks.includes(f.id));
  const changed = !same(picks, saved);

  const toggle = (id: string) => setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  function submit() {
    if (!picks.length || saving) return;
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setSaved(picks);
      setSent((n) => n + 1);
      navigator.vibrate?.(35);
    }, 600);
  }

  useEffect(() => {
    if (sent) openTicket();
  }, [sent]);

  function openTicket() {
    if (!ticket.current || ticket.current.open) return;
    ticket.current.showModal();
    ticket.current.scrollTop = 0;
  }

  function ticketClosed() {
    if (ticket.current?.returnValue === "change") {
      document.getElementById("films")?.scrollIntoView();
    } else {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      setTimeout(() => wall.current?.cheer(), 600);
    }
    if (ticket.current) ticket.current.returnValue = "";
  }

  useEffect(() => {
    if (!canvas.current || !band.current) return;
    const w = new Wall(canvas.current, band.current, displayFont);
    wall.current = w;
    document.fonts?.load(`100px ${displayFont}`, "0123456789").then(() => w.redraw(), () => {});
    return () => {
      w.destroy();
      wall.current = null;
    };
  }, [displayFont]);

  useEffect(() => {
    wall.current?.set({
      bars: films.map((f) => ({ votes: f.votes, color: f.color, dim: false })),
      mine: films.flatMap((f, i) => (saved.includes(f.id) ? [i] : [])),
      hot: saved.length ? -1 : hot,
      idle: films.length ? null : "SOON",
      people: total,
    });
  });

  const seed = `${name}|${mine.map((f) => f.id).join("|")}`;

  return (
    <div className="hb">
      <p className="dm-note">
        <b>Demo.</b> The numbers are made up and nothing you tap here is saved. The real poll is at <a href="/vote">/vote</a>.
      </p>
      <main>
        <section className="hb-stage" aria-label="The count so far">
          <canvas ref={canvas} role="img" aria-label={films.map((f) => `${f.name}: ${people(f.votes)}`).join(", ")} />
          <div className="hb-room" />
          <div className="hb-band" ref={band}>
            <div className="hb-wrap">
              <div>
                <h1>Every lit window is someone who’d come</h1>
                <p aria-live="polite">
                  {mine.length
                    ? `You’re in for ${list(mine.map((f) => f.name))}. ${mine.length > 1 ? "Yours are the white windows." : "Yours is the white window."}`
                    : `${people(total)} voted so far. Pick every film you’d watch.`}
                </p>
                {mine.length > 0 && (
                  <button className="hb-text" type="button" onClick={openTicket}>
                    See your ticket
                  </button>
                )}
              </div>
              <ul className="hb-key" style={{ "--n": Math.min(films.length, 3) } as Css}>
                {films.map((f, i) => (
                  <li key={f.id} style={{ "--c": f.color } as Css}>
                    <a href={`#film-${i + 1}`} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(-1)}>
                      <b>{f.name}</b>
                      <span>
                        {f.votes} of {people(total)}
                        {saved.includes(f.id) && <i aria-label=", including you" />}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="films" className="hb-films hb-wrap" aria-label="The films">
          <div className="hb-head">
            <h2>Which would you come for?</h2>
            <p>Pick one, two or all of them. You can change it until voting closes.</p>
          </div>
          <ol>
            {films.map((f, i) => {
              const on = picks.includes(f.id);
              return (
                <li key={f.id} id={`film-${i + 1}`} style={{ "--c": f.color } as Css}>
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
                    <button className="hb-btn dm-tick" type="button" aria-pressed={on} disabled={saving} onClick={() => toggle(f.id)}>
                      <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
                        {on && <path d="M7 1h1v2h-1v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-2h1v1h1v1h1v-1h1v-1h1v-1h1z" />}
                      </svg>
                      I’d watch this
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <div className="dm-bar" hidden={!changed} role="region" aria-label="Your vote">
        <div className="hb-wrap">
          <p aria-live="polite">
            {!picked.length ? (
              "Pick at least one film"
            ) : (
              <>
                <b>{picked.length === films.length && films.length > 1 ? `All ${films.length} films` : `${picked.length} ${picked.length === 1 ? "film" : "films"}`}</b>
                <span>{list(picked.map((f) => f.name))}</span>
              </>
            )}
          </p>
          <button className="hb-btn" type="button" disabled={!picks.length || saving} onClick={submit}>
            {saving ? "Saving…" : saved.length ? "Update my vote" : "Submit my vote"}
          </button>
        </div>
      </div>

      {mine.length > 0 && (
        <dialog ref={ticket} className="hb-ticket" aria-label="Your ticket" onClose={ticketClosed} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
          <p className="tk-in">Your vote is in. Here is your ticket.</p>
          <div className="tk" style={{ "--c": mine[0].color } as Css}>
            <div className={`tk-main${mine.length > 1 ? " dm-many" : ""}`}>
              {mine.length === 1 && <Lit poster={mine[0].poster} alt="" />}
              <div>
                <p className="tk-top">
                  <span>Silver Screen Club</span>
                  <span>BITS Goa</span>
                </p>
                {mine.length === 1 ? (
                  <h2>{mine[0].name}</h2>
                ) : (
                  <ul className="dm-films">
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
                    <dd>{name}</dd>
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
            <button className="hb-text" value="change">
              Change my vote
            </button>
          </form>
        </dialog>
      )}
    </div>
  );
}
