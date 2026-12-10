import { readLog, today } from "@/lib/data";
import { Badge, when } from "../ui";
import Inbox from "./inbox";

export const dynamic = "force-dynamic";

export default function Emails() {
  const rows = readLog().filter((r) => (r.platform === "email" || r.platform === "freelance") && r.status !== "dry-run");
  const sent = rows.filter((r) => r.status === "applied");
  const t = today();
  return (
    <>
      <h1>Emails</h1>
      <p className="sub">Inbox me aaye job wale mails, aur bot ne jo resume emails bheje.</p>

      <div className="tiles">
        <div className="tile"><div className="n">{sent.length}</div><div className="l">Resume emails bheje</div></div>
        <div className="tile"><div className="n">{sent.filter((r) => r.timestamp.startsWith(t)).length}</div><div className="l">Aaj bheje</div></div>
        <div className="tile"><div className="n">{rows.filter((r) => r.status !== "applied").length}</div><div className="l">Bounce / reject</div></div>
      </div>

      <h2>Inbox (last 14 din, sirf job wale mails)</h2>
      <Inbox />

      <h2>Bheje gaye resume emails</h2>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>Kab</th><th>Company</th><th>Email</th><th>Type</th><th>Status</th><th>Note</th></tr>
          </thead>
          <tbody>
            {rows.slice(0, 400).map((r, i) => (
              <tr key={i}>
                <td className="small muted" style={{ whiteSpace: "nowrap" }}>{when(r.timestamp)}</td>
                <td>{r.company}</td>
                <td className="small">{r.job_id}</td>
                <td className="small">{r.platform === "freelance" ? "Freelance pitch" : "Job"}</td>
                <td><Badge status={r.status} /></td>
                <td className="small muted">{r.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
