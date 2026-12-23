"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Lit from "@/components/hostel/Lit";
import { clipFor } from "@/components/hostel/clips";
import { MAX_SECONDS, makeSheet, posterFrom, readClip, readPhoto, type ClipFrames } from "@/lib/clipSheet";
import { composeDetails, parseDetails, shortNote } from "@/lib/filmDetails";
import type { MovieDTO, SheetClip } from "@/lib/movies";

export type EditableMovie = MovieDTO & { clip?: SheetClip };

const emptyForm = { name: "", meta: "", imdb: "", note: "", blurb: "", posterUrl: "" };
const SUBTITLES = ["English subtitles will be available", "English subtitles will not be available"];

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || (res.status === 413 ? "That file is too large to save." : "Could not save. Try again."));
  return data;
}

export default function MovieManager({ pollId, initialMovies }: { pollId: string; initialMovies: EditableMovie[] }) {
  const [movies, setMovies] = useState(initialMovies);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savedClip, setSavedClip] = useState<SheetClip | undefined>();
  // A clip chosen but not saved yet, and how it is being cut.
  const [picked, setPicked] = useState<{ file: File; frames: ClipFrames } | null>(null);
  const [slide, setSlide] = useState(0.5);
  const [start, setStart] = useState(0);
  const [reading, setReading] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [cropping, setCropping] = useState(false);
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const sheet = useMemo(() => (picked ? makeSheet(picked.frames, slide) : null), [picked, slide]);
  const clip = useMemo(
    () => (sheet ? { sheet: sheet.data, cols: sheet.cols, count: sheet.count, fps: sheet.fps } : (savedClip ?? (form.name.trim() ? clipFor(form.name) : undefined))),
    [sheet, savedClip, form.name],
  );
  const builtIn = !sheet && !savedClip && !!clip;
  const set = (part: Partial<typeof emptyForm>) => setForm((f) => ({ ...f, ...part }));
  const working = busy || reading !== null;

  function reset() {
    setForm(emptyForm);
    setEditingId(null);
    setSavedClip(undefined);
    setPicked(null);
    setSlide(0.5);
    setStart(0);
    setCropping(false);
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function startEdit(movie: EditableMovie) {
    reset();
    setDone(null);
    setEditingId(movie.id);
    setSavedClip(movie.clip);
    setForm({ name: movie.name, meta: movie.meta, posterUrl: movie.posterUrl, ...parseDetails(movie.tagline) });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function readMoving(file: File, from: number) {
    setReading(0);
    const frames = await readClip(file, from, setReading);
    if (frames) setPicked({ file, frames });
    return frames;
  }

  // One box takes everything: moving pictures become the clip, still ones become the poster.
  async function take(files: FileList | null) {
    if (!files?.length || working) return;
    setError(null);
    setDone(null);
    try {
      for (const file of Array.from(files)) {
        if (file.size > 80 * 1024 * 1024) throw new Error(`${file.name} is over 80MB. Trim it first; only ${MAX_SECONDS} seconds are used.`);
        const mayMove = file.type.startsWith("video/") || /gif|webp|apng/.test(file.type);
        if (!mayMove && !file.type.startsWith("image/")) throw new Error(`${file.name} isn’t a photo, GIF or video.`);
        if (mayMove) {
          setStart(0);
          setSlide(0.5);
          // A webp is usually a photo, so not being able to look for movement in one is fine.
          const moved = await readMoving(file, 0).catch((e) => {
            if (file.type === "image/webp") return null;
            throw e;
          });
          if (moved) continue;
        }
        const photo = await readPhoto(file);
        set({ posterUrl: photo.url });
        setCropping(Math.abs(photo.ratio - 2 / 3) > 0.03);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file couldn’t be opened.");
    } finally {
      setReading(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function changeStart(from: number) {
    if (!picked) return;
    setError(null);
    try {
      await readMoving(picked.file, from);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file couldn’t be opened.");
    } finally {
      setReading(null);
    }
  }

  async function removeClip() {
    if (picked) return setPicked(null);
    if (!editingId || !savedClip || !confirm("Remove this clip? The poster will show instead.")) return;
    setBusy(true);
    setError(null);
    try {
      await send(`/api/admin/movies/${editingId}/clip`, "DELETE");
      setSavedClip(undefined);
      setMovies((prev) => prev.map((m) => (m.id === editingId ? { ...m, clip: undefined } : m)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove the clip.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);
    if (!form.posterUrl && !picked) return setError("Add a photo, GIF or video of the film.");
    if (cropping) return setError("Finish cropping the poster first.");
    const posterUrl = form.posterUrl || posterFrom(picked!.frames, slide);
    const body = { name: form.name, meta: form.meta, tagline: composeDetails(form), posterUrl };

    setBusy(true);
    let saved: EditableMovie | null = null;
    try {
      const { movie } = await send(editingId ? `/api/admin/movies/${editingId}` : "/api/admin/movies", editingId ? "PATCH" : "POST", editingId ? body : { ...body, pollId });
      const film: EditableMovie = { ...movie, clip: savedClip };
      saved = film;
      setMovies((prev) => (prev.some((m) => m.id === film.id) ? prev.map((m) => (m.id === film.id ? film : m)) : [...prev, film]));
      if (sheet) {
        const { clip: stored } = await send(`/api/admin/movies/${film.id}/clip`, "PUT", sheet);
        setMovies((prev) => prev.map((m) => (m.id === film.id ? { ...m, clip: stored } : m)));
      }
      reset();
      setDone(`${film.name} is saved.`);
    } catch (err) {
      // If only the clip failed, the film exists now: keep editing it, so trying again doesn’t add it twice.
      if (saved && !editingId) {
        setEditingId(saved.id);
        set({ posterUrl });
      }
      const why = err instanceof Error ? err.message : "Could not save. Try again.";
      setError(saved ? `The film is saved, but its clip isn’t. ${why}` : why);
    } finally {
      setBusy(false);
    }
  }

  async function remove(movie: EditableMovie) {
    if (!confirm(`Delete ${movie.name}? Any votes for it will be deleted too. This can’t be undone.`)) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await send(`/api/admin/movies/${movie.id}`, "DELETE");
      setMovies((prev) => prev.filter((m) => m.id !== movie.id));
      if (editingId === movie.id) reset();
    } catch {
      setError("Could not delete the film. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const notes = form.note && !SUBTITLES.some((n) => n.toLowerCase() === form.note.toLowerCase()) ? [...SUBTITLES, form.note] : SUBTITLES;

  return (
    <div className="movie-manager">
      <div className="movie-list">
        {movies.map((m) => (
          <div className="movie-row" key={m.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- admin-uploaded data: URIs, not a static asset */}
            <img src={m.posterUrl} alt="" className="movie-poster-preview" />
            <div className="movie-row-info">
              <p className="movie-row-name">{m.name}</p>
              <p className="movie-row-meta">{m.meta}</p>
              <p className="movie-row-meta">{m.clip ? "Plays its clip" : clipFor(m.name) ? "Plays the clip that came with the site" : "Poster only"}</p>
            </div>
            <div className="movie-row-actions">
              <button className="admin-btn admin-btn-ghost" onClick={() => startEdit(m)} disabled={working}>
                Edit
              </button>
              <button className="admin-btn admin-btn-danger" onClick={() => remove(m)} disabled={working}>
                Delete
              </button>
            </div>
          </div>
        ))}
        {movies.length === 0 && <p className="admin-empty">No films in this poll yet. Add the first one below.</p>}
      </div>

      <form className="film-form" onSubmit={submit} ref={formRef}>
        <h3>{editingId ? `Edit ${form.name || "film"}` : "Add a film"}</h3>

        <div className="film-fields">
          <label
            className={over ? "film-drop over" : "film-drop"}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              void take(e.dataTransfer.files);
            }}
          >
            <b>{reading !== null ? `Reading the clip, ${Math.round(reading * 100)}%` : "Add a photo, GIF or video"}</b>
            <span>Drop it here or click to choose. A photo becomes the poster. A GIF or video plays on a loop, up to {MAX_SECONDS} seconds, without sound.</span>
            <input type="file" accept="image/*,video/*" multiple ref={fileInput} disabled={working} onChange={(e) => void take(e.target.files)} />
          </label>

          <label>
            Film name
            <input type="text" required maxLength={120} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Project Hail Mary" />
          </label>
          <label>
            Genre and year
            <input type="text" required maxLength={120} value={form.meta} onChange={(e) => set({ meta: e.target.value })} placeholder="Sci-Fi · Adventure · 2026" />
          </label>
          <div className="film-pair">
            <label>
              IMDb rating
              <input type="text" inputMode="decimal" pattern="(10|[0-9])([.][0-9])?" title="A number from 0 to 10, like 8.2" value={form.imdb} onChange={(e) => set({ imdb: e.target.value.trim() })} placeholder="8.2" />
            </label>
            <label>
              Subtitles
              <select value={notes.find((n) => n.toLowerCase() === form.note.toLowerCase()) ?? ""} onChange={(e) => set({ note: e.target.value })}>
                <option value="">Don’t mention</option>
                {notes.map((n) => (
                  <option key={n} value={n}>
                    {shortNote(n)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Description
            <textarea required rows={5} maxLength={1000} value={form.blurb} onChange={(e) => set({ blurb: e.target.value })} placeholder="Two or three sentences to help people choose." />
          </label>
        </div>

        <div className="film-preview">
          <p className="film-preview-title">What voters see</p>
          {cropping ? (
            <PosterCropper
              src={form.posterUrl}
              onCancel={() => setCropping(false)}
              onApply={(posterUrl) => {
                set({ posterUrl });
                setCropping(false);
              }}
              onError={setError}
            />
          ) : (
            <>
              <Lit key={clip && "sheet" in clip ? clip.sheet.length + clip.sheet.slice(-40) : clip?.src} poster={form.posterUrl || undefined} clip={clip} alt="Preview" />
              {picked && (
                <>
                  <label>
                    Slide the frame left or right
                    <input type="range" min={0} max={1} step={0.02} value={slide} onChange={(e) => setSlide(Number(e.target.value))} />
                  </label>
                  {picked.file.type.startsWith("video/") && picked.frames.seconds > MAX_SECONDS && (
                    <label>
                      Start at {Math.floor(start / 60)}:{String(Math.floor(start % 60)).padStart(2, "0")}
                      <input
                        type="range"
                        min={0}
                        max={Math.floor(picked.frames.seconds - MAX_SECONDS)}
                        step={1}
                        value={start}
                        disabled={working}
                        onChange={(e) => setStart(Number(e.target.value))}
                        onPointerUp={() => void changeStart(start)}
                        onKeyUp={() => void changeStart(start)}
                      />
                    </label>
                  )}
                </>
              )}
              {builtIn && <p className="film-hint">This clip came with the site. Upload another to replace it.</p>}
              <div className="movie-form-actions">
                {(picked || savedClip) && (
                  <button type="button" className="admin-btn admin-btn-ghost" onClick={removeClip} disabled={working}>
                    {picked ? "Discard new clip" : "Remove clip"}
                  </button>
                )}
                {form.posterUrl && (
                  <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setCropping(true)} disabled={working}>
                    Crop poster
                  </button>
                )}
              </div>
              {form.posterUrl && clip && (
                <div className="film-poster-note">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin-uploaded data: URI */}
                  <img src={form.posterUrl} alt="" className="movie-poster-preview" />
                  <p className="film-hint">The poster shows on the ticket, and on very slow connections.</p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="film-save">
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
          {done && (
            <p className="film-done" role="status">
              {done}
            </p>
          )}
          <div className="movie-form-actions">
            <button className="admin-btn" type="submit" disabled={working}>
              {busy ? "Saving…" : editingId ? "Save changes" : "Add film"}
            </button>
            {(editingId || form.name || form.posterUrl || picked) && (
              <button type="button" className="admin-btn admin-btn-ghost" onClick={reset} disabled={working}>
                {editingId ? "Cancel" : "Clear"}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

const FRAME_W = 240;
const FRAME_H = 360; // 2:3, matches the poster frame on the ballot
const OUT_W = 600;
const OUT_H = 900;

function PosterCropper({
  src,
  onApply,
  onCancel,
  onError,
}: {
  src: string;
  onApply: (dataUrl: string) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const el = new window.Image();
    el.crossOrigin = "anonymous";
    el.onload = () => {
      const base = Math.max(FRAME_W / el.naturalWidth, FRAME_H / el.naturalHeight);
      setZoom(1);
      setPos({
        x: (FRAME_W - el.naturalWidth * base) / 2,
        y: (FRAME_H - el.naturalHeight * base) / 2,
      });
      setImg(el);
    };
    el.onerror = () => onError("Could not load this poster for cropping. Re-upload the image and try again.");
    el.src = src;
  }, [src, onError]);

  if (!img) return <p className="admin-empty">Loading poster…</p>;

  const base = Math.max(FRAME_W / img.naturalWidth, FRAME_H / img.naturalHeight);
  const scale = base * zoom;
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  const clamp = (x: number, y: number) => ({
    x: Math.min(0, Math.max(FRAME_W - w, x)),
    y: Math.min(0, Math.max(FRAME_H - h, y)),
  });
  const shown = clamp(pos.x, pos.y);

  function changeZoom(next: number) {
    // keep the frame centre fixed while zooming
    const nextScale = base * next;
    const cx = (FRAME_W / 2 - shown.x) / scale;
    const cy = (FRAME_H / 2 - shown.y) / scale;
    const nw = img!.naturalWidth * nextScale;
    const nh = img!.naturalHeight * nextScale;
    setZoom(next);
    setPos({
      x: Math.min(0, Math.max(FRAME_W - nw, FRAME_W / 2 - cx * nextScale)),
      y: Math.min(0, Math.max(FRAME_H - nh, FRAME_H / 2 - cy * nextScale)),
    });
  }

  function apply() {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUT_W;
      canvas.height = OUT_H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      const k = OUT_W / FRAME_W;
      ctx.drawImage(img!, shown.x * k, shown.y * k, w * k, h * k);
      onApply(canvas.toDataURL("image/jpeg", 0.9));
    } catch {
      onError("Could not crop this poster. Re-upload the image and try again.");
    }
  }

  return (
    <div className="poster-cropper">
      <div
        className="poster-crop-frame"
        style={{ width: FRAME_W, height: FRAME_H }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { px: e.clientX, py: e.clientY, x: shown.x, y: shown.y };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setPos(clamp(drag.current.x + e.clientX - drag.current.px, drag.current.y + e.clientY - drag.current.py));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- admin-uploaded data: URI being cropped */}
        <img
          src={src}
          alt="Poster being cropped"
          draggable={false}
          style={{ width: w, height: h, transform: `translate(${shown.x}px, ${shown.y}px)` }}
        />
      </div>
      <label className="poster-crop-zoom">
        Zoom
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(e) => changeZoom(Number(e.target.value))}
        />
      </label>
      <p className="poster-crop-hint">Drag the image to choose what shows on the ballot.</p>
      <div className="movie-form-actions">
        <button type="button" className="admin-btn" onClick={apply}>
          Apply crop
        </button>
        <button type="button" className="admin-btn admin-btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
