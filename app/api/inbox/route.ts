import { NextResponse } from "next/server";
import { jobMails } from "@/lib/inbox";

export const dynamic = "force-dynamic";

let cache: { at: number; data: unknown } | null = null;

export async function GET(req: Request) {
  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  if (!fresh && cache && Date.now() - cache.at < 5 * 60_000) return NextResponse.json(cache.data);
  try {
    const mails = await jobMails(14);
    cache = { at: Date.now(), data: { mails, checked: new Date().toISOString() } };
    return NextResponse.json(cache.data);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
