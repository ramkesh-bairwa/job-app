import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { BOT_DIR, BOT_DATA, PYTHON, STATE_FILE } from "./paths";

const CFG = "Job_Documents/06_Bot_Data/config_jaipur.yaml";

/** What each button runs. Chrome profile is shared, so two runs on the same profile must never overlap. */
export const PLATFORMS: Record<string, { label: string; profiles: string[]; config: string; hint: string; target?: boolean }> = {
  all: {
    label: "⭐ Sab category (roz ka run)",
    profiles: ["naukri", "linkedin", "direct", "email"],
    config: CFG,
    hint: "Naukri → LinkedIn India → LinkedIn abroad → Company sites → Email, ek ke baad ek. Har ek apni daily limit tak.",
  },
  naukri: { label: "Naukri", profiles: ["naukri"], config: CFG, hint: "Jaipur first, then Gurugram / Noida / Bangalore / Hyderabad" },
  linkedin: { label: "LinkedIn (India)", profiles: ["linkedin"], config: CFG, hint: "Easy Apply, 2–4 min gap. LinkedIn khud ~35/din ke baad rok deta hai" },
  intl: { label: "LinkedIn abroad (remote)", profiles: ["linkedin"], config: CFG, hint: "USA / UK / UAE / Saudi / South Africa remote roles" },
  product: { label: "LinkedIn product companies", profiles: ["linkedin"], config: CFG, hint: "Top product companies on LinkedIn" },
  naukri_site: { label: "Naukri → company sites", profiles: ["naukri"], config: CFG, hint: "Naukri jobs marked 'apply on company site'" },
  direct: { label: "Company career sites", profiles: ["direct"], config: CFG, hint: "Greenhouse / Lever / Ashby forms" },
  top: { label: "Top companies abroad", profiles: ["direct"], config: CFG, hint: "One application per new company" },
  email: { label: "Email resume to HR", profiles: ["email"], config: CFG, hint: "Gmail se resume, daily limit config me" },
  target: {
    label: "Target (kitne chahiye)",
    profiles: ["naukri", "linkedin", "direct"],
    config: CFG,
    hint: "Naukri → LinkedIn → company sites → abroad, jab tak number poora na ho",
    target: true,
  },
};

export type Run = { id: string; platform: string; pid: number; log: string; started: string; config: string; target?: number };

function load(): Run[] {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return [];
  }
}
function save(runs: Run[]) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(runs, null, 2));
}
function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** pid of the zsh running scripts/run_all.sh (not its caffeinate wrapper), if any. */
export function allRunnerPid(): number {
  try {
    const out = execFileSync("ps", ["-axo", "pid=,command="], { encoding: "utf8" });
    const line = out.split("\n").find((l) => l.includes("scripts/run_all.sh") && !l.includes("caffeinate"));
    return line ? Number(line.trim().split(/\s+/)[0]) : 0;
  } catch {
    return 0;
  }
}

/** Every job_bot.py process on this Mac, including ones started from the terminal or by Claude. */
export function botProcesses(): { pid: number; platform: string; cmd: string }[] {
  let out = "";
  try {
    out = execFileSync("ps", ["-axo", "pid=,command="], { encoding: "utf8" });
  } catch {
    return [];
  }
  return out
    .split("\n")
    .filter((l) => /python[^ ]* -u job_bot\.py|python[^ ]* job_bot\.py/.test(l) && !l.includes("caffeinate"))
    .map((l) => {
      const m = l.trim().match(/^(\d+)\s+(.*)$/);
      const cmd = m ? m[2] : l;
      const plat = cmd.match(/--platform\s+(\S+)/);
      return { pid: m ? Number(m[1]) : 0, platform: plat ? plat[1] : "menu", cmd };
    })
    .filter((p) => p.pid);
}

export function status() {
  const runs = load().slice(-30);
  return {
    runs: runs.map((r) => ({ ...r, running: alive(r.pid) })).reverse(),
    processes: [
      ...(allRunnerPid() ? [{ pid: allRunnerPid(), platform: "all", cmd: "scripts/run_all.sh (Sab category, ek ke baad ek)" }] : []),
      ...botProcesses(),
    ],
  };
}

function busyProfiles(): Set<string> {
  const s = new Set<string>();
  for (const p of botProcesses()) for (const prof of PLATFORMS[p.platform]?.profiles || ["naukri", "linkedin", "direct", "email"]) s.add(prof);
  if (allRunnerPid()) PLATFORMS.all.profiles.forEach((p) => s.add(p));
  return s;
}

export function start(platform: string, target?: number): Run {
  const def = PLATFORMS[platform];
  if (!def) throw new Error(`Unknown platform: ${platform}`);
  const busy = busyProfiles();
  const clash = def.profiles.filter((p) => busy.has(p));
  if (clash.length) throw new Error(`Already running on the ${clash.join(" + ")} Chrome profile. Stop that run first.`);

  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 13).replace("T", "_");
  const log = path.join(BOT_DATA, `web_${platform}_${stamp}.log`);
  const fd = fs.openSync(log, "a");
  // --headless always: Ramkesh never wants bot windows popping up
  const args =
    platform === "all"
      ? ["-i", "-s", "/bin/zsh", path.join(process.cwd(), "scripts", "run_all.sh")]
      : ["-i", "-s", PYTHON, "-u", "job_bot.py", "--config", def.config, "--platform", platform, "--headless"];
  if (def.target) args.push("--target", String(Math.max(1, Math.min(300, target || 100))));
  const child = spawn("caffeinate", args, { cwd: BOT_DIR, detached: true, stdio: ["ignore", fd, fd], env: process.env });
  child.unref();
  fs.closeSync(fd);
  const run: Run = {
    id: `${platform}-${stamp}`,
    platform,
    pid: child.pid!,
    log,
    started: new Date().toISOString(),
    config: def.config,
    target: def.target ? target || 100 : undefined,
  };
  save([...load(), run]);
  return run;
}

/** Stop gracefully: job_bot.py handles SIGTERM, closes Chrome and writes its report. */
export function stop(pid: number) {
  // the "all categories" runner: TERM it and its trap stops the current step and skips the rest
  if (pid === allRunnerPid()) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {}
    return [pid];
  }
  const bots = botProcesses();
  // pid may be the caffeinate wrapper (runs we started) or the python process itself
  let targets = bots.filter((b) => b.pid === pid).map((b) => b.pid);
  if (!targets.length) {
    try {
      targets = execFileSync("pgrep", ["-P", String(pid)], { encoding: "utf8" }).split("\n").filter(Boolean).map(Number);
    } catch {
      targets = [];
    }
  }
  if (!targets.length && alive(pid)) targets = [pid];
  for (const t of targets) {
    try {
      process.kill(t, "SIGTERM");
    } catch {}
  }
  return targets;
}

export function tail(file: string, lines = 80): string {
  const resolved = path.resolve(file);
  if (!resolved.startsWith(BOT_DATA) || !resolved.endsWith(".log")) return "";
  try {
    const st = fs.statSync(resolved);
    const size = Math.min(st.size, 64 * 1024);
    const buf = Buffer.alloc(size);
    const fd = fs.openSync(resolved, "r");
    fs.readSync(fd, buf, 0, size, st.size - size);
    fs.closeSync(fd);
    return buf.toString("utf8").split("\n").slice(-lines).join("\n");
  } catch {
    return "";
  }
}

/** Log file of a running process started outside this app: newest .log in 06_Bot_Data. */
export function latestLog(): string {
  try {
    const files = fs
      .readdirSync(BOT_DATA)
      .filter((f) => f.endsWith(".log"))
      .map((f) => ({ f: path.join(BOT_DATA, f), t: fs.statSync(path.join(BOT_DATA, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    return files[0]?.f || "";
  } catch {
    return "";
  }
}
