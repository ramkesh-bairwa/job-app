import fs from "node:fs";
import path from "node:path";
import { BOT_DIR, BOT_DATA } from "./paths";

type Cookie = { name: string; value: string; domain: string; path: string; secure?: boolean; httpOnly?: boolean; expiry?: number };

const SITES = {
  linkedin: { domain: ".linkedin.com", names: ["li_at"], label: "LinkedIn" },
  naukri: { domain: ".naukri.com", names: ["nauk_at", "nauk_rt"], label: "Naukri" },
} as const;
export type Site = keyof typeof SITES;

const file = (site: Site) => path.join(BOT_DIR, "chrome_profiles", `${site}_login_cookies.json`);

function read(site: Site): Cookie[] {
  try {
    return JSON.parse(fs.readFileSync(file(site), "utf8"));
  } catch {
    return [];
  }
}

/** Last thing the bot logged about logging in to this site, from the newest logs. */
function lastLoginEvent(site: Site): { text: string; ok: boolean | null; at: number } {
  try {
    const logs = fs
      .readdirSync(BOT_DATA)
      .filter((f) => f.endsWith(".log"))
      .map((f) => ({ f: path.join(BOT_DATA, f), t: fs.statSync(path.join(BOT_DATA, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)
      .slice(0, 15);
    const tag = site === "linkedin" ? /\[(linkedin|product|intl[^\]]*)\]/ : /\[naukri[^\]]*\]/;
    for (const { f, t } of logs) {
      const lines = fs.readFileSync(f, "utf8").split("\n").reverse();
      for (const l of lines) {
        if (!tag.test(l)) continue;
        if (/Login failed|Not logged in/.test(l)) return { text: l, ok: false, at: t };
        if (/Logged in|Login saved|Searching|APPLIED/.test(l)) return { text: l, ok: true, at: t };
      }
    }
  } catch {}
  return { text: "", ok: null, at: 0 };
}

export function loginStatus() {
  return (Object.keys(SITES) as Site[]).map((site) => {
    let saved = 0;
    try {
      saved = fs.statSync(file(site)).mtimeMs;
    } catch {}
    const have = read(site).filter((c) => (SITES[site].names as readonly string[]).includes(c.name)).map((c) => c.name);
    return { site, label: SITES[site].label, savedAt: saved, has: have, last: lastLoginEvent(site) };
  });
}

/** Save pasted login cookie values; the bot adds them to its Chrome on the next run. */
export function saveLogin(site: Site, values: Record<string, string>) {
  const def = SITES[site];
  const cookies = read(site).filter((c) => !(def.names as readonly string[]).includes(c.name) || !values[c.name]);
  for (const name of def.names) {
    const v = (values[name] || "").trim().replace(/^"|"$/g, "");
    if (!v) continue;
    if (!/^[\w\-.~%:=+/]+$/.test(v) || v.length > 4096) throw new Error(`${name} value looks wrong`);
    cookies.push({ name, value: v, domain: def.domain, path: "/", secure: true, httpOnly: true });
  }
  if (!cookies.some((c) => (def.names as readonly string[]).includes(c.name))) throw new Error("Kuch paste nahi kiya");
  fs.writeFileSync(file(site), JSON.stringify(cookies), { mode: 0o600 });
}
