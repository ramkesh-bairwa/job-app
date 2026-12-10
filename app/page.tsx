import Link from "next/link";
import { readLog, summary } from "@/lib/data";
import { botProcesses } from "@/lib/runner";
import { Badge, platformName, when } from "./ui";

export const dynamic = "force-dynamic";

export default function Dashboard() {
  const rows = readLog();
  const s = summary(rows);
  const running = botProcesses();
  const max = Math.max(1, ...s.daily.map((d) => d.applied));
  const recent = rows.filter((r) => r.status === "applied").slice(0, 10);
  const total = s.totals.applied || 0;

  return (
    <>
      <h1>Dashboard</h1>
      <p className="sub">
        {running.length ? (
          <>
            <span className="dot" />
            Bot chal raha hai: {running.map((p) => platformName(p.platform)).join(", ")} · <Link href="/run">live log dekh</Link>
          </>
        ) : (
          <>
            Abhi koi bot nahi chal raha. <Link href="/run">Apply start kar →</Link>
          </>
        )}
      </p>

      <div className="tiles">
        <div className="tile"><div className="n">{s.todayApplied}</div><div className="l">Aaj apply hue</div></div>
        <div className="tile"><div className="n">{total}</div><div className="l">Total applied</div></div>
        <div className="tile"><div className="n">{s.companies}</div><div className="l">Companies applied</div></div>
        <div className="tile"><div className="n">{s.totals.failed || 0}</div><div className="l">Failed</div></div>
        <div className="tile"><div className="n">{s.totals.external || 0}</div><div className="l">Company site pe apply karna hai</div></div>
      </div>

      <h2>Roz ke applications (last 30 din)</h2>
      <div className="card">
        <div className="chart" role="img" aria-label="Applications per day for the last 30 days">
          {s.daily.map((d) => (
            <div className="col" key={d.day}>
              <span className="tip">
                {d.day}: {d.applied} applied
              </span>
              <div className="bar" style={{ height: `${(d.applied / max) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="axis">
          <span>{s.daily[0]?.day}</span>
          <span>max {max}/din</span>
          <span>{s.daily[s.daily.length - 1]?.day}</span>
        </div>
      </div>

      <h2>Platform ke hisaab se</h2>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Platform</th>
              <th className="num">Aaj</th>
              <th className="num">Applied</th>
              <th className="num">Failed</th>
              <th className="num">Company site</th>
              <th className="num">Skipped</th>
            </tr>
          </thead>
          <tbody>
            {s.byPlatform.map((p) => (
              <tr key={p.platform}>
                <td>
                  <Link href={`/applications?platform=${p.platform}`}>{platformName(p.platform)}</Link>
                </td>
                <td className="num">{p.today}</td>
                <td className="num">{p.applied}</td>
                <td className="num">{p.failed}</td>
                <td className="num">{p.external}</td>
                <td className="num">{p.skipped}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Latest applied</h2>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>Kab</th><th>Company</th><th>Role</th><th>Platform</th><th>Status</th></tr>
          </thead>
          <tbody>
            {recent.map((r, i) => (
              <tr key={i}>
                <td className="small muted">{when(r.timestamp)}</td>
                <td>{r.company}</td>
                <td>{r.url && r.url.startsWith("http") ? <a href={r.url} target="_blank" rel="noreferrer">{r.title || "—"}</a> : r.title || "—"}</td>
                <td>{platformName(r.platform)}</td>
                <td><Badge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
