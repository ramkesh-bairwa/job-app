import fs from "node:fs";
import path from "node:path";
import { DOCS } from "@/lib/paths";

export const dynamic = "force-dynamic";

const FOLDERS: [string, string][] = [
  ["04_Resume", "Resume"],
  ["05_Interview_Prep", "Interview prep"],
  ["01_Applied_Jobs", "Applied jobs (Excel / report)"],
  ["03_Email_Applications", "Email lists"],
  ["07_Target_Companies", "Target companies"],
  ["07_Freelance", "Freelance"],
];

function list(dir: string): { rel: string; name: string; size: number; mtime: number }[] {
  const full = path.join(DOCS, dir);
  try {
    return fs
      .readdirSync(full, { withFileTypes: true })
      .filter((d) => d.isFile() && !d.name.startsWith("."))
      .map((d) => {
        const st = fs.statSync(path.join(full, d.name));
        return { rel: `${dir}/${d.name}`, name: d.name, size: st.size, mtime: st.mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);
  } catch {
    return [];
  }
}

function daily() {
  try {
    return fs
      .readdirSync(path.join(DOCS, "02_Daily_Reports"))
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort()
      .reverse()
      .slice(0, 14)
      .flatMap((d) => list(`02_Daily_Reports/${d}`).filter((f) => f.name.endsWith(".xlsx")));
  } catch {
    return [];
  }
}

const kb = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function Resources() {
  const groups: [string, ReturnType<typeof list>][] = [...FOLDERS.map(([d, l]) => [l, list(d)] as [string, ReturnType<typeof list>]), ["Daily reports (Excel)", daily()]];
  return (
    <>
      <h1>Resources</h1>
      <p className="sub">Resume, interview prep, aur saari Excel sheets. Click karke khol ya download kar.</p>
      <div className="grid2">
        {groups.map(([label, files]) => (
          <div className="card" key={label}>
            <h2 style={{ marginTop: 0 }}>{label}</h2>
            {files.length ? (
              files.map((f) => (
                <div key={f.rel} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "4px 0" }}>
                  <a href={`/api/file?p=${encodeURIComponent(f.rel)}`} target="_blank" rel="noreferrer">{f.name}</a>
                  <span className="small muted">{kb(f.size)}</span>
                </div>
              ))
            ) : (
              <p className="muted">Khali</p>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
