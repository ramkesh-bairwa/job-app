import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, expectedToken } from "./lib/auth";

// Everything is behind the password: the app can start bots that apply in Ramkesh's name.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname === "/api/login") return NextResponse.next();
  const expected = await expectedToken();
  const ok = expected && req.cookies.get(COOKIE)?.value === expected;
  if (ok) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "login required" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
