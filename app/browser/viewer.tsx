"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

const PROFILES = ["naukri", "linkedin", "direct", "upwork"] as const;
type Info = { running: boolean; url: string; title: string; loginBrowser: boolean };

export default function Viewer() {
  const [p, setP] = useState<(typeof PROFILES)[number]>("naukri");
  const [info, setInfo] = useState<Info | null>(null);
  const [src, setSrc] = useState("");
  const [msg, setMsg] = useState("");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const r = await api<Info>(`/api/browser?p=${p}&info=1`, {}, 8000);
    if (r.ok && r.data) {
      setInfo(r.data);
      if (r.data.running) {
        // load the frame off-screen first so the picture never flashes blank
        const next = `/api/browser?p=${p}&t=${Date.now()}`;
        await new Promise<void>((done) => {
          const im = new Image();
          im.onload = () => {
            setSrc(next);
            done();
          };
          im.onerror = () => done();
          im.src = next;
        });
      } else setSrc("");
    } else if (r.status !== 401) setMsg(r.error);
    inFlight.current = false;
  }, [p]);

  useEffect(() => {
    setSrc("");
    setInfo(null);
    refresh();
    const t = setInterval(refresh, 1500);
    return () => clearInterval(t);
  }, [refresh]);

  async function send(action: string, extra: object = {}) {
    setBusy(true);
    const r = await api<any>("/api/browser", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ p, action, ...extra }) }, 25000);
    setBusy(false);
    if (!r.ok) setMsg(r.error);
    else if (action === "close") setMsg(r.data.saved ? `Login save ho gaya (${r.data.saved} cookies). Browser band.` : "Browser band. (Login cookies nahi mile, shayad login hua hi nahi.)");
    else if (action === "save") setMsg(r.data.saved ? `Login save ho gaya (${r.data.saved} cookies).` : "Abhi login cookies nahi mile.");
    else if (action === "open") setMsg(r.data.already ? "Chrome pehle se chal raha hai." : "Login browser khul gaya (hidden).");
    else setMsg("");
    setTimeout(refresh, 300);
  }

  function click(e: React.MouseEvent<HTMLImageElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    send("click", { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  }

  return (
    <div className="card">
      <div className="brow" style={{ gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        {PROFILES.map((x) => (
          <button key={x} className={x === p ? "primary" : ""} onClick={() => { setP(x); setMsg(""); }}>
            {x}
          </button>
        ))}
        <span className="muted" style={{ marginLeft: 8 }}>
          {info ? (info.running ? (info.loginBrowser ? "Login browser chal raha hai" : "Bot ka Chrome chal raha hai") : "Chrome band hai") : "…"}
        </span>
      </div>

      {msg && <div className="notice" style={{ marginBottom: 10 }}>{msg}</div>}

      {info && !info.running && (
        <div style={{ padding: 20 }}>
          <p>Is profile par abhi koi Chrome nahi chal raha.</p>
          <button className="primary" disabled={busy} onClick={() => send("open")}>Login browser kholo</button>
        </div>
      )}

      {info?.running && (
        <>
          <form
            className="brow"
            style={{ gap: 6, marginBottom: 8 }}
            onSubmit={(e) => { e.preventDefault(); if (url.trim()) send("nav", { url }); }}
          >
            <button type="button" onClick={() => send("back")}>←</button>
            <button type="button" onClick={() => send("reload")}>⟳</button>
            <input style={{ flex: 1 }} placeholder={info.url} value={url} onChange={(e) => setUrl(e.target.value)} />
            <button>Go</button>
          </form>

          {src ? (
            <img src={src} alt={info.title} onClick={click} style={{ width: "100%", border: "1px solid var(--line, #ccc)", cursor: "pointer", display: "block" }} />
          ) : (
            <p className="muted">Screen load ho rahi hai…</p>
          )}

          <form
            className="brow"
            style={{ gap: 6, marginTop: 8, flexWrap: "wrap" }}
            onSubmit={(e) => { e.preventDefault(); if (text) { send("text", { text }); setText(""); } }}
          >
            <input style={{ flex: 1, minWidth: 200 }} placeholder="Pehle box par click karo, phir yahan likh kar Type dabao" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            <button className="primary">Type</button>
            {["Enter", "Tab", "Backspace", "Escape"].map((k) => (
              <button type="button" key={k} onClick={() => send("key", { key: k })}>{k}</button>
            ))}
            <button type="button" onClick={() => send("scroll", { dy: -500 })}>▲</button>
            <button type="button" onClick={() => send("scroll", { dy: 500 })}>▼</button>
          </form>

          <div className="brow" style={{ gap: 6, marginTop: 10 }}>
            <button disabled={busy} onClick={() => send("save")}>Login save karo</button>
            {info.loginBrowser && <button className="primary" disabled={busy} onClick={() => send("close")}>Save &amp; band karo</button>}
          </div>
        </>
      )}
    </div>
  );
}
