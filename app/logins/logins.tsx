"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type L = { site: "linkedin" | "naukri"; label: string; savedAt: number; has: string[]; last: { text: string; ok: boolean | null; at: number } };

const FIELDS: Record<L["site"], string[]> = { linkedin: ["li_at"], naukri: ["nauk_at", "nauk_rt"] };
const HOST: Record<L["site"], string> = { linkedin: "https://www.linkedin.com", naukri: "https://www.naukri.com" };

export default function Logins() {
  const [list, setList] = useState<L[]>([]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);

  async function load() {
    const r = await api<{ logins: L[] }>("/api/logins");
    if (r.ok && r.data) setList(r.data.logins || []);
    else setMsg({ type: "error", text: r.error });
  }
  useEffect(() => {
    load();
  }, []);

  async function save(site: L["site"]) {
    const values = Object.fromEntries(FIELDS[site].map((f) => [f, vals[`${site}.${f}`] || ""]));
    const r = await api<{ logins: L[] }>("/api/logins", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ site, values }) });
    if (!r.ok || !r.data) return setMsg({ type: "error", text: r.error });
    setVals({});
    setList(r.data.logins);
    setMsg({ type: "notice", text: "Login save ho gaya. Ab 'Apply now' se run start kar, bot ye login use karega." });
  }

  return (
    <>
      {msg && <div className={msg.type}>{msg.text}</div>}
      <div className="grid2">
        {list.map((l) => {
          const state = l.last.ok === false ? "Login nahi hai" : l.last.ok ? "Login chal raha hai" : l.has.length ? "Saved (abhi test nahi hua)" : "Login nahi hai";
          const good = l.last.ok === true || (l.last.ok === null && l.has.length > 0);
          return (
            <div className="card" key={l.site}>
              <h2 style={{ marginTop: 0 }}>{l.label}</h2>
              <p>
                <span className={`badge ${good ? "b-applied" : "b-failed"}`}>{state}</span>{" "}
                {l.savedAt ? <span className="small muted">saved {new Date(l.savedAt).toLocaleString("en-IN")}</span> : null}
              </p>
              {l.last.text && <p className="small muted" style={{ wordBreak: "break-word" }}>Last: {l.last.text}</p>}
              <details open={!good}>
                <summary style={{ cursor: "pointer", marginBottom: 8 }}>Login do (copy-paste)</summary>
                <ol className="small" style={{ paddingLeft: 18 }}>
                  <li>
                    Laptop ke Chrome me <a href={HOST[l.site]} target="_blank" rel="noreferrer">{HOST[l.site].replace("https://", "")}</a> khol aur login kar.
                  </li>
                  <li>
                    <b>F12</b> (Mac: <b>⌥⌘I</b>) dabaa → <b>Application</b> tab → left me <b>Cookies</b> → <b>{HOST[l.site]}</b>.
                  </li>
                  <li>
                    Filter me <b>{FIELDS[l.site].join(" / ")}</b> likh, uski <b>Value</b> par double-click karke copy kar aur neeche paste kar.
                  </li>
                </ol>
                {FIELDS[l.site].map((f) => (
                  <input
                    key={f}
                    type="password"
                    autoComplete="off"
                    placeholder={`${f} value`}
                    value={vals[`${l.site}.${f}`] || ""}
                    onChange={(e) => setVals({ ...vals, [`${l.site}.${f}`]: e.target.value })}
                    style={{ width: "100%", marginBottom: 8 }}
                  />
                ))}
                <button className="primary" onClick={() => save(l.site)}>Save login</button>
              </details>
            </div>
          );
        })}
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>
        Ye value ek password jaisi hai: kisi ko mat bhejna. Yahan se ye sirf tere Mac par bot ke folder me save hoti hai. LinkedIn se logout karega to ye bhi band ho jayegi, phir dobara paste karna.
      </p>
    </>
  );
}
