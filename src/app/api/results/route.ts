import { NextResponse } from "next/server";
import { getPollState } from "@/lib/poll";
import { tally } from "@/lib/votes";

// Public live tally for the current poll: how many people voted, and how many picked each film.
// Never who voted. The counts add up to more than the total when people can pick several films.
export async function GET() {
  const { pollId } = await getPollState();
  return NextResponse.json(pollId ? await tally(pollId) : { total: 0, counts: {} }, { headers: { "Cache-Control": "no-store" } });
}
