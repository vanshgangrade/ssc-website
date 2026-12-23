import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clipInputSchema } from "@/lib/movieValidation";
import { toSheetClip } from "@/lib/movies";

type Ctx = { params: Promise<{ id: string }> };

async function forbidden() {
  const session = await auth();
  return session?.user?.isAdmin ? null : NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function PUT(req: Request, { params }: Ctx) {
  const no = await forbidden();
  if (no) return no;
  const { id } = await params;

  const parsed = clipInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid clip" }, { status: 400 });
  }
  if (!(await prisma.movie.findUnique({ where: { id }, select: { id: true } }))) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }

  const clip = await prisma.movieClip.upsert({
    where: { movieId: id },
    create: { movieId: id, ...parsed.data },
    update: parsed.data,
    select: { cols: true, count: true, fps: true, updatedAt: true },
  });
  return NextResponse.json({ clip: toSheetClip(id, clip) });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const no = await forbidden();
  if (no) return no;
  const { id } = await params;
  await prisma.movieClip.deleteMany({ where: { movieId: id } });
  return NextResponse.json({ ok: true });
}
