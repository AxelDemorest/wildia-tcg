import { NextResponse } from "next/server";
import { getSiteStats } from "@/server/stats/site-stats";

/**
 * The counters of the stats bar, which the browser reads: the same for everyone, so the response
 * is cached for a minute and the database is read at most once in that time. Unreadable stats
 * answer `null` with a 200: an error status would make the route dynamic, and the bar ignores `null`.
 */
export const revalidate = 60;

export async function GET() {
  try {
    return NextResponse.json(await getSiteStats());
  } catch {
    return NextResponse.json(null);
  }
}
