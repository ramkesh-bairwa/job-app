import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { LOG_CSV } from "./paths";

export type Row = {
  timestamp: string;
  platform: string;
  region: string;
  job_id: string;
  title: string;
  company: string;
  location: string;
  status: string;
  reason: string;
  url: string;
  details: string;
  screenshot: string;
};

export const PLATFORM_LABEL: Record<string, string> = {
  linkedin: "LinkedIn",
  naukri: "Naukri",
  naukri_site: "Naukri → company site",
  product: "LinkedIn (product cos.)",
  direct: "Company career sites",
  email: "Email (resume sent)",
  freelance: "Freelance",
};

let cache: { mtime: number; rows: Row[] } | null = null;

/** All rows of applications_log.csv, newest first (cached until the file changes). */
export function readLog(): Row[] {
  let st: fs.Stats;
  try {
    st = fs.statSync(LOG_CSV);
  } catch {
    return [];
  }
  if (cache && cache.mtime === st.mtimeMs) return cache.rows;
  const raw = fs.readFileSync(LOG_CSV, "utf8");
  const rows = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
    relax_quotes: true,
  }) as Row[];
  rows.reverse();
  cache = { mtime: st.mtimeMs, rows };
  return rows;
}

/** Local date as YYYY-MM-DD (the bot writes local IST timestamps, not UTC). */
export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export type Summary = {
  totals: Record<string, number>;
  byPlatform: { platform: string; applied: number; failed: number; external: number; skipped: number; today: number }[];
  todayApplied: number;
  companies: number;
  daily: { day: string; applied: number }[];
};

export function summary(rows = readLog()): Summary {
  const totals: Record<string, number> = {};
  const plat = new Map<string, Summary["byPlatform"][number]>();
  const daily = new Map<string, number>();
  const companies = new Set<string>();
  const t = today();
  let todayApplied = 0;
  for (const r of rows) {
    totals[r.status] = (totals[r.status] || 0) + 1;
    const p = plat.get(r.platform) || { platform: r.platform, applied: 0, failed: 0, external: 0, skipped: 0, today: 0 };
    if (r.status === "applied" || r.status === "failed" || r.status === "external" || r.status === "skipped") p[r.status]++;
    if (r.status === "applied") {
      const day = r.timestamp.slice(0, 10);
      daily.set(day, (daily.get(day) || 0) + 1);
      if (r.company) companies.add(r.company.trim().toLowerCase());
      if (day === t) {
        p.today++;
        todayApplied++;
      }
    }
    plat.set(r.platform, p);
  }
  // last 30 calendar days, zero-filled
  const days: Summary["daily"] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = today(d);
    days.push({ day: key, applied: daily.get(key) || 0 });
  }
  return {
    totals,
    byPlatform: [...plat.values()].filter((p) => p.platform).sort((a, b) => b.applied - a.applied),
    todayApplied,
    companies: companies.size,
    daily: days,
  };
}

export type Company = { name: string; applied: number; failed: number; platforms: string[]; last: string; roles: string[] };

export function companies(rows = readLog()): Company[] {
  const m = new Map<string, Company>();
  for (const r of rows) {
    if (!r.company || (r.status !== "applied" && r.status !== "failed")) continue;
    const key = r.company.trim().toLowerCase();
    const c = m.get(key) || { name: r.company.trim(), applied: 0, failed: 0, platforms: [], last: "", roles: [] };
    if (r.status === "applied") c.applied++;
    else c.failed++;
    if (!c.platforms.includes(r.platform)) c.platforms.push(r.platform);
    if (r.timestamp > c.last) c.last = r.timestamp;
    if (r.title && !c.roles.includes(r.title) && c.roles.length < 5) c.roles.push(r.title);
    m.set(key, c);
  }
  return [...m.values()].sort((a, b) => b.last.localeCompare(a.last));
}
