import { NextResponse } from "next/server";
import { loginStatus, saveLogin, type Site } from "@/lib/logins";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ logins: loginStatus() });
}

export async function POST(req: Request) {
  const { site, values } = await req.json().catch(() => ({}));
  if (site !== "linkedin" && site !== "naukri") return NextResponse.json({ error: "unknown site" }, { status: 400 });
  try {
    saveLogin(site as Site, values || {});
    return NextResponse.json({ ok: true, logins: loginStatus() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
