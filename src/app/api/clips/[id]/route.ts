import { FOREVER } from "@/lib/movies";
import { prisma } from "@/lib/prisma";

// Public — the frames of a film's looping clip, as one JPEG. Addresses carry a version (see toSheetClip).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const clip = await prisma.movieClip.findUnique({ where: { movieId: id }, select: { data: true } });
  if (!clip) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(clip.data.slice(clip.data.indexOf(",") + 1), "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": FOREVER },
  });
}
