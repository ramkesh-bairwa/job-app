"use client";
import { useState } from "react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div style={{ maxWidth: 360, margin: "10vh auto" }} className="card">
      <h1>Job App</h1>
      <p className="sub">Password daal ke login kar.</p>
      {err && <div className="error">{err}</div>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
          setBusy(false);
          if (r.ok) location.href = "/";
          else setErr((await r.json().catch(() => ({}))).error || "Login failed");
        }}
      >
        <input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" style={{ width: "100%", marginBottom: 10 }} />
        <button className="primary" disabled={busy || !pw} style={{ width: "100%" }}>
          {busy ? "Checking…" : "Login"}
        </button>
      </form>
    </div>
  );
}
