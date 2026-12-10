import { NextRequest, NextResponse } from "next/server";
import { PORTS, act, closeBrowser, openLoginBrowser, saveLogin, screenshot, status, type Action } from "@/lib/cdp";

export const dynamic = "force-dynamic";

// Login browsers this server started. Only these may be closed from the page, never a running bot's Chrome.
const g = globalThis as unknown as { loginBrowsers?: Set<string> };
const mine = (g.loginBrowsers ??= new Set<string>());

function profileOf(p: string | null) {
  return p && PORTS[p] ? p : null;
}

// GET ?p=naukri            -> JPEG of what that Chrome shows now
// GET ?p=naukri&info=1     -> { running, url, title, loginBrowser }
export async function GET(req: NextRequest) {
  const p = profileOf(req.nextUrl.searchParams.get("p"));
  if (!p) return NextResponse.json({ error: "unknown profile" }, { status: 400 });
  if (req.nextUrl.searchParams.get("info")) {
    const s = await status(p);
    if (!s.running) mine.delete(p);
    return NextResponse.json({ ...s, loginBrowser: mine.has(p) });
  }
  try {
    const img = await screenshot(p);
    return new NextResponse(new Uint8Array(img), { headers: { "content-type": "image/jpeg", "cache-control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}

// POST { p, action: click|text|key|scroll|nav|back|reload|open|close|save, ... }
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const p = profileOf(body.p);
  if (!p) return NextResponse.json({ error: "unknown profile" }, { status: 400 });
  try {
    if (body.action === "open") {
      const r = await openLoginBrowser(p);
      if (r.started) mine.add(p);
      return NextResponse.json(r);
    }
    if (body.action === "close") {
      if (!mine.has(p)) return NextResponse.json({ error: "Ye bot ka chalta hua Chrome hai, band nahi karenge. Run khatam hone do." }, { status: 409 });
      const saved = await closeBrowser(p);
      mine.delete(p);
      return NextResponse.json({ closed: true, saved });
    }
    if (body.action === "save") return NextResponse.json({ saved: await saveLogin(p) });
    await act(p, { ...body, type: body.action } as Action);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const m = (e as Error).message;
    return NextResponse.json({ error: m === "not-running" ? "Is profile ka Chrome chal nahi raha." : m }, { status: m === "not-running" ? 404 : 500 });
  }
}
