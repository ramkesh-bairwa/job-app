import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { BOT_DIR } from "./paths";

// Same ports job_bot.py's make_driver() opens (--remote-debugging-port), bound to 127.0.0.1 by Chrome.
export const PORTS: Record<string, number> = { naukri: 9301, linkedin: 9302, direct: 9303, upwork: 9304 };
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const START_URL: Record<string, string> = {
  naukri: "https://www.naukri.com/nlogin/login",
  linkedin: "https://www.linkedin.com/login",
  direct: "https://www.google.com",
  upwork: "https://www.upwork.com/ab/account-security/login",
};

type Target = { id: string; type: string; url: string; title: string; webSocketDebuggerUrl: string };

async function targets(profile: string): Promise<Target[] | null> {
  const port = PORTS[profile];
  if (!port) return null;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) });
    return (await r.json()) as Target[];
  } catch {
    return null; // nothing listening: no bot run and no login browser on this profile
  }
}

/** The tab the bot is using: the newest normal page. */
async function page(profile: string): Promise<Target | null> {
  const list = await targets(profile);
  const pages = (list || []).filter((t) => t.type === "page" && !t.url.startsWith("devtools://"));
  return pages[0] || null;
}

/** Open a CDP websocket to the page, run the given commands in order, close. */
async function withPage<T>(profile: string, fn: (send: (method: string, params?: object) => Promise<any>) => Promise<T>): Promise<T> {
  const t = await page(profile);
  if (!t) throw new Error("not-running");
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0;
  const waiting = new Map<number, { ok: (v: any) => void; fail: (e: Error) => void }>();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data));
    const w = msg.id && waiting.get(msg.id);
    if (!w) return;
    waiting.delete(msg.id);
    if (msg.error) w.fail(new Error(msg.error.message));
    else w.ok(msg.result);
  };
  await new Promise<void>((ok, fail) => {
    ws.onopen = () => ok();
    ws.onerror = () => fail(new Error("CDP connect failed"));
    setTimeout(() => fail(new Error("CDP connect timeout")), 4000);
  });
  const send = (method: string, params: object = {}) =>
    new Promise<any>((ok, fail) => {
      const n = ++id;
      waiting.set(n, { ok, fail });
      ws.send(JSON.stringify({ id: n, method, params }));
      setTimeout(() => {
        if (waiting.delete(n)) fail(new Error(`${method} timed out`));
      }, 8000);
    });
  try {
    return await fn(send);
  } finally {
    ws.close();
  }
}

export async function status(profile: string) {
  const t = await page(profile);
  return t ? { running: true, url: t.url, title: t.title } : { running: false, url: "", title: "" };
}

export async function screenshot(profile: string): Promise<Buffer> {
  return withPage(profile, async (send) => {
    const r = await send("Page.captureScreenshot", { format: "jpeg", quality: 60, captureBeyondViewport: false });
    return Buffer.from(r.data, "base64");
  });
}

const KEYS: Record<string, { key: string; code: string; vk: number; text?: string }> = {
  Enter: { key: "Enter", code: "Enter", vk: 13, text: "\r" },
  Tab: { key: "Tab", code: "Tab", vk: 9 },
  Backspace: { key: "Backspace", code: "Backspace", vk: 8 },
  Escape: { key: "Escape", code: "Escape", vk: 27 },
};

export type Action =
  | { type: "click"; x: number; y: number } // 0..1 of the visible page
  | { type: "text"; text: string }
  | { type: "key"; key: keyof typeof KEYS }
  | { type: "scroll"; dy: number }
  | { type: "nav"; url: string }
  | { type: "back" }
  | { type: "reload" };

export async function act(profile: string, a: Action) {
  return withPage(profile, async (send) => {
    if (a.type === "click") {
      const m = await send("Page.getLayoutMetrics");
      const vp = m.cssVisualViewport || m.layoutViewport;
      const x = Math.round(a.x * vp.clientWidth);
      const y = Math.round(a.y * vp.clientHeight);
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    } else if (a.type === "text") {
      await send("Input.insertText", { text: a.text.slice(0, 2000) });
    } else if (a.type === "key") {
      const k = KEYS[a.key];
      if (!k) throw new Error("unknown key");
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: k.key, code: k.code, windowsVirtualKeyCode: k.vk, text: k.text });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: k.key, code: k.code, windowsVirtualKeyCode: k.vk });
    } else if (a.type === "scroll") {
      const m = await send("Page.getLayoutMetrics");
      const vp = m.cssVisualViewport || m.layoutViewport;
      await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: vp.clientWidth / 2, y: vp.clientHeight / 2, deltaX: 0, deltaY: a.dy });
    } else if (a.type === "nav") {
      let url = a.url.trim();
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      await send("Page.navigate", { url });
    } else if (a.type === "back") {
      await send("Runtime.evaluate", { expression: "history.back()" });
    } else if (a.type === "reload") {
      await send("Page.reload", {});
    }
    return true;
  });
}

/**
 * A login browser: hidden Chrome on the bot's profile with no bot attached, so Ramkesh can log in from the
 * Browser page without any window opening on the Mac. Only when no bot is using that profile.
 */
export async function openLoginBrowser(profile: string) {
  if (!PORTS[profile]) throw new Error("unknown profile");
  if (await page(profile)) return { already: true };
  const dir = path.join(BOT_DIR, "chrome_profiles", profile);
  fs.mkdirSync(dir, { recursive: true });
  const child = spawn(
    CHROME,
    [
      `--user-data-dir=${dir}`,
      // Naukri refuses headless Chrome, so it gets a real window parked off-screen (same as the bot).
      ...(profile === "naukri" ? ["--window-position=-3000,-3000"] : ["--headless=new"]),
      `--remote-debugging-port=${PORTS[profile]}`,
      "--remote-allow-origins=*",
      "--window-size=1280,900",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-blink-features=AutomationControlled",
      START_URL[profile],
    ],
    { detached: true, stdio: "ignore" },
  );
  child.unref();
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await page(profile)) return { started: true };
  }
  throw new Error("Chrome did not start");
}

/**
 * Copy this profile's login cookies to chrome_profiles/<profile>_login_cookies.json in Selenium's format,
 * the file job_bot.py restore_login_cookies() reads. Needed for Naukri, whose login cookies are session-only.
 */
export async function saveLogin(profile: string) {
  const list: any[] = await withBrowser(profile, async (send) => (await send("Storage.getCookies")).cookies || []);
  const mine = list
    .filter((c) => String(c.domain).includes(profile))
    .map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      secure: c.secure,
      httpOnly: c.httpOnly,
      ...(c.sameSite ? { sameSite: c.sameSite } : {}),
      ...(c.expires > 0 ? { expiry: Math.floor(c.expires) } : {}),
    }));
  if (!mine.length) return 0;
  const f = path.join(BOT_DIR, "chrome_profiles", `${profile}_login_cookies.json`);
  fs.writeFileSync(f, JSON.stringify(mine), { mode: 0o600 });
  return mine.length;
}

/** Browser-level CDP session (cookies, close), not tied to one tab. */
async function withBrowser<T>(profile: string, fn: (send: (method: string, params?: object) => Promise<any>) => Promise<T>): Promise<T> {
  const r = await fetch(`http://127.0.0.1:${PORTS[profile]}/json/version`, { signal: AbortSignal.timeout(2000) }).catch(() => null);
  if (!r) throw new Error("not-running");
  const v = (await r.json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  await new Promise<void>((ok, fail) => {
    ws.onopen = () => ok();
    ws.onerror = () => fail(new Error("CDP connect failed"));
    setTimeout(() => fail(new Error("CDP connect timeout")), 4000);
  });
  let id = 0;
  const send = (method: string, params: object = {}) =>
    new Promise<any>((ok, fail) => {
      const n = ++id;
      const onMsg = (ev: MessageEvent) => {
        const m = JSON.parse(String(ev.data));
        if (m.id !== n) return;
        ws.removeEventListener("message", onMsg);
        m.error ? fail(new Error(m.error.message)) : ok(m.result);
      };
      ws.addEventListener("message", onMsg);
      ws.send(JSON.stringify({ id: n, method, params }));
      setTimeout(() => fail(new Error(`${method} timed out`)), 8000);
    });
  try {
    return await fn(send);
  } finally {
    ws.close();
  }
}

/** Close a login browser cleanly: save its login first, then Browser.close so the profile is flushed. */
export async function closeBrowser(profile: string) {
  const saved = await saveLogin(profile).catch(() => 0);
  await withBrowser(profile, async (send) => {
    await send("Browser.close").catch(() => null);
  }).catch(() => null);
  return saved;
}
