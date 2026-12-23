export type MovieDTO = {
  id: string;
  name: string;
  meta: string;
  tagline: string;
  posterUrl: string;
};

export const MAX_POSTER_BYTES = 3 * 1024 * 1024; // 3MB, base64-encoded posters live directly in Postgres

/** What a page needs to play a film's uploaded clip: where its frames are and how to step through them. */
export type SheetClip = { sheet: string; cols: number; count: number; fps: number };

export const clipSelect = { select: { cols: true, count: true, fps: true, updatedAt: true } } as const;

export function toSheetClip(movieId: string, clip: { cols: number; count: number; fps: number; updatedAt: Date } | null): SheetClip | undefined {
  // The version in the address changes with every upload, so browsers can keep each one forever.
  return clip ? { sheet: `/api/clips/${movieId}?v=${clip.updatedAt.getTime()}`, cols: clip.cols, count: clip.count, fps: clip.fps } : undefined;
}

/** For images whose address changes whenever they do. s-maxage is what lets Vercel's CDN keep a copy. */
export const FOREVER = "public, max-age=31536000, s-maxage=31536000, immutable";
