import { prisma } from "@/lib/prisma";
import { FOREVER } from "@/lib/movies";

// Public — one film's poster as a real image, so browsers and Vercel's CDN can keep it instead of
// asking the database every time. Addresses carry a version (see src/app/vote/page.tsx).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const movie = await prisma.movie.findUnique({ where: { id }, select: { posterUrl: true } });
  if (!movie) return new Response("Not found", { status: 404 });

  const data = /^data:(image\/(?:jpeg|png|webp|gif|avif));base64,/.exec(movie.posterUrl);
  if (!data) return /^https?:\/\//.test(movie.posterUrl) ? Response.redirect(movie.posterUrl, 302) : new Response("Not found", { status: 404 });
  return new Response(Buffer.from(movie.posterUrl.slice(data[0].length), "base64"), {
    headers: { "Content-Type": data[1], "Cache-Control": FOREVER, "X-Content-Type-Options": "nosniff" },
  });
}
