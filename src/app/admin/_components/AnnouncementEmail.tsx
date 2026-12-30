"use client";

import { useMemo, useState } from "react";
import { announcementSubject, buildAnnouncement, type EmailFilm } from "@/lib/announcement";

/** Shows the announcement email for a poll and hands it over ready to paste. It never sends anything itself. */
export default function AnnouncementEmail({ films, closesAt, live, multi }: { films: EmailFilm[]; closesAt: string | null; live: boolean; multi: boolean }) {
  const [said, setSaid] = useState<string | null>(null);
  const html = useMemo(() => buildAnnouncement(films, closesAt, multi), [films, closesAt, multi]);
  const subject = announcementSubject(films);

  if (!films.length) return <p className="admin-empty">Add films to this poll and the email appears here.</p>;

  async function copyEmail() {
    try {
      const body = html.slice(html.indexOf("<table"), html.lastIndexOf("</body>"));
      await navigator.clipboard.write([
        new ClipboardItem({ "text/html": new Blob([body], { type: "text/html" }), "text/plain": new Blob([`${subject}\n\nhttps://www.silverscreenbitsgoa.com/vote`], { type: "text/plain" }) }),
      ]);
      setSaid("Copied. Open a new mail in Gmail and paste it into the body.");
    } catch {
      setSaid("Your browser blocked copying. Download the file instead.");
    }
  }

  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    a.download = "ssc-vote-announcement.html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="mailer">
      <p className="film-hint">Built from the films above. It never shows vote counts, and every button opens the voting page.</p>
      {!live && <p className="admin-error">This poll isn’t live, so the voting page shows different films from this email.</p>}
      <p>
        <b>Subject:</b> {subject}
      </p>
      <div className="movie-form-actions">
        <button className="admin-btn" type="button" onClick={copyEmail}>
          Copy email
        </button>
        <button
          className="admin-btn admin-btn-ghost"
          type="button"
          onClick={() => navigator.clipboard.writeText(subject).then(() => setSaid("Subject copied."), () => setSaid("Your browser blocked copying."))}
        >
          Copy subject
        </button>
        <button className="admin-btn admin-btn-ghost" type="button" onClick={download}>
          Download HTML
        </button>
      </div>
      {said && (
        <p className="film-done" role="status">
          {said}
        </p>
      )}
      <iframe title="Email preview" srcDoc={html} sandbox="allow-popups" />
    </div>
  );
}
