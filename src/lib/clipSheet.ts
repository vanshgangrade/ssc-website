// Turns a GIF or video into one JPEG with every frame in a grid, right in the admin's browser.
// The voting page shows clips as a wall of 160 x 90 windows, so that is all the detail a frame
// needs. It keeps a clip to a few hundred KB and plays the same on every phone.

const TILE_W = 160;
const TILE_H = 90;
const COLS = 10;
const FPS = 12;
export const MAX_SECONDS = 10;
const KEEP_H = 220; // frames are held at this height while the crop is being chosen

export type ClipFrames = {
  frames: HTMLCanvasElement[];
  fps: number;
  /** Rows left after cutting the black bars off, as fractions of the height. */
  top: number;
  bottom: number;
  /** One frame at full size, for when there is no poster. */
  still: HTMLCanvasElement;
  /** Full length of the source, in seconds. */
  seconds: number;
};
export type Sheet = { data: string; cols: number; count: number; fps: number };

type Decoded = { image: CanvasImageSource & { displayWidth: number; displayHeight: number; duration: number | null; close(): void } };
type Decoder = {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } };
  completed: Promise<void>;
  decode(o: { frameIndex: number }): Promise<Decoded>;
  close(): void;
};

function copy(from: CanvasImageSource, w: number, h: number, toH: number) {
  const c = document.createElement("canvas");
  c.height = Math.min(h, toH);
  c.width = Math.max(1, Math.round((w * c.height) / h));
  const g = c.getContext("2d", { willReadFrequently: toH === KEEP_H })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(from, 0, 0, c.width, c.height);
  return c;
}

/** Returns null for a GIF that turns out to be a single picture. */
export async function readClip(file: File, start: number, onProgress: (share: number) => void): Promise<ClipFrames | null> {
  const read = file.type.startsWith("video/") ? await fromVideo(file, start, onProgress) : await fromGif(file, onProgress);
  return read && { ...read, ...bars(read.frames) };
}

async function fromGif(file: File, onProgress: (share: number) => void) {
  const Make = (window as unknown as { ImageDecoder?: new (o: { data: ArrayBuffer; type: string }) => Decoder }).ImageDecoder;
  if (!Make) throw new Error("This browser can’t open GIFs here. Use Chrome, or upload the clip as an MP4.");
  const decoder = new Make({ data: await file.arrayBuffer(), type: file.type });
  try {
    await Promise.all([decoder.tracks.ready, decoder.completed]).catch(() => {
      throw new Error("This GIF can’t be opened. It may be damaged; try downloading it again.");
    });
    const n = decoder.tracks.selectedTrack.frameCount;
    if (n < 2) return null;
    const all: { at: number; canvas: HTMLCanvasElement }[] = [];
    let still: HTMLCanvasElement | null = null;
    let t = 0;
    for (let i = 0; i < n && t < MAX_SECONDS; i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      all.push({ at: t, canvas: copy(image, image.displayWidth, image.displayHeight, KEEP_H) });
      if (i === Math.floor(n / 3) || !still) still = copy(image, image.displayWidth, image.displayHeight, 1200);
      t += Math.max(0.02, (image.duration ?? 100_000) / 1e6);
      image.close();
      onProgress((i + 1) / n);
    }
    const seconds = Math.min(t, MAX_SECONDS);
    const fps = Math.min(FPS, all.length / seconds);
    const count = Math.max(2, Math.round(seconds * fps));
    let j = 0;
    const frames = Array.from({ length: count }, (_, i) => {
      while (j + 1 < all.length && all[j + 1].at <= i / fps + 1e-3) j++;
      return all[j].canvas;
    });
    return { frames, fps, still: still!, seconds: t };
  } finally {
    decoder.close();
  }
}

async function fromVideo(file: File, start: number, onProgress: (share: number) => void) {
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  const wait = (event: string, ms: number) =>
    new Promise<void>((ok, no) => {
      const fail = () => no(new Error("This video can’t be opened. Try saving it as an MP4 first."));
      const timer = setTimeout(fail, ms);
      video.addEventListener(event, () => (clearTimeout(timer), ok()), { once: true });
      video.addEventListener("error", () => (clearTimeout(timer), fail()), { once: true });
    });
  try {
    Object.assign(video, { muted: true, playsInline: true, preload: "auto", src: url });
    await wait("loadeddata", 20_000);
    const total = Number.isFinite(video.duration) ? video.duration : MAX_SECONDS;
    const from = Math.min(start, Math.max(0, total - 1));
    const seconds = Math.min(MAX_SECONDS, total - from);
    const count = Math.max(2, Math.round(seconds * FPS));
    const frames: HTMLCanvasElement[] = [];
    let still: HTMLCanvasElement | null = null;
    for (let i = 0; i < count; i++) {
      const seeked = wait("seeked", 8_000);
      video.currentTime = Math.min(total - 0.01, from + i / FPS + 0.001);
      await seeked;
      frames.push(copy(video, video.videoWidth, video.videoHeight, KEEP_H));
      if (i === Math.floor(count / 3)) still = copy(video, video.videoWidth, video.videoHeight, 1200);
      onProgress((i + 1) / count);
    }
    return { frames, fps: FPS, still: still ?? frames[0], seconds: total };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** Trailers often carry black bars. Rows that stay dark through the whole clip are cut, up to a quarter each side. */
function bars(frames: HTMLCanvasElement[]) {
  const { width, height } = frames[0];
  const brightest = new Float32Array(height);
  for (let i = 0; i < frames.length; i += Math.ceil(frames.length / 16)) {
    const px = frames[i].getContext("2d")!.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x += 3) {
        const p = (y * width + x) * 4;
        brightest[y] = Math.max(brightest[y], px[p] + px[p + 1] + px[p + 2]);
      }
  }
  let top = 0;
  let bottom = height;
  while (top < height / 4 && brightest[top] < 84) top++;
  while (bottom > (height * 3) / 4 && brightest[bottom - 1] < 84) bottom--;
  return { top: top / height, bottom: bottom / height };
}

/** Where a frame of this shape (width / height) sits in the picture. `x` slides it from one end (0) to the other (1). */
function crop(clip: ClipFrames, w: number, h: number, x: number, shape: number) {
  const y = clip.top * h;
  const fullH = (clip.bottom - clip.top) * h;
  const cw = Math.min(w, fullH * shape);
  const ch = cw / shape;
  return [(w - cw) * x, y + (fullH - ch) * x, cw, ch] as const;
}

export function makeSheet(clip: ClipFrames, x: number): Sheet {
  const c = document.createElement("canvas");
  c.width = COLS * TILE_W;
  c.height = Math.ceil(clip.frames.length / COLS) * TILE_H;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  clip.frames.forEach((f, i) => g.drawImage(f, ...crop(clip, f.width, f.height, x, TILE_W / TILE_H), (i % COLS) * TILE_W, Math.floor(i / COLS) * TILE_H, TILE_W, TILE_H));
  let data = c.toDataURL("image/jpeg", 0.86);
  if (data.length > 3_000_000) data = c.toDataURL("image/jpeg", 0.6);
  return { data, cols: COLS, count: clip.frames.length, fps: Math.round(clip.fps * 100) / 100 };
}

/** A poster made from the clip, for films that have no photo. */
export function posterFrom(clip: ClipFrames, x: number): string {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 900;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(clip.still, ...crop(clip, clip.still.width, clip.still.height, x, 2 / 3), 0, 0, 600, 900);
  return c.toDataURL("image/jpeg", 0.88);
}

/** Phone photos and posters off the web are huge; this keeps them sharp on the ballot and quick to load. */
export async function readPhoto(file: File): Promise<{ url: string; ratio: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This picture can’t be opened. Try a JPG or PNG.");
  }
  const c = document.createElement("canvas");
  const k = Math.min(1, 900 / Math.min(bitmap.height, bitmap.width * 1.5), 2400 / Math.max(bitmap.width, bitmap.height));
  c.width = Math.round(bitmap.width * k);
  c.height = Math.round(bitmap.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#0b0818";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return { url: c.toDataURL("image/jpeg", 0.88), ratio: c.width / c.height };
}
