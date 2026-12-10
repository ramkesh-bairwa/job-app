import { NextResponse } from "next/server";
import { latestLog, start, status, stop, tail } from "@/lib/runner";
import { summary } from "@/lib/data";

export const dynamic = "force-dynamic";

// GET: running bots + recent runs + live log of the chosen (or newest) run + today's count
export async function GET(req: Request) {
  const u = new URL(req.url);
  const st = status();
  const log = u.searchParams.get("log") || st.runs.find((r) => r.running)?.log || latestLog();
  return NextResponse.json({ ...st, log, logText: tail(log, 120), todayApplied: summary().todayApplied });
}

// POST {platform, target}: start a run
export async function POST(req: Request) {
  const { platform, target } = await req.json().catch(() => ({}));
  try {
    const run = start(String(platform), Number(target) || undefined);
    return NextResponse.json({ ok: true, run });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  }
}

// DELETE ?pid=123: stop a run
export async function DELETE(req: Request) {
  const pid = Number(new URL(req.url).searchParams.get("pid"));
  if (!pid) return NextResponse.json({ error: "pid missing" }, { status: 400 });
  return NextResponse.json({ ok: true, stopped: stop(pid) });
}
