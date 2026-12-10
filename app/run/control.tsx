"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type P = { key: string; label: string; hint: string; target: boolean };
type Run = { id: string; platform: string; pid: number; log: string; started: string; running: boolean; target?: number };
type Proc = { pid: number; platform: string; cmd: string };
type State = { runs: Run[]; processes: Proc[]; log: string; logText: string; todayApplied: number };

export default function Control({ platforms }: { platforms: P[] }) {
  const [st, setSt] = useState<State | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "notice"; text: string } | null>(null);
  const [target, setTarget] = useState(100);
  const [busy, setBusy] = useState("");
  const [logFile, setLogFile] = useState("");
  const logRef = useRef<HTMLPreElement>(null);
  const [offline, setOffline] = useState("");
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return; // never stack requests while the connection is slow
    inFlight.current = true;
    const r = await api<State>(`/api/run${logFile ? `?log=${encodeURIComponent(logFile)}` : ""}`);
    inFlight.current = false;
    if (r.ok && r.data) {
      setSt(r.data);
      setOffline("");
    } else if (r.status !== 401) setOffline(r.error);
  }, [logFile]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    const el = logRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 80) el.scrollTop = el.scrollHeight;
  }, [st?.logText]);

  async function start(p: P) {
    if (!confirm(`${p.label} par apply shuru karu?${p.target ? ` Target: ${target}` : ""}`)) return;
    setBusy(p.key);
    setMsg(null);
    const r = await api<{ run: Run }>("/api/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: p.key, target }) });
    setBusy("");
    if (!r.ok || !r.data) {
      // the request may still have reached the Mac: the status poll below shows if the run started
      setMsg({ type: "error", text: `${r.error} Neeche "Chal rahe hain" dekh lena, dobara click se pehle.` });
    } else {
      setMsg({ type: "notice", text: `${p.label} shuru ho gaya. Neeche live log dekh.` });
      setLogFile(r.data.run.log);
    }
    refresh();
  }

  async function stop(pid: number) {
    if (!confirm("Ye run band karu?")) return;
    const r = await api(`/api/run?pid=${pid}`, { method: "DELETE" });
    setMsg(
      r.ok
        ? { type: "notice", text: "Band karne ka signal bhej diya. Bot Chrome band karke 10–20 sec me ruk jayega." }
        : { type: "error", text: r.error },
    );
    setTimeout(refresh, 1500);
  }

  const runningPlatforms = new Set((st?.processes || []).map((p) => p.platform));
  const name = (k: string) => platforms.find((p) => p.key === k)?.label || k;

  return (
    <>
      {offline && <div className="error">⚠ {offline}</div>}
      {msg && <div className={msg.type}>{msg.text}</div>}

      <div className="tiles" style={{ marginBottom: 16 }}>
        <div className="tile"><div className="n">{st?.todayApplied ?? "…"}</div><div className="l">Aaj apply hue (sab platform)</div></div>
        <div className="tile"><div className="n">{st?.processes.length ?? "…"}</div><div className="l">Bot abhi chal rahe</div></div>
      </div>

      {!!st?.processes.length && (
        <>
          <h2>Chal rahe hain</h2>
          <div className="tablewrap" style={{ marginBottom: 16 }}>
            <table>
              <thead><tr><th>Platform</th><th>PID</th><th>Command</th><th></th></tr></thead>
              <tbody>
                {st.processes.map((p) => (
                  <tr key={p.pid}>
                    <td><span className="dot" />{name(p.platform)}</td>
                    <td className="small">{p.pid}</td>
                    <td className="small muted" style={{ wordBreak: "break-all" }}>{p.cmd.replace(/^.*?job_bot\.py/, "job_bot.py")}</td>
                    <td><button className="danger" onClick={() => stop(p.pid)}>Stop</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2>Start karo</h2>
      <div className="filters">
        <label className="small muted">
          Target (sirf &quot;Target&quot; run ke liye):{" "}
          <input type="number" min={1} max={300} value={target} onChange={(e) => setTarget(Number(e.target.value))} style={{ width: 90 }} />
        </label>
      </div>
      <div className="runs">
        {platforms.map((p) => (
          <div className="card run" key={p.key}>
            <h3>{p.label}</h3>
            <p>{p.hint}</p>
            <div className="row">
              {runningPlatforms.has(p.key) ? (
                <span className="small"><span className="dot" />Chal raha hai</span>
              ) : (
                <button className="primary" disabled={!!busy} onClick={() => start(p)}>
                  {busy === p.key ? "Shuru ho raha…" : "▶ Start"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <h2>Live log</h2>
      <div className="filters">
        <select value={logFile} onChange={(e) => setLogFile(e.target.value)}>
          <option value="">Jo abhi chal raha / sabse naya</option>
          {(st?.runs || []).map((r) => (
            <option key={r.id} value={r.log}>
              {name(r.platform)} · {new Date(r.started).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
              {r.running ? " · chal raha" : ""}
            </option>
          ))}
        </select>
        <span className="small muted">{st?.log?.split("/").pop()}</span>
      </div>
      <pre className="log" ref={logRef}>{st?.logText || "Log khali hai."}</pre>
    </>
  );
}
