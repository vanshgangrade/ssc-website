import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { resetVotes } from "@/lib/votes";

// How many votes the admin was told would go. If someone votes meanwhile, nothing is deleted.
const bodySchema = z.object({ expect: z.number().int().min(1) });

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const problem = await resetVotes((await params).id, parsed.data.expect);
  return problem ? NextResponse.json({ error: problem }, { status: 409 }) : NextResponse.json({ ok: true });
}
