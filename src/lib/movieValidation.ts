import { z } from "zod";
import { MAX_POSTER_BYTES } from "@/lib/movies";

function base64Size(dataUri: string): number {
  const commaIndex = dataUri.indexOf(",");
  const base64 = commaIndex >= 0 ? dataUri.slice(commaIndex + 1) : dataUri;
  return Math.floor((base64.length * 3) / 4);
}

export const movieInputSchema = z.object({
  pollId: z.string().min(1, "Poll is required"),
  name: z.string().trim().min(1, "Name is required").max(120),
  meta: z.string().trim().min(1, "Genre and year are required").max(120),
  tagline: z.string().trim().min(1, "A description is required").max(1200, "The description is too long"),
  posterUrl: z
    .string()
    .min(1, "Poster is required")
    .refine((v) => v.startsWith("data:image/") || v.startsWith("http"), {
      message: "Poster must be an uploaded image or an image URL",
    })
    .refine((v) => !v.startsWith("data:image/") || base64Size(v) <= MAX_POSTER_BYTES, {
      message: "Poster image is too large (max 3MB)",
    }),
  order: z.number().int().optional(),
});

// ~2.6MB: comfortably under Vercel's 4.5MB request limit. A 10 second clip is usually 200-500KB.
export const clipInputSchema = z.object({
  data: z.string().startsWith("data:image/jpeg;base64,", "Clip is not in the expected format").max(3_600_000, "Clip is too large"),
  cols: z.number().int().min(1).max(24),
  count: z.number().int().min(2).max(150),
  fps: z.number().min(1).max(30),
});
