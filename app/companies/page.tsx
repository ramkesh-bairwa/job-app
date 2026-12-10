import Link from "next/link";
import { companies } from "@/lib/data";
import { platformName, when } from "../ui";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | undefined>>;

export default async function Companies({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = (sp.q || "").toLowerCase().trim();
  const all = companies();
  const list = all.filter((c) => !q || `${c.name} ${c.roles.join(" ")}`.toLowerCase().includes(q));
  const shown = list.slice(0, 300);
  return (
    <>
      <h1>Companies</h1>
      <p className="sub">
        {all.filter((c) => c.applied).length} companies me apply ho chuka hai. Neeche har company, kis platform se, kaunse role, aur last kab.
      </p>
      <form className="filters">
        <input name="q" defaultValue={sp.q || ""} placeholder="Company ya role dhundh…" style={{ minWidth: 260 }} />
        <button className="primary">Search</button>
      </form>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>Company</th><th className="num">Applied</th><th className="num">Failed</th><th>Platforms</th><th>Roles</th><th>Last</th></tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.name}>
                <td><Link href={`/applications?status=&q=${encodeURIComponent(c.name)}`}>{c.name}</Link></td>
                <td className="num">{c.applied}</td>
                <td className="num">{c.failed}</td>
                <td><div className="chips">{c.platforms.map((p) => <span key={p} className="badge b-plain">{platformName(p)}</span>)}</div></td>
                <td className="small">{c.roles.join(" · ")}</td>
                <td className="small muted" style={{ whiteSpace: "nowrap" }}>{when(c.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > shown.length && <p className="muted small">Pehle 300 dikh rahe hain, search se dhundh.</p>}
    </>
  );
}
