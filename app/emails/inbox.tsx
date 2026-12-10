"use client";
import { useEffect, useState } from "react";

type Mail = { uid: number; from: string; fromEmail: string; subject: string; date: string; kind: string };

const KIND_CLASS: Record<string, string> = { Interview: "b-applied", Rejected: "b-failed", Bounced: "b-failed", Recruiter: "b-external" };

export default function Inbox() {
  const [mails, setMails] = useState<Mail[] | null>(null);
  const [err, setErr] = useState("");
  const [kind, setKind] = useState("");
  const [loading, setLoading] = useState(false);

  async function load(fresh = false) {
    setLoading(true);
    setErr("");
    const r = await fetch(`/api/inbox${fresh ? "?fresh=1" : ""}`);
    const j = await r.json().catch(() => ({ error: "Inbox read failed" }));
    setLoading(false);
    if (j.error) setErr(j.error);
    else setMails(j.mails);
  }
  useEffect(() => {
    load();
  }, []);

  const kinds = [...new Set((mails || []).map((m) => m.kind))];
  const shown = (mails || []).filter((m) => !kind || m.kind === kind);
  return (
    <>
      <div className="filters">
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Saare ({mails?.length || 0})</option>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {k} ({(mails || []).filter((m) => m.kind === k).length})
            </option>
          ))}
        </select>
        <button onClick={() => load(true)} disabled={loading}>{loading ? "Padh raha hoon…" : "Refresh inbox"}</button>
      </div>
      {err && <div className="error">{err}</div>}
      {!mails && !err && <p className="muted">Gmail se mails la raha hoon…</p>}
      {mails && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr><th>Kab</th><th>Type</th><th>From</th><th>Subject</th></tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <tr key={m.uid}>
                  <td className="small muted" style={{ whiteSpace: "nowrap" }}>
                    {new Date(m.date).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td><span className={`badge ${KIND_CLASS[m.kind] || "b-plain"}`}>{m.kind}</span></td>
                  <td className="small">{m.from}<div className="muted">{m.fromEmail}</div></td>
                  <td>
                    <a href={`https://mail.google.com/mail/u/0/#search/${encodeURIComponent(`subject:"${m.subject}"`)}`} target="_blank" rel="noreferrer">
                      {m.subject || "(no subject)"}
                    </a>
                  </td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={4} className="muted">Koi job wala mail nahi.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
