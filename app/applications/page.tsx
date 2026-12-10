import Link from "next/link";
import { readLog } from "@/lib/data";
import { Badge, platformName, when } from "../ui";

export const dynamic = "force-dynamic";
const PER = 50;

type SP = Promise<Record<string, string | undefined>>;

export default async function Applications({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = (sp.q || "").toLowerCase().trim();
  const platform = sp.platform || "";
  const status = sp.status ?? "applied";
  const day = sp.day || "";
  const page = Math.max(1, Number(sp.page) || 1);

  const all = readLog();
  const platforms = [...new Set(all.map((r) => r.platform).filter(Boolean))].sort();
  const statuses = [...new Set(all.map((r) => r.status).filter(Boolean))].sort();
  const rows = all.filter(
    (r) =>
      (!platform || r.platform === platform) &&
      (!status || r.status === status) &&
      (!day || r.timestamp.startsWith(day)) &&
      (!q || `${r.company} ${r.title} ${r.location} ${r.reason} ${r.job_id}`.toLowerCase().includes(q)),
  );
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const shown = rows.slice((page - 1) * PER, page * PER);
  const link = (p: number) => {
    const u = new URLSearchParams({ ...(q && { q }), ...(platform && { platform }), status, ...(day && { day }), page: String(p) });
    return `/applications?${u}`;
  };

  return (
    <>
      <h1>Applications</h1>
      <p className="sub">Har application jo bot ne bheji ya skip/fail ki: {rows.length} results</p>
      <form className="filters">
        <input name="q" defaultValue={sp.q || ""} placeholder="Company / role / location dhundh…" style={{ minWidth: 240 }} />
        <select name="platform" defaultValue={platform}>
          <option value="">Saare platform</option>
          {platforms.map((p) => (
            <option key={p} value={p}>{platformName(p)}</option>
          ))}
        </select>
        <select name="status" defaultValue={status}>
          <option value="">Saare status</option>
          {statuses.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input type="date" name="day" defaultValue={day} />
        <button className="primary">Filter</button>
        <Link href="/applications?status=">Reset</Link>
      </form>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>Kab</th><th>Company</th><th>Role</th><th>Location</th><th>Platform</th><th>Status</th><th>Reason / note</th></tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i}>
                <td className="small muted" style={{ whiteSpace: "nowrap" }}>{when(r.timestamp)}</td>
                <td>{r.company || "—"}</td>
                <td>
                  {r.url?.startsWith("http") ? <a href={r.url} target="_blank" rel="noreferrer">{r.title || r.job_id || "open"}</a> : r.title || r.job_id || "—"}
                </td>
                <td className="small">{r.location}</td>
                <td className="small">{platformName(r.platform)}</td>
                <td><Badge status={r.status} /></td>
                <td className="small muted" style={{ maxWidth: 320 }}>
                  {r.reason}
                  {r.screenshot && (
                    <>
                      {" "}
                      <a href={`/api/file?p=${encodeURIComponent(`02_Daily_Reports/${r.timestamp.slice(0, 10)}/${r.screenshot}`)}`} target="_blank" rel="noreferrer">screenshot</a>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr><td colSpan={7} className="muted">Kuch nahi mila.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="pager">
        {page > 1 && <Link href={link(page - 1)}>← Pichla</Link>}
        <span className="muted">Page {page} / {pages}</span>
        {page < pages && <Link href={link(page + 1)}>Agla →</Link>}
      </div>
    </>
  );
}
