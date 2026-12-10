import { PLATFORM_LABEL } from "@/lib/data";

export function Badge({ status }: { status: string }) {
  const cls = ["applied", "failed", "external", "skipped", "dry-run"].includes(status) ? `b-${status}` : "b-plain";
  return <span className={`badge ${cls}`}>{status}</span>;
}

export function platformName(p: string) {
  return PLATFORM_LABEL[p] || p || "—";
}

export function when(ts: string) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return ts;
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true });
}
